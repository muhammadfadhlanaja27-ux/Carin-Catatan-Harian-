/**
 * Cek util catatan tanpa framework:
 *   node scripts/notesHtml.check.js
 */
import assert from 'node:assert'
import { toStoredNote, htmlToText } from '../src/utils/notesHtml.js'

const cases = [
  ['<p></p>', ''], // editor kosong
  ['<p><br></p>', ''],
  ['<p>&nbsp;</p>', ''],
  ['<ul><li><p></p></li></ul>', ''],
  ['', ''],
  ['   ', ''],
  ['Teks biasa tanpa format.', '<p>Teks biasa tanpa format.</p>'],
  ['<p>Isi.</p>', '<p>Isi.</p>'],
  ['<h2>Judul</h2><p>Isi.</p>', '<h2>Judul</h2><p>Isi.</p>'],
]

for (const [input, want] of cases) {
  assert.strictEqual(toStoredNote(input), want, `toStoredNote(${JSON.stringify(input)})`)
}

assert.strictEqual(htmlToText('<p>Satu.</p><p>Dua.</p>'), 'Satu.\nDua.', 'dua paragraf tidak menyatu')
assert.strictEqual(htmlToText('<ul><li><p>A</p></li><li><p>B</p></li></ul>'), '• A\n\n• B', 'poin daftar')
assert.strictEqual(htmlToText('teks <b>lama</b>'), 'teks <b>lama</b>', 'teks lama tidak diubah')

console.log(`SEMUA LULUS (${cases.length + 3} cek)`)
