import express from "express";
import verifyToken from "../middlewares/authMiddleware.js";
import upload from "../middlewares/ticketUploadMiddleware.js";
import {
  addConversationMembers, archiveConversation, createConversation, deleteMessage,
  discoverPublicChannels, getOrganizationChatMembers, joinPublicChannel, leaveConversation, updateConversationPreferences,
  getConversation, getUnreadCounts, listConversations, listMessages,
  listPinnedMessages, markConversationRead, pinMessage, removeConversationMember,
  searchMessages, sendMessage, toggleReaction, updateConversation, updateMessage,
  uploadChatAttachment, listChatNotifications, markChatNotificationRead, markAllChatNotificationsRead,
} from "../controllers/chatController.js";

const router = express.Router();
router.use(verifyToken);

router.get("/v1/chat/notifications", listChatNotifications);
router.patch("/v1/chat/notifications/read-all", markAllChatNotificationsRead);
router.patch("/v1/chat/notifications/:notificationId/read", markChatNotificationRead);
router.get("/v1/chat/members", getOrganizationChatMembers);
router.get("/v1/chat/channels/discover", discoverPublicChannels);
router.post("/v1/chat/channels/:conversationId/join", joinPublicChannel);
router.get("/v1/chat/conversations", listConversations);
router.post("/v1/chat/conversations", createConversation);
router.get("/v1/chat/conversations/unread", getUnreadCounts);
router.get("/v1/chat/search", searchMessages);
router.get("/v1/chat/conversations/:conversationId", getConversation);
router.patch("/v1/chat/conversations/:conversationId", updateConversation);
router.delete("/v1/chat/conversations/:conversationId", archiveConversation);
router.post("/v1/chat/conversations/:conversationId/leave", leaveConversation);
router.patch("/v1/chat/conversations/:conversationId/preferences", updateConversationPreferences);
router.post("/v1/chat/conversations/:conversationId/members", addConversationMembers);
router.delete("/v1/chat/conversations/:conversationId/members/:memberId", removeConversationMember);
router.get("/v1/chat/conversations/:conversationId/messages", listMessages);
router.post("/v1/chat/conversations/:conversationId/messages", sendMessage);
router.post("/v1/chat/conversations/:conversationId/read", markConversationRead);
router.post("/v1/chat/conversations/:conversationId/attachments", upload.single("file"), uploadChatAttachment);
router.get("/v1/chat/conversations/:conversationId/pins", listPinnedMessages);
router.post("/v1/chat/messages/:messageId/reactions", toggleReaction);
router.patch("/v1/chat/messages/:messageId", updateMessage);
router.delete("/v1/chat/messages/:messageId", deleteMessage);
router.post("/v1/chat/messages/:messageId/pin", pinMessage);

export default router;
