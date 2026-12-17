import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Native shell around the existing Vite `dist/` output.
 * Storage remains the Milestone 2.3B web adapter in this milestone.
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
