import { RouterProvider } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactLenis } from 'lenis/react'
import { queryClient } from '@/lib/query-client'
import { router } from '@/router/routes'
import { preventLenisOnInnerScroll } from '@/lib/scroll'

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ReactLenis root options={{ lerp: 0.1, duration: 1.0, smoothWheel: true, prevent: preventLenisOnInnerScroll }}>
        <RouterProvider router={router} />
      </ReactLenis>
    </QueryClientProvider>
  )
}
