export interface User {
  id: string;
  name: string;
  avatar: string;
  status?: string; // Status text
  online: boolean;
  last_seen?: string;
  created_at?: string;
  updated_at?: string;
  private_key?: string; // Only returned during registration
}

export interface Message {
  id: string;
  text: string;
  sender: 'me' | 'them';
  timestamp: Date;
  type: 'text' | 'image' | 'file' | 'system' | 'voice';
  imageUrl?: string;
  fileUrl?: string;
  fileName?: string;
  reactions?: string[];
  isStreaming?: boolean;
}

export interface Contact {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  lastSeen: string;
  online: boolean;
  status?: string; // Status text
  statusText?: string;
}

export enum CallType {
  VOICE = 'VOICE',
  VIDEO = 'VIDEO'
}

export type ViewType = 'chats' | 'status' | 'calls' | 'settings';
