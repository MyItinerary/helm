import { useCallback, useEffect, useRef, useState } from 'react'

// Keeps a half-filled form in this browser so a reload or a failed save doesn't
// lose it. Nothing is applied automatically: the page offers `stored` back as
// "Restore" or "Discard".
export function useFormDraft<T>(key: string, enabled: boolean, value: T, isBlank: boolean) {
  const [stored, setStored] = useState<T | null>(null)
  const ready = useRef(false)

  useEffect(() => {
    if (!enabled) return
    try {
      const raw = window.localStorage.getItem(key)
      if (raw) setStored(JSON.parse(raw) as T)
    } catch {
      // Blocked storage or a corrupt entry: start clean.
    }
    ready.current = true
  }, [key, enabled])

  // While the offer is showing, don't overwrite the stored copy with the blank form.
  const offering = stored !== null
  useEffect(() => {
    if (!enabled || !ready.current || offering || isBlank) return
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(key, JSON.stringify(value))
      } catch {
        // Storage full or blocked: the form still works, it just isn't kept.
      }
    }, 500)
    return () => window.clearTimeout(timer)
  }, [key, enabled, value, isBlank, offering])

  const clear = useCallback(() => {
    try {
      window.localStorage.removeItem(key)
    } catch {
      // Nothing to clear.
    }
    setStored(null)
  }, [key])

  return { stored, clear }
}
