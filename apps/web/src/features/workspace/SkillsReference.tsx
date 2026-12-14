import { memo } from 'react'
import { RichText } from '../../components/code'
import { skillDisplayName } from '../../utils/skills'
import type { PublicChallenge } from './workspace.types'

export const SkillsReference = memo(function SkillsReference({
  references,
  skills,
}: {
  references?: PublicChallenge['references']
  skills: string[]
}) {
  if (references && references.length > 0) {
    return (
      <ul className="reference-list">
        {references.map((item, index) => (
          <li key={`${item.title}-${index}`} className="reference-item">
            <h2 className="reference-item__title">
              <RichText text={item.title} code="inline" />
            </h2>
            <p className="reference-item__summary">
              <RichText text={item.summary} code="inline" />
            </p>
            {item.relevance && (
              <p className="reference-item__relevance">
                <RichText text={item.relevance} code="inline" />
              </p>
            )}
          </li>
        ))}
      </ul>
    )
  }

  if (skills.length === 0) {
    return <p className="rail-empty">No references listed for this activity.</p>
  }

  return (
    <ul className="skills-reference">
      {skills.map((id) => (
        <li key={id}>{skillDisplayName(id)}</li>
      ))}
    </ul>
  )
})
