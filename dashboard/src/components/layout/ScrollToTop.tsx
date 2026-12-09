import { useScrollToTop } from '@/lib/scroll'

/**
 * Headless component that resets scroll to top immediately on route changes
 */
export default function ScrollToTop() {
  useScrollToTop()
  return null
}
