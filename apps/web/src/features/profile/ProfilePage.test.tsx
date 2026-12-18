import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@code-trainer/sdk'
import { ProfilePage } from './ProfilePage'

const currentUserState = vi.hoisted(() => ({
  data: undefined as { displayName: string; username?: string | null } | undefined,
  isLoading: false,
  isError: false,
  isFetching: false,
  error: undefined as Error | undefined,
  refetch: vi.fn(),
}))

vi.mock('@code-trainer/sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@code-trainer/sdk')>()
  return { ...actual, useCurrentUser: () => currentUserState }
})

vi.mock('../auth/AuthDialog', () => ({ AuthDialog: () => null }))

function renderProfilePage() {
  return render(
    <MemoryRouter initialEntries={['/profile']}>
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/:username" element={<p>Existing profile route</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProfilePage', () => {
  beforeEach(() => {
    currentUserState.data = undefined
    currentUserState.isLoading = false
    currentUserState.isError = false
    currentUserState.isFetching = false
    currentUserState.error = undefined
    currentUserState.refetch.mockReset()
  })

  afterEach(cleanup)

  it('does not ask a signed-in legacy user to sign up again when the username is missing', () => {
    currentUserState.data = { displayName: 'Ada Lovelace', username: null }

    renderProfilePage()

    expect(screen.getByRole('heading', { name: 'Profile setup in progress' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Create your profile' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Sign up' })).toBeNull()
  })

  it('does not treat current-user request failures as a guest signup', () => {
    currentUserState.isError = true
    currentUserState.error = new ApiError(503, 'Service unavailable')

    renderProfilePage()

    expect(screen.getByRole('heading', { name: 'Could not verify your account' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Create your profile' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Sign up' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(currentUserState.refetch).toHaveBeenCalledOnce()
  })

  it('keeps the signup prompt for an explicitly unauthorized guest', () => {
    currentUserState.isError = true
    currentUserState.error = new ApiError(401, 'Unauthorized')

    renderProfilePage()

    expect(screen.getByRole('heading', { name: 'Create your profile' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeInTheDocument()
  })

  it('redirects signed-in users with a username to their existing profile', () => {
    currentUserState.data = { displayName: 'ada', username: 'ada' }

    renderProfilePage()

    expect(screen.getByText('Existing profile route')).toBeInTheDocument()
  })
})
