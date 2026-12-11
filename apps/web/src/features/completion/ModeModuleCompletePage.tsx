import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ModuleCompleteScreen } from './ModuleCompleteScreen'
import {
  modeItemWorkspacePath,
  modeRouteBase,
  nextModeItemId,
  type CatalogMode,
} from './resolveModuleContinue'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

interface ModeItem {
  id: string
  title: string
  challengeId?: string
}

interface ModeProjection {
  title: string
  items: ModeItem[]
}

const PILLAR_LABEL: Record<CatalogMode, string> = {
  project: 'Projects',
  interview: 'Interview',
  knowledge: 'Knowledge',
}

export function ModeModuleCompletePage({ mode }: { mode: CatalogMode }) {
  const { itemId = '' } = useParams()
  const routeBase = modeRouteBase(mode)

  const catalog = useQuery({
    queryKey: ['mode', mode],
    queryFn: async () => {
      const response = await fetch(`${API_URL}/modes/${mode === 'project' ? 'projects' : mode}`, { credentials: 'include' })
      if (!response.ok) throw new Error('Mode catalog unavailable')
      return (await response.json() as { data: ModeProjection }).data
    },
  })

  if (catalog.isLoading) {
    return <AppShell><div className="catalog-page"><LoadingState label="Loading…" /></div></AppShell>
  }
  if (!catalog.data) {
    return (
      <AppShell>
        <div className="catalog-page">
          <ErrorState message="This module could not be loaded." retry={() => void catalog.refetch()} />
        </div>
      </AppShell>
    )
  }

  const item = catalog.data.items.find((entry) => entry.id === itemId)
    ?? catalog.data.items.find((entry) => entry.challengeId === itemId)
  if (!item) {
    return (
      <AppShell>
        <div className="catalog-page">
          <ErrorState message="This module could not be found." retry={() => void catalog.refetch()} />
        </div>
      </AppShell>
    )
  }

  const itemIds = catalog.data.items.map((entry) => entry.id)
  const nextId = nextModeItemId(itemIds, item.id)
  const nextItem = nextId ? catalog.data.items.find((entry) => entry.id === nextId) : undefined

  return (
    <AppShell>
      <div className="catalog-page module-complete-page">
        <Link className="text-button" to={`/${routeBase}`}>← {PILLAR_LABEL[mode]}</Link>
        <ModuleCompleteScreen
          pillarLabel={PILLAR_LABEL[mode]}
          title={`${item.title} complete`}
          message="Solid finish. Continue to the next item, retry this one, or head back to the catalog."
          continueTo={nextItem ? modeItemWorkspacePath(mode, nextItem) : undefined}
          continueLabel={nextItem ? `Continue to ${nextItem.title}` : 'Continue to next'}
          retryTo={modeItemWorkspacePath(mode, item)}
          returnTo={`/${routeBase}`}
          returnLabel={`Return to ${PILLAR_LABEL[mode]}`}
        />
      </div>
    </AppShell>
  )
}
