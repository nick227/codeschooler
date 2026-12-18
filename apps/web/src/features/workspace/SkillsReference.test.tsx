import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { SkillsReference } from './SkillsReference'

afterEach(() => {
  cleanup()
})

describe('SkillsReference', () => {
  it('renders structured references with inline code formatting and hides generic fallback skills', () => {
    render(
      <SkillsReference
        references={[
          {
            title: 'Two Pointers (Read & Write)',
            summary: 'Walks the array with a read index and a `write` index.',
            relevance: 'Packs non-zero values toward the front in a single pass.',
          },
          {
            title: 'Shallow Copy with `slice()`',
            summary: 'Creates a new array copy so the original stays untouched.',
            relevance: 'Allows in-place updates on `nums.slice()` before returning.',
          },
        ]}
        skills={['javascript.algorithms_two_pointers', 'javascript.arrays', 'javascript.functions']}
      />,
    )

    expect(screen.getByRole('heading', { level: 2, name: 'Two Pointers (Read & Write)' })).toBeInTheDocument()
    expect(screen.getByText(/Walks the array with a read index/)).toBeInTheDocument()
    expect(screen.getByText(/Packs non-zero values toward the front/)).toBeInTheDocument()
    expect(screen.getByText('write').tagName).toBe('CODE')
    expect(screen.getByText('slice()').tagName).toBe('CODE')
    expect(screen.queryByText('Arrays')).not.toBeInTheDocument()
    expect(screen.queryByText('Functions')).not.toBeInTheDocument()
  })

  it('falls back to skill display names when references are absent', () => {
    render(<SkillsReference skills={['javascript.variables', 'javascript.functions']} />)

    expect(screen.getByText('Variables')).toBeInTheDocument()
    expect(screen.getByText('Functions')).toBeInTheDocument()
  })

  it('renders an empty message when both references and skills are empty', () => {
    render(<SkillsReference references={[]} skills={[]} />)

    expect(screen.getByText('No references listed for this activity.')).toBeInTheDocument()
  })

  it('supports a custom project renderer and heading level', () => {
    render(
      <SkillsReference
        references={[{ title: 'Project concept', summary: 'A project-specific explanation.' }]}
        skills={[]}
        headingLevel={3}
        renderText={(text) => <span data-testid="project-text">{text}</span>}
      />,
    )

    expect(screen.getByRole('heading', { level: 3, name: 'Project concept' })).toBeInTheDocument()
    expect(screen.getAllByTestId('project-text')).toHaveLength(2)
    expect(screen.getByText('A project-specific explanation.')).toBeInTheDocument()
  })

  it('renders double-backtick template literal code spans without corrupting trailing spans', () => {
    render(
      <SkillsReference
        references={[
          {
            title: 'Template Literal Alternative (`` `${item}: ${count}` ``)',
            summary: 'Embeds expressions inside backtick strings.',
            relevance: 'Use `"Seat " + row` (or `` `Seat ${row}` ``) so `"12A"` becomes `"Seat 12A"`.',
          },
        ]}
        skills={[]}
      />,
    )

    expect(screen.getByText('`${item}: ${count}`').tagName).toBe('CODE')
    expect(screen.getByText('`Seat ${row}`').tagName).toBe('CODE')
    expect(screen.getByText('"12A"').tagName).toBe('CODE')
    expect(screen.getByText('"Seat 12A"').tagName).toBe('CODE')
  })
})
