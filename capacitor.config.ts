import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kitachat.app',
  appName: 'Kita Chat',
  webDir: 'src/dist',
  server: {
    // For production, use your actual backend URL
    // androidScheme: 'https'
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: "#020617",
      showSpinner: false
    }
  }
};

export default config;
