import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useCreateCommunityPost } from '@code-trainer/sdk'
import { PostBody } from './PostBody'
import { YouTubeEmbed } from './RiverCards'
import { parseCurriculumLink, parseYouTubeVideoId } from './riverFormat'

const MAX_BODY = 10000

export function PostComposerModal({ onClose, focusVideo = false }: { onClose: () => void; focusVideo?: boolean }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [video, setVideo] = useState('')
  const [link, setLink] = useState('')
  const [preview, setPreview] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const createPost = useCreateCommunityPost()
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const videoRef = useRef<HTMLInputElement>(null)

  const videoId = video.trim() ? parseYouTubeVideoId(video) : null
  const videoInvalid = Boolean(video.trim()) && !videoId
  const curriculum = link.trim() ? parseCurriculumLink(link) : null
  const linkInvalid = Boolean(link.trim()) && !curriculum
  const canSubmit = (Boolean(body.trim()) || Boolean(videoId)) && !videoInvalid && !linkInvalid && !createPost.isPending

  useEffect(() => {
    ;(focusVideo ? videoRef : bodyRef).current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [focusVideo])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !createPost.isPending) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, createPost.isPending])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return
    setError(null)
    try {
      await createPost.mutateAsync({
        ...(title.trim() ? { title: title.trim() } : {}),
        ...(body.trim() ? { body: body.trim() } : {}),
        ...(videoId ? { media: [{ type: 'youtube' as const, url: video.trim() }] } : {}),
        ...(curriculum ? { link: curriculum } : {}),
      })
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your post could not be published')
    }
  }

  return (
    <div className="composer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !createPost.isPending) onClose() }}>
      <div className="composer" role="dialog" aria-modal="true" aria-labelledby="composer-heading">
        <form onSubmit={(event) => void submit(event)}>
          <header className="composer__header">
            <h2 id="composer-heading">New post</h2>
            <button type="button" className="composer__close" aria-label="Close" onClick={onClose}>×</button>
          </header>

          <input
            className="composer__title"
            aria-label="Title (optional)"
            placeholder="Title (optional)"
            value={title}
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
          />

          <div className="composer__tabs" role="tablist" aria-label="Editor mode">
            <button type="button" role="tab" aria-selected={!preview} onClick={() => setPreview(false)}>Write</button>
            <button type="button" role="tab" aria-selected={preview} disabled={!body.trim()} onClick={() => setPreview(true)}>Preview</button>
          </div>
          {preview ? (
            <PostBody text={body} className="composer__preview river-card__body" />
          ) : (
            <textarea
              ref={bodyRef}
              className="composer__body"
              aria-label="Post"
              placeholder="Share a tip, walkthrough, or question. Markdown: **bold**, `code`, ``` blocks, - lists, [links](https://…)"
              value={body}
              maxLength={MAX_BODY}
              rows={8}
              onChange={(event) => setBody(event.target.value)}
            />
          )}

          <label className="composer__field">
            <span>YouTube link</span>
            <input
              ref={videoRef}
              type="url"
              inputMode="url"
              placeholder="https://youtu.be/…"
              value={video}
              aria-invalid={videoInvalid}
              onChange={(event) => setVideo(event.target.value)}
            />
          </label>
          {videoInvalid ? <p className="composer__hint" role="alert">Use a youtube.com or youtu.be video link.</p> : null}
          {videoId ? <YouTubeEmbed videoId={videoId} /> : null}

          <label className="composer__field">
            <span>Link a challenge, project, or lesson</span>
            <input
              placeholder="Paste a Learn, Projects, or Knowledge URL"
              value={link}
              aria-invalid={linkInvalid}
              onChange={(event) => setLink(event.target.value)}
            />
          </label>
          {linkInvalid ? <p className="composer__hint" role="alert">Paste a link to a challenge, project, or Knowledge lesson.</p> : null}

          {error ? <p className="composer__error" role="alert">{error}</p> : null}
          <footer className="composer__footer">
            <span className="composer__count">{body.length > MAX_BODY * 0.8 ? `${body.length} / ${MAX_BODY}` : null}</span>
            <button type="button" className="composer__cancel" onClick={onClose}>Cancel</button>
            <button type="submit" className="composer__submit" disabled={!canSubmit}>
              {createPost.isPending ? 'Posting…' : 'Post'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  )
}
