import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { ModeCatalogPage } from './ModeCatalogPage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockCatalogData = {
  mode: 'interview',
  title: 'Interview',
  description: 'Master canonical interview patterns.',
  items: [
    { id: 'prob-1', title: 'Two Sum', summary: 'Hash map approach', difficulty: 'easy', pattern: 'hash-maps', topic: 'hash-maps', challengeId: 'c1' },
    { id: 'prob-2', title: '3Sum', summary: 'Two pointers approach', difficulty: 'medium', pattern: 'two-pointers', topic: 'two-pointers', challengeId: 'c2' },
    { id: 'prob-3', title: 'Trapping Rain Water', summary: 'Hard two pointers', difficulty: 'hard', pattern: 'two-pointers', topic: 'two-pointers', challengeId: 'c3' },
  ],
}

describe('ModeCatalogPage topics', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: mockCatalogData }),
    }))
  })

  afterEach(() => {
    cleanup()
  })

  function renderWithQuery(initialEntry = '/interview') {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    })
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/interview" element={<ModeCatalogPage mode="interview" />} />
            <Route path="/knowledge" element={<ModeCatalogPage mode="knowledge" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    )
  }

  it('shows topic nav and filters the main list by ?topic=', async () => {
    renderWithQuery('/interview?topic=hash-maps')

    expect(await screen.findByRole('navigation', { name: 'LeetCode patterns' })).toBeInTheDocument()
    expect(screen.getByText('Two Sum')).toBeInTheDocument()
    expect(screen.queryByText('3Sum')).not.toBeInTheDocument()
    expect(screen.queryByText('Trapping Rain Water')).not.toBeInTheDocument()
  })

  it('derives interview topics from pattern when topic is omitted', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          ...mockCatalogData,
          items: mockCatalogData.items.map(({ topic: _topic, ...item }) => item),
        },
      }),
    }))
    renderWithQuery('/interview?topic=two-pointers')

    expect(await screen.findByRole('navigation', { name: 'LeetCode patterns' })).toBeInTheDocument()
    expect(screen.getByText('3Sum')).toBeInTheDocument()
    expect(screen.getByText('Trapping Rain Water')).toBeInTheDocument()
    expect(screen.queryByText('Two Sum')).not.toBeInTheDocument()
  })

  it('lists items for a selected multi-item topic', async () => {
    renderWithQuery('/interview?topic=two-pointers')

    expect(await screen.findByText('3Sum')).toBeInTheDocument()
    expect(screen.getByText('Trapping Rain Water')).toBeInTheDocument()
    expect(screen.queryByText('Two Sum')).not.toBeInTheDocument()
  })

  it('pins Introduction before alphabetically sorted Knowledge subjects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          mode: 'knowledge',
          title: 'Knowledge',
          items: [
            { id: 'fundamentals', title: 'Variables', summary: 'Values and names', topic: 'javascript.fundamentals', kind: 'lesson' },
            { id: 'introduction', title: 'What a program is', summary: 'Ordered instructions', topic: 'javascript.introduction', kind: 'lesson' },
          ],
        },
      }),
    }))
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
        <MemoryRouter initialEntries={['/knowledge']}>
          <Routes>
            <Route path="/knowledge" element={<ModeCatalogPage mode="knowledge" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const nav = await screen.findByRole('navigation', { name: 'Subjects' })
    const links = Array.from(nav.querySelectorAll('a')).map((link) => link.textContent)
    expect(links[0]?.startsWith('Introduction')).toBe(true)
  })
})
