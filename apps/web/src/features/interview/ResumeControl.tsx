import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDeleteResume, useResume, useUploadResume } from '@code-trainer/sdk'

const ACCEPT = '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain'
const MAX_BYTES = 2 * 1024 * 1024

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/**
 * The compact résumé control on the Interview catalog (docs/27 §6.1). Signed-in
 * candidates only. Uploading stores extracted text privately and never calls AI.
 */
export function ResumeControl({ consultationHref = '/interview/resume' }: { consultationHref?: string }) {
  const resume = useResume(true)
  const upload = useUploadResume()
  const remove = useDeleteResume()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string>()
  const [confirming, setConfirming] = useState(false)

  const choose = async (file: File | undefined) => {
    if (input.current) input.current.value = ''
    if (!file) return
    setError(undefined)
    if (file.size > MAX_BYTES) return setError('Résumés can be up to 2 MB.')
    try {
      await upload.mutateAsync({ filename: file.name, contentType: file.type, data: await toBase64(file) })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The résumé could not be uploaded.')
    }
  }

  if (resume.isLoading) return null
  const info = resume.data
  const busy = upload.isPending || remove.isPending
  return (
    <div className="resume-control" aria-label="Résumé">
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(event) => void choose(event.target.files?.[0])} />
      {info ? (
        <>
          <span className="resume-control__file" title={`Uploaded ${new Date(info.uploadedAt).toLocaleDateString()}`}>
            <span className="resume-control__label">Résumé</span> {info.filename}
          </span>
          <Link className="text-button" to={consultationHref}>Résumé consultation</Link>
          <span className="resume-control__actions">
            {confirming ? (
              <>
                <span className="resume-control__confirm">Delete the résumé and everything made from it?</span>
                <button type="button" className="text-button is-danger" disabled={busy} onClick={() => void remove.mutateAsync().then(() => { setConfirming(false); setError(undefined) })}>Delete</button>
                <button type="button" className="text-button" onClick={() => setConfirming(false)}>Cancel</button>
              </>
            ) : (
              <>
                <button type="button" className="text-button" disabled={busy} onClick={() => input.current?.click()}>{upload.isPending ? 'Uploading…' : 'Replace'}</button>
                <button type="button" className="text-button" disabled={busy} onClick={() => setConfirming(true)}>Delete</button>
              </>
            )}
          </span>
        </>
      ) : (
        <>
          <button type="button" className="secondary-button" disabled={busy} onClick={() => input.current?.click()}>{upload.isPending ? 'Uploading…' : 'Upload résumé'}</button>
          <span className="resume-control__hint">PDF, Word or text, up to 2 MB. Kept private to your account.</span>
        </>
      )}
      {error ? <p className="resume-control__error" role="alert">{error}</p> : null}
    </div>
  )
}
