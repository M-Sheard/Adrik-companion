import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Native shell around the existing Vite `dist/` output.
 * Android storage is the Filesystem JSON adapter (Directory.Data).
 * Browser / PWA still uses the web localStorage adapter.
 * Do not set `server.url` — that would load the UI from the network.
 */
const config: CapacitorConfig = {
  appId: 'com.adrikcompanion.app',
  appName: 'Adrik Companion',
  webDir: 'dist',
  android: {
    backgroundColor: '#161310',
    allowMixedContent: false,
  },
  plugins: {
    Keyboard: {
      resize: 'native',
      resizeOnFullScreen: true,
    },
  },
}

export default config
