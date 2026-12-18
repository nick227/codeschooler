import { memo, type ReactNode } from 'react'
import { RichText } from '../../components/code'
import { skillDisplayName } from '../../utils/skills'
import type { PublicChallenge } from './workspace.types'

export const SkillsReference = memo(function SkillsReference({
  references,
  skills,
  renderText,
  headingLevel = 2,
}: {
  references?: PublicChallenge['references']
  skills: string[]
  renderText?: (text: string) => ReactNode
  headingLevel?: 2 | 3
}) {
  if (references && references.length > 0) {
    const render = renderText ?? ((text: string) => <RichText text={text} code="inline" />)
    const Title = headingLevel === 2 ? 'h2' : 'h3'
    return (
      <ul className="reference-list">
        {references.map((item, index) => (
          <li key={`${item.title}-${index}`} className="reference-item">
            <Title className="reference-item__title">{render(item.title)}</Title>
            <p className="reference-item__summary">
              {render(item.summary)}
            </p>
            {item.relevance && (
              <p className="reference-item__relevance">
                {render(item.relevance)}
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
