import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createApiClient } from '@code-trainer/sdk'
import { HomePage } from './HomePage'

afterEach(() => {
  cleanup()
})

function renderHomePage() {
  createApiClient({ baseUrl: 'http://localhost:3001' })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('HomePage', () => {
  it('puts the first coding action ahead of account creation', () => {
    renderHomePage()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Write real code, build real software, and walk into interviews ready.',
    )
    const startLinks = screen.getAllByRole('link', { name: /start coding right now/i })
    expect(startLinks[0]).toHaveAttribute(
      'href',
      '/learn/javascript-fundamentals/getting-started/js-create-variable-004',
    )
    // The coding action comes before account creation in the hero.
    const createAccount = screen.getAllByRole('button', { name: /create a free account/i })[0]!
    expect(startLinks[0]!.compareDocumentPosition(createAccount) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('omits eyebrows and keeps the four-section structure without a hero widget', () => {
    const { container } = renderHomePage()
    expect(container.querySelector('.eyebrow')).toBeNull()
    expect(container.querySelector('.hero-workbench')).toBeNull()
    expect(container.querySelectorAll('.home-page > section')).toHaveLength(4)
  })

  it('opens the AuthDialog when clicking Create a free account', () => {
    renderHomePage()
    const createAccountButtons = screen.getAllByRole('button', { name: /create a free account/i })
    expect(createAccountButtons[0]).toBeDefined()
    fireEvent.click(createAccountButtons[0]!)
    expect(screen.getByRole('dialog')).toBeVisible()
    expect(screen.getByRole('heading', { name: /save your progress/i })).toBeVisible()
  })

  it('links to all core Code Trainer workspaces including resume consultation', () => {
    renderHomePage()
    expect(screen.getByRole('link', { name: /explore learn/i })).toHaveAttribute('href', '/learn')
    expect(screen.getByRole('link', { name: /browse projects/i })).toHaveAttribute('href', '/projects')
    expect(screen.getByRole('link', { name: /enter interview room/i })).toHaveAttribute('href', '/interview')
    expect(screen.getByRole('link', { name: /open interview room/i })).toHaveAttribute('href', '/interview')
    expect(screen.getByRole('link', { name: /start resume consultation/i })).toHaveAttribute(
      'href',
      '/interview/resume',
    )
    expect(screen.getByRole('link', { name: /check knowledge/i })).toHaveAttribute('href', '/knowledge')
  })
})
