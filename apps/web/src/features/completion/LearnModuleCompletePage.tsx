import { Link, useParams } from 'react-router-dom'
import { useSection, useTrack } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ModuleCompleteScreen } from './ModuleCompleteScreen'
import { learnChallengePath, learnSectionPath, nextLearnSectionId } from './resolveModuleContinue'

type TrackSection = { id: string; title: string }

export function LearnModuleCompletePage() {
  const { trackId = 'javascript-fundamentals', sectionId = 'getting-started' } = useParams()
  const track = useTrack(trackId)
  const section = useSection(sectionId)

  if (track.isLoading || section.isLoading) {
    return <AppShell><div className="catalog-page"><LoadingState label="Loading…" /></div></AppShell>
  }
  if (!track.data || !section.data) {
    return (
      <AppShell>
        <div className="catalog-page">
          <ErrorState message="This module could not be loaded." retry={() => { void track.refetch(); void section.refetch() }} />
        </div>
      </AppShell>
    )
  }

  const sectionIds = (track.data.sections as TrackSection[]).map((item) => item.id)
  const nextSectionId = nextLearnSectionId(sectionIds, sectionId)
  const firstChallengeId = section.data.lessons[0]?.challenges[0]?.id
  const nextSection = nextSectionId
    ? (track.data.sections as TrackSection[]).find((item) => item.id === nextSectionId)
    : undefined

  return (
    <AppShell>
      <div className="catalog-page module-complete-page">
        <Link className="text-button" to={learnSectionPath(trackId, sectionId)}>← {section.data.title}</Link>
        <ModuleCompleteScreen
          pillarLabel="Learn"
          title={`${section.data.title} complete`}
          message="You finished every lesson in this module. Keep the streak going, or revisit anything that still feels fuzzy."
          continueTo={nextSectionId ? learnSectionPath(trackId, nextSectionId) : undefined}
          continueLabel={nextSection ? `Continue to ${nextSection.title}` : 'Continue to next'}
          retryTo={firstChallengeId ? learnChallengePath(trackId, sectionId, firstChallengeId) : learnSectionPath(trackId, sectionId)}
          returnTo={learnSectionPath(trackId, sectionId)}
          returnLabel="Return to Learn"
        />
      </div>
    </AppShell>
  )
}
