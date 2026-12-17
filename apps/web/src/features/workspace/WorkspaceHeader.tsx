import { Link } from "react-router-dom";

export function WorkspaceHeader({ title, sectionId }: { title: string; sectionId: string }) {
  return (
    <header className="workspace-header-bar">
      <h1 className="workspace-activity-title">{title}</h1>
      <Link className="workspace-back" to={`/learn/javascript-fundamentals/${sectionId}`}>← {sectionId.replaceAll('-',' ')}</Link>
    </header>
  )
}
