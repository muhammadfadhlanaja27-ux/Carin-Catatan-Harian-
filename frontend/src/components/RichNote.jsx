import DOMPurify from 'dompurify'
import { isHtmlNote } from '../utils/notesHtml'

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('rel', 'noopener noreferrer')
    node.setAttribute('target', '_blank')
  }
})

/** Sanitasi HTML catatan sebelum dirender (lapisan utama di frontend). */
const sanitizeNoteHtml = (value) =>
  DOMPurify.sanitize(value, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 's', 'h2', 'h3', 'ul', 'ol', 'li', 'a'],
    ALLOWED_ATTR: ['href', 'rel', 'target'],
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:)/i,
  })

/**
 * Render catatan: HTML tersanitasi (rich) atau teks lama apa adanya
 * dengan baris baru dipertahankan.
 */
export default function RichNote({ value, className = '' }) {
  if (!value) return null

  if (!isHtmlNote(value)) {
    return <div className={`rich-note whitespace-pre-line ${className}`}>{value}</div>
  }

  return (
    <div
      className={`rich-note ${className}`}
      dangerouslySetInnerHTML={{ __html: sanitizeNoteHtml(value) }}
    />
  )
}
