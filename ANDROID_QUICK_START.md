# 🤖 Build Android APK - Quick Start

## ⚠️ IMPORTANT: Gunakan Android Studio (Recommended)

Command line build butuh Java 21. Lebih mudah pakai Android Studio yang sudah include Java compatible.

## Cara Tercepat (Recommended)

### 1. Install Android Studio
Download dan install: https://developer.android.com/studio

### 2. Setup Backend URL
Edit `.env.local`:
```env
VITE_API_URL=http://YOUR_IP:8080/api
```

Ganti `YOUR_IP` dengan IP komputer kamu (cek dengan `ip addr` atau `ifconfig`)

Atau gunakan ngrok untuk expose backend:
```bash
# Install ngrok: https://ngrok.com/download
ngrok http 8080

# Copy HTTPS URL yang muncul, contoh:
# https://xxxx-xx-xx-xx-xx.ngrok-free.app
```

Lalu update `.env.local`:
```env
VITE_API_URL=https://xxxx-xx-xx-xx-xx.ngrok-free.app/api
```

### 3. Build & Open Android Studio
```bash
npm run build
npm run android:sync
npm run android:open
```

### 4. Build APK di Android Studio
1. Tunggu Gradle sync selesai
2. Klik **Build > Build Bundle(s) / APK(s) > Build APK(s)**
3. Tunggu build selesai
4. Klik **locate** untuk buka folder APK

APK ada di: `android/app/build/outputs/apk/debug/app-debug.apk`

### 5. Install di HP
- Copy APK ke HP
- Buka file APK
- Allow install from unknown sources
- Install!

## Cara Alternatif (Via Command Line)

⚠️ **Butuh Java 21!** Jika error "Unsupported class file major version 65", install Java 21:

```bash
# Ubuntu/Debian
sudo apt install openjdk-21-jdk
sudo update-alternatives --config java
```

Lalu build:

```bash
# Build everything
./build-android.sh

# Install langsung ke HP (via USB)
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

**Jika masih error:** Gunakan Android Studio (lebih mudah & reliable)

## Testing

### Test di HP yang sama dengan komputer (WiFi)
1. Pastikan HP dan komputer di WiFi yang sama
2. Backend URL: `http://192.168.x.x:8080/api` (IP komputer)
3. Start backend: `cd backend && go run .`
4. Install APK di HP
5. Buka app

### Test dengan 2 HP berbeda
1. Gunakan ngrok untuk expose backend
2. Backend URL: `https://xxxx.ngrok-free.app/api`
3. Build APK dengan URL ngrok
4. Install di 2 HP
5. Test call antar HP

## Troubleshooting

### "ANDROID_HOME not set"
```bash
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/platform-tools
```

### "gradlew not found"
Buka project di Android Studio dulu, tunggu Gradle sync selesai.

### "WebSocket connection failed"
- Pastikan backend running
- Pastikan backend URL benar di `.env.local`
- Rebuild frontend: `npm run build`
- Sync lagi: `npm run android:sync`

### "Camera/Microphone not working"
- Allow permissions saat pertama kali buka app
- Check Settings > Apps > Kita Chat > Permissions
- Pastikan backend menggunakan HTTPS (atau ngrok)

### "Call not connecting"
- WebRTC butuh HTTPS di production
- Gunakan ngrok untuk testing
- Atau test di localhost (emulator)

## Tips

1. **Development**: Gunakan ngrok untuk testing di HP real
2. **Production**: Deploy backend ke server dengan HTTPS
3. **Debug**: Check logcat di Android Studio untuk error
4. **Performance**: Build release APK untuk production (lebih kecil & cepat)

## Next Steps

- [ ] Test voice call
- [ ] Test video call
- [ ] Test dengan 2 device berbeda
- [ ] Customize app icon
- [ ] Build release APK (signed)
- [ ] Upload ke Play Store (optional)

## Need Help?

Check `BUILD_ANDROID.md` untuk detailed instructions.
