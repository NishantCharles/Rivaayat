import { useLayoutEffect, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useLenis } from 'lenis/react'
import type Lenis from 'lenis'

let activeLenisInstance: Lenis | null = null

export function setLenisInstance(instance: Lenis | null) {
  activeLenisInstance = instance
}

export function getLenisInstance(): Lenis | null {
  return activeLenisInstance
}

/**
 * Lenis walks the composed path of every wheel/touch event and calls this for
 * each ancestor. Returning true makes Lenis ignore the gesture so the browser
 * scrolls that element natively.
 *
 * Without it, page smoothing swallows the wheel inside any inner scroll
 * container — admin modals, the mobile nav drawer, the shop filter panel, the
 * searchable-select dropdown — and they simply refuse to scroll.
 *
 * `data-lenis-prevent` (handled by Lenis itself) opts an element out manually;
 * this rule covers every scrollable box without having to tag each one.
 */
export function preventLenisOnInnerScroll(node: HTMLElement): boolean {
  if (node === document.body || node === document.documentElement) return false
  if (node.scrollHeight <= node.clientHeight) return false
  const overflowY = getComputedStyle(node).overflowY
  return overflowY === 'auto' || overflowY === 'scroll'
}

/**
 * Instantly and unconditionally resets the window and Lenis scroll position to 0 (or target).
 */
export function forceScrollToTop(target: number | HTMLElement | string = 0) {
  if (typeof window === 'undefined') return

  if (activeLenisInstance) {
    try {
      activeLenisInstance.scrollTo(target, { immediate: true, force: true })
    } catch {
      // fallback
    }
  }

  if (typeof target === 'number') {
    window.scrollTo({ top: target, left: 0, behavior: 'instant' as ScrollBehavior })
    document.documentElement.scrollTop = target
    document.body.scrollTop = target
  } else if (target instanceof HTMLElement) {
    target.scrollIntoView({ behavior: 'instant' as ScrollBehavior })
  }
}

/**
 * Hook to automatically scroll to top on every navigation (route path, search params, navigation key).
 * Handles synchronous useLayoutEffect before paint, plus requestAnimationFrame after Suspense
 * chunks and image elements settle.
 */
export function useScrollToTop() {
  const { pathname, search, hash, key } = useLocation()
  const lenis = useLenis()

  useEffect(() => {
    if (lenis) {
      setLenisInstance(lenis)
    }
  }, [lenis])

  useLayoutEffect(() => {
    if (hash) {
      const el = document.querySelector(hash)
      if (el instanceof HTMLElement) {
        forceScrollToTop(el)
        return
      }
    }
    forceScrollToTop(0)
  }, [pathname, search, hash, key, lenis])

  useEffect(() => {
    const id1 = requestAnimationFrame(() => {
      if (hash) {
        const el = document.querySelector(hash)
        if (el instanceof HTMLElement) {
          forceScrollToTop(el)
          return
        }
      }
      forceScrollToTop(0)

      const id2 = requestAnimationFrame(() => {
        if (!hash) {
          forceScrollToTop(0)
        }
      })
      return () => cancelAnimationFrame(id2)
    })

    return () => cancelAnimationFrame(id1)
  }, [pathname, search, hash, key, lenis])
}
