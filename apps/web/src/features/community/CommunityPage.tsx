import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useCommunityEntries, useCreateCommunityPost, useCurrentUser } from '@code-trainer/sdk'
import { CommunityEntryCard } from './CommunityEntryCard'

export function CommunityPage() {
  const [sort, setSort] = useState<'recent' | 'top'>('recent')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [posted, setPosted] = useState(false)
  const currentUser = useCurrentUser()
  const entries = useCommunityEntries({ feed: true, sort, limit: 20 })
  const createPost = useCreateCommunityPost()
  const items = entries.data?.pages.flatMap((page) => page.items) ?? []

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setPosted(false)
    try {
      await createPost.mutateAsync({ title, body })
      setTitle('')
      setBody('')
      setPosted(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your post could not be published')
    }
  }

  return (
    <div className="community-page">
      <header className="community-masthead">
        <div className="community-masthead__eyebrow">
          <span>LEARNERS’ FIELD NOTES</span>
          <span className="community-masthead__signal"><i aria-hidden="true" /> Open to everyone</span>
        </div>
        <h1>Good code has<br /><em>more than one path.</em></h1>
        <p>See how other learners solved it, share a useful idea, and leave the next person a clearer trail.</p>
      </header>

      <div className="community-page__layout">
        <section className="community-river" aria-label="Community activity">
          <header className="community-river__header">
            <div>
              <span className="community-river__eyebrow">THE RIVER</span>
              <h2>Recent work</h2>
            </div>
            <div className="community-sort" role="group" aria-label="Sort community activity">
              <button type="button" aria-pressed={sort === 'recent'} onClick={() => setSort('recent')}>Newest</button>
              <button type="button" aria-pressed={sort === 'top'} onClick={() => setSort('top')}>Most liked</button>
            </div>
          </header>

          {entries.isLoading ? <p role="status">Loading community activity…</p> : null}
          {entries.isError ? (
            <div className="community-empty-state" role="alert">
              <strong>The river could not be loaded.</strong>
              <p>Try again to fetch the latest posts and solutions.</p>
              <button type="button" onClick={() => void entries.refetch()}>Try again</button>
            </div>
          ) : null}
          {!entries.isLoading && !entries.isError && items.length === 0 ? (
            <div className="community-empty-state">
              <strong>No shared work yet.</strong>
              <p>Start with a question, a useful discovery, or a solution you are proud of.</p>
            </div>
          ) : null}
          <div className="community-river__items">
            {items.map((entry) => <CommunityEntryCard key={entry.id} entry={entry} />)}
          </div>
          {entries.hasNextPage ? (
            <button
              type="button"
              className="community-load-more"
              disabled={entries.isFetchingNextPage}
              onClick={() => void entries.fetchNextPage()}
            >
              {entries.isFetchingNextPage ? 'Loading…' : 'Load more'}
            </button>
          ) : null}
        </section>

        <aside className="community-sidecar">
          <section className="community-composer" aria-labelledby="community-composer-title">
            <p className="community-composer__eyebrow">ADD A NOTE TO THE RIVER</p>
            <h2 id="community-composer-title">What did you figure out?</h2>
            {currentUser.data ? (
              <form onSubmit={(event) => void submit(event)}>
                <label>
                  Title
                  <input value={title} maxLength={120} required onChange={(event) => setTitle(event.target.value)} />
                </label>
                <label>
                  Your note
                  <textarea value={body} maxLength={4000} rows={6} required onChange={(event) => setBody(event.target.value)} />
                </label>
                <div className="community-composer__footer">
                  <span>{body.length} / 4000</span>
                  <button type="submit" disabled={!title.trim() || !body.trim() || createPost.isPending}>
                    {createPost.isPending ? 'Publishing…' : 'Publish note'}
                  </button>
                </div>
                {posted ? <p role="status">Your note is in the river.</p> : null}
                {error ? <p role="alert">{error}</p> : null}
              </form>
            ) : (
              <p><Link to="/profile">Sign in</Link> with a public profile to publish a note.</p>
            )}
          </section>
          <div className="community-sidecar__note">
            <span aria-hidden="true">↳</span>
            <p>Small explanations matter. A comment, a different approach, or one line about why it works can help someone move forward.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
