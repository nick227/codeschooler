import '@fontsource/recursive/latin-500.css'
import '@fontsource/recursive/latin-600.css'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createApiClient } from '@code-trainer/sdk'
import { BrowserRouter } from 'react-router-dom'
import { App } from './app/App'
import './index.css'

createApiClient({ baseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:3001' })

// After a deploy, an open tab can ask for a lazy chunk that no longer exists. Reload once to pick up the
// new build instead of showing a broken page; the timestamp stops a reload loop if the chunk is really gone.
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('chunk-reload-at') ?? 0)
  if (Date.now() - last < 30_000) return
  sessionStorage.setItem('chunk-reload-at', String(Date.now()))
  event.preventDefault()
  window.location.reload()
})

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)
