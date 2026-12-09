import { useEffect } from 'react';

/* Asks the browser to confirm a reload, close or address-bar navigation while
   `when` is true — the page has typed work that would be lost. Browsers show
   their own wording; the message cannot be customised. In-app links are not
   covered (they do not unload the page). */
export function useLeaveWarning(when: boolean) {
  useEffect(() => {
    if (!when) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = ''; // older Chrome/Edge need it set
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [when]);
}
