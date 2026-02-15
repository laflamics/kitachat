# ✅ Kita Chat - Build Checklist

## Pre-Build Checklist

- [ ] Android Studio installed
- [ ] Backend URL updated di `.env.local`
- [ ] Backend running (`cd backend && go run .`)
- [ ] Redis running (backend dependency)

## Build Checklist

- [ ] Frontend build: `npm run build`
- [ ] Sync to Android: `npx cap sync android`
- [ ] Open Android Studio
- [ ] Open folder `android/`
- [ ] Wait for Gradle sync to complete
- [ ] Build > Build APK
- [ ] Locate APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## Testing Checklist

### Basic Features
- [ ] App opens successfully
- [ ] Register new user
- [ ] Login with private key
- [ ] Generate friend code
- [ ] Add friend with code
- [ ] Send text message
- [ ] Receive text message
- [ ] Send image
- [ ] Send file
- [ ] Message reactions

### Call Features
- [ ] Camera permission granted
- [ ] Microphone permission granted
- [ ] Start voice call
- [ ] Accept voice call
- [ ] Voice audio works both ways
- [ ] Mute/unmute works
- [ ] End voice call
- [ ] Start video call
- [ ] Accept video call
- [ ] Video streams both ways
- [ ] Local video (PiP) displays
- [ ] Remote video (full screen) displays
- [ ] Camera toggle works
- [ ] End video call

### Edge Cases
- [ ] App works offline (shows error gracefully)
- [ ] Reject incoming call
- [ ] Call while other user offline
- [ ] Network interruption during call
- [ ] Multiple messages in quick succession
- [ ] Large file upload (test with 10MB+ file)

## Production Checklist

- [ ] Backend deployed to production server with HTTPS
- [ ] Update `.env.local` with production URL
- [ ] Rebuild frontend
- [ ] Generate release keystore
- [ ] Build signed release APK
- [ ] Test release APK on multiple devices
- [ ] Update app icon
- [ ] Update app version in `android/app/build.gradle`
- [ ] Test on Android 5.0 (minimum version)
- [ ] Test on latest Android version
- [ ] Optimize APK size (enable minify)
- [ ] Test WebRTC on mobile data (not just WiFi)

## Known Issues

- [ ] WebRTC requires HTTPS in production (use ngrok for testing)
- [ ] Camera/Mic permissions must be granted manually first time
- [ ] Backend must be accessible from mobile network

## Performance Metrics

- APK Size (Debug): ~50-60 MB
- APK Size (Release): ~30-40 MB
- App startup time: < 3 seconds
- Message send latency: < 500ms
- Call connection time: < 5 seconds

## Next Steps

- [ ] Upload to Google Play Store (optional)
- [ ] Add push notifications
- [ ] Add group chat
- [ ] Add message encryption
- [ ] Add voice messages
- [ ] Add status updates
- [ ] Add profile pictures

---

**Current Status:** Ready to build APK! 🚀

**Last Updated:** 2026-02-15
