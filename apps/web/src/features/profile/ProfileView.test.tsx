import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@code-trainer/sdk'
import { ProfileView } from './ProfileView'

const profileState = vi.hoisted(() => ({ isLoading: false, isError: true, data: undefined, error: undefined as Error | undefined }))

vi.mock('@code-trainer/sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@code-trainer/sdk')>()
  return { ...actual, useUserProfile: () => profileState }
})

function renderProfile(username: string) {
  return render(
    <MemoryRouter initialEntries={[`/${username}`]}>
      <Routes><Route path="/:username" element={<ProfileView />} /></Routes>
    </MemoryRouter>,
  )
}

describe('ProfileView unavailable profiles', () => {
  afterEach(cleanup)

  it('says a private profile is private, naming the member', () => {
    profileState.error = new ApiError(403, 'This profile is private')
    renderProfile('Sam')
    expect(screen.getByRole('heading', { name: '@sam keeps their profile private' })).toBeInTheDocument()
  })

  it('keeps "not found" for a username nobody has', () => {
    profileState.error = new ApiError(404, 'Profile not found')
    renderProfile('nobody')
    expect(screen.getByRole('heading', { name: 'Profile not found' })).toBeInTheDocument()
    expect(screen.queryByText(/private/)).toBeNull()
  })

  it('offers a retry message for other failures', () => {
    profileState.error = new ApiError(500, 'Server error')
    renderProfile('sam')
    expect(screen.getByRole('heading', { name: 'Could not load profile' })).toBeInTheDocument()
  })
})
