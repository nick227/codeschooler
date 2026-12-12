import { Link } from 'react-router-dom'
import { AppShell } from '../../components/AppShell'

/** Minimal Interview landing after coding drills moved to Learn. */
export function InterviewInterimPage() {
  return (
    <AppShell>
      <div className="page-frame interview-interim">
        <h1>Interview</h1>
        <p>
          Algorithm coding drills now live in Learn under <strong>LeetCode Challenges</strong>.
          Meeting-style mock interviews are coming next.
        </p>
        <p>
          <Link className="primary-button" to="/learn/javascript-fundamentals/leetcode-challenges">
            Open LeetCode Challenges
          </Link>
        </p>
      </div>
    </AppShell>
  )
}
