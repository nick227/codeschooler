import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FollowControls } from './FollowControls'

const mocks = vi.hoisted(() => ({ user: null as null | { id: string }, toggle: vi.fn() }))

vi.mock('@code-trainer/sdk', () => ({
  useCurrentUser: () => ({ data: mocks.user }),
  useToggleFollow: () => ({ isPending: false, isError: false, mutateAsync: mocks.toggle }),
}))

const props = { username: 'maya', followerCount: 1, followingCount: 4, isFollowing: false, isOwner: false }

describe('FollowControls', () => {
  afterEach(cleanup)

  it('shows counts and follows for a signed-in visitor', () => {
    mocks.user = { id: 'viewer' }
    render(<MemoryRouter><FollowControls {...props} /></MemoryRouter>)
    expect(screen.getByText('follower', { exact: false }).textContent).toBe('1 follower')
    expect(screen.getByText('following', { exact: false }).textContent).toBe('4 following')
    fireEvent.click(screen.getByRole('button', { name: 'Follow' }))
    expect(mocks.toggle).toHaveBeenCalledWith({ username: 'maya', following: true })
  })

  it('offers unfollow when already following, sign-in when anonymous and nothing to the owner', () => {
    mocks.user = { id: 'viewer' }
    const { rerender } = render(<MemoryRouter><FollowControls {...props} isFollowing /></MemoryRouter>)
    expect(screen.getByRole('button', { name: 'Following' })).toHaveAttribute('aria-pressed', 'true')

    mocks.user = null
    rerender(<MemoryRouter><FollowControls {...props} /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Follow' })).toHaveAttribute('href', '/profile')

    rerender(<MemoryRouter><FollowControls {...props} isOwner /></MemoryRouter>)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
