import { io } from "socket.io-client";

const SOCKET_URL = "http://localhost:5000";

let chatSocket = null;

export const connectChatSocket = (token) => {
  if (!token) {
    throw new Error("Authentication token is required for chat");
  }

  if (chatSocket?.connected) {
    return chatSocket;
  }

  if (chatSocket) {
    chatSocket.auth = { token };
    chatSocket.connect();
    return chatSocket;
  }

  chatSocket = io(SOCKET_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });

  return chatSocket;
};

export const getChatSocket = () => chatSocket;

export const disconnectChatSocket = () => {
  if (chatSocket) {
    chatSocket.disconnect();
    chatSocket = null;
  }
};
