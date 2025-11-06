import { create } from "zustand";
import { toast } from "sonner";
import api from "@/lib/axios";
import type { Conversation, Message } from "@/types/chat";
import type { User } from "@/types/user";

type SendMessagePayload = {
  content: string;
  conversationId?: string | null;
  receiverId?: string | null;
};

interface ChatState {
  conversations: Conversation[];
  users: User[];
  messages: Record<string, Message[]>;
  selectedConversationId: string | null;
  pendingReceiverId: string | null;
  onlineUsers: string[];
  loadingConversations: boolean;
  loadingMessages: boolean;
  sendingMessage: boolean;

  setActiveConversation: (
    conversationId: string | null,
    receiverId?: string | null
  ) => void;
  setOnlineUsers: (userIds: string[]) => void;
  updatePresence: (userId: string, status: "online" | "offline") => void;

  fetchUsers: () => Promise<void>;
  fetchConversations: () => Promise<void>;
  fetchMessages: (conversationId: string) => Promise<void>;
  sendMessage: (payload: SendMessagePayload) => Promise<void>;
  upsertConversation: (conversation: Conversation, message: Message) => void;
  reset: () => void;
}

const sortMessages = (messages: Message[]) =>
  [...messages].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

const initialState = {
  conversations: [],
  users: [],
  messages: {},
  selectedConversationId: null,
  pendingReceiverId: null,
  onlineUsers: [],
  loadingConversations: false,
  loadingMessages: false,
  sendingMessage: false,
};

export const useChatStore = create<ChatState>((set, get) => ({
  ...initialState,

  setActiveConversation: (conversationId, receiverId = null) => {
    set({
      selectedConversationId: conversationId,
      pendingReceiverId: receiverId,
    });
  },

  setOnlineUsers: (userIds) => {
    set({ onlineUsers: Array.from(new Set(userIds)) });
  },

  updatePresence: (userId, status) => {
    set((state) => {
      const online = new Set(state.onlineUsers);
      if (status === "online") {
        online.add(userId);
      } else {
        online.delete(userId);
      }
      return { onlineUsers: Array.from(online) };
    });
  },

  fetchUsers: async () => {
    try {
      const res = await api.get("/user/list");
      set({ users: res.data.users ?? [] });
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải danh sách người dùng");
    }
  },

  fetchConversations: async () => {
    set({ loadingConversations: true });
    try {
      const res = await api.get("/conversations");
      set({ conversations: res.data.conversations ?? [] });
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải danh sách cuộc trò chuyện");
    } finally {
      set({ loadingConversations: false });
    }
  },

  fetchMessages: async (conversationId) => {
    const existing = get().messages[conversationId];
    if (existing?.length) {
      return;
    }

    set({ loadingMessages: true });
    try {
      const res = await api.get(`/messages/${conversationId}`);
      const messages = sortMessages(res.data.messages ?? []);
      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: messages,
        },
      }));
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải lịch sử chat");
    } finally {
      set({ loadingMessages: false });
    }
  },

  sendMessage: async ({ content }) => {
    const { selectedConversationId, pendingReceiverId } = get();
    if (!content.trim()) {
      return;
    }
    if (!selectedConversationId && !pendingReceiverId) {
      toast.error("Hãy chọn một người để trò chuyện");
      return;
    }

    set({ sendingMessage: true });
    try {
      const payload: SendMessagePayload = {
        content,
        conversationId: selectedConversationId,
        receiverId: pendingReceiverId,
      };

      const res = await api.post("/messages", payload);
      const { conversation, message } = res.data;

      if (conversation && message) {
        get().upsertConversation(conversation, message);
        set({
          selectedConversationId: conversation._id,
          pendingReceiverId: null,
        });
      }
    } catch (error) {
      console.error(error);
      toast.error("Không thể gửi tin nhắn");
    } finally {
      set({ sendingMessage: false });
    }
  },

  upsertConversation: (conversation, message) => {
    set((state) => {
      const existingIndex = state.conversations.findIndex(
        (c) => c._id === conversation._id
      );

      let updatedConversations: Conversation[];
      if (existingIndex >= 0) {
        const clone = [...state.conversations];
        clone[existingIndex] = conversation;
        const current = clone.splice(existingIndex, 1)[0];
        updatedConversations = [current, ...clone];
      } else {
        updatedConversations = [conversation, ...state.conversations];
      }

      const currentMessages = state.messages[conversation._id] ?? [];
      const alreadyHas = currentMessages.some((m) => m._id === message._id);
      const newMessages = alreadyHas
        ? currentMessages
        : sortMessages([...currentMessages, message]);

      const shouldSelectConversation =
        state.selectedConversationId === null &&
        state.pendingReceiverId !== null &&
        conversation.participants.some(
          (participant) => participant._id === state.pendingReceiverId
        );

      return {
        conversations: updatedConversations,
        messages: {
          ...state.messages,
          [conversation._id]: newMessages,
        },
        selectedConversationId: shouldSelectConversation
          ? conversation._id
          : state.selectedConversationId,
        pendingReceiverId: shouldSelectConversation
          ? null
          : state.pendingReceiverId,
      };
    });
  },

  reset: () => {
    set({
      ...initialState,
    });
  },
}));
