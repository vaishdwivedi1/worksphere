export const getMessageId = (message) => String(message?._id || message?.id || "");

export const getConversationId = (conversation) =>
  String(conversation?._id || conversation?.id || "");

export const normalizeMessage = (message) => {
  if (!message) return message;

  const rawSenderId = message.senderId;

  return {
    ...message,
    _id: message._id || message.id,
    senderId:
      (typeof rawSenderId === "object"
        ? rawSenderId?.memberId || rawSenderId?._id || rawSenderId?.id
        : rawSenderId) ||
      message.sender?.memberId ||
      message.sender?._id ||
      message.sender?.id,
  };
};

export const upsertMessage = (previous, incoming) => {
  const message = normalizeMessage(incoming);
  if (!message) return previous;

  const messageId = getMessageId(message);

  const existingIndex = previous.findIndex(
    (item) =>
      getMessageId(item) === messageId ||
      (message.clientMessageId &&
        item.clientMessageId === message.clientMessageId),
  );

  if (existingIndex === -1) return [...previous, message];

  const updated = [...previous];
  updated[existingIndex] = {
    ...updated[existingIndex],
    ...message,
  };

  return updated;
};

export const updateMessageInList = (previous, messageId, updater) =>
  previous.map((item) =>
    getMessageId(item) === String(messageId) ? updater(item) : item,
  );

export const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

export const COLORS = [
  "bg-violet-600",
  "bg-orange-500",
  "bg-pink-500",
  "bg-blue-600",
  "bg-emerald-600",
  "bg-cyan-600",
];

export const colorFor = (value = "") => {
  let hash = 0;

  for (let i = 0; i < value.length; i++) {
    hash = value.charCodeAt(i) + ((hash << 5) - hash);
  }

  return COLORS[Math.abs(hash) % COLORS.length];
};

export const formatTime = (date) => {
  if (!date) return "";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";

  return parsed.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const getConversationMemberId = (member) => {
  if (!member) return null;

  if (typeof member === "object") {
    return member.memberId || member._id || member.id || null;
  }

  return member;
};


 export const getToken = () => localStorage.getItem("authToken");

export const getStoredUser = () => {
  try {
    return JSON.parse(
      localStorage.getItem("user") || localStorage.getItem("userData") || "{}",
    );
  } catch {
    return {};
  }
};

export const getJwtPayload = () => {
  try {
    const token = getToken();
    if (!token) return {};

    const payload = token.split(".")[1];
    if (!payload) return {};

    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");

    return JSON.parse(atob(padded));
  } catch {
    return {};
  }
};

export const getKnownMemberId = (user, jwt) =>
  user?.memberId ||
  user?.organizationMemberId ||
  user?.organization_member_id ||
  jwt?.memberId ||
  jwt?.organizationMemberId ||
  jwt?.organization_member_id ||
  null;
