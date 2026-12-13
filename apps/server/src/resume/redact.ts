/**
 * Minimization before any résumé text is sent to an AI provider (docs/27 §6.3).
 * Heuristic by design: the candidate sees the redacted preview before
 * consenting, so anything missed can be spotted and edited out of the file.
 */
export interface Redaction {
  text: string
  removed: { name: number; emails: number; phones: number; urls: number; addresses: number }
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const URL = /\b(?:https?:\/\/|www\.)[^\s)<>]+|\b(?:linkedin\.com|github\.com|gitlab\.com)\/[^\s)<>]*/gi
// International and national phone numbers: 7+ digits with optional separators.
const PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{2,4}(?:[\s.-]\d{2,4}){1,4}\b/g
const STREET = /\b\d{1,5}\s+(?:[A-Z][a-z]+\s){1,4}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Boulevard|Blvd|Way|Court|Ct|Place|Pl|Terrace|Close)\b\.?/g
// UK postcodes by shape; US ZIP codes only after a two-letter state code, so years and metrics stay.
const UK_POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/g
const US_ZIP = /\b([A-Z]{2})\s+\d{5}(?:-\d{4})?\b/g
const NAME_LINE = /^[A-Z][a-zA-Z'’-]+(?:\s+[A-Z][a-zA-Z'’.-]*){1,3}$/

/** True when a run of digits looks like a phone number rather than a year range or a metric. */
function isPhone(match: string) {
  const digits = match.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) return false
  // "2019 - 2023" and similar year ranges are not phone numbers.
  if (/^(19|20)\d{2}\D+(19|20)\d{2}$/.test(match.trim())) return false
  return true
}

export function redactResume(source: string): Redaction {
  const removed = { name: 0, emails: 0, phones: 0, urls: 0, addresses: 0 }
  const lines = source.split('\n')
  const first = lines.findIndex((line) => line.trim())
  if (first >= 0 && NAME_LINE.test(lines[first]!.trim())) {
    lines[first] = '[name]'
    removed.name = 1
  }
  let text = lines.join('\n')
  text = text.replace(EMAIL, () => { removed.emails += 1; return '[email]' })
  text = text.replace(URL, () => { removed.urls += 1; return '[link]' })
  text = text.replace(PHONE, (match) => (isPhone(match) ? (removed.phones += 1, '[phone]') : match))
  text = text.replace(STREET, () => { removed.addresses += 1; return '[address]' })
  text = text.replace(UK_POSTCODE, () => { removed.addresses += 1; return '[postcode]' })
  text = text.replace(US_ZIP, (_match, state: string) => { removed.addresses += 1; return `${state} [postcode]` })
  return { text, removed }
}
