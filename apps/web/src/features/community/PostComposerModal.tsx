import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AvatarPill } from '../profile/AvatarPill'
import { MediaList } from './RiverCards'
import { CODE_LANGUAGES, detectMedia, joinDraftCode, splitDraftCode } from './riverFormat'

export const MAX_POST_LENGTH = 10000

/**
 * The composer is the card it will publish: same avatar, handle, text and inline media.
 * Pasted YouTube and image links render into the media area as they are typed.
 */
export function PostComposerModal({ author, value, error, posting = false, inline = false, placeholder, onChange, onSubmit, onClose }: {
  author: { username: string | null; avatarKey: string | null }
  placeholder?: string
  value: string
  error: string | null
  /** True while the server is publishing the post; the composer stays open until it answers. */
  posting?: boolean
  inline?: boolean
  onChange: (value: string) => void
  onSubmit: () => void
  onClose: () => void
}) {
  const textRef = useRef<HTMLTextAreaElement>(null)
  const codeRef = useRef<HTMLTextAreaElement>(null)
  const linkRef = useRef<HTMLInputElement>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [link, setLink] = useState('')
  // The draft is one string; its trailing fenced block is edited separately as the code block.
  const { text, code } = splitDraftCode(value)
  const media = detectMedia(text)
  const canPost = (text.trim().length > 0 || media.length > 0 || Boolean(code?.source.trim())) && value.length <= MAX_POST_LENGTH
  const setText = (next: string) => onChange(joinDraftCode(next, code))
  const setCode = (next: { language: string; source: string } | null) => onChange(joinDraftCode(text, next))

  function addLink() {
    const url = link.trim()
    if (!url) return
    setText(`${text.replace(/\s+$/, '')}${text.trim() ? '\n' : ''}${url}`)
    setLink('')
    setLinkOpen(false)
    textRef.current?.focus()
  }

  useEffect(() => {
    if (inline) return
    const text = textRef.current
    text?.focus()
    text?.setSelectionRange(text.value.length, text.value.length)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [inline])

  useEffect(() => {
    if (inline) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, inline])

  useLayoutEffect(() => {
    const text = textRef.current
    if (!text) return
    text.style.height = 'auto'
    text.style.height = `${text.scrollHeight}px`
    const codeBox = codeRef.current
    if (codeBox) {
      codeBox.style.height = 'auto'
      codeBox.style.height = `${codeBox.scrollHeight}px`
    }
  }, [value])

  useEffect(() => { if (linkOpen) linkRef.current?.focus() }, [linkOpen])

  function removeMedia(url: string) {
    setText(text.split(url).join('').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n'))
    textRef.current?.focus()
  }

  return (
    <div className={inline ? "profile-composer" : "composer-backdrop"} onMouseDown={(event) => { if (!inline && event.target === event.currentTarget) onClose() }}>
      <div className="composer" role={inline ? "region" : "dialog"} aria-modal={inline ? undefined : true} aria-label="New post">
        <form onSubmit={(event) => { event.preventDefault(); if (canPost && !posting) onSubmit() }}>
          {!inline ? <button type="button" className="composer__close" aria-label="Close" onClick={onClose}>×</button> : null}
          <div className="river-card composer__card">
            <header className="river-card__header">
              <AvatarPill avatarKey={author.avatarKey} name={author.username ?? '?'} size={32} />
              <span className="river-handle">{author.username ? `@${author.username}` : 'You'}</span>
              <span className="river-dot" aria-hidden="true">·</span>
              <span className="composer__audience">Public</span>
            </header>
            <textarea
              ref={textRef}
              className="river-card__body composer__text"
              aria-label="Post text"
              placeholder={placeholder ?? (inline ? "Write a post" : "What's new?")}
              rows={2}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && canPost && !posting) {
                  event.preventDefault()
                  onSubmit()
                }
              }}
            />
            {code ? (
              <div className="composer__code">
                <div className="composer__code-bar">
                  <select
                    className="composer__code-language"
                    aria-label="Code language"
                    value={code.language}
                    onChange={(event) => setCode({ ...code, language: event.target.value })}
                  >
                    {CODE_LANGUAGES.map((language) => <option key={language} value={language}>{language}</option>)}
                  </select>
                  <button type="button" className="composer__code-remove" aria-label="Remove code" onClick={() => setCode(null)}>×</button>
                </div>
                <textarea
                  ref={codeRef}
                  className="river-code composer__code-text"
                  aria-label="Code"
                  spellCheck={false}
                  rows={4}
                  value={code.source}
                  onChange={(event) => setCode({ ...code, source: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.key === 'Tab' && !event.shiftKey) {
                      event.preventDefault()
                      const box = event.currentTarget
                      const start = box.selectionStart
                      setCode({ ...code, source: `${code.source.slice(0, start)}  ${code.source.slice(box.selectionEnd)}` })
                      requestAnimationFrame(() => box.setSelectionRange(start + 2, start + 2))
                    }
                  }}
                />
              </div>
            ) : null}
            <MediaList media={media} onRemove={removeMedia} />
            {linkOpen ? (
              <div className="composer__link">
                <input
                  ref={linkRef}
                  type="url"
                  className="composer__link-input"
                  aria-label="Image or video link"
                  placeholder="Paste an image or YouTube link"
                  value={link}
                  onChange={(event) => setLink(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') { event.preventDefault(); addLink() }
                    if (event.key === 'Escape') { event.stopPropagation(); setLinkOpen(false) }
                  }}
                />
                <button type="button" className="composer__tool" onClick={addLink} disabled={!link.trim()}>Add</button>
              </div>
            ) : null}
          </div>
          {error ? <p className="composer__error" role="alert">{error}</p> : null}
          <footer className="composer__footer">
            <div className="composer__tools">
              <button type="button" className="composer__tool" aria-pressed={linkOpen} onClick={() => setLinkOpen((open) => !open)}>
                <span aria-hidden="true">▣</span> Image or video
              </button>
              <button
                type="button"
                className="composer__tool"
                disabled={Boolean(code)}
                onClick={() => { setCode({ language: 'js', source: '' }); requestAnimationFrame(() => codeRef.current?.focus()) }}
              >
                <span aria-hidden="true">{'</>'}</span> Code
              </button>
            </div>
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
