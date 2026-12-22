import {
  AtSign,
  Bold,
  Check,
  ChevronDown,
  ChevronRight,
  Edit2,
  Hash,
  Headphones,
  Info,
  Italic,
  List,
  Loader2,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Phone,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { api, API_BASE_URL } from "../services/api";
import APIPATHS from "../utils/APIPATHS";
import {
  colorFor,
  formatTime,
  getConversationId,
  getConversationMemberId,
  getJwtPayload,
  getKnownMemberId,
  getMessageId,
  getStoredUser,
  getToken,
  initials,
  normalizeMessage,
  updateMessageInList,
  upsertMessage,
} from "../utils/common";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const Avatar = ({ person, size = "md", showStatus = false }) => {
  const sizes = {
    sm: "h-7 w-7 text-[10px]",
    md: "h-9 w-9 text-xs",
    lg: "h-10 w-10 text-sm",
  };

  return (
    <div className="relative shrink-0">
      {person?.profilePicture ? (
        <img
          src={person.profilePicture}
          alt={person.name || "Profile"}
          className={`${sizes[size]} rounded-lg object-cover`}
        />
      ) : (
        <div
          className={`${sizes[size]} ${
            person?.color || colorFor(person?.name || "")
          } rounded-lg flex items-center justify-center text-white font-semibold`}
        >
          {person?.avatar || initials(person?.name)}
        </div>
      )}

      {showStatus && (
        <span
          className={`absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-white ${
            person?.online ? "bg-emerald-500" : "bg-gray-400"
          }`}
        />
      )}
    </div>
  );
};

const MessagingPage = () => {
  const storedUser = useMemo(() => getStoredUser(), []);
  const jwtPayload = useMemo(() => getJwtPayload(), []);

  const [members, setMembers] = useState([]);
  const [currentMemberId, setCurrentMemberId] = useState(() =>
    getKnownMemberId(storedUser, jwtPayload),
  );

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [onlineMembers, setOnlineMembers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const [showChannels, setShowChannels] = useState(true);
  const [showPeople, setShowPeople] = useState(true);
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const [showThread, setShowThread] = useState(false);
  const [threadMessage, setThreadMessage] = useState(null);
  const [threadReplies, setThreadReplies] = useState([]);
  const [threadText, setThreadText] = useState("");
  const [threadLoading, setThreadLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const [showEmoji, setShowEmoji] = useState(null);
  const [showNewChannel, setShowNewChannel] = useState(false);

  // Pinned conversations.
  const [pinnedChats, setPinnedChats] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("worksphere:pinnedChats") || "[]");
    } catch {
      return [];
    }
  });

  // Pinned messages.
  const [pinnedMessages, setPinnedMessages] = useState([]);
  const [pinnedMessagesLoading, setPinnedMessagesLoading] = useState(false);
  const [pinningMessageId, setPinningMessageId] = useState(null);
  const [showPinnedMessages, setShowPinnedMessages] = useState(false);

  // Add members to a channel.
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [addingMembers, setAddingMembers] = useState(false);

  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelDescription, setNewChannelDescription] = useState("");

  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [uploadingAttachments, setUploadingAttachments] = useState(false);

  const [showComposerEmoji, setShowComposerEmoji] = useState(false);
  const [showMentionSuggestions, setShowMentionSuggestions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");

  const [selectedMentions, setSelectedMentions] = useState([]);

  const fileInputRef = useRef(null);

  const socketRef = useRef(null);
  const inputRef = useRef(null);
  const messageEndRef = useRef(null);
  const activeConversationRef = useRef(null);
  const currentMemberIdRef = useRef(currentMemberId);
  const typingTimeoutRef = useRef(null);
  const typingConversationRef = useRef(null);
  const threadMessageRef = useRef(null);
  const messagesRequestRef = useRef(0);

  useEffect(() => {
    currentMemberIdRef.current = currentMemberId;
  }, [currentMemberId]);

  useEffect(() => {
    activeConversationRef.current = activeConversation;
  }, [activeConversation]);

  useEffect(() => {
    threadMessageRef.current = threadMessage;
  }, [threadMessage]);

  // Persist pinned conversations in this browser.
  useEffect(() => {
    localStorage.setItem("worksphere:pinnedChats", JSON.stringify(pinnedChats));
  }, [pinnedChats]);

  const currentUser = useMemo(
    () => ({
      id: currentMemberId,
      memberId: currentMemberId,
      name: storedUser.name || storedUser.fullName || storedUser.email || "You",
      avatar: initials(
        storedUser.name || storedUser.fullName || storedUser.email || "You",
      ),
      profilePicture:
        storedUser.profilePicture || storedUser.profile_picture || null,
      color: "bg-violet-600",
      online: true,
    }),
    [storedUser, currentMemberId],
  );

  const getMember = useCallback(
    (memberId) => {
      if (currentMemberId && String(memberId) === String(currentMemberId)) {
        return currentUser;
      }

      const member = members.find(
        (item) => String(item.memberId) === String(memberId),
      );

      if (!member) {
        return {
          memberId,
          name: "Unknown member",
          avatar: "?",
          color: "bg-gray-500",
          online: onlineMembers.includes(String(memberId)),
        };
      }

      return {
        ...member,
        avatar: initials(member.name),
        color: colorFor(member.name),
        online: onlineMembers.includes(String(member.memberId)),
      };
    },
    [members, currentUser, currentMemberId, onlineMembers],
  );

  const getConversationName = useCallback(
    (conversation) => {
      if (!conversation) return "";

      if (conversation.type === "CHANNEL" || conversation.type === "GROUP") {
        return conversation.name || "Unnamed conversation";
      }

      const otherMember = conversation.members?.find(
        (item) =>
          String(getConversationMemberId(item)) !==
          String(currentMemberIdRef.current),
      );

      return otherMember
        ? getMember(getConversationMemberId(otherMember)).name
        : "Direct message";
    },
    [getMember],
  );

  const isChannel = activeConversation?.type === "CHANNEL";

  const channels = useMemo(
    () => conversations.filter((item) => item.type === "CHANNEL"),
    [conversations],
  );

  const directMessages = useMemo(
    () =>
      conversations.filter(
        (item) => item.type === "DIRECT" || item.type === "GROUP",
      ),
    [conversations],
  );

  const filteredChannels = channels.filter((conversation) =>
    getConversationName(conversation)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const filteredPeople = members.filter((person) =>
    person.name?.toLowerCase().includes(search.toLowerCase()),
  );

  const getConversationUnread = (conversationId) =>
    unreadCounts[String(conversationId)] || 0;

  const isPinned = (conversationId) =>
    pinnedChats.includes(String(conversationId));

  const togglePinnedChat = (conversationId) => {
    const id = String(conversationId);

    setPinnedChats((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const sortPinnedFirst = (list) =>
    [...list].sort((a, b) => {
      const aPinned = isPinned(getConversationId(a));
      const bPinned = isPinned(getConversationId(b));

      return Number(bPinned) - Number(aPinned);
    });

  const pinnedConversations = sortPinnedFirst(
    conversations.filter((conversation) =>
      isPinned(getConversationId(conversation)),
    ),
  );

  const deriveCurrentMemberId = useCallback(
    (conversationList, memberList) => {
      const knownId = getKnownMemberId(storedUser, jwtPayload);

      if (knownId) return String(knownId);

      const otherIds = new Set(
        memberList
          .map((member) => member.memberId)
          .filter(Boolean)
          .map(String),
      );

      const conversationMemberIds = [
        ...new Set(
          conversationList.flatMap((conversation) =>
            (conversation.members || [])
              .map(getConversationMemberId)
              .filter(Boolean)
              .map(String),
          ),
        ),
      ];

      return conversationMemberIds.find((id) => !otherIds.has(id)) || null;
    },
    [storedUser, jwtPayload],
  );

  const loadMembers = useCallback(async () => {
    const response = await api.get(APIPATHS.getChatMembers);
    const data = response.data || response;
    const list = Array.isArray(data) ? data : [];

    setMembers(list);
    return list;
  }, []);

  const loadConversations = useCallback(async () => {
    const response = await api.get(APIPATHS.getConversations);
    const data = response.data || response;
    const list = Array.isArray(data) ? data : [];

    setConversations(list);
    return list;
  }, []);

  const loadUnreadCounts = useCallback(async () => {
    try {
      const response = await api.get(APIPATHS.getUnreadCounts);
      const data = response.data || response;
      const counts = {};

      (Array.isArray(data) ? data : []).forEach((item) => {
        counts[String(item.conversationId)] = item.unreadCount || 0;
      });

      setUnreadCounts(counts);
    } catch (err) {
      console.error(
        "Unable to load unread counts:",
        error?.data?.message ||
          error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    }
  }, []);

  const loadMessages = useCallback(async (conversationId) => {
    if (!conversationId) return;

    const requestId = ++messagesRequestRef.current;

    setMessagesLoading(true);
    setError("");

    try {
      const response = await api.get(
        `${APIPATHS.getMessages.replace(
          ":conversationId",
          encodeURIComponent(String(conversationId)),
        )}?limit=50`,
      );

      if (requestId !== messagesRequestRef.current) return;

      const data = response.data || response;
      const list = Array.isArray(data?.messages)
        ? data.messages.map(normalizeMessage)
        : [];

      setMessages(list);
    } catch (err) {
      if (requestId === messagesRequestRef.current) {
        setError(
          error?.response?.data?.message ||
            error?.message ||
            "Something went wrong",
        );
        setMessages([]);
      }
    } finally {
      if (requestId === messagesRequestRef.current) {
        setMessagesLoading(false);
      }
    }
  }, []);

  // Load pinned messages for the selected conversation.
  const loadPinnedMessages = useCallback(async (conversationId) => {
    if (!conversationId) {
      setPinnedMessages([]);
      return;
    }

    setPinnedMessagesLoading(true);

    try {
      const url = APIPATHS.getPinnedMessages.replace(
        ":conversationId",
        encodeURIComponent(String(conversationId)),
      );

      const response = await api.get(url);
      const data = response.data || response;

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.messages)
          ? data.messages
          : [];

      setPinnedMessages(list.map(normalizeMessage).filter(Boolean));
    } catch (err) {
      console.error(
        "Unable to load pinned messages:",
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
      setPinnedMessages([]);
    } finally {
      setPinnedMessagesLoading(false);
    }
  }, []);

  // Check whether a message is pinned in the active conversation.
  const isMessagePinned = useCallback(
    (messageId) =>
      pinnedMessages.some(
        (message) => String(getMessageId(message)) === String(messageId),
      ),
    [pinnedMessages],
  );

  // Pin or unpin a message.
  // The backend endpoint toggles the pin state.
  const togglePinMessage = async (message) => {
    const messageId = getMessageId(message);
    const conversationId = getConversationId(activeConversation);

    if (!messageId || !conversationId || pinningMessageId) return;

    setPinningMessageId(String(messageId));
    setError("");

    try {
      const url = APIPATHS.pinMessage.replace(
        ":messageId",
        encodeURIComponent(String(messageId)),
      );

      const response = await api.post(url, {});
      const data = response.data || response;

      const updatedMessage = normalizeMessage(data?.message || data);

      if (updatedMessage) {
        const updatedId = getMessageId(updatedMessage);

        const updater = (item) => ({
          ...item,
          ...updatedMessage,
        });

        setMessages((previous) =>
          updateMessageInList(previous, updatedId, updater),
        );

        setThreadReplies((previous) =>
          updateMessageInList(previous, updatedId, updater),
        );

        setThreadMessage((previous) =>
          previous && getMessageId(previous) === String(updatedId)
            ? updater(previous)
            : previous,
        );
      }

      await loadPinnedMessages(conversationId);
    } catch (err) {
      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    } finally {
      setPinningMessageId(null);
    }
  };

  const markRead = useCallback(async (conversationId, messageId) => {
    if (!conversationId) return;

    try {
      const url = APIPATHS.markConversationRead.replace(
        ":conversationId",
        encodeURIComponent(String(conversationId)),
      );

      await api.post(url, {
        ...(messageId ? { messageId } : {}),
      });

      setUnreadCounts((previous) => ({
        ...previous,
        [String(conversationId)]: 0,
      }));
    } catch (err) {
      console.error(
        "Unable to mark conversation read:",
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    }
  }, []);

  // Initial data loading.
  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      setLoading(true);
      setError("");

      try {
        const [memberList, conversationList] = await Promise.all([
          loadMembers(),
          loadConversations(),
        ]);

        if (cancelled) return;

        const ownId = deriveCurrentMemberId(conversationList, memberList);

        if (ownId) {
          currentMemberIdRef.current = ownId;
          setCurrentMemberId(ownId);
        } else {
          console.warn(
            "Could not derive organization member ID. Check the JWT memberId claim or conversation membership data.",
          );
        }

        if (conversationList.length) {
          const firstConversation = [...conversationList].sort(
            (a, b) =>
              Number(pinnedChats.includes(getConversationId(b))) -
              Number(pinnedChats.includes(getConversationId(a))),
          )[0];

          setActiveConversation(firstConversation);
        }
      } catch (err) {
        if (!cancelled)
          setError(
            error?.response?.data?.message ||
              error?.message ||
              "Something went wrong",
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [loadMembers, loadConversations, deriveCurrentMemberId, pinnedChats]);

  useEffect(() => {
    loadUnreadCounts();
  }, [loadUnreadCounts]);

  // Socket connection and listeners.
  useEffect(() => {
    const token = getToken();

    if (!token) {
      setError("Authentication token not found. Please log in again.");
      return;
    }

    const socket = io(API_BASE_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("presence:get", (response) => {
        if (response?.success) {
          setOnlineMembers((response.onlineMemberIds || []).map(String));
        }
      });

      const activeId = getConversationId(activeConversationRef.current);

      if (activeId) {
        socket.emit(
          "conversation:join",
          { conversationId: activeId },
          (response) => {
            if (!response?.success) {
              setError(response?.message || "Unable to join conversation");
            }
          },
        );
      }
    });

    socket.on("connect_error", (err) => {
      console.error("Chat socket connection error:", err.message);
    });

    socket.on("presence:update", (payload) => {
      if (!payload?.memberId) return;

      setOnlineMembers((previous) => {
        const memberId = String(payload.memberId);

        if (payload.status === "online") {
          return previous.includes(memberId)
            ? previous
            : [...previous, memberId];
        }

        return previous.filter((id) => id !== memberId);
      });
    });

    socket.on("message:new", (payload) => {
      const conversationId = String(payload?.conversationId || "");
      const message = normalizeMessage(payload?.message);

      if (!conversationId || !message) return;

      const activeId = getConversationId(activeConversationRef.current);
      const isActive = activeId === conversationId;
      const rootId = message.threadRootId ? String(message.threadRootId) : null;

      if (isActive) {
        if (rootId) {
          const openThread = threadMessageRef.current;
          const openRootId = openThread
            ? String(openThread.threadRootId || getMessageId(openThread))
            : null;

          if (openRootId === rootId) {
            setThreadReplies((previous) => upsertMessage(previous, message));
          }
        } else {
          setMessages((previous) => upsertMessage(previous, message));
        }

        markRead(conversationId, getMessageId(message));
      } else if (!rootId) {
        setUnreadCounts((previous) => ({
          ...previous,
          [conversationId]: (previous[conversationId] || 0) + 1,
        }));
      }

      setConversations((previous) =>
        previous.map((conversation) =>
          getConversationId(conversation) === conversationId
            ? {
                ...conversation,
                lastMessageAt: message.createdAt,
                lastMessagePreview: message.content,
              }
            : conversation,
        ),
      );
    });

    socket.on("message:updated", (payload) => {
      const message = normalizeMessage(payload?.message);
      if (!message) return;

      const messageId = getMessageId(message);

      setMessages((previous) =>
        updateMessageInList(previous, messageId, (item) => ({
          ...item,
          ...message,
        })),
      );

      setThreadReplies((previous) =>
        updateMessageInList(previous, messageId, (item) => ({
          ...item,
          ...message,
        })),
      );

      setThreadMessage((previous) =>
        previous && getMessageId(previous) === messageId
          ? { ...previous, ...message }
          : previous,
      );
    });

    // Keep pinned messages synchronized across connected clients.
    socket.on("message:pinned", (payload) => {
      const conversationId = String(payload?.conversationId || "");
      const activeId = getConversationId(activeConversationRef.current);

      if (!conversationId || conversationId !== activeId) return;

      const message = normalizeMessage(payload?.message);

      if (message) {
        const messageId = getMessageId(message);

        const updater = (item) => ({
          ...item,
          ...message,
        });

        setMessages((previous) =>
          updateMessageInList(previous, messageId, updater),
        );

        setThreadReplies((previous) =>
          updateMessageInList(previous, messageId, updater),
        );

        setThreadMessage((previous) =>
          previous && getMessageId(previous) === String(messageId)
            ? updater(previous)
            : previous,
        );
      }

      loadPinnedMessages(conversationId);
    });

    socket.on("message:deleted", (payload) => {
      const message = normalizeMessage(payload?.message);
      const messageId =
        getMessageId(message) || String(payload?.messageId || "");

      if (!messageId) return;

      const deletedMessage = message || {
        _id: messageId,
        content: "This message was deleted",
        deletedAt: new Date().toISOString(),
      };

      const updater = (item) => ({
        ...item,
        ...deletedMessage,
      });

      setMessages((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadReplies((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadMessage((previous) =>
        previous && getMessageId(previous) === messageId
          ? updater(previous)
          : previous,
      );

      loadPinnedMessages(getConversationId(activeConversationRef.current));
    });

    socket.on("message:reaction", (payload) => {
      const messageId = String(payload?.messageId || "");
      if (!messageId) return;

      const updater = (item) => ({
        ...item,
        reactions: payload.reactions || [],
      });

      setMessages((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadReplies((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadMessage((previous) =>
        previous && getMessageId(previous) === messageId
          ? updater(previous)
          : previous,
      );
    });

    socket.on("typing:update", (payload) => {
      if (
        String(payload?.conversationId) !==
        getConversationId(activeConversationRef.current)
      ) {
        return;
      }

      setTypingUsers((previous) => {
        const filtered = previous.filter(
          (item) => String(item.memberId) !== String(payload.memberId),
        );

        return payload.isTyping ? [...filtered, payload] : filtered;
      });
    });

    socket.on("notification:new", () => {
      loadUnreadCounts();
    });

    socket.on("conversation:member_removed", () => {
      loadConversations();
    });

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      socket.removeAllListeners();
      socket.disconnect();

      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [loadUnreadCounts, markRead, loadConversations, loadPinnedMessages]);

  // Join selected conversation and load messages and pinned messages.
  useEffect(() => {
    const conversationId = getConversationId(activeConversation);

    if (!conversationId) {
      setPinnedMessages([]);
      setShowPinnedMessages(false);
      return;
    }

    activeConversationRef.current = activeConversation;

    setMessages([]);
    setPinnedMessages([]);
    setShowPinnedMessages(false);
    setTypingUsers([]);
    setShowThread(false);
    setThreadMessage(null);
    setThreadReplies([]);
    setThreadText("");
    setEditingId(null);

    const socket = socketRef.current;

    if (socket?.connected) {
      socket.emit("conversation:join", { conversationId }, (response) => {
        if (!response?.success) {
          setError(response?.message || "Unable to join conversation");
        }
      });
    }

    loadMessages(conversationId);
    loadPinnedMessages(conversationId);

    return () => {
      socket?.emit("conversation:leave", { conversationId });

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      if (socket?.connected) {
        socket.emit("typing:stop", { conversationId });
      }
    };
  }, [getConversationId(activeConversation), loadMessages, loadPinnedMessages]);

  useEffect(() => {
    const conversationId = getConversationId(activeConversation);
    if (!conversationId || !messages.length) return;

    const lastMessage = messages[messages.length - 1];

    markRead(conversationId, lastMessage?._id || lastMessage?.id);
  }, [getConversationId(activeConversation), messages.length, markRead]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  const selectConversation = (conversation) => {
    if (!conversation) return;

    setActiveConversation(conversation);
    activeConversationRef.current = conversation;
    setShowMobileSidebar(false);
    setShowThread(false);
    setThreadMessage(null);
    setThreadReplies([]);
    setThreadText("");
    setError("");
  };

  const selectPerson = async (person) => {
    try {
      setError("");

      const response = await api.post(APIPATHS.createConversation, {
        type: "DIRECT",
        memberIds: [person.memberId],
      });

      const conversation = response.data || response;

      setConversations((previous) => {
        const exists = previous.some(
          (item) => getConversationId(item) === getConversationId(conversation),
        );

        return exists
          ? previous.map((item) =>
              getConversationId(item) === getConversationId(conversation)
                ? conversation
                : item,
            )
          : [conversation, ...previous];
      });

      selectConversation(conversation);
    } catch (err) {
      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    }
  };

  const createChannel = async (event) => {
    event.preventDefault();

    if (!newChannelName.trim()) return;

    try {
      setError("");

      const response = await api.post(APIPATHS.createConversation, {
        type: "CHANNEL",
        name: newChannelName.trim().toLowerCase().replace(/\s+/g, "-"),
        description: newChannelDescription.trim(),
        isPrivate: false,
      });

      const conversation = response.data || response;

      setConversations((previous) => [
        conversation,
        ...previous.filter(
          (item) => getConversationId(item) !== getConversationId(conversation),
        ),
      ]);

      selectConversation(conversation);
      setNewChannelName("");
      setNewChannelDescription("");
      setShowNewChannel(false);
    } catch (err) {
      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    }
  };

  const sendMessage = async () => {
    const content = messageText.trim();
    const conversationId = getConversationId(activeConversation);

    if (!content || !conversationId || sending) return;

    const socket = socketRef.current;

    setSending(true);
    setError("");

    const clientMessageId =
      globalThis.crypto?.randomUUID?.() ||
      `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    if (!socket?.connected) {
      try {
        const url = APIPATHS.sendMessage.replace(
          ":conversationId",
          encodeURIComponent(String(conversationId)),
        );

        const response = await api.post(url, {
          content,
          clientMessageId,
        });

        const savedMessage = normalizeMessage(response.data || response);

        if (savedMessage) {
          setMessages((previous) => upsertMessage(previous, savedMessage));
        }

        setMessageText("");
        inputRef.current?.focus();
      } catch (err) {
        setError(
          error?.response?.data?.message ||
            error?.message ||
            "Something went wrong",
        );
      } finally {
        setSending(false);
      }

      return;
    }

    socket.emit(
      "message:send",
      {
        conversationId,
        content,
        clientMessageId,
      },
      (response) => {
        setSending(false);

        if (!response?.success) {
          setError(response?.message || "Unable to send message");
          return;
        }

        const savedMessage = normalizeMessage(response.data);

        if (savedMessage) {
          setMessages((previous) =>
            upsertMessage(previous, {
              ...savedMessage,
              clientMessageId: savedMessage.clientMessageId || clientMessageId,
            }),
          );
        }

        setMessageText("");
        inputRef.current?.focus();
      },
    );
  };

  const handleTyping = (value) => {
    setMessageText(value);

    const socket = socketRef.current;
    const conversationId = getConversationId(activeConversation);

    if (!socket?.connected || !conversationId) return;

    typingConversationRef.current = conversationId;

    socket.emit("typing:start", { conversationId });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing:stop", { conversationId });
      typingTimeoutRef.current = null;
    }, 1200);
  };

  const addReaction = async (messageId, emoji) => {
    try {
      setShowEmoji(null);

      const url = APIPATHS.toggleMessageReaction.replace(
        ":messageId",
        encodeURIComponent(String(messageId)),
      );

      const response = await api.post(url, { emoji });

      const result = response.data || response;
      const reactions = Array.isArray(result)
        ? result
        : result?.reactions || [];

      const updater = (message) => ({
        ...message,
        reactions,
      });

      setMessages((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadReplies((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadMessage((previous) =>
        previous && getMessageId(previous) === String(messageId)
          ? updater(previous)
          : previous,
      );
    } catch (err) {
      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    }
  };

  const saveEdit = async (messageId) => {
    if (!editText.trim()) return;

    try {
      const url = APIPATHS.updateMessage.replace(
        ":messageId",
        encodeURIComponent(String(messageId)),
      );

      const response = await api.patch(url, {
        content: editText.trim(),
      });

      const updatedMessage = normalizeMessage(response.data || response);

      const updater = (message) => ({
        ...message,
        ...updatedMessage,
      });

      setMessages((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadReplies((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadMessage((previous) =>
        previous && getMessageId(previous) === String(messageId)
          ? updater(previous)
          : previous,
      );

      setEditingId(null);
      setEditText("");
    } catch (err) {
      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    }
  };

  const deleteMessage = async (messageId) => {
    if (!window.confirm("Delete this message for everyone?")) return;

    try {
      const url = APIPATHS.deleteMessage.replace(
        ":messageId",
        encodeURIComponent(String(messageId)),
      );

      await api.delete(url);

      const deletedAt = new Date().toISOString();

      const updater = (message) => ({
        ...message,
        content: "This message was deleted",
        deletedAt,
      });

      setMessages((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadReplies((previous) =>
        updateMessageInList(previous, messageId, updater),
      );

      setThreadMessage((previous) =>
        previous && getMessageId(previous) === String(messageId)
          ? updater(previous)
          : previous,
      );

      await loadPinnedMessages(getConversationId(activeConversation));
    } catch (err) {
      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    }
  };

  const openThread = async (message) => {
    const conversationId = getConversationId(activeConversation);

    if (!message || !conversationId) return;

    setThreadMessage(message);
    threadMessageRef.current = message;
    setThreadReplies([]);
    setShowThread(true);
    setThreadLoading(true);
    setThreadText("");

    const rootId = message.threadRootId || getMessageId(message);

    try {
      const url = APIPATHS.getMessages.replace(
        ":conversationId",
        encodeURIComponent(String(conversationId)),
      );

      const response = await api.get(
        `${url}?limit=50&threadRootId=${encodeURIComponent(rootId)}`,
      );

      const data = response.data || response;

      setThreadReplies(
        Array.isArray(data?.messages)
          ? data.messages.map(normalizeMessage)
          : [],
      );
    } catch (err) {
      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    } finally {
      setThreadLoading(false);
    }
  };

  const sendThreadReply = async () => {
    const conversationId = getConversationId(activeConversation);

    if (!threadText.trim() || !threadMessage || !conversationId) {
      return;
    }

    const selectedMessageId = getMessageId(threadMessage);
    const rootId = threadMessage.threadRootId || selectedMessageId;

    try {
      const url = APIPATHS.sendMessage.replace(
        ":conversationId",
        encodeURIComponent(String(conversationId)),
      );

      const response = await api.post(url, {
        content: threadText.trim(),
        replyTo: selectedMessageId,
        threadRootId: rootId,
      });

      const reply = normalizeMessage(response.data || response);

      if (reply) {
        setThreadReplies((previous) => upsertMessage(previous, reply));
      }

      setThreadText("");
    } catch (err) {
      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    }
  };
  const openAddMembers = () => {
    if (!isChannel) return;

    setSelectedMemberIds([]);
    setMemberSearch("");
    setShowAddMembers(true);
  };

  const toggleSelectedMember = (memberId) => {
    const id = String(memberId);

    setSelectedMemberIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const addChannelMembers = async () => {
    const conversationId = getConversationId(activeConversation);

    if (!conversationId || !selectedMemberIds.length || addingMembers) {
      return;
    }

    setAddingMembers(true);
    setError("");

    try {
      const url = APIPATHS.addConversationMembers.replace(
        ":conversationId",
        encodeURIComponent(String(conversationId)),
      );

      const response = await api.post(url, {
        memberIds: selectedMemberIds,
      });

      const result = response.data || response;

      const updatedConversation =
        result?.conversation || (result?.members ? result : null);

      if (updatedConversation) {
        setActiveConversation(updatedConversation);
        activeConversationRef.current = updatedConversation;

        setConversations((previous) =>
          previous.map((item) =>
            getConversationId(item) === conversationId
              ? updatedConversation
              : item,
          ),
        );
      } else {
        await loadConversations();
      }

      setShowAddMembers(false);
      setSelectedMemberIds([]);
      setMemberSearch("");
    } catch (err) {
      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong",
      );
    } finally {
      setAddingMembers(false);
    }
  };

  const existingChannelMemberIds = useMemo(() => {
    return new Set(
      (activeConversation?.members || [])
        .map(getConversationMemberId)
        .filter(Boolean)
        .map(String),
    );
  }, [activeConversation]);

  const availableChannelMembers = members.filter((member) => {
    const id = String(member.memberId);

    if (existingChannelMemberIds.has(id)) return false;

    return (
      member.name?.toLowerCase().includes(memberSearch.toLowerCase()) ||
      member.email?.toLowerCase().includes(memberSearch.toLowerCase())
    );
  });

  const activeName = getConversationName(activeConversation);

  // Scroll to a pinned message in the message list.
  const scrollToMessage = (messageId) => {
    setShowPinnedMessages(false);

    requestAnimationFrame(() => {
      document.getElementById(`message-${messageId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });
  };

  const insertAtCursor = (text) => {
    const textarea = inputRef.current;

    if (!textarea) {
      handleTyping(messageText + text);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const updated = messageText.slice(0, start) + text + messageText.slice(end);

    handleTyping(updated);

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const applyFormatting = (type) => {
    const textarea = inputRef.current;

    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const selectedText = messageText.slice(start, end);

    let prefix = "";
    let suffix = "";

    if (type === "bold") {
      prefix = "**";
      suffix = "**";
    } else if (type === "italic") {
      prefix = "*";
      suffix = "*";
    } else if (type === "bullet") {
      const lineStart = messageText.lastIndexOf("\n", start - 1) + 1;

      const updated =
        messageText.slice(0, lineStart) + "- " + messageText.slice(lineStart);

      handleTyping(updated);

      requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(start + 2, end + 2);
      });

      return;
    }

    const replacement = selectedText
      ? `${prefix}${selectedText}${suffix}`
      : `${prefix}${suffix}`;

    const updated =
      messageText.slice(0, start) + replacement + messageText.slice(end);

    handleTyping(updated);

    requestAnimationFrame(() => {
      textarea.focus();

      if (selectedText) {
        textarea.setSelectionRange(start, start + replacement.length);
      } else {
        textarea.setSelectionRange(
          start + prefix.length,
          start + prefix.length,
        );
      }
    });
  };

  const insertEmoji = (emoji) => {
    insertAtCursor(emoji);
    setShowComposerEmoji(false);
  };

  const handleMentionInput = (value) => {
    handleTyping(value);

    const textarea = inputRef.current;
    const cursor = textarea?.selectionStart ?? value.length;

    const textBeforeCursor = value.slice(0, cursor);
    const match = textBeforeCursor.match(/@([a-zA-Z0-9._-]*)$/);

    if (match) {
      setMentionQuery(match[1].toLowerCase());
      setShowMentionSuggestions(true);
    } else {
      setShowMentionSuggestions(false);
      setMentionQuery("");
    }
  };

  const mentionSuggestions = members
    .filter((member) => {
      const query = mentionQuery.trim();

      if (!query) return true;

      return (
        member.name?.toLowerCase().includes(query) ||
        member.email?.toLowerCase().includes(query)
      );
    })
    .filter((member) => String(member.memberId) !== String(currentMemberId))
    .slice(0, 8);

  const selectMention = (member) => {
    const textarea = inputRef.current;
    const cursor = textarea?.selectionStart ?? messageText.length;

    const beforeCursor = messageText.slice(0, cursor);
    const afterCursor = messageText.slice(cursor);

    const mentionMatch = beforeCursor.match(/@([a-zA-Z0-9._-]*)$/);

    if (!mentionMatch) return;

    const start = beforeCursor.lastIndexOf("@");
    const mentionText = `@${member.name} `;

    const updated = messageText.slice(0, start) + mentionText + afterCursor;

    handleTyping(updated);

    setSelectedMentions((previous) => {
      if (
        previous.some(
          (item) => String(item.memberId) === String(member.memberId),
        )
      ) {
        return previous;
      }

      return [
        ...previous,
        {
          memberId: member.memberId,
        },
      ];
    });

    setShowMentionSuggestions(false);
    setMentionQuery("");

    requestAnimationFrame(() => {
      textarea?.focus();

      const newCursor = start + mentionText.length;
      textarea?.setSelectionRange(newCursor, newCursor);
    });
  };

  const uploadAttachments = async () => {
    if (!pendingAttachments.length) return [];

    const conversationId = getConversationId(activeConversation);

    setUploadingAttachments(true);

    try {
      const uploadedFiles = [];

      for (const file of pendingAttachments) {
        const formData = new FormData();
        formData.append("file", file);

        const response = await POSTMethod(
          APIPaths.uploadChatAttachment.replace(
            ":conversationId",
            conversationId,
          ),
          formData,
          true,
        );

        const attachment = response?.data?.data;

        if (!attachment?.url) {
          throw new Error(`Failed to upload ${file.name}`);
        }

        uploadedFiles.push(attachment);
      }

      return uploadedFiles;
    } finally {
      setUploadingAttachments(false);
    }
  };

  const handleFileSelection = (event) => {
    const files = Array.from(event.target.files || []);

    setPendingAttachments((previous) => [...previous, ...files]);

    // Allow selecting the same file again later.
    event.target.value = "";
  };

  const removePendingAttachment = (index) => {
    setPendingAttachments((previous) => previous.filter((_, i) => i !== index));
  };

  const renderConversationButton = (conversation, showAvatar = false) => {
    const conversationId = getConversationId(conversation);
    const active = getConversationId(activeConversation) === conversationId;
    const pinned = isPinned(conversationId);
    const name = getConversationName(conversation);

    const otherMember = conversation.members?.find(
      (item) =>
        String(getConversationMemberId(item)) !== String(currentMemberId),
    );

    const person = otherMember
      ? getMember(getConversationMemberId(otherMember))
      : { name };

    return (
      <div
        key={conversationId}
        className={`group flex items-center gap-1 rounded-md ${
          active
            ? "bg-violet-100 text-violet-800"
            : "hover:bg-gray-200/70 text-gray-600"
        }`}
      >
        <button
          onClick={() => selectConversation(conversation)}
          className="min-w-0 flex-1 flex items-center gap-2.5 px-3 py-2"
        >
          {showAvatar ? (
            <Avatar
              person={{
                ...person,
                online: onlineMembers.includes(
                  String(getConversationMemberId(otherMember)),
                ),
              }}
              size="sm"
              showStatus
            />
          ) : (
            <Hash size={16} className="shrink-0 opacity-70" />
          )}

          <span className="text-[12px] truncate flex-1 text-left">{name}</span>

          {getConversationUnread(conversationId) > 0 && (
            <span className="bg-violet-600 text-white rounded-full text-[10px] px-1.5 py-0.5">
              {getConversationUnread(conversationId)}
            </span>
          )}
        </button>

        <button
          onClick={() => togglePinnedChat(conversationId)}
          title={pinned ? "Unpin chat" : "Pin chat"}
          className={`shrink-0 p-1.5 mr-1 rounded hover:bg-white ${
            pinned
              ? "text-violet-700"
              : "text-gray-400 opacity-0 group-hover:opacity-100"
          }`}
        >
          <Pin size={14} className={pinned ? "fill-violet-200" : ""} />
        </button>
      </div>
    );
  };

  const workspaceSidebar = (
    <div className="flex flex-col h-full bg-[#f8f8fb] border-r border-gray-200">
      <div className="h-[65px] px-4 flex items-center justify-between border-b border-gray-200 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-violet-700 flex items-center justify-center text-white font-bold text-lg">
            W
          </div>

          <div className="min-w-0">
            <p className="font-bold text-[14px] text-gray-900 truncate">
              WorkSphere
            </p>
            <p className="text-[11px] text-gray-500">Workspace</p>
          </div>
        </div>

        <button className="p-1.5 rounded-md hover:bg-gray-200">
          <ChevronDown size={17} className="text-gray-500" />
        </button>
      </div>

      <div className="px-3 pt-4 pb-3">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 h-9 focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100">
          <Search size={15} className="text-gray-400" />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search people and channels"
            className="bg-transparent outline-none text-xs w-full text-gray-700 placeholder:text-gray-400"
          />
        </div>
      </div>

      <div className="px-2 pb-2">
        <button
          onClick={() => {
            if (threadMessage) {
              setShowThread(true);
            } else {
              setError("Open a message to view its thread.");
            }
          }}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-200/70"
        >
          <MessageSquare size={17} />
          <span>Threads</span>
        </button>

        <button
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-200/70"
          title="Mentions and reactions are not implemented yet"
        >
          <AtSign size={17} />
          <span>Mentions & reactions</span>
        </button>

        <button
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-200/70"
          title="Huddles are not implemented yet"
        >
          <Headphones size={17} />
          <span>Huddles</span>
        </button>
      </div>

      <div className="border-t border-gray-200 mx-3" />

      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
        {pinnedConversations.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 px-2 mb-2">
              <Pin size={13} className="text-violet-600" />
              <span className="text-xs font-semibold text-gray-600">
                Pinned
              </span>
            </div>

            <div className="space-y-0.5">
              {pinnedConversations.map((conversation) =>
                renderConversationButton(
                  conversation,
                  conversation.type !== "CHANNEL",
                ),
              )}
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between px-2 mb-2">
            <button
              onClick={() => setShowChannels(!showChannels)}
              className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900"
            >
              {showChannels ? (
                <ChevronDown size={14} />
              ) : (
                <ChevronRight size={14} />
              )}
              Channels
            </button>

            <button
              onClick={() => setShowNewChannel(true)}
              className="p-1 rounded hover:bg-gray-200 text-gray-500"
            >
              <Plus size={16} />
            </button>
          </div>

          {showChannels && (
            <div className="space-y-0.5">
              {sortPinnedFirst(
                filteredChannels.filter(
                  (item) => !isPinned(getConversationId(item)),
                ),
              ).map((conversation) => renderConversationButton(conversation))}

              {!filteredChannels.length && (
                <p className="px-3 py-2 text-xs text-gray-400">
                  No channels yet
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between px-2 mb-2">
            <button
              onClick={() => setShowPeople(!showPeople)}
              className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900"
            >
              {showPeople ? (
                <ChevronDown size={14} />
              ) : (
                <ChevronRight size={14} />
              )}
              Direct messages
            </button>
          </div>

          {showPeople && (
            <div className="space-y-0.5">
              {sortPinnedFirst(
                directMessages.filter(
                  (item) => !isPinned(getConversationId(item)),
                ),
              ).map((conversation) =>
                renderConversationButton(conversation, true),
              )}

              <p className="px-2 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                Start a conversation
              </p>

              {filteredPeople.map((person) => (
                <button
                  key={person.memberId}
                  onClick={() => selectPerson(person)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md hover:bg-gray-200/70 text-gray-600"
                >
                  <Avatar
                    person={{
                      ...person,
                      avatar: initials(person.name),
                      color: colorFor(person.name),
                      online: onlineMembers.includes(String(person.memberId)),
                    }}
                    size="sm"
                    showStatus
                  />

                  <span className="text-[12px] truncate flex-1 text-left">
                    {person.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-gray-200 p-3 shrink-0">
        <div className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-gray-200/70">
          <Avatar person={currentUser} size="md" showStatus />

          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-gray-900 truncate">
              {currentUser.name}
            </p>
            <p className="text-[10px] text-gray-500">Active</p>
          </div>

          <MoreHorizontal size={18} className="text-gray-500" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-screen min-h-[600px] w-full bg-white flex overflow-hidden text-gray-900">
      {showMobileSidebar && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setShowMobileSidebar(false)}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-[270px] shrink-0 transform transition-transform duration-200 lg:translate-x-0 ${
          showMobileSidebar ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {workspaceSidebar}
      </aside>

      <main className="flex-1 min-w-0 flex flex-col bg-white">
        <header className="h-[65px] border-b border-gray-200 flex items-center justify-between px-4 md:px-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setShowMobileSidebar(true)}
              className="lg:hidden p-1.5 hover:bg-gray-100 rounded-md"
            >
              <Menu size={20} />
            </button>

            {activeConversation?.type === "CHANNEL" ? (
              <div className="h-9 w-9 rounded-lg bg-gray-100 flex items-center justify-center">
                <Hash size={19} className="text-gray-600" />
              </div>
            ) : (
              <Avatar
                person={{
                  name: activeName,
                  avatar: initials(activeName),
                  color: colorFor(activeName),
                  online: activeConversation?.members?.some(
                    (item) =>
                      onlineMembers.includes(
                        String(getConversationMemberId(item)),
                      ) &&
                      String(getConversationMemberId(item)) !==
                        String(currentMemberId),
                  ),
                }}
                size="md"
                showStatus={activeConversation?.type === "DIRECT"}
              />
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-[15px] truncate">
                  {activeName || "Select a conversation"}
                </h1>

                {activeConversation && (
                  <ChevronDown size={15} className="text-gray-400" />
                )}
              </div>

              <p className="text-[11px] text-gray-500 truncate">
                {activeConversation?.type === "CHANNEL"
                  ? activeConversation.description || "Channel discussion"
                  : activeConversation?.type === "DIRECT"
                    ? "Direct message"
                    : activeConversation?.type === "GROUP"
                      ? "Group conversation"
                      : "Your workspace messages"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {activeConversation?.type === "CHANNEL" && (
              <button
                onClick={openAddMembers}
                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-violet-50 text-violet-700 text-xs font-semibold"
                title="Add members to channel"
              >
                <UserPlus size={16} />
                <span className="hidden sm:inline">Add members</span>
              </button>
            )}

            {/* View pinned messages */}
            <button
              onClick={() => setShowPinnedMessages((previous) => !previous)}
              disabled={!activeConversation}
              className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg hover:bg-violet-50 text-xs font-semibold disabled:opacity-40 ${
                showPinnedMessages || pinnedMessages.length
                  ? "text-violet-700"
                  : "text-gray-500"
              }`}
              title="View pinned messages"
            >
              <Pin
                size={16}
                className={pinnedMessages.length ? "fill-violet-200" : ""}
              />
              <span className="hidden sm:inline">
                Pinned ({pinnedMessages.length})
              </span>
            </button>

            <button
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
              title="Call (not implemented)"
            >
              <Phone size={17} />
            </button>

            <button
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
              title="Video (not implemented)"
            >
              <Video size={17} />
            </button>

            <button
              onClick={() =>
                activeConversation &&
                togglePinnedChat(getConversationId(activeConversation))
              }
              className={`p-2 rounded-lg hover:bg-gray-100 ${
                activeConversation &&
                isPinned(getConversationId(activeConversation))
                  ? "text-violet-700"
                  : "text-gray-500"
              }`}
              title={
                activeConversation &&
                isPinned(getConversationId(activeConversation))
                  ? "Unpin chat"
                  : "Pin chat"
              }
              disabled={!activeConversation}
            >
              <Pin
                size={17}
                className={
                  activeConversation &&
                  isPinned(getConversationId(activeConversation))
                    ? "fill-violet-200"
                    : ""
                }
              />
            </button>

            <button
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
              title="More information (not implemented)"
            >
              <Info size={17} />
            </button>
          </div>
        </header>

        {error && (
          <div className="mx-4 mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-center justify-between gap-3">
            <span>{error}</span>

            <button onClick={() => setError("")}>
              <X size={14} />
            </button>
          </div>
        )}

        {!activeConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
            {loading ? (
              <Loader2 className="animate-spin mb-3" />
            ) : (
              <MessageSquare size={35} className="mb-3" />
            )}

            <p className="text-sm">
              {loading
                ? "Loading conversations..."
                : "Select a conversation to start chatting"}
            </p>
          </div>
        ) : (
          <>
            {/* Pinned messages panel */}
            {showPinnedMessages && (
              <div className="border-b border-gray-200 bg-violet-50/50 px-4 md:px-7 py-3 shrink-0">
                <div className="max-w-5xl mx-auto">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Pin size={15} className="text-violet-700" />
                      <h2 className="text-xs font-bold text-gray-800">
                        Pinned messages
                      </h2>
                      <span className="text-[10px] text-gray-500">
                        ({pinnedMessages.length})
                      </span>
                    </div>

                    <button
                      onClick={() => setShowPinnedMessages(false)}
                      className="p-1.5 rounded-md hover:bg-violet-100 text-gray-500"
                      title="Close pinned messages"
                    >
                      <X size={15} />
                    </button>
                  </div>

                  {pinnedMessagesLoading ? (
                    <div className="flex items-center gap-2 py-3 text-xs text-gray-500">
                      <Loader2 size={14} className="animate-spin" />
                      Loading pinned messages...
                    </div>
                  ) : pinnedMessages.length === 0 ? (
                    <p className="text-xs text-gray-500 py-2">
                      No pinned messages in this conversation.
                    </p>
                  ) : (
                    <div className="max-h-52 overflow-y-auto space-y-2">
                      {pinnedMessages.map((pinnedMessage) => {
                        const pinnedMessageId = getMessageId(pinnedMessage);
                        const sender = getMember(pinnedMessage.senderId);

                        return (
                          <div
                            key={pinnedMessageId}
                            className="flex items-center gap-3 bg-white border border-violet-100 rounded-lg px-3 py-2"
                          >
                            <div className="h-8 w-8 shrink-0 rounded-lg bg-violet-100 flex items-center justify-center">
                              <Pin size={14} className="text-violet-700" />
                            </div>

                            <button
                              onClick={() => scrollToMessage(pinnedMessageId)}
                              className="min-w-0 flex-1 text-left"
                              title="Jump to message"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-semibold text-gray-800">
                                  {sender.name}
                                </span>
                                <span className="text-[10px] text-gray-400">
                                  {formatTime(pinnedMessage.createdAt)}
                                </span>
                              </div>

                              <p className="text-xs text-gray-600 truncate mt-0.5">
                                {pinnedMessage.deletedAt
                                  ? "This message was deleted"
                                  : pinnedMessage.content}
                              </p>
                            </button>

                            <button
                              onClick={() => togglePinMessage(pinnedMessage)}
                              disabled={
                                pinningMessageId === String(pinnedMessageId)
                              }
                              className="shrink-0 text-[11px] font-semibold text-gray-500 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50 disabled:opacity-50"
                              title="Unpin message"
                            >
                              {pinningMessageId === String(pinnedMessageId)
                                ? "..."
                                : "Unpin"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-4 md:px-7 py-5">
              <div className="max-w-5xl mx-auto">
                <div className="flex items-center justify-center mb-7">
                  <div className="border border-gray-200 rounded-full px-4 py-1.5 text-[11px] font-semibold text-gray-600 bg-white">
                    Messages
                  </div>
                </div>

                {messagesLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="animate-spin text-violet-600" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="h-12 w-12 rounded-xl bg-violet-50 flex items-center justify-center mx-auto mb-3">
                      <MessageSquare className="text-violet-600" />
                    </div>

                    <p className="text-sm font-semibold text-gray-800">
                      This is the beginning of your conversation
                    </p>

                    <p className="text-xs text-gray-400 mt-1">
                      Send the first message below.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {messages.map((message) => {
                      const sender = getMember(message.senderId);
                      const mine =
                        String(message.senderId) === String(currentMemberId);
                      const messageId = getMessageId(message);
                      const messagePinned = isMessagePinned(messageId);

                      return (
                        <div
                          key={messageId}
                          id={`message-${messageId}`}
                          className="group flex gap-3 scroll-mt-4"
                        >
                          <Avatar person={sender} size="lg" />

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[13px] font-bold text-gray-900">
                                {sender.name}
                              </span>

                              {mine && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 font-semibold">
                                  You
                                </span>
                              )}

                              <span className="text-[10px] text-gray-400">
                                {formatTime(message.createdAt)}
                              </span>

                              {message.editedAt && (
                                <span className="text-[10px] text-gray-400">
                                  (edited)
                                </span>
                              )}

                              {messagePinned && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-violet-700 font-semibold">
                                  <Pin size={11} className="fill-violet-200" />
                                  Pinned
                                </span>
                              )}
                            </div>

                            <div
                              className={`text-[13px] leading-[1.7] mt-1 break-words ${
                                message.deletedAt
                                  ? "text-gray-400 italic"
                                  : "text-gray-700"
                              }`}
                            >
                              <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                  p: ({ children }) => (
                                    <p className="whitespace-pre-wrap mb-1">
                                      {children}
                                    </p>
                                  ),
                                  strong: ({ children }) => (
                                    <strong className="font-bold">
                                      {children}
                                    </strong>
                                  ),
                                  em: ({ children }) => (
                                    <em className="italic">{children}</em>
                                  ),
                                  ul: ({ children }) => (
                                    <ul className="list-disc pl-5 my-2 space-y-1">
                                      {children}
                                    </ul>
                                  ),
                                  li: ({ children }) => <li>{children}</li>,
                                }}
                              >
                                {message.content || ""}
                              </ReactMarkdown>
                            </div>

                            {message.attachments?.map((attachment) => (
                              <a
                                key={attachment._id || attachment.url}
                                href={attachment.url}
                                target="_blank"
                                rel="noreferrer"
                                className="block text-xs text-violet-700 underline mt-2"
                              >
                                {attachment.name || "Attachment"}
                              </a>
                            ))}

                            {editingId === messageId && (
                              <div className="mt-2">
                                <textarea
                                  value={editText}
                                  onChange={(event) =>
                                    setEditText(event.target.value)
                                  }
                                  className="w-full border border-violet-300 rounded-lg p-3 text-sm outline-none focus:ring-2 focus:ring-violet-100"
                                  rows={2}
                                />

                                <div className="flex gap-2 mt-2">
                                  <button
                                    onClick={() => saveEdit(messageId)}
                                    className="px-3 py-1.5 bg-violet-600 text-white rounded-md text-xs"
                                  >
                                    Save
                                  </button>

                                  <button
                                    onClick={() => {
                                      setEditingId(null);
                                      setEditText("");
                                    }}
                                    className="px-3 py-1.5 border rounded-md text-xs"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}

                            {message.reactions?.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                {message.reactions.map((reaction) => (
                                  <button
                                    key={reaction.emoji}
                                    onClick={() =>
                                      addReaction(messageId, reaction.emoji)
                                    }
                                    className="flex items-center gap-1.5 px-2 py-1 rounded-full border border-gray-200 bg-white hover:bg-violet-50 text-xs"
                                  >
                                    <span>{reaction.emoji}</span>
                                    <span className="text-gray-600">
                                      {reaction.memberIds?.length || 0}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center gap-3 mt-2">
                              <button
                                onClick={() => openThread(message)}
                                className="flex items-center gap-1.5 text-xs text-violet-700 hover:underline"
                              >
                                <Reply size={13} />
                                Reply in thread
                              </button>

                              <button
                                onClick={() =>
                                  setShowEmoji(
                                    showEmoji === messageId ? null : messageId,
                                  )
                                }
                                className="text-xs text-gray-400 hover:text-violet-600"
                              >
                                <Smile size={14} />
                              </button>
                            </div>

                            {showEmoji === messageId && (
                              <div className="flex gap-2 mt-2 p-2 border border-gray-200 bg-white rounded-lg shadow-sm w-fit">
                                {["👍", "❤️", "😂", "🎉", "🚀", "👀"].map(
                                  (emoji) => (
                                    <button
                                      key={emoji}
                                      onClick={() =>
                                        addReaction(messageId, emoji)
                                      }
                                      className="hover:scale-125 transition-transform"
                                    >
                                      {emoji}
                                    </button>
                                  ),
                                )}
                              </div>
                            )}
                          </div>

                          {!message.deletedAt && (
                            <div className="hidden group-hover:flex self-start items-center gap-0.5 border border-gray-200 bg-white rounded-lg shadow-sm p-1">
                              {/* Pin/unpin is available for every message. */}
                              <button
                                onClick={() => togglePinMessage(message)}
                                disabled={
                                  pinningMessageId === String(messageId)
                                }
                                title={
                                  messagePinned
                                    ? "Unpin message"
                                    : "Pin message"
                                }
                                className={`p-1.5 rounded hover:bg-violet-50 disabled:opacity-50 ${
                                  messagePinned
                                    ? "text-violet-700"
                                    : "text-gray-500"
                                }`}
                              >
                                {pinningMessageId === String(messageId) ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : (
                                  <Pin
                                    size={14}
                                    className={
                                      messagePinned ? "fill-violet-200" : ""
                                    }
                                  />
                                )}
                              </button>

                              {mine && (
                                <>
                                  <button
                                    onClick={() => {
                                      setEditingId(messageId);
                                      setEditText(message.content || "");
                                    }}
                                    title="Edit"
                                    className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
                                  >
                                    <Edit2 size={14} />
                                  </button>

                                  <button
                                    onClick={() => deleteMessage(messageId)}
                                    title="Delete"
                                    className="p-1.5 rounded hover:bg-red-50 text-gray-500 hover:text-red-600"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {typingUsers.length > 0 && (
                  <p className="text-xs text-gray-400 mt-5">
                    {typingUsers.map((item) => item.name).join(", ")} typing...
                  </p>
                )}

                <div ref={messageEndRef} />
              </div>
            </div>

            {/* <div className="px-4 md:px-7 pb-5 pt-2 shrink-0">
              <div className="max-w-5xl mx-auto border border-gray-300 rounded-xl overflow-hidden focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100 transition-all">
                <textarea
                  ref={inputRef}
                  value={messageText}
                  onChange={(event) => handleTyping(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder={`Message ${isChannel ? "#" : ""}${activeName}`}
                  rows={2}
                  className="w-full resize-none outline-none px-4 pt-4 pb-2 text-[13px] text-gray-800 placeholder:text-gray-400"
                />

                <div className="flex items-center justify-between px-3 pb-3">
                  <div className="flex items-center gap-1">
                    <button
                      className="p-2 rounded-md hover:bg-gray-100 text-gray-500"
                      title="Attachments are not implemented yet"
                    >
                      <Plus size={17} />
                    </button>

                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <Bold size={15} />
                    </button>

                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <Italic size={15} />
                    </button>

                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <List size={16} />
                    </button>

                    <div className="h-5 w-px bg-gray-200 mx-1" />

                    <button
                      className="p-2 rounded-md hover:bg-gray-100 text-gray-500"
                      title="File attachments are not implemented yet"
                    >
                      <Paperclip size={16} />
                    </button>

                    <button
                      className="p-2 rounded-md hover:bg-gray-100 text-gray-500"
                      title="Emoji picker"
                    >
                      <Smile size={16} />
                    </button>

                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <AtSign size={16} />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="hidden sm:block text-[10px] text-gray-400">
                      Enter to send · Shift + Enter for new line
                    </span>

                    <button
                      onClick={sendMessage}
                      disabled={!messageText.trim() || sending}
                      className="h-8 w-9 flex items-center justify-center rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:bg-gray-200 disabled:text-gray-400"
                    >
                      {sending ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Send size={15} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div> */}

            <div className="px-4 md:px-7 pb-5 pt-2 shrink-0">
              <div className="max-w-5xl mx-auto relative">
                {/* Mention suggestions */}
                {showMentionSuggestions && mentionSuggestions.length > 0 && (
                  <div className="absolute bottom-full left-0 mb-2 w-full max-w-sm bg-white border border-gray-200 rounded-xl shadow-xl z-30 overflow-hidden">
                    <div className="px-3 py-2 border-b text-[10px] font-semibold uppercase text-gray-400">
                      Members
                    </div>

                    {mentionSuggestions.map((member) => (
                      <button
                        key={member.memberId}
                        onClick={() => selectMention(member)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-violet-50 text-left"
                      >
                        <Avatar person={member} size="sm" />

                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-gray-800">
                            {member.name}
                          </p>
                          <p className="text-[10px] text-gray-400 truncate">
                            {member.email}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <div className="border border-gray-300 rounded-xl overflow-visible focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100">
                  {/* Composer */}
                  <textarea
                    ref={inputRef}
                    value={messageText}
                    onChange={(event) => handleMentionInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !showMentionSuggestions
                      ) {
                        event.preventDefault();
                        sendMessage();
                      }

                      if (event.key === "Escape") {
                        setShowMentionSuggestions(false);
                        setShowComposerEmoji(false);
                      }
                    }}
                    placeholder={`Message ${isChannel ? "#" : ""}${activeName}`}
                    rows={3}
                    className="w-full resize-none outline-none px-4 pt-4 pb-2 text-[13px] text-gray-800 placeholder:text-gray-400"
                  />

                  {/* Pending attachments */}
                  {pendingAttachments.length > 0 && (
                    <div className="px-3 py-2 flex flex-wrap gap-2 border-t border-gray-100">
                      {pendingAttachments.map((file, index) => (
                        <div
                          key={`${file.name}-${index}`}
                          className="flex items-center gap-2 bg-gray-100 rounded-lg px-2.5 py-1.5"
                        >
                          <Paperclip size={13} className="text-gray-500" />

                          <span className="text-[11px] max-w-[150px] truncate">
                            {file.name}
                          </span>

                          <button
                            onClick={() => removePendingAttachment(index)}
                            className="text-gray-400 hover:text-red-500"
                            title="Remove attachment"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Toolbar */}
                  <div className="flex items-center justify-between px-3 pb-3 pt-1">
                    <div className="flex items-center gap-1 relative">
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        className="hidden"
                        onChange={handleFileSelection}
                      />

                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="p-2 rounded-md hover:bg-gray-100 text-gray-500"
                        title="Attach files"
                      >
                        <Paperclip size={16} />
                      </button>

                      <button
                        onClick={() => applyFormatting("bold")}
                        className="p-2 rounded-md hover:bg-gray-100 text-gray-500"
                        title="Bold"
                      >
                        <Bold size={15} />
                      </button>

                      <button
                        onClick={() => applyFormatting("italic")}
                        className="p-2 rounded-md hover:bg-gray-100 text-gray-500"
                        title="Italic"
                      >
                        <Italic size={15} />
                      </button>

                      <button
                        onClick={() => applyFormatting("bullet")}
                        className="p-2 rounded-md hover:bg-gray-100 text-gray-500"
                        title="Bullet list"
                      >
                        <List size={16} />
                      </button>

                      <div className="h-5 w-px bg-gray-200 mx-1" />

                      {/* Emoji picker */}
                      <div className="relative">
                        <button
                          onClick={() =>
                            setShowComposerEmoji((previous) => !previous)
                          }
                          className="p-2 rounded-md hover:bg-gray-100 text-gray-500"
                          title="Insert emoji"
                        >
                          <Smile size={16} />
                        </button>

                        {showComposerEmoji && (
                          <div className="absolute bottom-full left-0 mb-2 bg-white border border-gray-200 rounded-xl shadow-xl p-2 z-40 grid grid-cols-6 gap-1 w-[210px]">
                            {[
                              "😀",
                              "😂",
                              "🤣",
                              "😊",
                              "😍",
                              "🥳",
                              "👍",
                              "👎",
                              "👏",
                              "🙏",
                              "❤️",
                              "🔥",
                              "🚀",
                              "🎉",
                              "👀",
                              "💯",
                              "🤔",
                              "😎",
                            ].map((emoji) => (
                              <button
                                key={emoji}
                                onClick={() => insertEmoji(emoji)}
                                className="h-8 w-8 rounded hover:bg-violet-50 text-lg"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => {
                          insertAtCursor("@");
                          setShowMentionSuggestions(true);
                          setMentionQuery("");
                        }}
                        className="p-2 rounded-md hover:bg-gray-100 text-gray-500"
                        title="Mention someone"
                      >
                        <AtSign size={16} />
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="hidden sm:block text-[10px] text-gray-400">
                        Enter to send · Shift + Enter for new line
                      </span>

                      <button
                        onClick={sendMessage}
                        disabled={
                          (!messageText.trim() && !pendingAttachments.length) ||
                          sending ||
                          uploadingAttachments
                        }
                        className="h-8 w-9 flex items-center justify-center rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:bg-gray-200 disabled:text-gray-400"
                      >
                        {sending || uploadingAttachments ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Send size={15} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Thread panel */}
      {showThread && threadMessage && (
        <aside className="fixed inset-0 z-50 bg-white lg:static lg:z-auto lg:w-[360px] lg:shrink-0 border-l border-gray-200 flex flex-col">
          <div className="h-[65px] px-4 border-b border-gray-200 flex items-center justify-between shrink-0">
            <div>
              <h2 className="font-bold text-sm">Thread</h2>
              <p className="text-[10px] text-gray-500">{activeName}</p>
            </div>

            <button
              onClick={() => setShowThread(false)}
              className="p-2 rounded-lg hover:bg-gray-100"
            >
              <X size={18} className="text-gray-500" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="flex gap-3">
              <Avatar person={getMember(threadMessage.senderId)} size="md" />

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs">
                    {getMember(threadMessage.senderId).name}
                  </span>

                  <span className="text-[10px] text-gray-400">
                    {formatTime(threadMessage.createdAt)}
                  </span>
                </div>

                <p className="text-xs text-gray-700 leading-relaxed mt-1 whitespace-pre-wrap">
                  {threadMessage.content}
                </p>
              </div>
            </div>

            <div className="border-t border-gray-200 my-5 pt-3">
              <span className="text-[11px] font-semibold text-gray-500">
                {threadReplies.length} replies
              </span>
            </div>

            {threadLoading ? (
              <Loader2 className="animate-spin text-violet-600" size={18} />
            ) : (
              <div className="space-y-5">
                {threadReplies.map((reply) => (
                  <div key={getMessageId(reply)} className="flex gap-2.5">
                    <Avatar person={getMember(reply.senderId)} size="sm" />

                    <div>
                      <div className="flex gap-2 items-center">
                        <span className="font-semibold text-xs">
                          {getMember(reply.senderId).name}
                        </span>

                        <span className="text-[10px] text-gray-400">
                          {formatTime(reply.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs text-gray-700 mt-1 whitespace-pre-wrap">
                        {reply.content}
                      </p>

                      {reply.reactions?.length > 0 && (
                        <div className="flex gap-1.5 mt-2">
                          {reply.reactions.map((reaction) => (
                            <button
                              key={reaction.emoji}
                              onClick={() =>
                                addReaction(getMessageId(reply), reaction.emoji)
                              }
                              className="border rounded-full px-2 py-1 text-[11px]"
                            >
                              {reaction.emoji} {reaction.memberIds?.length || 0}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-3 border-t border-gray-200">
            <div className="border border-gray-300 rounded-lg overflow-hidden focus-within:border-violet-400">
              <textarea
                value={threadText}
                onChange={(event) => setThreadText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    sendThreadReply();
                  }
                }}
                placeholder="Reply..."
                rows={2}
                className="w-full resize-none p-3 outline-none text-xs"
              />

              <div className="flex justify-end p-2">
                <button
                  onClick={sendThreadReply}
                  disabled={!threadText.trim()}
                  className="bg-violet-600 hover:bg-violet-700 disabled:bg-gray-200 text-white p-2 rounded-md"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Create channel dialog */}
      {showNewChannel && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={createChannel}
            className="bg-white rounded-xl shadow-xl w-full max-w-md p-5"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-base">Create a channel</h2>

              <button
                type="button"
                onClick={() => setShowNewChannel(false)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <label className="block text-xs font-semibold text-gray-700 mb-2">
              Channel name
            </label>

            <input
              value={newChannelName}
              onChange={(event) => setNewChannelName(event.target.value)}
              placeholder="e.g. engineering"
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-violet-400"
              required
            />

            <label className="block text-xs font-semibold text-gray-700 mt-4 mb-2">
              Description
            </label>

            <textarea
              value={newChannelDescription}
              onChange={(event) => setNewChannelDescription(event.target.value)}
              placeholder="What is this channel about?"
              rows={3}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-violet-400 resize-none"
            />

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setShowNewChannel(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={!newChannelName.trim()}
                className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm disabled:opacity-50"
              >
                Create channel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add members to channel dialog */}
      {showAddMembers && (
        <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <div>
                <h2 className="font-bold text-base">Add members</h2>
                <p className="text-xs text-gray-500 mt-1">
                  Add people to #{activeName}
                </p>
              </div>

              <button
                onClick={() => setShowAddMembers(false)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4">
              <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3 h-10 focus-within:border-violet-400">
                <Search size={15} className="text-gray-400" />

                <input
                  value={memberSearch}
                  onChange={(event) => setMemberSearch(event.target.value)}
                  placeholder="Search workspace members"
                  className="outline-none text-sm w-full"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-between mt-4 mb-2">
                <span className="text-xs font-semibold text-gray-600">
                  Available members
                </span>

                <span className="text-[11px] text-violet-700">
                  {selectedMemberIds.length} selected
                </span>
              </div>

              <div className="max-h-[300px] overflow-y-auto space-y-1">
                {availableChannelMembers.map((member) => {
                  const selected = selectedMemberIds.includes(
                    String(member.memberId),
                  );

                  return (
                    <button
                      type="button"
                      key={member.memberId}
                      onClick={() => toggleSelectedMember(member.memberId)}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left ${
                        selected
                          ? "bg-violet-50 border border-violet-200"
                          : "hover:bg-gray-50 border border-transparent"
                      }`}
                    >
                      <Avatar
                        person={{
                          ...member,
                          color: colorFor(member.name),
                          avatar: initials(member.name),
                        }}
                        size="md"
                      />

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-gray-800 truncate">
                          {member.name}
                        </p>

                        <p className="text-[10px] text-gray-500 truncate">
                          {member.email || member.role || ""}
                        </p>
                      </div>

                      <span
                        className={`h-5 w-5 rounded-md border flex items-center justify-center ${
                          selected
                            ? "bg-violet-600 border-violet-600 text-white"
                            : "border-gray-300 text-transparent"
                        }`}
                      >
                        <Check size={13} />
                      </span>
                    </button>
                  );
                })}

                {!availableChannelMembers.length && (
                  <div className="py-10 text-center">
                    <Users size={25} className="mx-auto text-gray-300 mb-2" />

                    <p className="text-xs text-gray-500">
                      {memberSearch
                        ? "No matching members found"
                        : "All workspace members are already in this channel"}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between px-5 py-4 border-t border-gray-200 bg-gray-50">
              <button
                onClick={() => setShowAddMembers(false)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-white"
              >
                Cancel
              </button>

              <button
                onClick={addChannelMembers}
                disabled={!selectedMemberIds.length || addingMembers}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {addingMembers ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <UserPlus size={15} />
                    Add {selectedMemberIds.length || ""} members
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MessagingPage;
