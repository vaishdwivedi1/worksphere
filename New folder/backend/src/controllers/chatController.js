import mongoose from "mongoose";
import pool from "../config/postgres.js";
import cloudinary from "../config/cloudinary.js";
import {
  ChatConversation,
  ChatMessage,
  ChatNotification,
} from "../models/Chat.js";
import {
  assertActiveOrganizationMember,
  assertConversationAccess,
  publicMessage,
} from "../services/chatService.js";

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const idString = (value) => String(value || "");

const emitToConversation = (req, event, payload, conversationId) => {
  req.app
    .get("io")
    ?.to(`conversation:${String(conversationId)}`)
    .emit(event, payload);
};

const memberSnapshot = (member) => ({
  memberId: member.id,
  name: member.name,
  email: member.email,
  role: member.role,
  profilePicture: member.profilePicture,
});

const getIdentity = async (req) =>
  assertActiveOrganizationMember(req.memberId, req.organizationId, req.userId);

/**
 * Resolve and validate mentions.
 *
 * Frontend sends:
 * mentions: [
 *   { memberId: "organization-member-uuid" }
 * ]
 *
 * The backend:
 * 1. Checks that each member is active in this organization.
 * 2. Checks that each member belongs to this conversation.
 * 3. Gets the member's actual name and email from PostgreSQL.
 */
const resolveMentions = async ({ mentions, organizationId, conversation }) => {
  if (!Array.isArray(mentions) || !mentions.length) return [];

  const requestedIds = [
    ...new Set(
      mentions
        .map((mention) =>
          typeof mention === "string" ? mention : idString(mention?.memberId),
        )
        .filter(Boolean),
    ),
  ];

  if (!requestedIds.length) return [];

  const conversationMemberIds = new Set(
    conversation.members.map((member) => String(member.memberId)),
  );

  const result = await pool.query(
    `SELECT
       om.id,
       om.email,
       om.role,
       COALESCE(u.name, om.email) AS name,
       u.profile_picture
     FROM organization_members om
     LEFT JOIN users u ON u.id = om.user_id
     WHERE om.organization_id = $1
       AND om.id = ANY($2::uuid[])
       AND om.status = 'active'`,
    [organizationId, requestedIds],
  );

  if (result.rows.length !== requestedIds.length) {
    const foundIds = new Set(result.rows.map((row) => String(row.id)));
    const invalidIds = requestedIds.filter((id) => !foundIds.has(id));

    const error = new Error(
      `One or more mentioned members are not active in this organization: ${invalidIds.join(", ")}`,
    );
    error.statusCode = 400;
    throw error;
  }

  const invalidConversationMembers = requestedIds.filter(
    (id) => !conversationMemberIds.has(id),
  );

  if (invalidConversationMembers.length) {
    const error = new Error(
      "You can only mention members of this conversation",
    );
    error.statusCode = 400;
    throw error;
  }

  return result.rows.map((row) => ({
    memberId: String(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    profilePicture: row.profile_picture || null,
  }));
};

/**
 * Emit a mention event to each mentioned member.
 *
 * This is separate from the normal message:new event.
 * The frontend can listen for mention:new to show a
 * dedicated mention notification.
 */
const emitMentionNotifications = (
  req,
  { conversationId, message, sender, mentions },
) => {
  const io = req.app.get("io");

  if (!io || !mentions?.length) return;

  for (const mention of mentions) {
    io.to(`member:${mention.memberId}`).emit("mention:new", {
      conversationId: String(conversationId),
      messageId: String(message.id || message._id),
      sender,
      mention,
      preview: message.content?.slice(0, 180) || "You were mentioned",
      createdAt: message.createdAt,
    });
  }
};

export const listConversations = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversations = await ChatConversation.find({
    organizationId: me.organizationId,
    "members.memberId": me.id,
    archivedAt: null,
  })
    .sort({ lastMessageAt: -1 })
    .lean();

  res.json({ success: true, data: conversations });
});

export const createConversation = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const {
    type = "DIRECT",
    name = "",
    description = "",
    memberIds = [],
    isPrivate = false,
  } = req.body || {};

  const normalizedType = String(type).toUpperCase();

  if (!["DIRECT", "GROUP", "CHANNEL"].includes(normalizedType))
    return res.status(400).json({
      success: false,
      message: "Invalid conversation type",
    });

  const ids = [
    ...new Set([
      me.id,
      ...(Array.isArray(memberIds) ? memberIds.map(idString) : []),
    ]),
  ];

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (ids.some((id) => !uuidPattern.test(id)))
    return res.status(400).json({
      success: false,
      message: "memberIds must contain valid member UUIDs",
    });

  if (normalizedType === "DIRECT" && ids.length !== 2)
    return res.status(400).json({
      success: false,
      message: "A direct message must have exactly two members",
    });

  if (normalizedType !== "DIRECT" && !String(name).trim())
    return res.status(400).json({
      success: false,
      message: "A name is required for groups and channels",
    });

  if (
    normalizedType === "CHANNEL" &&
    !["owner", "admin", "hr"].includes(String(me.role).toLowerCase())
  )
    return res.status(403).json({
      success: false,
      message: "Only organization admins can create channels",
    });

  const membersResult = await pool.query(
    `SELECT om.id
     FROM organization_members om
     WHERE om.organization_id = $1
       AND om.id = ANY($2::uuid[])
       AND om.status = 'active'`,
    [me.organizationId, ids],
  );

  if (membersResult.rows.length !== ids.length)
    return res.status(400).json({
      success: false,
      message: "One or more members are not active in this organization",
    });

  const directKey = normalizedType === "DIRECT" ? ids.sort().join(":") : null;

  if (directKey) {
    const existing = await ChatConversation.findOne({
      organizationId: me.organizationId,
      directKey,
    });

    if (existing) {
      if (existing.archivedAt) {
        existing.archivedAt = null;
        await existing.save();
      }

      return res.status(200).json({
        success: true,
        data: existing,
        existing: true,
      });
    }
  }

  const conversation = await ChatConversation.create({
    organizationId: me.organizationId,
    type: normalizedType,
    name: normalizedType === "DIRECT" ? null : String(name).trim(),
    description: String(description).trim(),
    isPrivate: normalizedType === "CHANNEL" ? Boolean(isPrivate) : true,
    createdBy: me.id,
    directKey,
    members: ids.map((memberId) => ({
      memberId,
      role: memberId === me.id ? "OWNER" : "MEMBER",
    })),
  });

  res.status(201).json({ success: true, data: conversation });
});

export const getConversation = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  res.json({ success: true, data: conversation });
});

export const updateConversation = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  const membership = conversation.members.find((m) => m.memberId === me.id);

  if (
    !["OWNER", "ADMIN"].includes(membership.role) &&
    conversation.type !== "DIRECT"
  )
    return res.status(403).json({
      success: false,
      message: "Insufficient permissions",
    });

  if (conversation.type === "DIRECT")
    return res.status(400).json({
      success: false,
      message: "Direct message details cannot be changed",
    });

  if (req.body.name !== undefined)
    conversation.name = String(req.body.name).trim().slice(0, 100);

  if (req.body.description !== undefined)
    conversation.description = String(req.body.description)
      .trim()
      .slice(0, 500);

  if (req.body.isPrivate !== undefined && conversation.type === "CHANNEL")
    conversation.isPrivate = Boolean(req.body.isPrivate);

  await conversation.save();

  res.json({ success: true, data: conversation });
});

export const archiveConversation = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  if (
    conversation.createdBy !== me.id &&
    !["owner", "admin"].includes(String(me.role).toLowerCase())
  )
    return res.status(403).json({
      success: false,
      message:
        "Only the creator or an organization admin can archive this conversation",
    });

  conversation.archivedAt = new Date();
  await conversation.save();

  res.json({ success: true, message: "Conversation archived" });
});

export const addConversationMembers = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  if (conversation.type === "DIRECT")
    return res.status(400).json({
      success: false,
      message: "Members cannot be added to a direct message",
    });

  const role = conversation.members.find((m) => m.memberId === me.id)?.role;

  if (
    conversation.type === "CHANNEL" &&
    conversation.isPrivate &&
    !["OWNER", "ADMIN"].includes(role)
  )
    return res.status(403).json({
      success: false,
      message: "Only channel admins can add members",
    });

  const requested = [
    ...new Set(
      (Array.isArray(req.body.memberIds) ? req.body.memberIds : []).map(
        idString,
      ),
    ),
  ];

  if (!requested.length)
    return res.status(400).json({
      success: false,
      message: "memberIds is required",
    });

  const active = await pool.query(
    `SELECT id
     FROM organization_members
     WHERE organization_id = $1
       AND id = ANY($2::uuid[])
       AND status = 'active'`,
    [me.organizationId, requested],
  );

  if (active.rows.length !== requested.length)
    return res.status(400).json({
      success: false,
      message: "One or more members are not active in this organization",
    });

  for (const memberId of requested) {
    if (!conversation.members.some((m) => m.memberId === memberId)) {
      conversation.members.push({ memberId, role: "MEMBER" });
    }
  }

  await conversation.save();

  res.json({ success: true, data: conversation });
});

export const removeConversationMember = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  const targetId = idString(req.params.memberId);
  const actor = conversation.members.find((m) => m.memberId === me.id);

  if (
    targetId !== me.id &&
    !["OWNER", "ADMIN"].includes(actor?.role) &&
    !["owner", "admin"].includes(String(me.role).toLowerCase())
  )
    return res.status(403).json({
      success: false,
      message: "Insufficient permissions",
    });

  if (conversation.type === "DIRECT")
    return res.status(400).json({
      success: false,
      message: "Direct message membership cannot be changed",
    });

  conversation.members = conversation.members.filter(
    (m) => m.memberId !== targetId,
  );

  if (!conversation.members.length) conversation.archivedAt = new Date();

  await conversation.save();

  const io = req.app.get("io");

  io?.to(`conversation:${conversation.id}`).emit(
    "conversation:member_removed",
    {
      conversationId: conversation.id,
      memberId: targetId,
    },
  );

  io?.in(`member:${targetId}`).socketsLeave(`conversation:${conversation.id}`);

  res.json({ success: true, message: "Member removed" });
});

export const listMessages = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);

  const filter = {
    conversationId: req.params.conversationId,
    organizationId: me.organizationId,
  };

  if (req.query.before && mongoose.isValidObjectId(req.query.before))
    filter._id = { $lt: req.query.before };

  if (
    req.query.threadRootId &&
    mongoose.isValidObjectId(req.query.threadRootId)
  ) {
    filter.threadRootId = req.query.threadRootId;
  } else if (req.query.thread === "true") {
    filter.replyTo = { $ne: null };
  } else {
    filter.threadRootId = null;
  }

  const docs = await ChatMessage.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const messages = docs.slice(0, limit).reverse();

  res.json({
    success: true,
    data: {
      messages,
      hasMore,
      nextCursor: hasMore ? String(docs[limit - 1]._id) : null,
    },
  });
});

/**
 * Send a message.
 *
 * Supports:
 * - Plain text
 * - Markdown content (bold, italic, bullets)
 * - Emoji in content
 * - File attachments
 * - Structured @mentions
 * - Thread replies
 */
export const sendMessage = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  const content = String(req.body.content || "").trim();
  const replyTo = req.body.replyTo || null;

  const attachments = Array.isArray(req.body.attachments)
    ? req.body.attachments
    : [];

  if (!content && !attachments.length)
    return res.status(400).json({
      success: false,
      message: "Message content or attachment is required",
    });

  if (content.length > 10000)
    return res.status(400).json({
      success: false,
      message: "Message is too long",
    });

  if (attachments.length > 10)
    return res.status(400).json({
      success: false,
      message: "You can attach a maximum of 10 files per message",
    });

  // Validate and resolve tagged members.
  const mentions = await resolveMentions({
    mentions: req.body.mentions,
    organizationId: me.organizationId,
    conversation,
  });

  let resolvedThreadRootId = req.body.threadRootId || null;

  if (replyTo) {
    const parent = await ChatMessage.findOne({
      _id: replyTo,
      conversationId: conversation.id,
      organizationId: me.organizationId,
      deletedAt: null,
    });

    if (!parent)
      return res.status(404).json({
        success: false,
        message: "Reply target not found",
      });

    resolvedThreadRootId =
      resolvedThreadRootId || parent.threadRootId || parent._id;
  }

  if (resolvedThreadRootId) {
    const root = await ChatMessage.findOne({
      _id: resolvedThreadRootId,
      conversationId: conversation.id,
      organizationId: me.organizationId,
      deletedAt: null,
    });

    if (!root)
      return res.status(404).json({
        success: false,
        message: "Thread root not found",
      });
  }

  if (req.body.clientMessageId) {
    const existing = await ChatMessage.findOne({
      conversationId: conversation.id,
      senderId: me.id,
      clientMessageId: String(req.body.clientMessageId),
    });

    if (existing)
      return res.status(200).json({
        success: true,
        data: publicMessage(existing),
        duplicate: true,
      });
  }

  const message = await ChatMessage.create({
    organizationId: me.organizationId,
    conversationId: conversation.id,
    senderId: me.id,
    content,
    messageType: attachments.length ? (content ? "TEXT" : "FILE") : "TEXT",
    clientMessageId: req.body.clientMessageId
      ? String(req.body.clientMessageId)
      : null,
    attachments,
    mentions,
    replyTo,
    threadRootId: resolvedThreadRootId,
  });

  conversation.lastMessageAt = message.createdAt;
  conversation.lastMessagePreview = content.slice(0, 180) || "Attachment";

  await conversation.save();

  const payload = {
    conversationId: String(conversation.id),
    message: publicMessage(message),
    sender: memberSnapshot(me),
  };

  emitToConversation(req, "message:new", payload, conversation.id);

  const recipients = conversation.members
    .filter(
      (item) =>
        item.memberId !== me.id &&
        (!item.mutedUntil || item.mutedUntil < new Date()),
    )
    .map((item) => item.memberId);

  if (recipients.length) {
    const notifications = recipients.map((recipientMemberId) => ({
      organizationId: me.organizationId,
      recipientMemberId,
      senderId: me.id,
      conversationId: conversation.id,
      messageId: message.id,
      preview: content.slice(0, 180) || "Attachment",
    }));

    await ChatNotification.insertMany(notifications, {
      ordered: false,
    }).catch(() => {});

    for (const recipientMemberId of recipients) {
      req.app
        .get("io")
        ?.to(`member:${recipientMemberId}`)
        .emit("notification:new", {
          conversationId: String(conversation.id),
          messageId: String(message.id),
          sender: memberSnapshot(me),
          preview: content.slice(0, 180) || "Attachment",
          createdAt: message.createdAt,
        });
    }
  }

  // Send a separate real-time event to tagged members.
  emitMentionNotifications(req, {
    conversationId: conversation.id,
    message,
    sender: memberSnapshot(me),
    mentions,
  });

  res.status(201).json({
    success: true,
    data: publicMessage(message),
  });
});

export const updateMessage = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const message = await ChatMessage.findOne({
    _id: req.params.messageId,
    organizationId: me.organizationId,
  });

  if (!message)
    return res.status(404).json({
      success: false,
      message: "Message not found",
    });

  const conversation = await assertConversationAccess(
    message.conversationId,
    me.id,
    me.organizationId,
  );

  if (message.senderId !== me.id)
    return res.status(403).json({
      success: false,
      message: "You can only edit your own messages",
    });

  if (message.deletedAt)
    return res.status(400).json({
      success: false,
      message: "Deleted messages cannot be edited",
    });

  const content = String(req.body.content || "").trim();

  if (!content || content.length > 10000)
    return res.status(400).json({
      success: false,
      message: "Valid message content is required",
    });

  // Revalidate mentions when a message is edited.
  const mentions = await resolveMentions({
    mentions: req.body.mentions,
    organizationId: me.organizationId,
    conversation,
  });

  message.content = content;
  message.mentions = mentions;
  message.editedAt = new Date();

  await message.save();

  emitToConversation(
    req,
    "message:updated",
    {
      conversationId: String(message.conversationId),
      message: publicMessage(message),
    },
    message.conversationId,
  );

  emitMentionNotifications(req, {
    conversationId: message.conversationId,
    message,
    sender: memberSnapshot(me),
    mentions,
  });

  res.json({
    success: true,
    data: publicMessage(message),
  });
});

export const deleteMessage = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const message = await ChatMessage.findOne({
    _id: req.params.messageId,
    organizationId: me.organizationId,
  });

  if (!message)
    return res.status(404).json({
      success: false,
      message: "Message not found",
    });

  const conversation = await assertConversationAccess(
    message.conversationId,
    me.id,
    me.organizationId,
  );

  const orgAdmin = ["owner", "admin"].includes(String(me.role).toLowerCase());

  if (message.senderId !== me.id && !orgAdmin)
    return res.status(403).json({
      success: false,
      message: "You cannot delete this message",
    });

  message.content = "This message was deleted";
  message.mentions = [];
  message.deletedAt = new Date();
  message.deletedForEveryone = true;

  await message.save();

  emitToConversation(
    req,
    "message:deleted",
    {
      conversationId: String(conversation.id),
      messageId: String(message.id),
      message: publicMessage(message),
    },
    conversation.id,
  );

  res.json({
    success: true,
    data: publicMessage(message),
  });
});

export const toggleReaction = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const emoji = String(req.body.emoji || "").trim();

  if (!emoji || emoji.length > 32)
    return res.status(400).json({
      success: false,
      message: "A valid emoji is required",
    });

  const message = await ChatMessage.findOne({
    _id: req.params.messageId,
    organizationId: me.organizationId,
    deletedAt: null,
  });

  if (!message)
    return res.status(404).json({
      success: false,
      message: "Message not found",
    });

  await assertConversationAccess(
    message.conversationId,
    me.id,
    me.organizationId,
  );

  let reaction = message.reactions.find((item) => item.emoji === emoji);

  if (!reaction) {
    message.reactions.push({
      emoji,
      memberIds: [me.id],
    });
  } else if (reaction.memberIds.includes(me.id)) {
    reaction.memberIds = reaction.memberIds.filter((id) => id !== me.id);

    if (!reaction.memberIds.length) {
      message.reactions = message.reactions.filter(
        (item) => item.emoji !== emoji,
      );
    }
  } else {
    reaction.memberIds.push(me.id);
  }

  await message.save();

  emitToConversation(
    req,
    "message:reaction",
    {
      conversationId: String(message.conversationId),
      messageId: String(message.id),
      reactions: message.reactions,
    },
    message.conversationId,
  );

  res.json({
    success: true,
    data: message.reactions,
  });
});

export const markConversationRead = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  const member = conversation.members.find((m) => m.memberId === me.id);

  member.lastReadAt = new Date();

  if (req.body.messageId && mongoose.isValidObjectId(req.body.messageId)) {
    member.lastReadMessageId = req.body.messageId;
  }

  await conversation.save();

  const payload = {
    conversationId: String(conversation.id),
    memberId: me.id,
    lastReadAt: member.lastReadAt,
    lastReadMessageId: member.lastReadMessageId,
  };

  emitToConversation(req, "conversation:read", payload, conversation.id);

  res.json({
    success: true,
    data: payload,
  });
});

export const searchMessages = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const query = String(req.query.q || "").trim();

  if (query.length < 2)
    return res.status(400).json({
      success: false,
      message: "Search query must contain at least 2 characters",
    });

  const conversations = await ChatConversation.find({
    organizationId: me.organizationId,
    "members.memberId": me.id,
    archivedAt: null,
  })
    .select("_id")
    .lean();

  const ids = conversations.map((c) => c._id);

  const messages = await ChatMessage.find({
    organizationId: me.organizationId,
    conversationId: { $in: ids },
    content: {
      $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    },
    deletedAt: null,
  })
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(req.query.limit) || 30, 100))
    .lean();

  res.json({
    success: true,
    data: messages,
  });
});

export const uploadChatAttachment = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  if (!req.file)
    return res.status(400).json({
      success: false,
      message: "File is required",
    });

  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  )
    return res.status(503).json({
      success: false,
      message: "File storage is not configured",
    });

  const uploaded = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `worksphere/chat/${me.organizationId}/${conversation.id}`,
        resource_type: "auto",
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );

    stream.end(req.file.buffer);
  });

  res.status(201).json({
    success: true,
    data: {
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
      name: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    },
  });
});

export const pinMessage = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const message = await ChatMessage.findOne({
    _id: req.params.messageId,
    organizationId: me.organizationId,
  });

  if (!message)
    return res.status(404).json({
      success: false,
      message: "Message not found",
    });

  const conversation = await assertConversationAccess(
    message.conversationId,
    me.id,
    me.organizationId,
  );

  const membership = conversation.members.find((m) => m.memberId === me.id);

  if (
    !["OWNER", "ADMIN"].includes(membership.role) &&
    !["owner", "admin"].includes(String(me.role).toLowerCase())
  )
    return res.status(403).json({
      success: false,
      message: "Only conversation admins can pin messages",
    });

  message.pinnedAt = message.pinnedAt ? null : new Date();

  await message.save();

  emitToConversation(
    req,
    "message:pinned",
    {
      conversationId: String(conversation.id),
      message: publicMessage(message),
    },
    conversation.id,
  );

  res.json({
    success: true,
    data: publicMessage(message),
  });
});

export const listPinnedMessages = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  const messages = await ChatMessage.find({
    conversationId: req.params.conversationId,
    organizationId: me.organizationId,
    pinnedAt: { $ne: null },
    deletedAt: null,
  })
    .sort({ pinnedAt: -1 })
    .lean();

  res.json({
    success: true,
    data: messages,
  });
});

export const getUnreadCounts = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversations = await ChatConversation.find({
    organizationId: me.organizationId,
    "members.memberId": me.id,
    archivedAt: null,
  }).lean();

  const data = await Promise.all(
    conversations.map(async (conversation) => {
      const member = conversation.members.find((m) => m.memberId === me.id);

      const filter = {
        conversationId: conversation._id,
        organizationId: me.organizationId,
        senderId: { $ne: me.id },
        deletedAt: null,
      };

      if (member?.lastReadAt) {
        filter.createdAt = { $gt: member.lastReadAt };
      }

      const count = await ChatMessage.countDocuments(filter);

      return {
        conversationId: String(conversation._id),
        unreadCount: count,
      };
    }),
  );

  res.json({
    success: true,
    data,
  });
});

export const getOrganizationChatMembers = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const query = String(req.query.q || "").trim();
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);

  const result = await pool.query(
    `SELECT
       om.id,
       om.email,
       om.role,
       COALESCE(u.name, om.email) AS name,
       u.profile_picture
     FROM organization_members om
     LEFT JOIN users u ON u.id = om.user_id
     WHERE om.organization_id = $1
       AND om.status = 'active'
       AND om.id <> $2
       AND (
         $3 = ''
         OR COALESCE(u.name, om.email) ILIKE '%' || $3 || '%'
         OR om.email ILIKE '%' || $3 || '%'
       )
     ORDER BY COALESCE(u.name, om.email) ASC
     LIMIT $4`,
    [me.organizationId, me.id, query, limit],
  );

  res.json({
    success: true,
    data: result.rows.map((row) => ({
      memberId: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      profilePicture: row.profile_picture,
    })),
  });
});

export const discoverPublicChannels = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const channels = await ChatConversation.find({
    organizationId: me.organizationId,
    type: "CHANNEL",
    isPrivate: false,
    archivedAt: null,
    "members.memberId": { $ne: me.id },
  })
    .select("name description members createdBy createdAt lastMessageAt")
    .sort({ name: 1 })
    .limit(100)
    .lean();

  res.json({
    success: true,
    data: channels.map((channel) => ({
      ...channel,
      memberCount: channel.members.length,
      members: undefined,
    })),
  });
});

export const joinPublicChannel = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const channel = await ChatConversation.findOne({
    _id: req.params.conversationId,
    organizationId: me.organizationId,
    type: "CHANNEL",
    isPrivate: false,
    archivedAt: null,
  });

  if (!channel)
    return res.status(404).json({
      success: false,
      message: "Public channel not found",
    });

  if (!channel.members.some((item) => item.memberId === me.id)) {
    channel.members.push({
      memberId: me.id,
      role: "MEMBER",
    });
  }

  await channel.save();

  res.json({
    success: true,
    data: channel,
  });
});

export const leaveConversation = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  if (conversation.type === "DIRECT")
    return res.status(400).json({
      success: false,
      message: "You cannot leave a direct message",
    });

  if (
    conversation.type === "CHANNEL" &&
    conversation.members.find((item) => item.memberId === me.id)?.role ===
      "OWNER" &&
    conversation.members.length > 1
  )
    return res.status(400).json({
      success: false,
      message: "Transfer channel ownership before leaving",
    });

  conversation.members = conversation.members.filter(
    (item) => item.memberId !== me.id,
  );

  if (!conversation.members.length) {
    conversation.archivedAt = new Date();
  }

  await conversation.save();

  req.app
    .get("io")
    ?.in(`member:${me.id}`)
    .socketsLeave(`conversation:${conversation.id}`);

  res.json({
    success: true,
    message: "You left the conversation",
  });
});

export const updateConversationPreferences = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const conversation = await assertConversationAccess(
    req.params.conversationId,
    me.id,
    me.organizationId,
  );

  const member = conversation.members.find((item) => item.memberId === me.id);

  if (req.body.muted === true) {
    member.mutedUntil = req.body.mutedUntil
      ? new Date(req.body.mutedUntil)
      : new Date("2999-12-31T00:00:00.000Z");
  } else if (req.body.muted === false) {
    member.mutedUntil = null;
  } else {
    return res.status(400).json({
      success: false,
      message: "muted must be a boolean",
    });
  }

  await conversation.save();

  res.json({
    success: true,
    data: {
      conversationId: String(conversation.id),
      mutedUntil: member.mutedUntil,
    },
  });
});

export const listChatNotifications = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);

  const filter = {
    organizationId: me.organizationId,
    recipientMemberId: me.id,
  };

  if (req.query.unreadOnly === "true") {
    filter.readAt = null;
  }

  const notifications = await ChatNotification.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  const unreadCount = await ChatNotification.countDocuments({
    organizationId: me.organizationId,
    recipientMemberId: me.id,
    readAt: null,
  });

  res.json({
    success: true,
    data: {
      notifications,
      unreadCount,
    },
  });
});

export const markChatNotificationRead = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const notification = await ChatNotification.findOneAndUpdate(
    {
      _id: req.params.notificationId,
      organizationId: me.organizationId,
      recipientMemberId: me.id,
    },
    {
      $set: { readAt: new Date() },
    },
    {
      new: true,
    },
  );

  if (!notification)
    return res.status(404).json({
      success: false,
      message: "Notification not found",
    });

  res.json({
    success: true,
    data: notification,
  });
});

export const markAllChatNotificationsRead = asyncHandler(async (req, res) => {
  const me = await getIdentity(req);

  const result = await ChatNotification.updateMany(
    {
      organizationId: me.organizationId,
      recipientMemberId: me.id,
      readAt: null,
    },
    {
      $set: { readAt: new Date() },
    },
  );

  res.json({
    success: true,
    data: {
      modifiedCount: result.modifiedCount,
    },
  });
});
