import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import LiveCall from './components/LiveCall';
import LoginScreen from './components/LoginScreen';
import { Contact, CallType, ViewType, Message } from './types';
import { INITIAL_CONTACTS } from './constants';
import { isAuthenticated, logoutUser } from './services/authService';
import websocketService, { WebSocketMessage } from './services/websocketService';
import { getChatHistory, saveChatHistory, getAddedFriends, saveAddedFriends } from './services/storageService';
import webrtcService from './services/webrtcService';

const App: React.FC = () => {
  const [activeContact, setActiveContact] = useState<Contact | null>(INITIAL_CONTACTS[0]);
  const [activeCall, setActiveCall] = useState<{ type: CallType; contact: Contact; isIncoming?: boolean; offer?: string } | null>(null);
  const [currentView, setCurrentView] = useState<ViewType>('chats');
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [authenticated, setAuthenticated] = useState(isAuthenticated());
  const [contactsRefreshKey, setContactsRefreshKey] = useState(0);
  const [onUnreadMessage, setOnUnreadMessage] = useState<((contactId: string) => void) | null>(null);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (isMobile) {
      setActiveContact(null);
    }
  }, []);

  // Connect WebSocket when authenticated
  useEffect(() => {
    if (authenticated) {
      // Request notification permission
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }

      websocketService.connect().catch((error) => {
        console.error('Failed to connect WebSocket:', error);
      });

      return () => {
        websocketService.disconnect();
      };
    }
  }, [authenticated]);

  // Handle incoming WebSocket messages at app level
  useEffect(() => {
    if (!authenticated) return;

    const unsubscribe = websocketService.onMessage((wsMsg: WebSocketMessage) => {
      console.log('App received WebSocket message:', wsMsg);
      if (wsMsg.type === 'message') {
        const senderId = wsMsg.from_id;
        console.log('Processing message from:', senderId);
        
        // Get existing chat history for this sender
        const existingMessages = getChatHistory(senderId);
        
        // Create new message object
        const newMessage: Message = {
          id: wsMsg.message_id || Date.now().toString(),
          text: wsMsg.text || '',
          sender: 'them',
          timestamp: new Date(wsMsg.timestamp),
          type: 'text',
        };

        console.log('Saving message:', newMessage);

        // Save message to localStorage
        const updatedMessages = [...existingMessages, newMessage];
        saveChatHistory(senderId, updatedMessages);

        // Check if sender is already in added friends
        const addedFriends = getAddedFriends();
        const senderExists = addedFriends.some(f => f.id === senderId);

        if (!senderExists) {
          // Auto-add sender as contact if not already added
          // We'll need to fetch user info from backend or use a placeholder
          const newContact: Contact = {
            id: senderId,
            name: `User ${senderId.substring(0, 8)}`, // Placeholder name
            avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + senderId,
            online: true,
            lastSeen: new Date().toLocaleString(),
            lastMessage: 'No messages yet',
          };

          const updatedFriends = [...addedFriends, newContact];
          saveAddedFriends(updatedFriends);
          console.log('Auto-added new contact:', newContact);
        }

        // Trigger sidebar refresh
        setContactsRefreshKey(prev => prev + 1);
      } else if (wsMsg.type === 'call_offer') {
        // Handle incoming call
        console.log('Incoming call from:', wsMsg.from_id);
        const addedFriends = getAddedFriends();
        const caller = addedFriends.find(f => f.id === wsMsg.from_id);
        if (caller) {
          setActiveCall({
            type: wsMsg.call_type === 'video' ? CallType.VIDEO : CallType.VOICE,
            contact: caller,
            isIncoming: true,
            offer: wsMsg.sdp
          });
        }
      } else if (wsMsg.type === 'call_answer') {
        console.log('Call answer received');
        webrtcService.handleAnswer(wsMsg.sdp || '');
      } else if (wsMsg.type === 'ice_candidate') {
        console.log('ICE candidate received');
        webrtcService.handleIceCandidate(wsMsg.candidate || '');
      } else if (wsMsg.type === 'call_end') {
        console.log('Call ended by peer');
        // Cleanup without notifying peer (they already know)
        webrtcService.endCall('', false);
        setActiveCall(null);
      }
    });

    return () => unsubscribe();
  }, [authenticated]);

  const handleLogout = async () => {
    await logoutUser();
    setAuthenticated(false);
  };

  const handleBackToList = () => {
    setActiveContact(null);
  };

  if (!authenticated) {
    return <LoginScreen onLoginSuccess={() => setAuthenticated(true)} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950 font-sans text-slate-200">
      {/* Sidebar logic: Visible on desktop, or on mobile only if no contact is selected */}
      <div className={`${isMobile && activeContact ? 'hidden' : 'flex'} w-full md:w-auto h-full`}>
        <Sidebar 
          key={contactsRefreshKey}
          activeContactId={activeContact?.id || ''} 
          onSelectContact={setActiveContact} 
          currentView={currentView}
          onViewChange={setCurrentView}
          onLogout={handleLogout}
        />
      </div>

      {/* Main Content: Visible on desktop, or on mobile only if a contact is selected */}
      <main className={`${isMobile && !activeContact ? 'hidden' : 'flex'} flex-1 flex-col h-full border-l border-slate-900 bg-[#020617]`}>
        {activeContact && currentView === 'chats' ? (
          <ChatWindow 
            contact={activeContact} 
            isMobile={isMobile}
            onBack={handleBackToList}
            onStartCall={(type) => setActiveCall({ type: type === 'VOICE' ? CallType.VOICE : CallType.VIDEO, contact: activeContact })}
            onUnreadMessage={onUnreadMessage}
          />
        ) : (
          /* Empty state only for desktop */
          <div className="hidden md:flex flex-1 flex-col items-center justify-center relative">
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <div className="absolute top-[20%] left-[20%] w-[30%] h-[30%] bg-indigo-600/5 blur-[120px] rounded-full"></div>
            </div>
            <div className="text-center z-10 px-6">
              <div className="w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-2xl overflow-hidden">
                 <img src="/kitachat.png" alt="Kita Chat" className="w-full h-full object-cover" />
              </div>
              <h1 className="text-4xl font-extrabold text-white mb-4 tracking-tight">Kita Chat</h1>
              <p className="text-slate-500 max-w-md mx-auto leading-relaxed">
                The next generation of modern communication. Chat, create, and call with ease.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Call Overlay */}
      {activeCall && (
        <LiveCall 
          contactId={activeCall.contact.id}
          contactName={activeCall.contact.name}
          contactAvatar={activeCall.contact.avatar}
          type={activeCall.type === CallType.VOICE ? 'VOICE' : 'VIDEO'}
          isIncoming={activeCall.isIncoming}
          onEndCall={() => setActiveCall(null)}
          onAccept={async () => {
            if (activeCall.offer) {
              try {
                await webrtcService.answerCall(
                  activeCall.contact.id, 
                  activeCall.offer,
                  activeCall.type === CallType.VIDEO
                );
              } catch (error: any) {
                console.error('Failed to answer call:', error);
                alert(error.message || 'Gagal menerima call. Pastikan browser memiliki izin akses kamera dan mikrofon.');
                setActiveCall(null);
              }
            }
          }}
          onReject={() => {
            webrtcService.endCall(activeCall.contact.id, true);
            setActiveCall(null);
          }}
        />
      )}
    </div>
  );
};

export default App;
