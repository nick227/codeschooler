import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  useCommunityComments,
  useCreateCommunityComment,
  useCurrentUser,
  useDeleteCommunityComment,
} from '@code-trainer/sdk'

export function CommunityComments({ entryId, commentCount, canModerate = false, initiallyOpen = false, hideToggle = false }: {
  entryId: string
  commentCount: number
  canModerate?: boolean
  initiallyOpen?: boolean
  /** The river opens the thread from its own footer counter. */
  hideToggle?: boolean
}) {
  const [open, setOpen] = useState(initiallyOpen)
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const currentUser = useCurrentUser()
  const comments = useCommunityComments(entryId, open)
  const create = useCreateCommunityComment()
  const remove = useDeleteCommunityComment()
  const items = comments.data?.pages.flatMap((page) => page.items) ?? []

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    try {
      await create.mutateAsync({ entryId, body: { body } })
      setBody('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not add comment')
    }
  }

  async function deleteComment(commentId: string) {
    setError(null)
    try {
      await remove.mutateAsync({ entryId, commentId })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete comment')
    }
  }

  return (
    <section className="community-comments" aria-label="Comments">
      {hideToggle ? null : <button
        type="button"
        className="community-comments__toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Hide comments' : 'Comments'} · {commentCount}
      </button>}
      {open ? (
        <div className="community-comments__body">
          {comments.isLoading ? <p role="status">Loading comments…</p> : null}
          {comments.isError ? (
            <p role="alert">
              Comments could not be loaded.{' '}
              <button type="button" onClick={() => void comments.refetch()}>Try again</button>
            </p>
          ) : null}
          {items.length === 0 && !comments.isLoading && !comments.isError ? <p>No comments yet. Start the conversation.</p> : null}
          <ul>
            {items.map((comment) => (
              <li key={comment.id}>
                <div className="community-comment__byline">
                  <strong>{comment.author.username ? `@${comment.author.username}` : 'Learner'}</strong>
                  <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleDateString()}</time>
                  {comment.author.isOwner || canModerate ? (
                    <button
                      type="button"
                      disabled={remove.isPending}
                      onClick={() => void deleteComment(comment.id)}
                    >
                      Delete
                    </button>
                  ) : null}
                </div>
                <p>{comment.body}</p>
              </li>
            ))}
          </ul>
          {comments.hasNextPage ? (
            <button type="button" disabled={comments.isFetchingNextPage} onClick={() => void comments.fetchNextPage()}>
              {comments.isFetchingNextPage ? 'Loading…' : 'Load earlier comments'}
            </button>
          ) : null}
          {currentUser.data ? (
            <form onSubmit={(event) => void submit(event)}>
              <label>
                Add a comment
                <textarea value={body} maxLength={4000} rows={3} onChange={(event) => setBody(event.target.value)} />
              </label>
              <div className="community-comments__form-footer">
                <span>{body.length} / 4000</span>
                <button type="submit" disabled={!body.trim() || create.isPending}>
                  {create.isPending ? 'Posting…' : 'Post comment'}
                </button>
              </div>
            </form>
          ) : (
            <p><Link to="/profile">Sign in</Link> to comment.</p>
          )}
          {error ? <p role="alert">{error}</p> : null}
        </div>
      ) : null}
    </section>
  )
}
