import express from "express";
import verifyToken from "../middlewares/authMiddleware.js";
import upload from "../middlewares/ticketUploadMiddleware.js";
import APIPATHS from "../utils/APIPATHS.js";

import {
  addConversationMembers,
  archiveConversation,
  createConversation,
  deleteMessage,
  discoverPublicChannels,
  getOrganizationChatMembers,
  joinPublicChannel,
  leaveConversation,
  updateConversationPreferences,
  getConversation,
  getUnreadCounts,
  listConversations,
  listMessages,
  listPinnedMessages,
  markConversationRead,
  pinMessage,
  removeConversationMember,
  searchMessages,
  sendMessage,
  toggleReaction,
  updateConversation,
  updateMessage,
  uploadChatAttachment,
  listChatNotifications,
  markChatNotificationRead,
  markAllChatNotificationsRead,
} from "../controllers/chatController.js";

const router = express.Router();

router.use(verifyToken);

router.get(APIPATHS.getChatNotifications, listChatNotifications);
router.patch(
  APIPATHS.markAllChatNotificationsRead,
  markAllChatNotificationsRead,
);
router.patch(APIPATHS.markChatNotificationRead, markChatNotificationRead);

router.get(APIPATHS.getChatMembers, getOrganizationChatMembers);

router.get(APIPATHS.discoverPublicChannels, discoverPublicChannels);
router.post(APIPATHS.joinPublicChannel, joinPublicChannel);

router.get(APIPATHS.getConversations, listConversations);
router.post(APIPATHS.createConversation, createConversation);
router.get(APIPATHS.getUnreadChatCounts, getUnreadCounts);
router.get(APIPATHS.searchChatMessages, searchMessages);

router.get(APIPATHS.getConversation, getConversation);
router.patch(APIPATHS.updateConversation, updateConversation);
router.delete(APIPATHS.archiveConversation, archiveConversation);

router.post(APIPATHS.leaveConversation, leaveConversation);
router.patch(
  APIPATHS.updateConversationPreferences,
  updateConversationPreferences,
);

router.post(APIPATHS.addConversationMembers, addConversationMembers);
router.delete(APIPATHS.removeConversationMember, removeConversationMember);

router.get(APIPATHS.getMessages, listMessages);
router.post(APIPATHS.sendMessage, sendMessage);

router.post(APIPATHS.markConversationRead, markConversationRead);

router.post(
  APIPATHS.uploadChatAttachment,
  upload.single("file"),
  uploadChatAttachment,
);

router.get(APIPATHS.getPinnedMessages, listPinnedMessages);

router.post(APIPATHS.toggleMessageReaction, toggleReaction);
router.patch(APIPATHS.updateMessage, updateMessage);
router.delete(APIPATHS.deleteMessage, deleteMessage);
router.post(APIPATHS.pinMessage, pinMessage);

export default router;
