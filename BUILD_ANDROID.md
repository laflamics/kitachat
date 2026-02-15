# Build Android APK - Kita Chat

## Prerequisites

1. **Install Android Studio**
   - Download dari: https://developer.android.com/studio
   - Install dengan semua default components
   - Buka Android Studio dan install SDK yang diperlukan

2. **Install Java JDK 17**
   ```bash
   # Ubuntu/Debian
   sudo apt install openjdk-17-jdk
   
   # Check version
   java -version
   ```

3. **Set Environment Variables**
   ```bash
   # Add to ~/.bashrc or ~/.zshrc
   export ANDROID_HOME=$HOME/Android/Sdk
   export PATH=$PATH:$ANDROID_HOME/tools
   export PATH=$PATH:$ANDROID_HOME/platform-tools
   export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin
   ```

## Build Steps

### 1. Update Backend URL (IMPORTANT!)

Edit `.env.local` untuk production backend URL:
```env
VITE_API_URL=https://your-backend-url.com/api
```

Atau jika testing lokal dengan ngrok:
```env
VITE_API_URL=https://xxxx-xx-xx-xx-xx.ngrok-free.app/api
```

### 2. Build Frontend

```bash
npm run build
```

### 3. Sync to Android

```bash
npx cap sync android
```

### 4. Open in Android Studio

```bash
npx cap open android
```

### 5. Build APK in Android Studio

1. Di Android Studio, pilih **Build > Build Bundle(s) / APK(s) > Build APK(s)**
2. Wait for build to complete
3. APK akan ada di: `android/app/build/outputs/apk/debug/app-debug.apk`

### 6. Build Release APK (Signed)

#### Generate Keystore (First Time Only)

```bash
cd android/app
keytool -genkey -v -keystore kitachat-release.keystore -alias kitachat -keyalg RSA -keysize 2048 -validity 10000
```

Simpan password dan alias info!

#### Configure Signing

Edit `android/app/build.gradle`, tambahkan di dalam `android {}`:

```gradle
signingConfigs {
    release {
        storeFile file('kitachat-release.keystore')
        storePassword 'YOUR_KEYSTORE_PASSWORD'
        keyAlias 'kitachat'
        keyPassword 'YOUR_KEY_PASSWORD'
    }
}

buildTypes {
    release {
        signingConfig signingConfigs.release
        minifyEnabled false
        proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
    }
}
```

#### Build Release APK

```bash
cd android
./gradlew assembleRelease
```

Release APK akan ada di: `android/app/build/outputs/apk/release/app-release.apk`

## Quick Build Script

Buat file `build-android.sh`:

```bash
#!/bin/bash

echo "🔨 Building Kita Chat Android APK..."

# Build frontend
echo "📦 Building frontend..."
npm run build

# Sync to Android
echo "🔄 Syncing to Android..."
npx cap sync android

# Build APK
echo "🤖 Building APK..."
cd android
./gradlew assembleDebug

echo "✅ Build complete!"
echo "📱 APK location: android/app/build/outputs/apk/debug/app-debug.apk"
```

Jalankan:
```bash
chmod +x build-android.sh
./build-android.sh
```

## Testing on Device

### Via USB

1. Enable Developer Options di Android device
2. Enable USB Debugging
3. Connect device via USB
4. Run:
   ```bash
   adb devices  # Check device connected
   adb install android/app/build/outputs/apk/debug/app-debug.apk
   ```

### Via File Transfer

1. Copy APK ke device
2. Install APK (allow unknown sources if needed)

## Troubleshooting

### Error: ANDROID_HOME not set
```bash
export ANDROID_HOME=$HOME/Android/Sdk
```

### Error: SDK not found
- Buka Android Studio
- Tools > SDK Manager
- Install Android SDK Platform 34 (atau latest)

### Error: Gradle build failed
```bash
cd android
./gradlew clean
./gradlew assembleDebug
```

### WebRTC not working on Android
- Pastikan menggunakan HTTPS backend (bukan HTTP)
- Atau gunakan ngrok untuk expose backend dengan HTTPS
- Check permissions di AndroidManifest.xml

### Camera/Microphone permission denied
- Permissions sudah ditambahkan di AndroidManifest.xml
- User harus allow permission saat pertama kali buka app
- Check di Settings > Apps > Kita Chat > Permissions

## Production Checklist

- [ ] Update backend URL ke production server
- [ ] Build dengan release mode (signed APK)
- [ ] Test camera/microphone permissions
- [ ] Test WebRTC calls
- [ ] Test on multiple devices
- [ ] Optimize APK size (enable minify)
- [ ] Add app icon (replace ic_launcher)
- [ ] Update app version in build.gradle

## App Icon

Replace icons di:
- `android/app/src/main/res/mipmap-hdpi/ic_launcher.png`
- `android/app/src/main/res/mipmap-mdpi/ic_launcher.png`
- `android/app/src/main/res/mipmap-xhdpi/ic_launcher.png`
- `android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png`
- `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png`

Atau gunakan tool: https://romannurik.github.io/AndroidAssetStudio/

## Notes

- APK debug size: ~50-60 MB
- APK release size (minified): ~30-40 MB
- Minimum Android version: 5.0 (API 21)
- Target Android version: 14 (API 34)
- WebRTC requires HTTPS in production
- Camera/Mic permissions akan diminta saat pertama kali digunakan
