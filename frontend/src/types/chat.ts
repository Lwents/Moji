import type { User } from "./user";

export interface Message {
  _id: string;
  conversation: string;
  sender: User;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  _id: string;
  participants: User[];
  lastMessage?: Message;
  lastMessageAt?: string;
  createdAt?: string;
  updatedAt?: string;
}
