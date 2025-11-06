import { useEffect, useMemo, useRef, useState } from "react";
import Logout from "@/components/auth/Logout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { connectSocket } from "@/lib/socket";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import type { Conversation, Message } from "@/types/chat";

const formatTime = (value: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

const getConversationTitle = (
  conversation: Conversation,
  currentUserId?: string
) => {
  if (!currentUserId) {
    return conversation.participants[0]?.displayName ?? "Cuộc trò chuyện";
  }
  const other = conversation.participants.find(
    (participant) => participant._id !== currentUserId
  );
  return other?.displayName ?? conversation.participants[0]?.displayName;
};

const getOtherParticipantId = (
  conversation: Conversation,
  currentUserId?: string
) =>
  conversation.participants.find((participant) => participant._id !== currentUserId)
    ?._id ?? null;

const ChatAppPage = () => {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);

  const conversations = useChatStore((state) => state.conversations);
  const users = useChatStore((state) => state.users);
  const messagesByConversation = useChatStore((state) => state.messages);
  const selectedConversationId = useChatStore(
    (state) => state.selectedConversationId
  );
  const pendingReceiverId = useChatStore((state) => state.pendingReceiverId);
  const onlineUsers = useChatStore((state) => state.onlineUsers);
  const loadingConversations = useChatStore(
    (state) => state.loadingConversations
  );
  const loadingMessages = useChatStore((state) => state.loadingMessages);
  const sendingMessage = useChatStore((state) => state.sendingMessage);

  const setActiveConversation = useChatStore(
    (state) => state.setActiveConversation
  );
  const fetchConversations = useChatStore(
    (state) => state.fetchConversations
  );
  const fetchUsers = useChatStore((state) => state.fetchUsers);
  const fetchMessages = useChatStore((state) => state.fetchMessages);
  const sendMessage = useChatStore((state) => state.sendMessage);
  const upsertConversation = useChatStore(
    (state) => state.upsertConversation
  );
  const setOnlineUsers = useChatStore((state) => state.setOnlineUsers);
  const updatePresence = useChatStore((state) => state.updatePresence);

  const [messageInput, setMessageInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetchConversations();
    fetchUsers();
  }, [fetchConversations, fetchUsers]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    const socket = connectSocket(accessToken);

    const handleConversationUpdated = ({
      conversation,
      message,
    }: {
      conversation: Conversation;
      message: Message;
    }) => {
      upsertConversation(conversation, message);
    };

    const handlePresenceInitial = ({
      onlineUsers: initialOnlineUsers = [],
    }: {
      onlineUsers: string[];
    }) => {
      setOnlineUsers(initialOnlineUsers);
    };

    const handlePresenceUpdate = ({
      userId,
      status,
    }: {
      userId: string;
      status: "online" | "offline";
    }) => {
      updatePresence(userId, status);
    };

    socket.on("conversation:updated", handleConversationUpdated);
    socket.on("presence:initial", handlePresenceInitial);
    socket.on("presence:update", handlePresenceUpdate);

    return () => {
      socket.off("conversation:updated", handleConversationUpdated);
      socket.off("presence:initial", handlePresenceInitial);
      socket.off("presence:update", handlePresenceUpdate);
    };
  }, [accessToken, setOnlineUsers, updatePresence, upsertConversation]);

  useEffect(() => {
    if (selectedConversationId) {
      fetchMessages(selectedConversationId);
    }
  }, [selectedConversationId, fetchMessages]);

  const selectedConversation = useMemo(
    () =>
      conversations.find(
        (conversation) => conversation._id === selectedConversationId
      ) ?? null,
    [conversations, selectedConversationId]
  );

  const targetUser = useMemo(() => {
    if (selectedConversation) {
      return (
        selectedConversation.participants.find(
          (participant) => participant._id !== user?._id
        ) ?? null
      );
    }
    if (pendingReceiverId) {
      return users.find((item) => item._id === pendingReceiverId) ?? null;
    }
    return null;
  }, [pendingReceiverId, selectedConversation, user?._id, users]);

  const conversationMessages = selectedConversationId
    ? messagesByConversation[selectedConversationId] ?? []
    : [];

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [conversationMessages.length, selectedConversationId]);

  const handleSelectConversation = (conversationId: string) => {
    setActiveConversation(conversationId, null);
  };

  const handleSelectUser = (userId: string) => {
    const existingConversation =
      conversations.find((conversation) =>
        conversation.participants.some(
          (participant) => participant._id === userId
        )
      ) ?? null;

    if (existingConversation) {
      setActiveConversation(existingConversation._id, null);
      return;
    }

    setActiveConversation(null, userId);
  };

  const handleSubmitMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!messageInput.trim()) {
      return;
    }
    await sendMessage({ content: messageInput });
    setMessageInput("");
  };

  const isTargetOnline = targetUser
    ? onlineUsers.includes(targetUser._id)
    : false;

  const pendingConversationTitle = useMemo(() => {
    if (!pendingReceiverId) {
      return null;
    }
    const pendingUser =
      users.find((item) => item._id === pendingReceiverId) ?? null;
    return pendingUser?.displayName ?? pendingUser?.username ?? null;
  }, [pendingReceiverId, users]);

  return (
    <div className="relative min-h-svh overflow-hidden bg-gradient-to-br from-violet-100 via-white to-pink-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(124,58,237,0.25),_transparent_65%)]" />
      <div className="relative mx-auto flex min-h-svh max-w-6xl flex-col gap-6 px-4 py-6 md:flex-row md:items-stretch">
        <aside className="flex w-full flex-col rounded-3xl border border-white/60 bg-white/80 shadow-[var(--shadow-soft)] backdrop-blur md:w-80 md:flex-shrink-0">
          <div className="flex items-center justify-between rounded-t-3xl border-b border-white/60 px-6 py-5">
            <div>
              <p className="bg-gradient-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-xl font-semibold text-transparent">
                Lwent Chat
              </p>
              <p className="text-xs text-muted-foreground/90">
                {user?.displayName ?? user?.username}
              </p>
            </div>
            <div className="hidden md:block">
              <Logout />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground/80">
                Cuộc trò chuyện
              </h2>
              {loadingConversations && (
                <span className="text-xs text-muted-foreground">Đang tải…</span>
              )}
            </div>
            <div className="space-y-3">
              {conversations.length === 0 && !loadingConversations ? (
                <div className="rounded-2xl border border-dashed border-violet-200/60 bg-white/70 px-4 py-6 text-center text-sm text-muted-foreground">
                  Chưa có cuộc trò chuyện nào. Hãy chọn một người để bắt đầu.
                </div>
              ) : (
                conversations.map((conversation) => {
                  const title = getConversationTitle(
                    conversation,
                    user?._id ?? undefined
                  );
                  const preview =
                    conversation.lastMessage?.content ?? "Chưa có tin nhắn";
                  const lastMessageAt =
                    conversation.lastMessage?.createdAt ??
                    conversation.lastMessageAt;
                  const otherParticipantId = getOtherParticipantId(
                    conversation,
                    user?._id ?? undefined
                  );
                  const online = otherParticipantId
                    ? onlineUsers.includes(otherParticipantId)
                    : false;

                  return (
                    <button
                      key={conversation._id}
                      type="button"
                      onClick={() => handleSelectConversation(conversation._id)}
                      className={cn(
                        "group w-full rounded-2xl border border-transparent bg-white/60 px-4 py-3 text-left shadow-sm transition-all duration-200 hover:-translate-y-[1px] hover:border-violet-200 hover:bg-white/90 hover:shadow-md",
                        selectedConversationId === conversation._id &&
                          "border-violet-300 bg-white shadow-lg"
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-800">
                            {title}
                          </p>
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            {preview}
                          </p>
                        </div>
                        {lastMessageAt && (
                          <span className="rounded-full bg-violet-100 px-2 py-1 text-[10px] font-medium text-violet-600">
                            {formatTime(lastMessageAt)}
                          </span>
                        )}
                      </div>
                      {otherParticipantId && (
                        <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground/80">
                          <span
                            className={cn(
                              "inline-flex h-2 w-2 rounded-full transition-colors",
                              online ? "bg-emerald-500" : "bg-muted-foreground/40"
                            )}
                          />
                          <span>{online ? "Đang hoạt động" : "Ngoại tuyến"}</span>
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="rounded-b-3xl border-t border-white/60 bg-white/60 px-5 py-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground/80">
              Người dùng
            </h2>
            <div className="space-y-2">
              {users.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-violet-200/60 bg-white/70 px-4 py-4 text-center text-sm text-muted-foreground">
                  Chưa có người dùng nào khác.
                </p>
              ) : (
                users.map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => handleSelectUser(item._id)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-2xl border border-transparent bg-white/70 px-4 py-3 text-left text-sm font-medium text-slate-700 transition hover:border-violet-200 hover:bg-white",
                      pendingReceiverId === item._id &&
                        "border-violet-300 bg-white shadow-md"
                    )}
                  >
                    <span>{item.displayName ?? item.username}</span>
                    <span
                      className={cn(
                        "h-2.5 w-2.5 rounded-full transition-colors",
                        onlineUsers.includes(item._id)
                          ? "bg-emerald-500"
                          : "bg-muted-foreground/40"
                      )}
                    />
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>

        <main className="flex flex-1 flex-col overflow-hidden rounded-3xl border border-white/60 bg-white/90 shadow-[var(--shadow-soft)] backdrop-blur">
          <div className="flex items-center justify-between border-b border-white/60 px-6 py-5">
            <div>
              <p className="text-lg font-semibold text-slate-800">
                {targetUser
                  ? targetUser.displayName ?? targetUser.username
                  : pendingConversationTitle ?? "Chọn một cuộc trò chuyện"}
              </p>
              <p className="text-xs text-muted-foreground">
                {targetUser
                  ? isTargetOnline
                    ? "Đang hoạt động"
                    : "Ngoại tuyến"
                  : "Chọn một cuộc trò chuyện ở danh sách bên trái"}
              </p>
            </div>
            <div className="md:hidden">
              <Logout />
            </div>
          </div>

          <div className="relative flex-1 overflow-y-auto px-6 py-6">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom,_rgba(244,114,182,0.1),_transparent_65%)]" />
            <div className="relative">
              {selectedConversationId || pendingReceiverId ? (
                <>
                  {loadingMessages && conversationMessages.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                      Đang tải tin nhắn…
                    </div>
                  ) : conversationMessages.length === 0 ? (
                    <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-violet-200/60 bg-white/70 p-8 text-center text-sm text-muted-foreground">
                      Hãy gửi tin nhắn đầu tiên cho{" "}
                      {targetUser?.displayName ?? targetUser?.username}.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {conversationMessages.map((message: Message) => {
                        const isMine = message.sender._id === user?._id;
                        return (
                          <div
                            key={message._id}
                            className={cn(
                              "flex",
                              isMine ? "justify-end" : "justify-start"
                            )}
                          >
                            <div
                              className={cn(
                                "max-w-[75%] rounded-3xl px-5 py-3 text-sm shadow-[var(--shadow-bubble)] transition",
                                isMine
                                  ? "bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white"
                                  : "bg-white/80 text-slate-700 backdrop-blur-sm"
                              )}
                            >
                              <p className="whitespace-pre-line break-words leading-relaxed">
                                {message.content}
                              </p>
                              <span
                                className={cn(
                                  "mt-2 block text-right text-[11px] font-medium",
                                  isMine
                                    ? "text-white/80"
                                    : "text-muted-foreground/70"
                                )}
                              >
                                {formatTime(message.createdAt)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </>
              ) : (
                <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-violet-200/60 bg-white/70 p-8 text-center text-sm text-muted-foreground">
                  Chọn một cuộc trò chuyện hoặc người dùng để bắt đầu nhắn tin.
                </div>
              )}
            </div>
          </div>

          <form
            onSubmit={handleSubmitMessage}
            className="rounded-b-3xl border-t border-white/60 bg-white/80 px-6 py-5 backdrop-blur"
          >
            <div className="flex items-end gap-3">
              <textarea
                value={messageInput}
                onChange={(event) => setMessageInput(event.target.value)}
                placeholder="Nhập tin nhắn..."
                className="h-14 flex-1 resize-none rounded-2xl border border-transparent bg-white/80 px-4 py-3 text-sm shadow-sm transition focus-visible:border-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200 disabled:opacity-70"
                disabled={!selectedConversationId && !pendingReceiverId}
              />
              <Button
                type="submit"
                className="rounded-2xl px-6 py-3 shadow-sm transition hover:shadow-md"
                disabled={
                  sendingMessage ||
                  !messageInput.trim() ||
                  (!selectedConversationId && !pendingReceiverId)
                }
              >
                Gửi
              </Button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
};

export default ChatAppPage;
