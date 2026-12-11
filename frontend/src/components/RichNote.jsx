import { isHtmlNote, sanitizeNoteHtml } from '../utils/notesHtml'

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
