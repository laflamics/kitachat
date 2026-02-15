import { Message } from '../types';

const STORAGE_KEY_PREFIX = 'kitachat_';

export const getChatHistory = (contactId: string): Message[] => {
  try {
    const key = `${STORAGE_KEY_PREFIX}${contactId}`;
    const data = localStorage.getItem(key);
    if (!data) return [];
    
    const messages = JSON.parse(data);
    // Convert timestamp strings back to Date objects
    return messages.map((msg: any) => ({
      ...msg,
      timestamp: typeof msg.timestamp === 'string' ? new Date(msg.timestamp) : msg.timestamp
    }));
  } catch (error) {
    console.error('Error reading chat history:', error);
    return [];
  }
};

export const saveChatHistory = (contactId: string, messages: Message[]): void => {
  try {
    const key = `${STORAGE_KEY_PREFIX}${contactId}`;
    localStorage.setItem(key, JSON.stringify(messages));
  } catch (error) {
    console.error('Error saving chat history:', error);
  }
};

export const addMessage = (contactId: string, message: Message): void => {
  const history = getChatHistory(contactId);
  history.push(message);
  saveChatHistory(contactId, history);
};

export const clearChatHistory = (contactId: string): void => {
  try {
    const key = `${STORAGE_KEY_PREFIX}${contactId}`;
    localStorage.removeItem(key);
  } catch (error) {
    console.error('Error clearing chat history:', error);
  }
};

export const exportAllChats = (): string => {
  try {
    const allChats: Record<string, Message[]> = {};
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_KEY_PREFIX)) {
        const contactId = key.replace(STORAGE_KEY_PREFIX, '');
        const data = localStorage.getItem(key);
        if (data) {
          allChats[contactId] = JSON.parse(data);
        }
      }
    }

    return JSON.stringify(allChats, null, 2);
  } catch (error) {
    console.error('Error exporting chats:', error);
    return '{}';
  }
};

export const exportChatAsJSON = (contactId: string): string => {
  try {
    const messages = getChatHistory(contactId);
    return JSON.stringify(messages, null, 2);
  } catch (error) {
    console.error('Error exporting chat:', error);
    return '[]';
  }
};

export const exportChatAsCSV = (contactId: string, contactName: string): string => {
  try {
    const messages = getChatHistory(contactId);
    let csv = 'Timestamp,Sender,Message Type,Content\n';
    
    messages.forEach(msg => {
      const timestamp = new Date(msg.timestamp).toISOString();
      const sender = msg.sender === 'me' ? 'You' : contactName;
      const type = msg.type;
      const content = msg.text.replace(/"/g, '""'); // Escape quotes
      csv += `"${timestamp}","${sender}","${type}","${content}"\n`;
    });

    return csv;
  } catch (error) {
    console.error('Error exporting chat as CSV:', error);
    return '';
  }
};

export const downloadFile = (content: string, filename: string, mimeType: string = 'application/json'): void => {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error downloading file:', error);
  }
};

export const importChatsFromJSON = (jsonContent: string): boolean => {
  try {
    const chats = JSON.parse(jsonContent);
    
    for (const [contactId, messages] of Object.entries(chats)) {
      if (Array.isArray(messages)) {
        const key = `${STORAGE_KEY_PREFIX}${contactId}`;
        localStorage.setItem(key, JSON.stringify(messages));
      }
    }
    
    return true;
  } catch (error) {
    console.error('Error importing chats:', error);
    return false;
  }
};


const ADDED_FRIENDS_KEY = 'kitachat_added_friends';

export const getAddedFriends = (): any[] => {
  try {
    const data = localStorage.getItem(ADDED_FRIENDS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error reading added friends:', error);
    return [];
  }
};

export const saveAddedFriends = (friends: any[]): void => {
  try {
    localStorage.setItem(ADDED_FRIENDS_KEY, JSON.stringify(friends));
  } catch (error) {
    console.error('Error saving added friends:', error);
  }
};
