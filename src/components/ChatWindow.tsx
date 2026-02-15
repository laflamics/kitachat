import React, { useState, useRef, useEffect } from 'react';
import { Contact, Message } from '../types';
import { getChatHistory, saveChatHistory, clearChatHistory, exportChatAsJSON, exportChatAsCSV, downloadFile } from '../services/storageService';
import websocketService, { WebSocketMessage } from '../services/websocketService';
import webrtcService from '../services/webrtcService';

interface ChatWindowProps {
  contact: Contact;
  isMobile: boolean;
  onBack: () => void;
  onStartCall: (type: 'VOICE' | 'VIDEO') => void;
  onUnreadMessage?: (contactId: string) => void;
}

const EMOJIS = ['❤️', '👍', '😂', '🔥', '🙌', '✨', '🤔', '🚀', '😍', '🎉'];

const ChatWindow: React.FC<ChatWindowProps> = ({ contact, isMobile, onBack, onStartCall, onUnreadMessage }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [fullImageUrl, setFullImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Load chat history from localStorage
    const history = getChatHistory(contact.id);
    setMessages(history.length > 0 ? history : [{
      id: '1',
      text: `Hey! I'm ${contact.name}. Excited to assist you today. 🚀`,
      sender: 'them',
      timestamp: new Date(),
      type: 'text'
    }]);
  }, [contact.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Save messages to localStorage whenever they change
  useEffect(() => {
    if (messages.length > 0) {
      saveChatHistory(contact.id, messages);
    }
  }, [messages, contact.id]);

  // WebSocket setup - receive messages and save to localStorage
  useEffect(() => {
    const unsubscribeMessage = websocketService.onMessage((wsMsg) => {
      if (wsMsg.type === 'message' && (wsMsg.from_id === contact.id || wsMsg.to_id === contact.id)) {
        console.log('ChatWindow: Received message from WebSocket:', wsMsg);
        console.log('Message details - type:', wsMsg.msg_type, 'file_url:', wsMsg.file_url, 'file_name:', wsMsg.file_name);
        
        const messageType = (wsMsg.msg_type || 'text') as 'text' | 'image' | 'file' | 'system' | 'voice';
        
        const newMessage: Message = {
          id: wsMsg.message_id || Date.now().toString(),
          text: wsMsg.text || '',
          sender: wsMsg.from_id === contact.id ? 'them' : 'me',
          timestamp: new Date(wsMsg.timestamp),
          type: messageType,
          imageUrl: messageType === 'image' ? wsMsg.file_url : undefined,
          fileUrl: messageType === 'file' ? wsMsg.file_url : undefined,
          fileName: wsMsg.file_name
        };

        console.log('Processed message:', newMessage);

        setMessages(prev => {
          // Check if message already exists
          if (prev.some(m => m.id === newMessage.id)) {
            console.log('Message already exists, skipping');
            return prev;
          }
          console.log('Adding new message to chat');
          return [...prev, newMessage];
        });

        // Show notification if message from contact
        if (wsMsg.from_id === contact.id) {
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(`Message from ${contact.name}`, {
              body: wsMsg.text,
              icon: contact.avatar,
              tag: `chat-${contact.id}`
            });
          }
          // Trigger unread count
          onUnreadMessage?.(contact.id);
        }
      } else if (wsMsg.type === 'reaction' && (wsMsg.from_id === contact.id || wsMsg.to_id === contact.id)) {
        console.log('ChatWindow: Received reaction:', wsMsg);
        
        // Update message with reaction
        setMessages(prev => prev.map(m => 
          m.id === wsMsg.message_id 
            ? { ...m, reactions: [...(m.reactions || []), wsMsg.reaction || ''].slice(-3) } 
            : m
        ));
      }
    });

    const unsubscribeStatus = websocketService.onStatusChange((status) => {
      setIsOnline(status === 'connected');
    });

    return () => {
      unsubscribeMessage();
      unsubscribeStatus();
    };
  }, [contact.id, contact.name, contact.avatar]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim()) return;

    const text = inputValue;
    setInputValue('');
    setShowEmojiPicker(false);

    // Send via REST API (don't add to UI yet, wait for server response)
    try {
      const token = localStorage.getItem('auth_token');
      const apiUrl = (import.meta.env.VITE_API_URL as string) || 'http://localhost:8080/api';
      
      await fetch(`${apiUrl}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          to_id: contact.id,
          text: text
        })
      });
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file size (50MB max)
      if (file.size > 50 * 1024 * 1024) {
        alert('File too large! Maximum size is 50MB');
        return;
      }
      uploadFileToCloudinary(file);
    }
    // Reset input so same file can be selected again
    e.target.value = '';
  };

  const uploadFileToCloudinary = async (file: File) => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const token = localStorage.getItem('auth_token');
      const apiUrl = (import.meta.env.VITE_API_URL as string) || 'http://localhost:8080/api';
      
      // Create FormData for file upload
      const formData = new FormData();
      formData.append('file', file);

      console.log('Uploading file to server:', file.name, 'size:', file.size, 'type:', file.type);
      
      // Simulate progress for better UX
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch(`${apiUrl}/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Upload failed:', response.status, errorText);
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('Upload response:', data);
      const fileUrl = data.url;

      if (!fileUrl || fileUrl === '') {
        console.error('No URL returned from upload, response:', data);
        throw new Error('No URL returned from server');
      }

      console.log('File uploaded successfully, URL length:', fileUrl.length);

      // Determine file type
      const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'];
      const fileName = file.name.toLowerCase();
      const isImage = file.type.startsWith('image/') || imageExtensions.some(ext => fileName.endsWith(ext));
      
      let messageType = 'file';
      let displayText = `📎 ${file.name}`;
      
      if (isImage) {
        messageType = 'image';
        displayText = `📷 ${file.name}`;
      } else if (file.type === 'application/pdf' || fileName.endsWith('.pdf')) {
        displayText = `📄 ${file.name}`;
      }

      console.log('Sending message:', { type: messageType, fileName: file.name });

      // Send file message via REST API
      const messagePayload = {
        to_id: contact.id,
        text: displayText,
        type: messageType,
        file_url: fileUrl,
        file_name: file.name
      };
      console.log('Sending file message payload:', messagePayload);
      
      const msgResponse = await fetch(`${apiUrl}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(messagePayload)
      });

      if (!msgResponse.ok) {
        console.error('Failed to send message:', msgResponse.status);
        throw new Error('Failed to send message');
      }
      
      console.log('Message sent successfully');
    } catch (error) {
      console.error('Error uploading file:', error);
      alert('Failed to upload file: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const clearChat = () => {
    clearChatHistory(contact.id);
    setMessages([]);
    setShowMenu(false);
  };

  const handleExportJSON = () => {
    const json = exportChatAsJSON(contact.id);
    downloadFile(json, `${contact.name}_chat_${new Date().toISOString().split('T')[0]}.json`);
    setShowMenu(false);
  };

  const handleExportCSV = () => {
    const csv = exportChatAsCSV(contact.id, contact.name);
    downloadFile(csv, `${contact.name}_chat_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
    setShowMenu(false);
  };

  const addReaction = (msgId: string, emoji: string) => {
    // Update local state immediately
    setMessages(prev => prev.map(m => 
      m.id === msgId ? { ...m, reactions: [...(m.reactions || []), emoji].slice(-3) } : m
    ));

    // Send reaction via WebSocket
    if (websocketService.isConnected()) {
      const reactionMessage = {
        type: 'reaction',
        from_id: '', // Will be set by server
        to_id: contact.id,
        message_id: msgId,
        reaction: emoji,
        timestamp: new Date().toISOString()
      };

      // Send via WebSocket (we need to add a method for this)
      const ws = (websocketService as any).ws;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(reactionMessage));
        console.log('Reaction sent:', reactionMessage);
      }
    }
  };

  const addEmoji = (emoji: string) => {
    setInputValue(prev => prev + emoji);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#020617] relative">
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
        className="hidden" 
      />

      {/* Full Image Modal */}
      {fullImageUrl && (
        <div 
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setFullImageUrl(null)}
        >
          <button 
            className="absolute top-4 right-4 text-white text-3xl hover:text-gray-300 transition-colors"
            onClick={() => setFullImageUrl(null)}
          >
            <i className="fas fa-times"></i>
          </button>
          <img 
            src={fullImageUrl} 
            className="max-w-full max-h-full object-contain rounded-lg"
            alt="Full size"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/5 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[30%] h-[30%] bg-purple-600/5 blur-[100px] rounded-full"></div>
      </div>

      <header className="px-3 md:px-6 py-3 md:py-4 bg-slate-900/60 backdrop-blur-xl border-b border-slate-800 z-20 flex items-center justify-between">
        <div className="flex items-center space-x-2 md:space-x-4">
          {isMobile && (
            <button onClick={onBack} className="p-2 text-slate-400 hover:text-white transition-colors mr-1">
              <i className="fas fa-arrow-left"></i>
            </button>
          )}
          <div className="relative flex-shrink-0">
            <img src={contact.avatar} className="w-9 h-9 md:w-11 md:h-11 rounded-xl object-cover border border-slate-700/50" alt="" />
            {contact.online && <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-slate-900 rounded-full"></div>}
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-slate-100 text-sm md:text-base truncate">{contact.name}</h2>
            <p className="text-[9px] md:text-[10px] text-slate-400 truncate">
              {isOnline ? (
                <span className="text-green-400">● Online</span>
              ) : contact.online ? (
                'Online'
              ) : (
                contact.lastSeen
              )}
              {contact.status && (
                <span className="ml-2 italic">• {contact.status}</span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-1 md:space-x-2">
          <button 
            onClick={async () => {
              try {
                await webrtcService.startCall(contact.id, true);
                onStartCall('VIDEO');
              } catch (error: any) {
                console.error('Failed to start video call:', error);
                alert(error.message || 'Gagal memulai video call. Pastikan browser memiliki izin akses kamera dan mikrofon.');
              }
            }} 
            className="p-2 md:p-2.5 text-slate-400 hover:text-indigo-400 transition-colors"
            title="Video Call"
          >
            <i className="fas fa-video text-sm md:text-base"></i>
          </button>
          <button 
            onClick={async () => {
              try {
                await webrtcService.startCall(contact.id, false);
                onStartCall('VOICE');
              } catch (error: any) {
                console.error('Failed to start voice call:', error);
                alert(error.message || 'Gagal memulai voice call. Pastikan browser memiliki izin akses mikrofon.');
              }
            }} 
            className="p-2 md:p-2.5 text-slate-400 hover:text-indigo-400 transition-colors"
            title="Voice Call"
          >
            <i className="fas fa-phone-alt text-sm md:text-base"></i>
          </button>
          <div className="relative">
            <button 
              onClick={() => setShowMenu(!showMenu)}
              className={`p-2 md:p-2.5 transition-colors ${showMenu ? 'text-indigo-400' : 'text-slate-400 hover:text-indigo-400'}`}
            >
              <i className="fas fa-ellipsis-v text-sm md:text-base"></i>
            </button>
            {showMenu && (
              <div className="absolute top-full right-0 mt-2 w-48 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden py-1">
                <button className="w-full px-4 py-2.5 text-left text-sm text-slate-300 hover:bg-slate-800 flex items-center">
                  <i className="fas fa-user-circle w-6"></i> Contact Info
                </button>
                <button className="w-full px-4 py-2.5 text-left text-sm text-slate-300 hover:bg-slate-800 flex items-center">
                  <i className="fas fa-bell-slash w-6"></i> Mute Notifications
                </button>
                <button 
                  onClick={handleExportJSON}
                  className="w-full px-4 py-2.5 text-left text-sm text-indigo-400 hover:bg-slate-800 flex items-center"
                >
                  <i className="fas fa-download w-6"></i> Export as JSON
                </button>
                <button 
                  onClick={handleExportCSV}
                  className="w-full px-4 py-2.5 text-left text-sm text-indigo-400 hover:bg-slate-800 flex items-center"
                >
                  <i className="fas fa-file-csv w-6"></i> Export as CSV
                </button>
                <button 
                  onClick={clearChat}
                  className="w-full px-4 py-2.5 text-left text-sm text-red-400 hover:bg-red-500/10 flex items-center"
                >
                  <i className="fas fa-trash-alt w-6"></i> Clear Chat
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 md:space-y-6 z-10 custom-scrollbar" onClick={() => {setShowEmojiPicker(false); setShowMenu(false);}}>
        {messages.map((msg) => (
          <div 
            key={msg.id}
            className={`group flex flex-col ${msg.sender === 'me' ? 'items-end' : 'items-start'}`}
          >
            <div className={`relative max-w-[85%] md:max-w-[75%] px-3.5 py-2.5 rounded-2xl shadow-xl transition-all ${
              msg.sender === 'me' 
                ? 'bg-indigo-600 text-white rounded-tr-none' 
                : 'bg-slate-800/80 text-slate-200 backdrop-blur-sm rounded-tl-none border border-slate-700/50'
            }`}>
              {msg.type === 'image' && msg.imageUrl && (
                <img 
                  src={msg.imageUrl} 
                  className="rounded-xl mb-3 w-full border border-white/10 max-h-64 object-cover cursor-pointer hover:scale-[1.02] transition-transform" 
                  alt="" 
                  onClick={() => setFullImageUrl(msg.imageUrl!)}
                />
              )}
              {msg.type === 'file' && msg.fileUrl && (
                <a 
                  href={msg.fileUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center space-x-3 p-3 bg-white/10 rounded-lg hover:bg-white/20 transition-colors mb-2"
                >
                  <div className="w-10 h-10 flex items-center justify-center bg-white/10 rounded-lg">
                    {msg.fileName?.toLowerCase().endsWith('.pdf') ? (
                      <i className="fas fa-file-pdf text-red-400 text-xl"></i>
                    ) : msg.fileName?.toLowerCase().match(/\.(doc|docx)$/) ? (
                      <i className="fas fa-file-word text-blue-400 text-xl"></i>
                    ) : msg.fileName?.toLowerCase().match(/\.(xls|xlsx)$/) ? (
                      <i className="fas fa-file-excel text-green-400 text-xl"></i>
                    ) : msg.fileName?.toLowerCase().match(/\.(zip|rar|7z)$/) ? (
                      <i className="fas fa-file-archive text-yellow-400 text-xl"></i>
                    ) : (
                      <i className="fas fa-file text-slate-400 text-xl"></i>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{msg.fileName || 'Download'}</div>
                    <div className="text-xs opacity-70">Click to download</div>
                  </div>
                  <i className="fas fa-download text-sm"></i>
                </a>
              )}
              <div className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</div>
              
              {msg.reactions && msg.reactions.length > 0 && (
                <div className="absolute -bottom-2 left-2 flex -space-x-1">
                  {msg.reactions.map((r, i) => (
                    <span key={i} className="bg-slate-700 text-[9px] p-0.5 px-1 rounded-full border border-slate-600 shadow-lg">{r}</span>
                  ))}
                </div>
              )}

              <div className={`absolute top-0 opacity-0 group-hover:opacity-100 transition-opacity flex items-center space-x-1 ${msg.sender === 'me' ? 'right-full mr-2' : 'left-full ml-2'}`}>
                <button onClick={() => addReaction(msg.id, '❤️')} className="w-7 h-7 flex items-center justify-center text-xs bg-slate-800 rounded-full hover:bg-slate-700 border border-slate-700">❤️</button>
                <button onClick={() => addReaction(msg.id, '👍')} className="w-7 h-7 flex items-center justify-center text-xs bg-slate-800 rounded-full hover:bg-slate-700 border border-slate-700">👍</button>
              </div>
            </div>
            <div className="flex items-center mt-1.5 space-x-1 px-1">
              <span className="text-[9px] text-slate-500">
                {(typeof msg.timestamp === 'string' ? new Date(msg.timestamp) : msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              {msg.sender === 'me' && <i className="fas fa-check-double text-indigo-500 text-[8px]"></i>}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex space-x-1.5 p-3 bg-slate-800/50 rounded-2xl w-14 animate-pulse">
            <div className="w-1 h-1 bg-indigo-500 rounded-full"></div>
            <div className="w-1 h-1 bg-indigo-500 rounded-full"></div>
            <div className="w-1 h-1 bg-indigo-500 rounded-full"></div>
          </div>
        )}
        {isUploading && (
          <div className="flex items-end">
            <div className="max-w-[85%] md:max-w-[75%] px-4 py-3 rounded-2xl bg-indigo-600 text-white rounded-tr-none shadow-xl">
              <div className="flex items-center space-x-3 mb-2">
                <i className="fas fa-cloud-upload-alt text-lg"></i>
                <span className="text-sm font-medium">Uploading file...</span>
              </div>
              <div className="w-full bg-indigo-800 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-white h-full transition-all duration-300 ease-out"
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
              <div className="text-xs text-indigo-200 mt-1">{uploadProgress}%</div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 md:p-4 bg-slate-900/90 backdrop-blur-xl border-t border-slate-800 z-20">
        <div className="max-w-4xl mx-auto relative">
          {showEmojiPicker && (
            <div className="absolute bottom-full left-0 mb-4 bg-slate-900 border border-slate-800 p-3 rounded-2xl shadow-2xl flex space-x-3 z-30">
              {EMOJIS.map(e => (
                <button 
                  key={e} 
                  onClick={() => addEmoji(e)} 
                  className="text-xl hover:scale-125 transition-transform"
                >
                  {e}
                </button>
              ))}
            </div>
          )}
          
          <div className="flex items-end space-x-2 md:space-x-3">
            <div className="flex space-x-0.5 mb-1">
              <button 
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className={`p-2 transition-colors ${showEmojiPicker ? 'text-indigo-400' : 'text-slate-500 hover:text-indigo-400'}`}
              >
                <i className="far fa-smile text-lg"></i>
              </button>
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-slate-500 hover:text-indigo-400"
              >
                <i className="fas fa-paperclip text-lg"></i>
              </button>
            </div>
            <div className="flex-1 bg-slate-950/50 rounded-2xl border border-slate-800 p-1 focus-within:border-indigo-500/50 transition-all flex items-center">
              <textarea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                placeholder="Message..."
                className="w-full bg-transparent text-slate-200 py-2.5 px-3 focus:outline-none text-sm resize-none max-h-32"
                rows={1}
              />
            </div>
            <button 
              onClick={() => handleSendMessage()}
              className={`mb-1 w-11 h-11 md:w-12 md:h-12 rounded-xl flex items-center justify-center transition-all shadow-lg ${
                inputValue.trim() ? 'bg-indigo-600 text-white shadow-indigo-500/30 active:scale-95' : 'bg-slate-800 text-slate-500 shadow-black/20'
              }`}
            >
              <i className={`fas ${inputValue.trim() ? 'fa-paper-plane' : 'fa-microphone'}`}></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;
