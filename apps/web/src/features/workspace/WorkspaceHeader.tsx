export function WorkspaceHeader({ title }: { title: string }) {
  return (
    <header className="workspace-header-bar">
      <h1 className="workspace-activity-title">{title}</h1>
    </header>
  )
}
