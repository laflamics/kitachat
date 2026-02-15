#!/bin/bash

echo "🔨 Building Kita Chat Android APK..."
echo ""

# Set Java 21
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export PATH=$JAVA_HOME/bin:$PATH

# Check if Android SDK is installed
if [ -z "$ANDROID_HOME" ]; then
    echo "⚠️  ANDROID_HOME not set (optional for command line build)"
fi

# Build frontend
echo "📦 Building frontend..."
npm run build

if [ $? -ne 0 ]; then
    echo "❌ Frontend build failed!"
    exit 1
fi

# Sync to Android
echo ""
echo "🔄 Syncing to Android..."
npx cap sync android

if [ $? -ne 0 ]; then
    echo "❌ Capacitor sync failed!"
    exit 1
fi

# Build APK
echo ""
echo "🤖 Building APK with Java 21..."
cd android

# Check if gradlew exists
if [ ! -f "./gradlew" ]; then
    echo "❌ gradlew not found!"
    exit 1
fi

# Make gradlew executable
chmod +x ./gradlew

# Build debug APK
./gradlew clean assembleDebug --no-daemon

if [ $? -ne 0 ]; then
    echo "❌ APK build failed!"
    exit 1
fi

cd ..

echo ""
echo "✅ Build complete!"
echo "📱 APK location: android/app/build/outputs/apk/debug/app-debug.apk"
echo "📊 APK size: $(du -h android/app/build/outputs/apk/debug/app-debug.apk | cut -f1)"
echo ""
echo "To install on device:"
echo "  adb install android/app/build/outputs/apk/debug/app-debug.apk"
