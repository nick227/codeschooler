import { Board } from './Board.js'

export function App() {
  return (
    <main className="app">
      <header className="app__header">
        <p className="app__eyebrow">Product team</p>
        <h1>Team Task Board</h1>
        <p className="app__note">The task API is a simulation that runs in your browser.</p>
      </header>
      <Board />
    </main>
  )
}
