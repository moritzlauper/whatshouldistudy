/**
 * A visitor's own choice, kept only in this browser: once set, the browser sends none of the
 * usage or questionnaire counters, and the unlock exchange asks the server not to count it.
 * Nothing is stored unless the visitor switches measurement off on the privacy page.
 */
const KEY = 'wsis:usage-optout'
export const USAGE_OPTOUT_HEADER = 'x-wsis-usage-optout'
const EVENT = 'wsis:usage-optout'

/** For useSyncExternalStore: this tab's switch and other tabs' storage events. */
export function subscribeUsageOptOut(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function usageOptedOut(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setUsageOptOut(off: boolean) {
  try {
    if (off) window.localStorage.setItem(KEY, '1')
    else window.localStorage.removeItem(KEY)
  } catch {
    // Without browser storage the choice cannot be kept; nothing else changes.
  }
  window.dispatchEvent(new Event(EVENT))
}
