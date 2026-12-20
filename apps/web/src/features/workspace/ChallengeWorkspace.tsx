import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCommunityEntry, type CommunityEntrySummary } from '@code-trainer/sdk'
import { MAX_GUIDED_HINT_LEVEL, SOLUTION_HINT_LEVEL } from '../../utils/hintFormatting'
import { WorkspaceTabs, WORKSPACE_GUIDE_TABS } from './WorkspaceTabs'
import { sfx } from '../../audio'
import type { RailTab } from './InstructionRail'
import { CompletionToast } from './CompletionToast'
import { DiagnosticsDock } from './DiagnosticsDock'
import { EditorSurface, type EditorHandle } from './EditorSurface'
import { InstructionRail } from './InstructionRail'
import { MobileCodingRow } from './MobileCodingRow'
import { usePaneResize } from './usePaneResize'
import { useWorkspaceController } from './useWorkspaceController'
import { WorkspaceActionDock } from './WorkspaceActionDock'
import { WorkspaceHeader } from './WorkspaceHeader'
import { challengeLanguage, toEditorDiagnostic, usesReact } from './languageTools'
import type { PublicChallenge } from './workspace.types'
import { CommunityComments } from '../community/CommunityComments'

export function ChallengeWorkspace({
  challenge,
  trackId,
  sectionId,
  continueTo,
  returnToOverride,
}: {
  challenge: PublicChallenge
  trackId: string
  sectionId: string
  backLabel?: string
  sectionTitle?: string
  position?: string
  continueTo?: string
  returnToOverride?: string
}) {
  const editor = useRef<EditorHandle>(null)
  const controller = useWorkspaceController(challenge)
  const { state } = controller
  const [selectedCommunityEntry, setSelectedCommunityEntry] = useState<CommunityEntrySummary | null>(null)
  const communityDetail = useCommunityEntry(selectedCommunityEntry?.id)
  const communitySnapshot = communityDetail.data?.snapshot
  const communitySource = communitySnapshot && 'source' in communitySnapshot ? communitySnapshot.source : null
  const communityUsername = communityDetail.data?.author?.username ?? selectedCommunityEntry?.author?.username
  const returnTo = returnToOverride ?? `/learn/${trackId}/${sectionId}`
  const rail = usePaneResize(600, 300, 1100, 'x', { storageKey: 'learn-instructions' })
  const dock = usePaneResize(310, 140, 520, 'y', { storageKey: 'workspace-diagnostics-dock' })
  const [dockCollapsed, setDockCollapsed] = useState(true)
  const [tab, setTab] = useState<RailTab>('problem')
  const selectTab = (next: RailTab) => {
    setTab(next)
    if (next !== tab && (next === 'hints' || next === 'solution')) sfx.emit('challenge.hint')
    if (next === 'solution') void controller.requestHint(true)
  }

  useEffect(() => {
    if (tab === 'hints' && state.phase !== 'complete' && !state.hintPending && !state.hintError) {
      const maxGuidedLevel = Math.max(
        0,
        ...state.hints.filter((hint) => hint.level < SOLUTION_HINT_LEVEL).map((hint) => hint.level),
      )
      if (maxGuidedLevel < MAX_GUIDED_HINT_LEVEL) void controller.requestHint()
    }
    if (tab === 'solution' && !state.hintPending && !state.hintError && !state.hints.some((hint) => hint.level === SOLUTION_HINT_LEVEL)) {
      void controller.requestHint(true)
    }
  }, [tab, state.phase, state.hintPending, state.hintError, state.hints, controller.requestHint])

  const lastFeedback = useRef<number | undefined>(undefined)
  useEffect(() => {
    const result = state.submission
    if (!result || result.seq === lastFeedback.current || state.evaluation.status === 'running') return
    lastFeedback.current = result.seq
    if (state.phase === 'complete' || result.kind === 'run-passed') sfx.emit('challenge.passed')
    else if (state.phase === 'feedback' || result.kind === 'run-failed') sfx.emit('challenge.failed')
  }, [state.submission, state.phase, state.evaluation.status])

  const invalidDiagnostic = state.observation.state === 'invalid' ? state.observation.diagnostic : undefined
  const language = challengeLanguage(challenge)
  const react = usesReact(challenge)
  const typeErrors = useMemo(
    () => state.typeDiagnostics?.filter((diagnostic) => !diagnostic.inTypeTests).map(toEditorDiagnostic),
    [state.typeDiagnostics],
  )

  return (
    <div className="workspace-page learn-workspace">
      <CompletionToast completion={state.phase === 'complete' ? state.completion : undefined} />
      <WorkspaceHeader title={challenge.title} sectionId={sectionId} />
      <WorkspaceTabs id="learn" label="Learning surfaces" selected={tab} onSelect={selectTab} tabs={WORKSPACE_GUIDE_TABS} />
      <main
        className="workspace-layout"
        style={{ gridTemplateColumns: `minmax(300px, min(${rail.size}px, 55%)) 6px minmax(0, 1fr)` }}
      >
        <InstructionRail
          challenge={challenge}
          tab={tab}
          onLoad={(source) => controller.changeSource(source)}
          state={state}
          selectedCommunityEntryId={selectedCommunityEntry?.id}
          onSelectCommunityEntry={setSelectedCommunityEntry}
          onHint={() => { sfx.emit('challenge.hint'); void controller.requestHint() }}
          onReveal={() => { sfx.emit('challenge.hint'); void controller.requestHint(true) }}
        />
        <div
          className="workspace-splitter"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize instructions"
          onPointerDown={rail.onPointerDown}
          onKeyDown={rail.onKeyDown}
          tabIndex={0}
          aria-valuemin={300}
          aria-valuemax={1100}
          aria-valuenow={rail.size}
        />
        <section className={`code-column${selectedCommunityEntry ? ' is-community-viewing' : ''}`} id="learn-panel-code" aria-label="Coding workspace">
          {selectedCommunityEntry ? (
            <>
              <header className="community-stage-toolbar">
                {communityUsername
                  ? <Link to={`/${communityUsername}`}>@{communityUsername}</Link>
                  : <span>Learner</span>}
                <button type="button" onClick={() => setSelectedCommunityEntry(null)}>Exit</button>
              </header>
              {communityDetail.isLoading ? <p className="community-stage-message" role="status">Loading solution…</p> : null}
              {communityDetail.isError ? (
                <div className="community-stage-message" role="alert">
                  <p>This solution could not be loaded.</p>
                  <button type="button" onClick={() => void communityDetail.refetch()}>Try again</button>
                </div>
              ) : null}
              {!communityDetail.isLoading && !communityDetail.isError && typeof communitySource === 'string' ? (
                <>
                  <div className="file-tabbar">
                    <span className="file-tab">{react ? <><i aria-hidden="true">TSX</i> App.tsx</> : language === 'typescript' ? <><i aria-hidden="true">TS</i> main.ts</> : <><i aria-hidden="true">JS</i> main.js</>}</span>
                  </div>
                  <div className="editor-frame">
                    <EditorSurface
                      key={`community-${selectedCommunityEntry.id}`}
                      source={communitySource}
                      language={language}
                      jsx={react}
                      readOnly
                      onChange={() => {}}
                      onRun={() => {}}
                      onCheck={() => {}}
                    />
                  </div>
                  <div className="community-stage-comments">
                    <CommunityComments
                      key={selectedCommunityEntry.id}
                      entryId={selectedCommunityEntry.id}
                      commentCount={communityDetail.data?.commentCount ?? selectedCommunityEntry.commentCount}
                      initiallyOpen
                    />
                  </div>
                </>
              ) : null}
              {!communityDetail.isLoading && !communityDetail.isError && typeof communitySource !== 'string' ? (
                <p className="community-stage-message" role="alert">This entry has no challenge solution.</p>
              ) : null}
            </>
          ) : (
            <>
              <div className="file-tabbar">
                <span className="file-tab">{react ? <><i aria-hidden="true">TSX</i> App.tsx</> : language === 'typescript' ? <><i aria-hidden="true">TS</i> main.ts</> : <><i aria-hidden="true">JS</i> main.js</>}</span>
              </div>
              {invalidDiagnostic && (
                <div className="editor-diagnostic-strip" role="status" aria-live="polite">
                  <strong>Line {invalidDiagnostic.line}, col {invalidDiagnostic.column}:</strong> {invalidDiagnostic.message}
                </div>
              )}
              <div className="editor-frame">
                <EditorSurface
                  ref={editor}
                  source={state.source}
                  diagnostic={invalidDiagnostic}
                  diagnostics={typeErrors}
                  language={language}
                  jsx={react}
                  onChange={controller.changeSource}
                  onRun={() => {
                    if (state.phase === 'running' || state.phase === 'checking') return
                    sfx.emit('challenge.run')
                    void controller.run()
                  }}
                  onCheck={() => {
                    if (state.phase === 'running' || state.phase === 'checking' || state.phase === 'complete') return
                    sfx.emit('challenge.submit')
                    void controller.check()
                  }}
                />
              </div>
              <div
                className="workspace-splitter is-horizontal"
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize output panel"
                onPointerDown={dock.onPointerDown}
                onKeyDown={dock.onKeyDown}
                tabIndex={0}
              />
              <DiagnosticsDock
                challenge={challenge}
                state={state}
                isStale={controller.isStale}
                height={dock.size}
                collapsed={dockCollapsed}
                onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
                onExpand={() => setDockCollapsed(false)}
              />
              <MobileCodingRow onInsert={(value) => editor.current?.insert(value)} />
              <WorkspaceActionDock
                state={state}
                freshRun={controller.freshRun}
                allPassed={controller.allPassed}
                runRequired={controller.runRequired}
                continueTo={continueTo ?? returnTo}
                onRun={() => void controller.run()}
                onCheck={() => void controller.check()}
              />
            </>
          )}
        </section>
      </main>
    </div>
  )
}
