import { Link } from 'react-router-dom'
import { AppShell } from '../../components/AppShell'
import { GenerativeArtwork } from './GenerativeArtwork'

const FIRST_LESSON_PATH = '/learn/javascript-fundamentals/getting-started/js-create-variable-004'

export function HomePage() {
  return (
    <AppShell>
      <section className="home-page" aria-labelledby="home-title">
        <h1 id="home-title" className="home-headline">Learn<br />to code.</h1>
        <p className="home-intro">
          An interactive learning platform for aspiring software developers.
        </p>
        <GenerativeArtwork />
        <div className="home-detail">
          <p>Practice in a real code editor, build applications, and learn from senior software engineers with real-world experience.</p>
          <Link className="home-cta" to={FIRST_LESSON_PATH}>
            Start Coding <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    </AppShell>
  )
}
