import { api } from "./api";
import APIPATHS from "../utils/APIPATHS";

const path = (key, params = {}) =>
  Object.entries(params).reduce(
    (url, [name, value]) => url.replace(`:${name}`, encodeURIComponent(value)),
    APIPATHS[key],
  );

const withQuery = (url, params = {}) => {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  });

  const queryString = query.toString();
  return queryString ? `${url}?${queryString}` : url;
};

export const chatApi = {
  // Members
  getMembers: (q = "") => api.get(withQuery(APIPATHS.getChatMembers, { q })),

  // Conversations
  getConversations: () => api.get(APIPATHS.getConversations),

  createConversation: (data) => api.post(APIPATHS.createConversation, data),

  getConversation: (conversationId) =>
    api.get(path("getConversation", { conversationId })),

  updateConversation: (conversationId, data) =>
    api.patch(path("updateConversation", { conversationId }), data),

  archiveConversation: (conversationId) =>
    api.delete(path("archiveConversation", { conversationId })),

  leaveConversation: (conversationId) =>
    api.post(path("leaveConversation", { conversationId }), {}),

  updatePreferences: (conversationId, data) =>
    api.patch(path("updateConversationPreferences", { conversationId }), data),

  getUnreadCounts: () => api.get(APIPATHS.getUnreadCounts),

  // Conversation members
  addMembers: (conversationId, memberIds) =>
    api.post(path("addConversationMembers", { conversationId }), { memberIds }),

  removeMember: (conversationId, memberId) =>
    api.delete(path("removeConversationMember", { conversationId, memberId })),

  // Messages
  getMessages: (conversationId, params = {}) =>
    api.get(withQuery(path("getMessages", { conversationId }), params)),

  sendMessage: (conversationId, data) =>
    api.post(path("sendMessage", { conversationId }), data),

  updateMessage: (messageId, content) =>
    api.patch(path("updateMessage", { messageId }), { content }),

  deleteMessage: (messageId) =>
    api.delete(path("deleteMessage", { messageId })),

  markConversationRead: (conversationId, messageId) =>
    api.post(
      path("markConversationRead", { conversationId }),
      messageId ? { messageId } : {},
    ),

  // Reactions and pins
  toggleReaction: (messageId, emoji) =>
    api.post(path("toggleMessageReaction", { messageId }), { emoji }),

  pinMessage: (messageId) => api.post(path("pinMessage", { messageId }), {}),

  getPinnedMessages: (conversationId) =>
    api.get(path("getPinnedMessages", { conversationId })),

  // Attachments
  uploadAttachment: (conversationId, file) => {
    const formData = new FormData();
    formData.append("file", file);

    return api.post(path("uploadChatAttachment", { conversationId }), formData);
  },

  // Search
  searchMessages: (q) => api.get(withQuery(APIPATHS.searchChatMessages, { q })),

  // Channels
  discoverChannels: () => api.get(APIPATHS.discoverChatChannels),

  joinChannel: (conversationId) =>
    api.post(path("joinChatChannel", { conversationId }), {}),

  // Notifications
  getNotifications: (params = {}) =>
    api.get(withQuery(APIPATHS.getChatNotifications, params)),

  markNotificationRead: (notificationId) =>
    api.patch(path("markChatNotificationRead", { notificationId }), {}),

  markAllNotificationsRead: () =>
    api.patch(APIPATHS.markAllChatNotificationsRead, {}),
};
