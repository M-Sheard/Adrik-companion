import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Keyboard } from '@capacitor/keyboard'

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform()
}

/**
 * Android system back:
 * - handler returns true if the web UI consumed the event
 * - otherwise the app exits (root of the companion)
 */
export function subscribeNativeBack(handler: () => boolean): () => void {
  if (!isNativeApp()) return () => {}
  const pending = App.addListener('backButton', () => {
    if (!handler()) {
      void App.exitApp()
    }
  })
  return () => {
    void pending.then((handle) => handle.remove())
  }
}

/** Keep focused inputs visible when the Android keyboard opens. */
export function subscribeNativeKeyboard(): () => void {
  if (!isNativeApp()) return () => {}
  const pending = Keyboard.addListener('keyboardDidShow', () => {
    const active = document.activeElement
    if (active instanceof HTMLElement) {
      active.scrollIntoView({ block: 'center', inline: 'nearest' })
    }
  })
  return () => {
    void pending.then((handle) => handle.remove())
  }
}
