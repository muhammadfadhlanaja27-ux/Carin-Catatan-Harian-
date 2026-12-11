import DOMPurify from 'dompurify'

// Aturan deteksi SAMA dengan backend (App\Support\HtmlSanitizer::isHtml):
// dianggap HTML hanya jika diawali tag blok yang diizinkan.
const BLOCK_START = /^\s*<(p|h2|h3|ul|ol)(\s[^>]*)?>/i

export const isHtmlNote = (value) =>
  typeof value === 'string' && BLOCK_START.test(value)

const ENTITY_MAP = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': '\u00A0',
}

/**
 * HTML -> teks polos. Sama dengan HtmlSanitizer::toText di backend:
 * baris baru untuk </p>, <br>, </h2>, </h3>, "• " untuk <li>, decode entitas.
 */
export function htmlToText(value) {
  if (!value) return ''
  if (!isHtmlNote(value)) return value

  let text = value
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h2|h3|li|ul|ol)>/gi, '\n')
  text = text.replace(/<[^>]*>/g, '')
  text = text.replace(/&(amp|lt|gt|quot|#39|nbsp);/gi, (m) => ENTITY_MAP[m.toLowerCase()] ?? m)

  return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Teks lama (dengan baris baru) -> HTML paragraf untuk editor. */
export function plainToHtml(value) {
  if (!value) return ''
  if (isHtmlNote(value)) return value

  const escape = (s) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  return value
    .split(/\n{2,}/)
    .map((block) => `<p>${block.split('\n').map(escape).join('<br>')}</p>`)
    .join('')
}

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('rel', 'noopener noreferrer')
    node.setAttribute('target', '_blank')
  }
})

/** Sanitasi HTML catatan sebelum dirender (lapisan utama di frontend). */
export function sanitizeNoteHtml(value) {
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 's', 'h2', 'h3', 'ul', 'ol', 'li', 'a'],
    ALLOWED_ATTR: ['href', 'rel', 'target'],
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:)/i,
  })
}

/** Nilai untuk disimpan: HTML berawalan tag blok, atau kosong. */
export function toStoredNote(value) {
  if (!value) return ''
  if (isHtmlNote(value)) return value
  const html = plainToHtml(value)
  return htmlToText(html).trim() === '' ? '' : html
}
