import jwt from "jsonwebtoken";
import { ChatConversation, ChatMessage, ChatNotification } from "../models/Chat.js";
import { assertActiveOrganizationMember } from "../services/chatService.js";

const onlineMembers = new Map();
const onlineByOrganization = new Map();
const roomName = (conversationId) => `conversation:${conversationId}`;

export default function registerChatSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, "");
      if (!token) return next(new Error("Authentication token missing"));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (!decoded?.userId || !decoded?.organizationId) return next(new Error("Invalid chat authentication payload"));
      const member = await assertActiveOrganizationMember(decoded.memberId || null, decoded.organizationId, decoded.userId);
      socket.data.member = member;
      next();
    } catch (error) { next(new Error(error.message || "Socket authentication failed")); }
  });

  io.on("connection", (socket) => {
    const member = socket.data.member;
    const personalRoom = `member:${member.id}`;
    socket.join(personalRoom);
    const connections = onlineMembers.get(member.id) || new Set();
    const wasOffline = connections.size === 0;
    connections.add(socket.id);
    onlineMembers.set(member.id, connections);
    if (wasOffline) {
      io.to(`organization:${member.organizationId}`).emit("presence:update", { memberId: member.id, status: "online" });
      const orgOnline = onlineByOrganization.get(member.organizationId) || new Set();
      orgOnline.add(member.id);
      onlineByOrganization.set(member.organizationId, orgOnline);
    }
    socket.join(`organization:${member.organizationId}`);
    socket.on("presence:get", (ack = () => {}) => {
      ack({ success: true, onlineMemberIds: [...(onlineByOrganization.get(member.organizationId) || new Set())] });
    });

    socket.on("conversation:join", async (payload = {}, ack = () => {}) => {
      try {
        await assertActiveOrganizationMember(member.id, member.organizationId);
        const conversation = await ChatConversation.findOne({ _id: payload.conversationId, organizationId: member.organizationId, archivedAt: null });
        if (!conversation || !conversation.members.some((m) => m.memberId === member.id)) return ack({ success: false, message: "Conversation access denied" });
        socket.join(roomName(conversation.id));
        ack({ success: true, conversationId: String(conversation.id) });
      } catch (error) { ack({ success: false, message: error.message }); }
    });

    socket.on("conversation:leave", (payload = {}) => {
      if (payload.conversationId) socket.leave(roomName(payload.conversationId));
    });

    socket.on("message:send", async (payload = {}, ack = () => {}) => {
      try {
        await assertActiveOrganizationMember(member.id, member.organizationId);
        const conversation = await ChatConversation.findOne({ _id: payload.conversationId, organizationId: member.organizationId, archivedAt: null });
        if (!conversation || !conversation.members.some((m) => m.memberId === member.id)) return ack({ success: false, message: "Conversation access denied" });
        const content = String(payload.content || "").trim();
        if (!content || content.length > 10000) return ack({ success: false, message: "Message must contain 1-10000 characters" });
        if (payload.clientMessageId) {
          const duplicate = await ChatMessage.findOne({ conversationId: conversation.id, senderId: member.id, clientMessageId: String(payload.clientMessageId) });
          if (duplicate) return ack({ success: true, data: duplicate, duplicate: true });
        }
        let threadRootId = payload.threadRootId || null;
        if (payload.replyTo) {
          const parent = await ChatMessage.findOne({ _id: payload.replyTo, conversationId: conversation.id, organizationId: member.organizationId, deletedAt: null });
          if (!parent) return ack({ success: false, message: "Reply target not found" });
          threadRootId = threadRootId || parent.threadRootId || parent._id;
        }
        if (threadRootId) {
          const root = await ChatMessage.findOne({ _id: threadRootId, conversationId: conversation.id, organizationId: member.organizationId, deletedAt: null });
          if (!root) return ack({ success: false, message: "Thread root not found" });
        }
        const message = await ChatMessage.create({ organizationId: member.organizationId, conversationId: conversation.id, senderId: member.id, content, clientMessageId: payload.clientMessageId ? String(payload.clientMessageId) : null, replyTo: payload.replyTo || null, threadRootId });
        conversation.lastMessageAt = message.createdAt;
        conversation.lastMessagePreview = content.slice(0, 180);
        await conversation.save();
        const result = { conversationId: String(conversation.id), message, sender: member };
        io.to(roomName(conversation.id)).emit("message:new", result);
        const recipients = conversation.members.filter((item) => item.memberId !== member.id && (!item.mutedUntil || item.mutedUntil < new Date())).map((item) => item.memberId);
        if (recipients.length) {
          await ChatNotification.insertMany(recipients.map((recipientMemberId) => ({ organizationId: member.organizationId, recipientMemberId, senderId: member.id, conversationId: conversation.id, messageId: message.id, preview: content.slice(0, 180) })), { ordered: false }).catch(() => {});
          recipients.forEach((recipientMemberId) => io.to(`member:${recipientMemberId}`).emit("notification:new", { conversationId: String(conversation.id), messageId: String(message.id), sender: member, preview: content.slice(0, 180), createdAt: message.createdAt }));
        }
        ack({ success: true, data: message });
      } catch (error) { ack({ success: false, message: error.message || "Unable to send message" }); }
    });

    socket.on("typing:start", async (payload = {}) => {
      await assertActiveOrganizationMember(member.id, member.organizationId).catch(() => socket.disconnect(true));
      if (!socket.connected) return;
      const conversation = await ChatConversation.findOne({ _id: payload.conversationId, organizationId: member.organizationId, archivedAt: null }).select("members").lean().catch(() => null);
      if (!conversation?.members.some((m) => m.memberId === member.id)) return;
      socket.to(roomName(payload.conversationId)).emit("typing:update", { conversationId: payload.conversationId, memberId: member.id, name: member.name, isTyping: true });
    });
    socket.on("typing:stop", async (payload = {}) => {
      await assertActiveOrganizationMember(member.id, member.organizationId).catch(() => socket.disconnect(true));
      if (!socket.connected) return;
      const conversation = await ChatConversation.findOne({ _id: payload.conversationId, organizationId: member.organizationId, archivedAt: null }).select("members").lean().catch(() => null);
      if (!conversation?.members.some((m) => m.memberId === member.id)) return;
      socket.to(roomName(payload.conversationId)).emit("typing:update", { conversationId: payload.conversationId, memberId: member.id, name: member.name, isTyping: false });
    });

    socket.on("disconnect", () => {
      const current = onlineMembers.get(member.id);
      if (!current) return;
      current.delete(socket.id);
      if (!current.size) {
        onlineMembers.delete(member.id);
        const orgOnline = onlineByOrganization.get(member.organizationId);
        orgOnline?.delete(member.id);
        if (orgOnline && !orgOnline.size) onlineByOrganization.delete(member.organizationId);
        io.to(`organization:${member.organizationId}`).emit("presence:update", { memberId: member.id, status: "offline" });
      }
    });
  });

  // Revoke stale sockets shortly after an organization membership is disabled.
  const membershipAudit = setInterval(async () => {
    for (const socket of io.of("/").sockets.values()) {
      const member = socket.data.member;
      try { await assertActiveOrganizationMember(member.id, member.organizationId); }
      catch { socket.disconnect(true); }
    }
  }, 30000);
  membershipAudit.unref?.();
}
