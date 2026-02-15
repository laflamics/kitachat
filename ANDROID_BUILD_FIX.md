# Fix Android Build Error

## Error yang terjadi:
```
Unsupported class file major version 65
Failed to create Jar file bcprov-jdk18on-1.79.jar
```

## Penyebab:
- Java version mismatch
- Gradle butuh Java 21, tapi system menggunakan Java 18

## Solusi Termudah: Gunakan Android Studio

### 1. Install Android Studio
Download: https://developer.android.com/studio

Android Studio sudah include Java yang compatible.

### 2. Build Frontend
```bash
npm run build
```

### 3. Sync ke Android
```bash
npx cap sync android
```

### 4. Open di Android Studio
```bash
npx cap open android
```

Atau manual:
- Buka Android Studio
- File > Open
- Pilih folder `android/`

### 5. Build APK di Android Studio
1. Tunggu Gradle sync selesai (pertama kali agak lama)
2. Build > Build Bundle(s) / APK(s) > Build APK(s)
3. Tunggu build selesai
4. Klik "locate" untuk buka folder APK

APK ada di: `android/app/build/outputs/apk/debug/app-debug.apk`

## Solusi Alternatif: Upgrade Java

Jika mau build via command line, upgrade Java ke 21:

```bash
# Ubuntu/Debian
sudo apt install openjdk-21-jdk

# Set Java 21 as default
sudo update-alternatives --config java

# Verify
java -version  # Should show version 21
```

Lalu coba build lagi:
```bash
cd android
./gradlew clean assembleDebug
```

## Recommended: Gunakan Android Studio

Android Studio lebih mudah karena:
- Sudah include Java yang compatible
- GUI untuk build APK
- Bisa debug langsung
- Bisa run di emulator
- Gradle sync otomatis

## Next Steps

1. Install Android Studio
2. Open project di Android Studio
3. Tunggu Gradle sync
4. Build APK
5. Install di HP

Done! 🚀
