import React, { useState } from 'react';
import { Contact, ViewType } from '../types';
import { INITIAL_CONTACTS } from '../constants';
import { exportAllChats, importChatsFromJSON, downloadFile, getChatHistory, saveChatHistory } from '../services/storageService';
import QRCode from 'qrcode';

interface SidebarProps {
  activeContactId: string;
  onSelectContact: (contact: Contact) => void;
  currentView: ViewType;
  onViewChange: (view: ViewType) => void;
  onLogout: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeContactId, onSelectContact, currentView, onViewChange, onLogout }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [addFriendTab, setAddFriendTab] = useState<'search' | 'code' | 'scan'>('search');
  const [codeInput, setCodeInput] = useState('');
  const [addedFriends, setAddedFriends] = useState<Contact[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Load current user and friends on mount
  React.useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const token = localStorage.getItem('auth_token');
        const response = await fetch('http://localhost:8080/api/users/me', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        const data = await response.json();
        setCurrentUser(data.user);
        setEditName(data.user.name);
        setEditStatus(data.user.status || '');
      } catch (error) {
        console.error('Failed to load user:', error);
      }
    };
    
    const loadFriends = async () => {
      try {
        const token = localStorage.getItem('auth_token');
        const response = await fetch('http://localhost:8080/api/friends', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        const data = await response.json();
        
        // Convert friends to Contact format
        const friendContacts: Contact[] = (data.friends || []).map((friend: any) => ({
          id: friend.id,
          name: friend.name,
          avatar: friend.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${friend.id}`,
          status: friend.status || '',
          online: friend.online,
          lastSeen: friend.last_seen || 'Recently',
          lastMessage: 'No messages yet'
        }));
        
        setAddedFriends(friendContacts);
        console.log('Loaded friends:', friendContacts);
      } catch (error) {
        console.error('Failed to load friends:', error);
      }
    };
    
    loadCurrentUser();
    loadFriends();
  }, []);

  const handleGenerateCode = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      const response = await fetch('http://localhost:8080/api/codes/generate', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to generate code');
      }
      
      const data = await response.json();
      setGeneratedCode(data.code);
      
      // Generate QR code
      try {
        const qrDataUrl = await QRCode.toDataURL(data.code, {
          width: 200,
          margin: 2,
          color: {
            dark: '#6366f1', // indigo-500
            light: '#ffffff'
          }
        });
        setQrCodeUrl(qrDataUrl);
      } catch (qrError) {
        console.error('Failed to generate QR code:', qrError);
      }
      
      // Show success message
      console.log('New invite code generated:', data.code);
    } catch (error) {
      console.error('Failed to generate code:', error);
      alert('Failed to generate invite code. Please try again.');
    }
  };

  const handleSaveProfile = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      const response = await fetch(`http://localhost:8080/api/users/${currentUser.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          name: editName,
          status: editStatus
        })
      });
      const data = await response.json();
      setCurrentUser(data.user);
      setEditMode(false);
    } catch (error) {
      console.error('Failed to save profile:', error);
    }
  };

  const filteredContacts = addedFriends.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const saveAddedFriends = (friends: Contact[]) => {
    setAddedFriends(friends);
    localStorage.setItem('kitachat_added_friends', JSON.stringify(friends));
  };

  const handleDeleteContact = (contactId: string) => {
    const updatedFriends = addedFriends.filter(f => f.id !== contactId);
    saveAddedFriends(updatedFriends);
  };

  const markAsRead = (contactId: string) => {
    setUnreadCounts(prev => ({
      ...prev,
      [contactId]: 0
    }));
  };

  const addUnread = (contactId: string) => {
    setUnreadCounts(prev => ({
      ...prev,
      [contactId]: (prev[contactId] || 0) + 1
    }));
  };

  const handleSearchUsers = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const token = localStorage.getItem('auth_token');
      const response = await fetch(`http://localhost:8080/api/users/search?q=${encodeURIComponent(query)}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      setSearchResults(data.users || []);
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddFriend = (user: any) => {
    // Create a contact from the user
    const newContact: Contact = {
      id: user.id,
      name: user.name || user.email || user.phone || `User ${user.id.slice(0, 8)}`,
      avatar: user.avatar || 'https://i.pravatar.cc/150?u=' + user.id,
      lastMessage: 'No messages yet',
      lastSeen: user.online ? 'Online' : user.last_seen,
      online: user.online,
      statusText: 'Just added'
    };
    
    // Check if there's existing chat history with this user (from INITIAL_CONTACTS)
    // and merge it to the new contact ID
    const existingContact = INITIAL_CONTACTS.find(c => c.name === user.name);
    if (existingContact) {
      const existingHistory = getChatHistory(existingContact.id);
      if (existingHistory.length > 0) {
        saveChatHistory(user.id, existingHistory);
      }
    }
    
    // Add to added friends list
    const updatedFriends = [...addedFriends, newContact];
    saveAddedFriends(updatedFriends);
    
    onSelectContact(newContact);
    setShowAddFriend(false);
    setSearchResults([]);
  };

  const handleAddFriendByCode = async () => {
    if (!codeInput.trim()) return;

    try {
      const token = localStorage.getItem('auth_token');
      const response = await fetch('http://localhost:8080/api/codes/add-friend', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ code: codeInput })
      });
      const data = await response.json();
      
      if (response.ok) {
        const newContact: Contact = {
          id: data.user.id,
          name: data.user.name || `User ${data.user.id.slice(0, 8)}`,
          avatar: data.user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${data.user.id}`,
          lastMessage: 'No messages yet',
          lastSeen: data.user.online ? 'Online' : data.user.last_seen,
          online: data.user.online,
          statusText: 'Just added'
        };
        
        // Add to friend list
        const updatedFriends = [...addedFriends, newContact];
        setAddedFriends(updatedFriends);
        
        onSelectContact(newContact);
        setShowAddFriend(false);
        setCodeInput('');
        
        alert(`Added ${newContact.name} as friend!`);
      } else {
        alert(data.error || 'Invalid or expired code');
      }
    } catch (error) {
      console.error('Failed to add friend by code:', error);
      alert('Failed to add friend');
    }
  };

  const handleBackupAll = () => {
    const backup = exportAllChats();
    downloadFile(backup, `kitachat_backup_${new Date().toISOString().split('T')[0]}.json`);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const content = reader.result as string;
        if (importChatsFromJSON(content)) {
          alert('Chats imported successfully! Refresh to see changes.');
          window.location.reload();
        } else {
          alert('Failed to import chats. Please check the file format.');
        }
      };
      reader.readAsText(file);
    }
  };

  const handleScanQRCode = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          
          ctx.drawImage(img, 0, 0);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          
          // Import jsqr dynamically
          const jsQR = (await import('jsqr')).default;
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          
          if (code) {
            // Code should be 4 digits
            const codeStr = code.data.slice(-4);
            if (/^\d{4}$/.test(codeStr)) {
              setCodeInput(codeStr);
              setAddFriendTab('code');
              // Auto submit
              setTimeout(() => handleAddFriendByCode(), 100);
            } else {
              alert('Invalid QR code format');
            }
          } else {
            alert('No QR code found in image');
          }
        };
        img.src = reader.result as string;
      } catch (error) {
        console.error('Error scanning QR code:', error);
        alert('Failed to scan QR code');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const token = localStorage.getItem('auth_token');
      const formData = new FormData();
      formData.append('avatar', file);

      console.log('Uploading avatar:', file.name, file.size);

      const response = await fetch(`http://localhost:8080/api/users/${currentUser.id}/avatar`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      console.log('Upload response:', response.status);
      const data = await response.json();
      console.log('Upload result:', data);

      if (response.ok) {
        setCurrentUser(data.user);
        alert('Avatar updated successfully!');
      } else {
        alert('Failed to upload avatar: ' + (data.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error uploading avatar:', error);
      alert('Failed to upload avatar: ' + (error as any).message);
    }
  };

  const renderViewContent = () => {
    switch (currentView) {
      case 'chats':
        return (
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {filteredContacts.length > 0 ? (
              filteredContacts.map((contact) => (
                <div 
                  key={contact.id}
                  className={`mx-2 md:mx-3 mb-1 group flex items-center p-3 md:p-4 rounded-2xl cursor-pointer transition-all active:scale-[0.98] ${activeContactId === contact.id ? 'bg-indigo-600/20 border border-indigo-500/20 shadow-lg' : 'hover:bg-slate-800/50 border border-transparent'}`}
                >
                  <div 
                    onClick={() => {
                      onSelectContact(contact);
                      markAsRead(contact.id);
                    }}
                    className="flex-1 flex items-center min-w-0"
                  >
                    <div className="relative flex-shrink-0">
                      <img src={contact.avatar} alt="" className="w-12 h-12 md:w-14 md:h-14 rounded-2xl object-cover mr-3 md:mr-4 border border-slate-700/50" />
                      {contact.online && (
                        <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-green-500 border-2 border-slate-950 rounded-full"></div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline mb-0.5">
                        <h3 className="font-bold text-slate-100 truncate text-sm md:text-base">{contact.name}</h3>
                        <span className="text-[10px] text-slate-500 ml-2">12:45</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{contact.lastMessage}</p>
                    </div>
                  </div>
                  {unreadCounts[contact.id] > 0 && (
                    <div className="ml-2 px-2 py-1 bg-indigo-600 rounded-full text-xs font-bold text-white">
                      {unreadCounts[contact.id]}
                    </div>
                  )}
                  {addedFriends.some(f => f.id === contact.id) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Delete ${contact.name}?`)) {
                          handleDeleteContact(contact.id);
                        }
                      }}
                      className="ml-2 p-2 text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                      title="Delete contact"
                    >
                      <i className="fas fa-trash-alt text-sm"></i>
                    </button>
                  )}
                </div>
              ))
            ) : (
              <div className="p-10 text-center">
                <div className="w-20 h-20 bg-slate-800/50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-user-friends text-3xl text-slate-600"></i>
                </div>
                <h3 className="text-slate-300 font-semibold mb-2">No Friends Yet</h3>
                <p className="text-slate-500 text-sm mb-4">Add friends to start chatting</p>
                <button
                  onClick={() => setShowAddFriend(true)}
                  className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-sm font-semibold transition-colors"
                >
                  <i className="fas fa-user-plus mr-2"></i>
                  Add Friend
                </button>
              </div>
            )}
          </div>
        );
      case 'status':
        return (
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            <div className="flex items-center space-x-4 p-2">
              <div className="relative">
                <img src="https://i.pravatar.cc/150?u=me" className="w-14 h-14 rounded-full border-2 border-slate-700" alt="Me" />
                <div className="absolute bottom-0 right-0 bg-indigo-600 w-5 h-5 rounded-full border-2 border-slate-950 flex items-center justify-center">
                  <i className="fas fa-plus text-[10px]"></i>
                </div>
              </div>
              <div>
                <h4 className="font-bold">My Status</h4>
                <p className="text-xs text-slate-500">Tap to add status update</p>
              </div>
            </div>
            <div>
              <h5 className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-4">Recent Updates</h5>
              {INITIAL_CONTACTS.map(c => (
                <div key={c.id} className="flex items-center space-x-4 p-2 hover:bg-slate-800/30 rounded-xl cursor-pointer mb-2 transition-colors">
                  <div className="w-14 h-14 rounded-full border-2 border-indigo-500 p-0.5">
                    <img src={c.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm">{c.name}</h4>
                    <p className="text-[10px] text-slate-500">Just now</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      case 'calls':
        return (
          <div className="flex-1 overflow-y-auto p-4">
             <div className="flex items-center space-x-4 p-3 hover:bg-slate-800/30 rounded-xl cursor-pointer">
               <div className="w-12 h-12 bg-indigo-600/20 rounded-full flex items-center justify-center text-indigo-400">
                 <i className="fas fa-link"></i>
               </div>
               <div>
                 <h4 className="font-bold text-sm">Create call link</h4>
                 <p className="text-xs text-slate-500">Share a link for your Gemini call</p>
               </div>
             </div>
             <h5 className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mt-6 mb-4">Recent</h5>
             {INITIAL_CONTACTS.map(c => (
               <div key={c.id} className="flex items-center justify-between p-3 hover:bg-slate-800/30 rounded-xl cursor-pointer mb-1">
                 <div className="flex items-center space-x-4">
                    <img src={c.avatar} className="w-10 h-10 rounded-full object-cover" alt="" />
                    <div>
                      <h4 className="font-bold text-sm">{c.name}</h4>
                      <p className="text-[10px] text-slate-500 flex items-center">
                        <i className={`fas ${Math.random() > 0.5 ? 'fa-arrow-down-left text-red-500' : 'fa-arrow-up-right text-green-500'} mr-1`}></i>
                        Yesterday, 22:15
                      </p>
                    </div>
                 </div>
                 <i className={`fas ${Math.random() > 0.5 ? 'fa-phone-alt' : 'fa-video'} text-indigo-400 text-sm`}></i>
               </div>
             ))}
          </div>
        );
      case 'settings':
        return (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center text-center">
             <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImportBackup} 
              accept=".json" 
              className="hidden" 
            />
             <div className="relative group cursor-pointer mb-6">
               <img src={currentUser?.avatar || "https://i.pravatar.cc/150?u=me"} className="w-24 h-24 rounded-full border-4 border-slate-800 shadow-2xl" alt="Me" />
               <div 
                 onClick={() => {
                   const input = document.createElement('input');
                   input.type = 'file';
                   input.accept = 'image/*';
                   input.onchange = (e) => handleUploadAvatar(e as any);
                   input.click();
                 }}
                 className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
               >
                 <i className="fas fa-camera text-white"></i>
               </div>
             </div>
             
             {editMode ? (
               <div className="w-full max-w-sm space-y-4 mb-8">
                 <input 
                   type="text"
                   value={editName}
                   onChange={(e) => setEditName(e.target.value)}
                   className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-indigo-500"
                   placeholder="Your name"
                 />
                 <textarea
                   value={editStatus}
                   onChange={(e) => setEditStatus(e.target.value)}
                   className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-indigo-500 resize-none"
                   placeholder="Your status..."
                   rows={2}
                   maxLength={139}
                 />
                 <div className="text-xs text-slate-500 text-right">{editStatus.length}/139</div>
                 <div className="flex space-x-2">
                   <button 
                     onClick={handleSaveProfile}
                     className="flex-1 bg-indigo-600 hover:bg-indigo-700 rounded-lg py-2 font-bold transition-colors"
                   >
                     Save
                   </button>
                   <button 
                     onClick={() => {
                       setEditMode(false);
                       setEditName(currentUser?.name || '');
                       setEditStatus(currentUser?.status || '');
                     }}
                     className="flex-1 bg-slate-800 hover:bg-slate-700 rounded-lg py-2 font-bold transition-colors"
                   >
                     Cancel
                   </button>
                 </div>
               </div>
             ) : (
               <>
                 <h3 className="text-xl font-bold">{currentUser?.name || 'User'}</h3>
                 <p className="text-sm text-slate-400 mb-2 italic">{currentUser?.status || 'No status'}</p>
                 <button 
                   onClick={() => setEditMode(true)}
                   className="text-indigo-400 hover:text-indigo-300 text-sm mb-8 transition-colors"
                 >
                   Edit Profile
                 </button>
               </>
             )}
             
             <div className="w-full space-y-1">
               {generatedCode ? (
                 <div className="w-full space-y-3 mb-4">
                   <div className="w-full bg-indigo-600/20 border border-indigo-500/30 rounded-2xl p-4">
                     <div className="flex items-start space-x-4">
                       <div className="flex-1">
                         <h4 className="font-bold text-sm text-slate-200 mb-2">Your Friend Code</h4>
                         <p className="text-3xl font-bold text-indigo-400 tracking-widest mb-1">{generatedCode}</p>
                         <p className="text-xs text-slate-500">Valid for 30 days</p>
                         <button 
                           onClick={() => {
                             navigator.clipboard.writeText(generatedCode);
                             alert('Code copied!');
                           }}
                           className="mt-3 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors text-sm font-medium flex items-center space-x-2"
                         >
                           <i className="fas fa-copy"></i>
                           <span>Copy Code</span>
                         </button>
                       </div>
                       {qrCodeUrl && (
                         <div className="flex-shrink-0">
                           <div className="bg-white p-2 rounded-xl">
                             <img src={qrCodeUrl} alt="QR Code" className="w-32 h-32" />
                           </div>
                           <p className="text-xs text-slate-500 text-center mt-2">Scan to add</p>
                         </div>
                       )}
                     </div>
                   </div>
                   <button 
                     onClick={handleGenerateCode}
                     className="w-full p-2 text-sm text-indigo-400 hover:text-indigo-300 transition-colors"
                   >
                     <i className="fas fa-sync-alt mr-2"></i>
                     Generate New Code
                   </button>
                 </div>
               ) : (
                 <button 
                   onClick={handleGenerateCode}
                   className="w-full flex items-center space-x-4 p-4 hover:bg-slate-800/30 rounded-2xl cursor-pointer transition-colors text-left"
                 >
                   <div className="w-10 h-10 flex items-center justify-center text-slate-400">
                     <i className="fas fa-qrcode text-lg"></i>
                   </div>
                   <div>
                     <h4 className="font-bold text-sm text-slate-200">Generate Friend Code</h4>
                     <p className="text-xs text-slate-500">Share 5-digit code to add friends</p>
                   </div>
                 </button>
               )}
               <SettingItem icon="fa-comment-alt" label="Chats" sub="Theme, wallpapers, chat history" />
               <SettingItem icon="fa-bell" label="Notifications" sub="Message, group & call tones" />
               <button 
                 onClick={handleBackupAll}
                 className="w-full flex items-center space-x-4 p-4 hover:bg-slate-800/30 rounded-2xl cursor-pointer transition-colors text-left"
               >
                 <div className="w-10 h-10 flex items-center justify-center text-slate-400">
                   <i className="fas fa-cloud-download-alt text-lg"></i>
                 </div>
                 <div>
                   <h4 className="font-bold text-sm text-slate-200">Backup All Chats</h4>
                   <p className="text-xs text-slate-500">Download all chat history as JSON</p>
                 </div>
               </button>
               <button 
                 onClick={() => fileInputRef.current?.click()}
                 className="w-full flex items-center space-x-4 p-4 hover:bg-slate-800/30 rounded-2xl cursor-pointer transition-colors text-left"
               >
                 <div className="w-10 h-10 flex items-center justify-center text-slate-400">
                   <i className="fas fa-cloud-upload-alt text-lg"></i>
                 </div>
                 <div>
                   <h4 className="font-bold text-sm text-slate-200">Restore from Backup</h4>
                   <p className="text-xs text-slate-500">Import chat history from JSON file</p>
                 </div>
               </button>
               <SettingItem icon="fa-question-circle" label="Help" sub="Help center, contact us, privacy policy" />
             </div>
          </div>
        );
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-full w-full bg-[#0f172a] text-white border-r border-slate-800">
      {/* Navigation Rail - Hidden on mobile, shown on md+ */}
      <div className="hidden md:flex w-16 flex-col items-center py-6 space-y-8 bg-slate-950 border-r border-slate-800">
        <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20 mb-4 cursor-pointer hover:scale-110 transition-transform">
          <i className="fas fa-gem text-white text-xl"></i>
        </div>
        
        <nav className="flex flex-col space-y-6">
          <NavItem active={currentView === 'chats'} icon="fa-comment-dots" onClick={() => onViewChange('chats')} />
          <NavItem active={currentView === 'status'} icon="fa-circle-notch" onClick={() => onViewChange('status')} />
          <NavItem active={currentView === 'calls'} icon="fa-phone-alt" onClick={() => onViewChange('calls')} />
        </nav>

        <div className="mt-auto flex flex-col space-y-6">
          <NavItem active={currentView === 'settings'} icon="fa-cog" onClick={() => onViewChange('settings')} />
          <button 
            onClick={onLogout}
            className="p-3 rounded-xl text-slate-500 hover:text-red-400 transition-colors"
            title="Logout"
          >
            <i className="fas fa-sign-out-alt text-xl"></i>
          </button>
          <img 
            src="https://i.pravatar.cc/150?u=me" 
            className="w-8 h-8 rounded-full border border-indigo-500/50 p-0.5 cursor-pointer hover:ring-2 ring-indigo-500 transition-all" 
            alt="Profile" 
            onClick={() => onViewChange('settings')}
          />
        </div>
      </div>

      {/* List Area */}
      <div className="flex-1 flex flex-col w-full md:min-w-[320px] lg:min-w-[380px] overflow-hidden">
        <div className="p-4 md:p-6">
          <div className="flex justify-between items-center mb-4 md:mb-6">
            <h2 className="text-xl md:text-2xl font-bold capitalize tracking-tight">{currentView}</h2>
            <div className="flex space-x-2">
               {currentView === 'chats' && (
                 <button 
                   onClick={() => setShowAddFriend(true)}
                   className="p-2 text-slate-400 hover:text-indigo-400 active:text-indigo-400 transition-colors"
                   title="Add friend"
                 >
                   <i className="fas fa-user-plus"></i>
                 </button>
               )}
               <button className="p-2 text-slate-400 active:text-indigo-400 md:hidden" onClick={() => alert('Camera feature coming soon!')}>
                 <i className="fas fa-camera"></i>
               </button>
               <button className="p-2 text-slate-400 active:text-indigo-400 md:hidden">
                 <i className="fas fa-search"></i>
               </button>
               <button className="p-2 text-slate-400 active:text-indigo-400 md:hidden">
                 <i className="fas fa-ellipsis-v"></i>
               </button>
            </div>
          </div>
          
          <div className="relative">
            <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm"></i>
            <input 
              type="text" 
              placeholder={`Search ${currentView}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>
        </div>

        {/* Stories/Status Mini Bar */}
        {currentView === 'chats' && !searchQuery && (
          <div className="flex space-x-4 px-4 md:px-6 mb-4 overflow-x-auto no-scrollbar pb-2">
            <div className="flex flex-col items-center space-y-1 min-w-[60px] cursor-pointer group">
              <div className="w-14 h-14 rounded-full border-2 border-dashed border-slate-700 flex items-center justify-center p-0.5 relative group-hover:border-indigo-500 transition-colors">
                <i className="fas fa-plus text-slate-500 text-sm group-hover:text-indigo-400"></i>
                <div className="absolute bottom-0 right-0 w-4 h-4 bg-indigo-600 rounded-full border-2 border-slate-950 flex items-center justify-center">
                  <i className="fas fa-plus text-[8px] text-white"></i>
                </div>
              </div>
              <span className="text-[10px] text-slate-500 font-medium mt-1">My Status</span>
            </div>
            {INITIAL_CONTACTS.map(c => (
              <div key={c.id} className="flex flex-col items-center space-y-1 min-w-[60px] cursor-pointer group" onClick={() => onViewChange('status')}>
                <div className="w-14 h-14 rounded-full border-2 border-indigo-500 p-0.5 shadow-lg shadow-indigo-500/10 group-active:scale-95 transition-transform">
                  <img src={c.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                </div>
                <span className="text-[10px] text-slate-400 truncate w-14 text-center mt-1 font-medium">{c.name.split(' ')[0]}</span>
              </div>
            ))}
          </div>
        )}

        {/* Render Dynamic Content */}
        {renderViewContent()}

        {/* Mobile Bottom Navigation - Shown only on mobile */}
        <div className="md:hidden flex items-center justify-around py-3 bg-slate-950 border-t border-slate-800 backdrop-blur-xl bg-opacity-90">
           <MobileNavItem active={currentView === 'chats'} icon="fa-comment-dots" label="Chats" onClick={() => onViewChange('chats')} />
           <MobileNavItem active={currentView === 'status'} icon="fa-circle-notch" label="Status" onClick={() => onViewChange('status')} />
           <MobileNavItem active={currentView === 'calls'} icon="fa-phone-alt" label="Calls" onClick={() => onViewChange('calls')} />
           <MobileNavItem active={currentView === 'settings'} icon="fa-cog" label="Settings" onClick={() => onViewChange('settings')} />
           <button 
             onClick={onLogout}
             className="flex flex-col items-center space-y-1 transition-all flex-1 py-1 text-slate-500 hover:text-red-400"
             title="Logout"
           >
             <i className="fas fa-sign-out-alt text-lg"></i>
             <span className="text-[10px] font-medium">Logout</span>
           </button>
        </div>

        {/* Add Friend Modal */}
        {showAddFriend && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-slate-900 rounded-2xl border border-slate-800 w-full max-w-md shadow-2xl">
              <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                <h3 className="text-lg font-bold">Add Friend</h3>
                <button 
                  onClick={() => setShowAddFriend(false)}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  <i className="fas fa-times text-xl"></i>
                </button>
              </div>
              
              {/* Tabs */}
              <div className="flex border-b border-slate-800">
                <button 
                  onClick={() => setAddFriendTab('search')}
                  className={`flex-1 py-3 px-4 font-bold transition-colors ${addFriendTab === 'search' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400 hover:text-slate-300'}`}
                >
                  <i className="fas fa-search mr-2"></i>Search
                </button>
                <button 
                  onClick={() => setAddFriendTab('code')}
                  className={`flex-1 py-3 px-4 font-bold transition-colors ${addFriendTab === 'code' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400 hover:text-slate-300'}`}
                >
                  <i className="fas fa-qrcode mr-2"></i>Code
                </button>
                <button 
                  onClick={() => setAddFriendTab('scan')}
                  className={`flex-1 py-3 px-4 font-bold transition-colors ${addFriendTab === 'scan' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400 hover:text-slate-300'}`}
                >
                  <i className="fas fa-camera mr-2"></i>Scan
                </button>
              </div>
              
              <div className="p-6 space-y-4">
                {addFriendTab === 'search' && (
                  <>
                    <div className="relative">
                      <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"></i>
                      <input 
                        type="text" 
                        placeholder="Search by name or email..."
                        onChange={(e) => handleSearchUsers(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>

                    <div className="max-h-96 overflow-y-auto space-y-2">
                      {isSearching ? (
                        <div className="text-center py-8 text-slate-500">
                          <i className="fas fa-spinner fa-spin text-xl mb-2"></i>
                          <p>Searching...</p>
                        </div>
                      ) : searchResults.length > 0 ? (
                        searchResults.map((user) => (
                          <div 
                            key={user.id}
                            className="flex items-center justify-between p-3 hover:bg-slate-800/50 rounded-xl cursor-pointer transition-colors"
                          >
                            <div className="flex items-center space-x-3">
                              <img 
                                src={user.avatar || `https://i.pravatar.cc/150?u=${user.id}`}
                                alt={user.name}
                                className="w-10 h-10 rounded-full object-cover"
                              />
                              <div>
                                <h4 className="font-bold text-sm">{user.name}</h4>
                                <p className="text-xs text-slate-500">{user.email}</p>
                              </div>
                            </div>
                            <button 
                              onClick={() => handleAddFriend(user)}
                              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-xs font-bold transition-colors"
                            >
                              Add
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-8 text-slate-500 text-sm">
                          Search for users to add as friends
                        </div>
                      )}
                    </div>
                  </>
                )}
                {addFriendTab === 'code' && (
                  <>
                    <div className="text-center py-4">
                      <p className="text-slate-400 text-sm mb-4">Enter the 4-digit code from your friend</p>
                      <input 
                        type="text" 
                        placeholder="00000"
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 5))}
                        maxLength={5}
                        className="w-full text-center text-3xl font-bold tracking-widest bg-slate-950 border-2 border-slate-800 rounded-xl py-4 focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
                    <button 
                      onClick={handleAddFriendByCode}
                      disabled={codeInput.length !== 5}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 disabled:cursor-not-allowed rounded-lg py-3 font-bold transition-colors"
                    >
                      Add Friend
                    </button>
                  </>
                )}
                {addFriendTab === 'scan' && (
                  <>
                    <div className="text-center py-4">
                      <p className="text-slate-400 text-sm mb-4">Scan your friend's QR code</p>
                      <input 
                        type="file" 
                        accept="image/*"
                        onChange={(e) => handleScanQRCode(e)}
                        className="w-full"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const NavItem = ({ active, icon, onClick }: { active: boolean, icon: string, onClick: () => void }) => (
  <button onClick={onClick} className={`p-3 rounded-xl transition-all ${active ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-500 hover:text-slate-300'}`}>
    <i className={`fas ${icon} text-xl`}></i>
  </button>
);

const MobileNavItem = ({ active, icon, label, onClick }: { active: boolean, icon: string, label: string, onClick: () => void }) => (
  <button onClick={onClick} className={`flex flex-col items-center space-y-1 transition-all flex-1 py-1 ${active ? 'text-indigo-400' : 'text-slate-500'}`}>
    <i className={`fas ${icon} text-lg`}></i>
    <span className="text-[10px] font-medium">{label}</span>
  </button>
);

const SettingItem = ({ icon, label, sub }: { icon: string, label: string, sub: string }) => (
  <div className="flex items-center space-x-4 p-4 hover:bg-slate-800/30 rounded-2xl cursor-pointer w-full text-left transition-colors">
    <div className="w-10 h-10 flex items-center justify-center text-slate-400">
      <i className={`fas ${icon} text-lg`}></i>
    </div>
    <div>
      <h4 className="font-bold text-sm text-slate-200">{label}</h4>
      <p className="text-xs text-slate-500">{sub}</p>
    </div>
  </div>
);

export default Sidebar;
