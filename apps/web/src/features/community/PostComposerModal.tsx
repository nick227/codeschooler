import { useEffect, useLayoutEffect, useRef } from 'react'
import { AvatarPill } from '../profile/AvatarPill'
import { MediaList } from './RiverCards'
import { detectMedia } from './riverFormat'

export const MAX_POST_LENGTH = 10000

/**
 * The composer is the card it will publish: same avatar, handle, text and inline media.
 * Pasted YouTube and image links render into the media area as they are typed.
 */
export function PostComposerModal({ author, value, error, posting = false, onChange, onSubmit, onClose }: {
  author: { username: string | null; avatarKey: string | null }
  value: string
  error: string | null
  /** True while the server is publishing the post; the composer stays open until it answers. */
  posting?: boolean
  onChange: (value: string) => void
  onSubmit: () => void
  onClose: () => void
}) {
  const textRef = useRef<HTMLTextAreaElement>(null)
  const media = detectMedia(value)
  const canPost = (value.trim().length > 0 || media.length > 0) && value.length <= MAX_POST_LENGTH

  useEffect(() => {
    const text = textRef.current
    text?.focus()
    text?.setSelectionRange(text.value.length, text.value.length)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useLayoutEffect(() => {
    const text = textRef.current
    if (!text) return
    text.style.height = 'auto'
    text.style.height = `${text.scrollHeight}px`
  }, [value])

  function removeMedia(url: string) {
    onChange(value.split(url).join('').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n'))
    textRef.current?.focus()
  }

  return (
    <div className="composer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="composer" role="dialog" aria-modal="true" aria-label="New post">
        <form onSubmit={(event) => { event.preventDefault(); if (canPost) onSubmit() }}>
          <button type="button" className="composer__close" aria-label="Close" onClick={onClose}>×</button>
          <div className="river-card composer__card">
            <header className="river-card__header">
              <AvatarPill avatarKey={author.avatarKey} name={author.username ?? '?'} size={32} />
              <span className="river-handle">{author.username ? `@${author.username}` : 'You'}</span>
            </header>
            <textarea
              ref={textRef}
              className="river-card__body composer__text"
              aria-label="Post text"
              placeholder="What's new?"
              rows={2}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && canPost) {
                  event.preventDefault()
                  onSubmit()
                }
              }}
            />
            <MediaList media={media} onRemove={removeMedia} />
          </div>
          {error ? <p className="composer__error" role="alert">{error}</p> : null}
          <footer className="composer__footer">
            {value.length > MAX_POST_LENGTH * 0.9 ? (
              <span className="composer__count">{MAX_POST_LENGTH - value.length}</span>
            ) : null}
            <button type="submit" className="composer__submit" disabled={!canPost || posting}>{posting ? 'Posting…' : 'Post'}</button>
          </footer>
        </form>
      </div>
    </div>
  )
}
