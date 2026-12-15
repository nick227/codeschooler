import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { AuthDialog } from '../auth/AuthDialog'

const FIRST_LESSON_PATH = '/learn/javascript-fundamentals/getting-started/js-create-variable-004'

export function HomePage() {
  const currentUser = useCurrentUser()
  const [authOpen, setAuthOpen] = useState(false)

  useEffect(() => {
    if (currentUser.data) setAuthOpen(false)
  }, [currentUser.data])

  return (
    <AppShell>
      <div className="home-page">
        {/* Row 1: Balanced Typographic Hero + Digestible Feature List */}
        <section className="home-hero">
          <div className="home-container hero-grid">
            <div className="hero-copy">
              <h1>
                Write real code, build real software, and walk into interviews <em>ready</em>.
              </h1>
              <p className="hero-lede">
                Code Trainer pairs a live JavaScript editor with milestone projects, technical
                interview practice, and resume consultations so you build genuine engineering fluency.
              </p>
              <div className="hero-actions">
                <Link className="primary-button" to={FIRST_LESSON_PATH}>
                  Start coding right now <span aria-hidden="true">→</span>
                </Link>
                {currentUser.data ? (
                  <Link className="secondary-button" to="/profile">
                    Open your profile
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setAuthOpen(true)}
                  >
                    Create a free account
                  </button>
                )}
              </div>
            </div>

            <ul className="hero-features" aria-label="What you can do on Code Trainer">
              <li>
                <strong>Live JavaScript editor</strong>
                <span>Write, run, and debug real code with clear next steps when you stall.</span>
              </li>
              <li>
                <strong>Milestone-driven projects</strong>
                <span>Ship complete software step by step with automated checks on every piece.</span>
              </li>
              <li>
                <strong>Structured interview rooms</strong>
                <span>Rehearse technical tradeoffs out loud and review your reasoning afterward.</span>
              </li>
              <li>
                <strong>Resume consultations</strong>
                <span>Turn the engineering work you finish into an honest, interview-ready resume.</span>
              </li>
            </ul>
          </div>
        </section>

        {/* Row 3: The Four Workspaces */}
        <section className="workspaces-row" aria-label="Core workspaces">
          <div className="home-container workspaces-grid">
            <article className="workspace-item">
              <span className="workspace-num">01</span>
              <h3>Learn</h3>
              <p>
                Write JavaScript in a live CodeMirror editor, run it safely, and get clear next
                steps whenever you get stuck.
              </p>
              <Link className="workspace-link" to="/learn">
                Explore Learn <span aria-hidden="true">→</span>
              </Link>
            </article>

            <article className="workspace-item">
              <span className="workspace-num">02</span>
              <h3>Projects</h3>
              <p>
                Build complete software one milestone at a time with automated checks that verify
                every working piece.
              </p>
              <Link className="workspace-link" to="/projects">
                Browse Projects <span aria-hidden="true">→</span>
              </Link>
            </article>

            <article className="workspace-item">
              <span className="workspace-num">03</span>
              <h3>Interview</h3>
              <p>
                Practice explaining technical tradeoffs out loud in structured mock sessions built
                for real hiring panels.
              </p>
              <Link className="workspace-link" to="/interview">
                Enter Interview Room <span aria-hidden="true">→</span>
              </Link>
            </article>

            <article className="workspace-item">
              <span className="workspace-num">04</span>
              <h3>Knowledge</h3>
              <p>
                Test your mental models with focused conceptual lessons and diagnostics that reveal
                what you truly understand.
              </p>
              <Link className="workspace-link" to="/knowledge">
                Check Knowledge <span aria-hidden="true">→</span>
              </Link>
            </article>
          </div>
        </section>

        {/* Row 4: Job-Seeker Preparation Panels */}
        <section className="prep-row" aria-label="Interview and resume preparation">
          <div className="home-container prep-grid">
            <article className="prep-panel">
              <h2>Interview Room &amp; History</h2>
              <p>
                Rehearse architectural tradeoffs, inspect your session transcripts, and track how
                your technical reasoning sharpens over time.
              </p>
              <Link className="prep-link" to="/interview">
                Open Interview Room <span aria-hidden="true">→</span>
              </Link>
            </article>

            <article className="prep-panel">
              <h2>Resume Consultation</h2>
              <p>
                Translate your completed milestone projects and engineering skills into a clear,
                honest resume that stands out to hiring teams.
              </p>
              <Link className="prep-link" to="/interview/resume">
                Start Resume Consultation <span aria-hidden="true">→</span>
              </Link>
            </article>
          </div>
        </section>

        {/* Row 5: Closing Join Row */}
        <section className="join-row" aria-labelledby="join-heading">
          <div className="home-container join-grid">
            <h2 id="join-heading">
              Start writing code immediately, or create a free account to save every milestone.
            </h2>
            <div className="join-actions">
              <Link className="primary-button" to={FIRST_LESSON_PATH}>
                Start coding right now <span aria-hidden="true">→</span>
              </Link>
              {currentUser.data ? (
                <Link className="secondary-button" to="/profile">
                  View profile &amp; awards
                </Link>
              ) : (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setAuthOpen(true)}
                >
                  Create a free account
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
    </AppShell>
  )
}
