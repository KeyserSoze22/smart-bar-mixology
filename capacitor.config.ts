// ============================================================================
// NATIVE APP CONFIGURATION (iOS and Android)
// The app is bundled inside the native shell and never loads a remote page.
//
// Workflow: `npm run native:sync` builds the web app and copies it, with these
// settings, into ios/ and android/.
//
// appId is permanent once the app is published. Change it before the first
// upload or not at all.
// ============================================================================
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.keysersoze22.smartbarmixology',
  appName: 'Smart Bar',
  webDir: 'dist',
  // The dark theme's page color, so nothing flashes while the app loads.
  backgroundColor: '#07071a',
  android: { allowMixedContent: false },
  plugins: {
    // The app hides the splash itself once it has drawn; this is only the longest wait.
    SplashScreen: { launchAutoHide: true, launchShowDuration: 3000, launchFadeOutDuration: 150, backgroundColor: '#120d38' },
  },
};

export default config;
