import mongoose from "mongoose";

const { Schema, model } = mongoose;

const conversationMemberSchema = new Schema({
  memberId: { type: String, required: true },
  role: { type: String, enum: ["OWNER", "ADMIN", "MEMBER"], default: "MEMBER" },
  joinedAt: { type: Date, default: Date.now },
  lastReadAt: { type: Date, default: null },
  lastReadMessageId: { type: Schema.Types.ObjectId, default: null },
  mutedUntil: { type: Date, default: null },
}, { _id: false });

const conversationSchema = new Schema({
  organizationId: { type: String, required: true, index: true },
  type: { type: String, enum: ["DIRECT", "GROUP", "CHANNEL"], required: true },
  name: { type: String, trim: true, maxlength: 100, default: null },
  description: { type: String, trim: true, maxlength: 500, default: "" },
  isPrivate: { type: Boolean, default: false },
  createdBy: { type: String, required: true },
  members: { type: [conversationMemberSchema], default: [] },
  directKey: { type: String, default: null },
  lastMessageAt: { type: Date, default: Date.now },
  lastMessagePreview: { type: String, default: "" },
  archivedAt: { type: Date, default: null },
}, { timestamps: true });

conversationSchema.index({ organizationId:  1, "members.memberId": 1, lastMessageAt: -1 });
conversationSchema.index({ organizationId: 1, directKey: 1 }, { unique: true, partialFilterExpression: { directKey: { $type: "string" } } });

const attachmentSchema = new Schema({
  url: { type: String, required: true },
  publicId: { type: String, default: null },
  name: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
}, { _id: true });

const reactionSchema = new Schema({
  emoji: { type: String, required: true },
  memberIds: { type: [String], default: [] },
}, { _id: false });

const messageSchema = new Schema({
  organizationId: { type: String, required: true, index: true },
  conversationId: { type: Schema.Types.ObjectId, ref: "ChatConversation", required: true, index: true },
  senderId: { type: String, required: true },
  content: { type: String, maxlength: 10000, default: "" },
  messageType: { type: String, enum: ["TEXT", "FILE", "SYSTEM"], default: "TEXT" },
  clientMessageId: { type: String, default: null },
  attachments: { type: [attachmentSchema], default: [] },
  reactions: { type: [reactionSchema], default: [] },
  replyTo: { type: Schema.Types.ObjectId, ref: "ChatMessage", default: null },
  threadRootId: { type: Schema.Types.ObjectId, ref: "ChatMessage", default: null },
  editedAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null },
  deletedForEveryone: { type: Boolean, default: false },
  pinnedAt: { type: Date, default: null },
}, { timestamps: true });

messageSchema.index({ conversationId: 1, createdAt: -1, _id: -1 });
messageSchema.index({ conversationId: 1, senderId: 1, clientMessageId: 1 }, { unique: true, partialFilterExpression: { clientMessageId: { $type: "string" } } });
messageSchema.index({ organizationId: 1, content: "text" });

const notificationSchema = new Schema({
  organizationId: { type: String, required: true, index: true },
  recipientMemberId: { type: String, required: true, index: true },
  senderId: { type: String, required: true },
  conversationId: { type: Schema.Types.ObjectId, ref: "ChatConversation", required: true },
  messageId: { type: Schema.Types.ObjectId, ref: "ChatMessage", required: true },
  preview: { type: String, maxlength: 180, default: "" },
  readAt: { type: Date, default: null },
}, { timestamps: true });
notificationSchema.index({ recipientMemberId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ recipientMemberId: 1, messageId: 1 }, { unique: true });

export const ChatConversation = mongoose.models.ChatConversation || model("ChatConversation", conversationSchema);
export const ChatMessage = mongoose.models.ChatMessage || model("ChatMessage", messageSchema);
export const ChatNotification = mongoose.models.ChatNotification || model("ChatNotification", notificationSchema);
