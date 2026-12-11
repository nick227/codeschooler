import { skillDisplayName } from '../../utils/skills'

export function SkillsReference({ skills }: { skills: string[] }) {
  if (skills.length === 0) {
    return <p className="rail-empty">No related skills listed for this activity.</p>
  }

  return (
    <ul className="skills-reference">
      {skills.map((id) => (
        <li key={id}>{skillDisplayName(id)}</li>
      ))}
    </ul>
  )
}
