import { Link } from 'react-router-dom'

export function WorkspaceHeader({
  title,
  returnTo,
  backLabel,
  sectionTitle,
  position,
  language,
  guidance,
}: {
  title: string
  returnTo: string
  backLabel: string
  sectionTitle?: string
  position?: string
  language: string
  guidance: string
}) {
  const languageLabel = language === 'javascript' ? 'JavaScript' : language

  return (
    <header className="workspace-header-bar">
      <div className="workspace-header-top">
        <Link className="workspace-back" to={returnTo}>← {backLabel}</Link>
        {(sectionTitle || position) && (
          <p className="workspace-orient">
            {sectionTitle}
            {sectionTitle && position ? ' · ' : ''}
            {position}
          </p>
        )}
      </div>
      <h1 className="workspace-activity-title">{title}</h1>
      <p className="workspace-header-meta">{languageLabel} · {guidance}</p>
    </header>
  )
}
