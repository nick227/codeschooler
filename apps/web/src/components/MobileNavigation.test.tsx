import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MobileNavigation } from './MobileNavigation'

type MockUser = {
  id: string
  email: string
  displayName: string
  createdAt: string
  capabilities: ('content-studio' | 'ai-usage' | 'audit-log')[]
} | undefined

const mockUserState: { data: MockUser } = { data: undefined }
const mockLogoutMutate = vi.fn()

vi.mock('@code-trainer/sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@code-trainer/sdk')>()
  return {
    ...actual,
    useCurrentUser: () => ({ data: mockUserState.data }),
    useLogout: () => ({ mutate: mockLogoutMutate, isPending: false }),
  }
})

function renderMobileNav({
  studio = false,
  initialEntry = '/learn',
}: { studio?: boolean; initialEntry?: string } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <div>
          <MobileNavigation studio={studio} />
          <main>
            <Routes>
              <Route path="*" element={<div>Outside content</div>} />
            </Routes>
          </main>
        </div>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('MobileNavigation', () => {
  beforeEach(() => {
    mockUserState.data = undefined
    mockLogoutMutate.mockReset()
    document.body.style.overflow = ''
  })

  afterEach(() => {
    cleanup()
    document.body.style.overflow = ''
  })

  it('starts closed without dialog markup or drawer heading labels', () => {
    renderMobileNav()
    const trigger = screen.getByRole('button', { name: 'Open navigation' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById('mobile-navigation')).toBeNull()
    expect(screen.queryByText('Explore Code Trainer')).toBeNull()
    expect(screen.queryByText('Current area')).toBeNull()
  })

  it('opens a non-modal dropdown with active route state and without locking body scroll', () => {
    renderMobileNav({ initialEntry: '/projects' })
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }))

    expect(screen.getByRole('button', { name: 'Close navigation' })).toHaveAttribute('aria-expanded', 'true')
    const dropdown = document.getElementById('mobile-navigation')
    expect(dropdown).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.style.overflow).toBe('')

    for (const label of ['Challenges', 'Projects', 'Community', 'Interview', 'Knowledge']) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument()
    }
    const activeLink = screen.getByRole('link', { name: 'Projects' })
    expect(activeLink).toHaveAttribute('aria-current', 'page')
    expect(activeLink).toHaveClass('active')
  })

  it('gates the Studio link on the studio prop', () => {
    const { rerender } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/learn']}>
          <MobileNavigation studio={false} />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    expect(screen.queryByRole('link', { name: 'Studio' })).toBeNull()

    rerender(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/learn']}>
          <MobileNavigation studio={true} />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const studioLink = screen.getByRole('link', { name: 'Studio' })
    expect(studioLink).toHaveAttribute('href', '/admin/content')
  })

  it('consolidates avatar, identity, and auth action for anonymous and signed-in users', () => {
    const { unmount } = renderMobileNav()
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    expect(screen.getByRole('link', { name: /Profile/ })).toHaveAttribute('href', '/profile')
    expect(screen.getByRole('button', { name: 'Save progress' })).toBeInTheDocument()
    unmount()

    mockUserState.data = {
      id: 'u1',
      email: 'ada@example.com',
      displayName: 'Ada Lovelace',
      createdAt: '2026-01-01T00:00:00.000Z',
      capabilities: [],
    }
    renderMobileNav()
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    const profileLink = screen.getByRole('link', { name: /Ada Lovelace/ })
    expect(profileLink).toHaveAttribute('href', '/profile')
    expect(profileLink).toHaveTextContent('ada@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(mockLogoutMutate).toHaveBeenCalledTimes(1)
    expect(document.getElementById('mobile-navigation')).toBeNull()
  })

  it('dismisses on toggle click, Escape with focus restore, outside pointerdown, and link selection', () => {
    renderMobileNav()
    const trigger = screen.getByRole('button', { name: 'Open navigation' })

    fireEvent.click(trigger)
    expect(document.getElementById('mobile-navigation')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }))
    expect(document.getElementById('mobile-navigation')).toBeNull()

    fireEvent.click(trigger)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.getElementById('mobile-navigation')).toBeNull()
    expect(trigger).toHaveFocus()

    fireEvent.click(trigger)
    fireEvent.pointerDown(screen.getByText('Outside content'))
    expect(document.getElementById('mobile-navigation')).toBeNull()

    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('link', { name: 'Knowledge' }))
    expect(document.getElementById('mobile-navigation')).toBeNull()
  })
})
