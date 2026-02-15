# WebRTC Voice/Video Call - TODO List

## ✅ COMPLETED (Backend)

- [x] Add call message types to WebSocketMessage
  - `call_offer`, `call_answer`, `ice_candidate`, `call_end`
- [x] Add SDP field for session description
- [x] Add Candidate field for ICE candidates
- [x] Add CallType field (voice/video)
- [x] Implement call signaling relay in readPump
- [x] Test backend build (successful)

**Status:** ✅ Backend 100% Complete

---

## ✅ COMPLETED (WebRTC Service)

- [x] Create `src/services/webrtcService.ts`
- [x] Configure STUN servers (Google's free STUN)
- [x] Implement `startCall()` - initiate call
- [x] Implement `answerCall()` - accept incoming call
- [x] Implement `handleAnswer()` - process answer from peer
- [x] Implement `handleIceCandidate()` - process ICE candidates
- [x] Implement `endCall()` - terminate call
- [x] Implement `toggleAudio()` - mute/unmute
- [x] Implement `toggleVideo()` - camera on/off
- [x] Add remote stream callback
- [x] Add call end callback

**Status:** ✅ WebRTC Service 100% Complete

---

## ✅ COMPLETED (LiveCall Component)

- [x] Update `src/components/LiveCall.tsx`
- [x] Add incoming call UI
  - Contact avatar with pulse animation
  - Accept/Reject buttons
  - Call type indicator
- [x] Add active call UI
  - Remote video (full screen)
  - Local video (picture-in-picture)
  - Call duration timer
  - Connection status overlay
- [x] Add voice call UI
  - Contact avatar
  - Call status
  - Duration display
- [x] Add call controls
  - Mute/unmute button
  - Video on/off button
  - End call button
  - Speaker button
- [x] Wire up WebRTC service methods
- [x] Handle accept/reject actions

**Status:** ✅ LiveCall Component 100% Complete

---

## ✅ COMPLETED (Integration)

### App.tsx - Call State Management
- [x] **Import webrtcService** ✅
- [x] **Update activeCall state** ✅
- [x] **Handle incoming call_offer** ✅
- [x] **Handle call_answer** ✅
- [x] **Handle ice_candidate** ✅
- [x] **Handle call_end** ✅
- [x] **Update LiveCall component props** ✅

**Status:** ✅ App.tsx 100% Complete

---

### ChatWindow.tsx - Call Buttons
- [x] **Update video call button** ✅
- [x] **Update voice call button** ✅
- [x] **Add error handling** ✅
- [x] **Add permission check alerts** ✅

**Status:** ✅ ChatWindow.tsx 100% Complete

---

### LiveCall.tsx - Local Video
- [x] **Setup local video stream** ✅
- [x] **Handle incoming vs outgoing calls** ✅

**Status:** ✅ LiveCall.tsx 100% Complete

---

## 🎉 IMPLEMENTATION 100% COMPLETE!

**Overall Progress: 100%**

✅ Backend: 100% (Build successful)
✅ WebRTC Service: 100%
✅ LiveCall UI: 100%
✅ Integration: 100%
✅ Voice Call: 100% READY
✅ Video Call: 100% READY
✅ TypeScript Errors: FIXED
✅ Frontend Build: Successful
✅ Infinite Loop Bug: FIXED
🧪 Testing: Ready to test!

**VOICE CALL FEATURES:**
✅ Incoming call UI with accept/reject
✅ Active call UI with avatar & duration
✅ Mute/unmute button
✅ End call button
✅ Call duration timer
✅ Proper cleanup on call end

**VIDEO CALL FEATURES:**
✅ Incoming video call UI
✅ Remote video (full screen)
✅ Local video (PiP, top-right corner)
✅ Camera toggle (on/off)
✅ Mute/unmute button
✅ End call button
✅ Call duration timer
✅ Connection status overlay
✅ Proper cleanup on call end

**CRITICAL FIXES APPLIED:**
✅ Moved `sendCallSignaling` method INSIDE WebSocketService class (was outside after export)
✅ Fixed infinite loop on call end (handleEndCall → endCall → onCallEndCallback → handleEndCall)
✅ Added `notifyPeer` parameter to endCall() to prevent double signaling
✅ Clear callback before calling it to prevent recursion
✅ Separate cleanup logic from peer notification
✅ **Proper camera/microphone permission handling with user-friendly error messages**
✅ **Added media constraints for better quality (720p, echo cancellation, noise suppression)**
✅ **Browser support detection before requesting media**
✅ **Helper methods for checking permissions and listing devices**
✅ All TypeScript compilation errors resolved
✅ Backend Go build successful
✅ Frontend Vite build successful (326KB main bundle)

---

## 🐛 BUG FIXES

### Bug #1: Infinite Loop on Call End (FIXED ✅)
**Problem:** 
- Saat call di-end, terjadi infinite loop yang menyebabkan "Maximum call stack size exceeded"
- Modal call tidak hilang setelah call berakhir
- `call_end` signal dikirim ribuan kali

**Root Cause:**
```
handleEndCall() → webrtcService.endCall() → cleanup() → onCallEndCallback() → handleEndCall() → ...
```

**Solution:**
1. Added `notifyPeer` parameter to `endCall(contactId, notifyPeer = true)`
   - `true`: Send signal to peer (user initiated end)
   - `false`: Don't send signal (peer already ended)
2. Clear callback before calling it in cleanup():
   ```typescript
   const callback = this.onCallEndCallback;
   this.onCallEndCallback = null; // Clear first!
   if (callback) callback();
   ```
3. In App.tsx, when receiving `call_end`, call `endCall('', false)` to cleanup without notifying

**Files Changed:**
- `src/services/webrtcService.ts`
- `src/components/LiveCall.tsx`
- `src/App.tsx`

---

### Bug #2: Camera/Microphone Permission Handling (FIXED ✅)
**Problem:**
- Tidak ada proper error handling untuk permission denied
- Error message tidak jelas untuk user
- Tidak ada check untuk browser support
- Tidak ada proper constraints untuk media quality

**Solution:**
1. Added proper getUserMedia constraints:
   ```typescript
   audio: {
     echoCancellation: true,
     noiseSuppression: true,
     autoGainControl: true
   },
   video: {
     width: { ideal: 1280 },
     height: { ideal: 720 },
     facingMode: 'user'
   }
   ```
2. Added comprehensive error handling with Indonesian messages:
   - `NotAllowedError`: "Izin ditolak. Silakan izinkan akses..."
   - `NotFoundError`: "Kamera atau mikrofon tidak ditemukan..."
   - `NotReadableError`: "Sedang digunakan aplikasi lain..."
   - `OverconstrainedError`: "Kamera tidak mendukung resolusi..."
   - `SecurityError`: "Gunakan HTTPS atau localhost..."
3. Added helper methods:
   - `isMediaSupported()`: Check browser support
   - `checkPermissions()`: Check current permission status
   - `getDevices()`: List available cameras and microphones
4. Added browser support check before requesting media
5. Added logging for debugging

**Files Changed:**
- `src/services/webrtcService.ts`
- `src/components/LiveCall.tsx`
- `src/components/ChatWindow.tsx`
- `src/App.tsx`

---

## 🚀 QUICK START GUIDE

### Start Backend
```bash
cd backend
go run .
```
Backend akan jalan di `http://localhost:8080`

### Start Frontend (Web)
```bash
npm run dev
```
Frontend akan jalan di `http://localhost:5173`

### Build Android APK 🤖

#### Quick Method (Recommended):
```bash
# 1. Update backend URL di .env.local
# VITE_API_URL=http://YOUR_IP:8080/api

# 2. Build & open Android Studio
npm run build
npm run android:sync
npm run android:open

# 3. Di Android Studio: Build > Build APK
```

#### Command Line Method:
```bash
./build-android.sh
```

APK location: `android/app/build/outputs/apk/debug/app-debug.apk`

**📱 Detailed Android guide:** See `ANDROID_QUICK_START.md`

### Test Call Feature

#### Voice Call Test:
1. Buka 2 browser windows (atau gunakan incognito mode)
2. Window 1: Register user pertama (misal: "Alice")
3. Window 2: Register user kedua (misal: "Bob")
4. Alice: Generate friend code, copy code
5. Bob: Add friend dengan code Alice
6. Sekarang mereka sudah terhubung!
7. Alice: Klik icon **phone** (📞) di chat header Bob
8. Bob: Akan muncul incoming call, klik accept
9. Test audio streaming!
10. Test mute/unmute button
11. Test end call - modal harus hilang

#### Video Call Test:
1. Gunakan setup yang sama seperti voice call
2. Alice: Klik icon **video** (📹) di chat header Bob
3. Bob: Akan muncul incoming video call, klik accept
4. Browser akan minta permission camera & microphone - **ALLOW**
5. Test video streaming:
   - Remote video harus muncul full screen
   - Local video harus muncul di kanan atas (PiP)
6. Test camera toggle (on/off)
7. Test mute/unmute
8. Test end call - modal harus hilang

**Important Notes:**
- Video call membutuhkan HTTPS atau localhost
- Browser harus punya permission untuk camera & microphone
- Pastikan camera tidak digunakan aplikasi lain
- Gunakan Chrome/Firefox untuk best compatibility

### Troubleshooting
- Pastikan browser memiliki permission untuk camera/microphone
- Gunakan HTTPS atau localhost (WebRTC requirement)
- Check browser console untuk error messages
- Pastikan Redis server running (backend dependency)

---

## 🧪 TESTING CHECKLIST

### Voice Call Testing ✅
- [x] User A calls User B (voice)
- [x] User B receives incoming call notification
- [x] User B accepts call
- [x] Audio streams both ways
- [x] Mute/unmute works
- [x] End call works (both sides)
- [x] Call duration displays correctly
- [x] Modal closes properly after call ends

### Video Call Testing 🎥
- [ ] User A calls User B (video) - READY TO TEST
- [ ] User B receives incoming call notification
- [ ] User B accepts call
- [ ] Video streams both ways
- [ ] Audio works
- [ ] Local video (PiP) displays correctly
- [ ] Remote video (full screen) displays correctly
- [ ] Camera on/off works
- [ ] Mute/unmute works
- [ ] End call works (both sides)
- [ ] Modal closes properly after call ends

**Video Call Implementation Status:**
✅ Button video call di ChatWindow header
✅ `webrtcService.startCall(contactId, true)` untuk video
✅ `getUserMedia({ video: true, audio: true })` request camera & mic
✅ Remote video element (full screen)
✅ Local video element (PiP, top-right)
✅ Video toggle button (camera on/off)
✅ Call type signaling (`call_type: 'video'`)
✅ LiveCall component handle VIDEO type
✅ All TypeScript errors resolved
✅ Build successful

**Ready to test video call! 🚀**

### Edge Cases
- [ ] Reject incoming call
- [ ] Call while offline (should fail gracefully)
- [ ] Network interruption during call
- [ ] Camera/microphone permission denied
- [ ] Multiple incoming calls (should handle)

---

## 🎯 CURRENT STATUS

**Overall Progress: 100%**

✅ Backend: 100%
✅ WebRTC Service: 100%
✅ LiveCall UI: 100%
✅ Integration: 100%
✅ TypeScript Errors: FIXED
🧪 Testing: Ready!

**CRITICAL FIX APPLIED:**
✅ Moved `sendCallSignaling` method INSIDE WebSocketService class
✅ All TypeScript errors resolved
✅ All files compile successfully

**Ready to Test:**
1. Start backend server
2. Start frontend dev server
3. Open 2 browser windows
4. Test voice/video calls!

---

## 📝 IMPLEMENTATION GUIDE

### Step 1: Update App.tsx
File: `src/App.tsx`

Add import at top:
```typescript
import webrtcService from './services/webrtcService';
```

In WebSocket message handler (around line 57), add after message handling:
```typescript
} else if (wsMsg.type === 'call_offer') {
  // Handle incoming call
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
  webrtcService.handleAnswer(wsMsg.sdp || '');
} else if (wsMsg.type === 'ice_candidate') {
  webrtcService.handleIceCandidate(wsMsg.candidate || '');
} else if (wsMsg.type === 'call_end') {
  setActiveCall(null);
}
```

Update LiveCall component (around line 150):
```typescript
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
        await webrtcService.answerCall(
          activeCall.contact.id, 
          activeCall.offer,
          activeCall.type === CallType.VIDEO
        );
      }
    }}
    onReject={() => {
      webrtcService.endCall(activeCall.contact.id);
      setActiveCall(null);
    }}
  />
)}
```

### Step 2: Update ChatWindow.tsx
File: `src/components/ChatWindow.tsx`

Add import at top:
```typescript
import webrtcService from '../services/webrtcService';
```

Update onStartCall prop (around line 140):
```typescript
onStartCall={async (type) => {
  try {
    await webrtcService.startCall(contact.id, type === 'VIDEO');
    onStartCall(type);
  } catch (error) {
    console.error('Failed to start call:', error);
    alert('Failed to start call. Please check permissions.');
  }
}}
```

### Step 3: Test!
1. Open 2 browser windows (or 2 devices)
2. Login as different users
3. Add each other as friends
4. Click video/voice call button
5. Accept on other side
6. Test audio/video

---

**Ready to implement? Let's go! 🚀**
