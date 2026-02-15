# 🚀 GASPOLL BUILD APK - Step by Step

## Status Sekarang:
✅ Frontend sudah di-build
✅ Android project sudah ready di folder `android/`
✅ Permissions sudah dikonfigurasi (camera, mic, internet)
✅ Capacitor sudah sync

## Yang Perlu Lu Lakuin:

### 1. Install Android Studio (Kalau Belum)
Download: https://developer.android.com/studio

Install dengan semua default settings.

### 2. Open Project di Android Studio

**Option A: Via File Manager**
- Buka Android Studio
- Klik "Open"
- Navigate ke folder project ini
- Pilih folder `android/`
- Klik OK

**Option B: Via Terminal**
```bash
# Set path Android Studio (kalau belum)
export CAPACITOR_ANDROID_STUDIO_PATH="/path/to/android-studio/bin/studio.sh"

# Open project
npx cap open android
```

### 3. Tunggu Gradle Sync
- Pertama kali buka, Gradle akan download dependencies
- Tunggu sampai selesai (bisa 5-10 menit pertama kali)
- Lihat progress bar di bawah

### 4. Build APK
- Klik menu **Build**
- Pilih **Build Bundle(s) / APK(s)**
- Pilih **Build APK(s)**
- Tunggu build selesai
- Notification akan muncul: "APK(s) generated successfully"
- Klik **locate** untuk buka folder APK

### 5. APK Location
```
android/app/build/outputs/apk/debug/app-debug.apk
```

### 6. Install di HP

**Option A: Copy File**
- Copy `app-debug.apk` ke HP
- Buka file di HP
- Allow "Install from Unknown Sources" kalau diminta
- Install!

**Option B: Via USB (ADB)**
```bash
# Enable USB Debugging di HP
# Connect HP via USB
adb devices  # Check HP connected
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

## Update Backend URL (PENTING!)

Sebelum build, update backend URL di `.env.local`:

### Option 1: Pakai IP Lokal (HP & Komputer di WiFi yang sama)
```env
VITE_API_URL=http://192.168.x.x:8080/api
```

Ganti `192.168.x.x` dengan IP komputer lu. Cek dengan:
```bash
ip addr show | grep inet
# atau
ifconfig | grep inet
```

### Option 2: Pakai ngrok (Recommended untuk Testing)
```bash
# Install ngrok: https://ngrok.com/download
# Start backend dulu
cd backend && go run .

# Di terminal lain, expose dengan ngrok
ngrok http 8080
```

Copy HTTPS URL yang muncul (contoh: `https://xxxx-xx-xx.ngrok-free.app`), lalu update `.env.local`:
```env
VITE_API_URL=https://xxxx-xx-xx.ngrok-free.app/api
```

**Setelah update .env.local, rebuild frontend:**
```bash
npm run build
npx cap sync android
```

Lalu build APK lagi di Android Studio.

## Testing

### 1. Start Backend
```bash
cd backend
go run .
```

### 2. Install APK di HP
Copy & install `app-debug.apk`

### 3. Test Features
- Register user
- Generate friend code
- Add friend (test dengan HP lain atau browser)
- Test chat
- Test voice call
- Test video call (allow camera & mic permissions!)

## Troubleshooting

### "Gradle sync failed"
- Check internet connection
- Restart Android Studio
- File > Invalidate Caches > Invalidate and Restart

### "Build failed"
- Check error di Build tab
- Clean project: Build > Clean Project
- Rebuild: Build > Rebuild Project

### "WebSocket connection failed" di app
- Pastikan backend running
- Pastikan backend URL benar di `.env.local`
- Rebuild frontend & sync lagi

### "Camera/Mic not working"
- Allow permissions saat pertama kali buka app
- Check Settings > Apps > Kita Chat > Permissions
- Pastikan backend pakai HTTPS (atau ngrok)

### "Call not connecting"
- WebRTC butuh HTTPS di production
- Pakai ngrok untuk testing
- Check console log di Android Studio (Logcat)

## Tips

1. **Development**: Pakai ngrok untuk testing di HP real
2. **Debugging**: Lihat Logcat di Android Studio untuk error
3. **Performance**: Build release APK untuk production (lebih kecil)
4. **Icon**: Ganti app icon di `android/app/src/main/res/mipmap-*/`

## Build Release APK (Production)

Untuk production, build release APK yang lebih kecil & optimized:

1. Generate keystore (first time only):
```bash
cd android/app
keytool -genkey -v -keystore kitachat-release.keystore -alias kitachat -keyalg RSA -keysize 2048 -validity 10000
```

2. Di Android Studio:
   - Build > Generate Signed Bundle / APK
   - Pilih APK
   - Create new keystore atau pilih existing
   - Build release

3. Release APK ada di: `android/app/build/outputs/apk/release/app-release.apk`

## Summary

1. ✅ Install Android Studio
2. ✅ Open folder `android/` di Android Studio
3. ✅ Tunggu Gradle sync
4. ✅ Build > Build APK
5. ✅ Copy APK ke HP & install
6. ✅ Test semua features!

**APK size:** ~50-60 MB (debug), ~30-40 MB (release)

**Minimum Android:** 5.0 (API 21)

**Target Android:** 14 (API 34)

GASPOLL! 🚀📱
