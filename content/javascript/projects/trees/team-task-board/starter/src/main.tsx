// The composition root: the only file that creates the real API.
import { createRoot } from 'react-dom/client'
import { App } from './App.js'
import { TaskApiContext, createTaskApi } from './api.js'

// Wrap fetch: calling the browser's fetch as a method of another object throws.
const api = createTaskApi((url, init) => fetch(url, init))

createRoot(document.getElementById('root')!).render(
  <TaskApiContext.Provider value={api}>
    <App />
  </TaskApiContext.Provider>,
)
