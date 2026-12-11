import { useEffect } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { htmlToText, plainToHtml } from '../../utils/notesHtml'

const BTN =
  'flex h-10 min-w-10 shrink-0 items-center justify-center rounded-md px-1 text-light-on-surface transition-colors hover:bg-light-surface-container-high aria-pressed:bg-light-primary aria-pressed:text-light-on-primary'

function Toolbar({ editor }) {
  if (!editor) return null

  const setLink = () => {
    const previous = editor.getAttributes('link').href || ''
    const input = window.prompt('URL tautan (http, https, atau mailto):', previous)
    if (input === null) return
    const href = input.trim()
    if (!href) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    if (!/^(https?:\/\/|mailto:)/i.test(href)) {
      window.alert('Hanya tautan http://, https://, atau mailto: yang diizinkan.')
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
  }

  const buttons = [
    ['format_bold', 'Tebal', () => editor.chain().focus().toggleBold().run(), editor.isActive('bold')],
    ['format_italic', 'Miring', () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic')],
    ['format_underlined', 'Garis bawah', () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline')],
    ['strikethrough_s', 'Coret', () => editor.chain().focus().toggleStrike().run(), editor.isActive('strike')],
    ['format_h2', 'Judul H2', () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive('heading', { level: 2 })],
    ['format_h3', 'Judul H3', () => editor.chain().focus().toggleHeading({ level: 3 }).run(), editor.isActive('heading', { level: 3 })],
    ['format_list_bulleted', 'Daftar berpoin', () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList')],
    ['format_list_numbered', 'Daftar bernomor', () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList')],
    ['link', 'Tautan', setLink, editor.isActive('link')],
  ]

  return (
    <div
      role="toolbar"
      aria-label="Pemformatan catatan"
      className="flex gap-1 overflow-x-auto border-b border-light-outline-variant bg-light-surface-container-lowest px-1 py-1"
      style={{ touchAction: 'pan-x' }}
    >
      {buttons.map(([icon, label, action, active]) => (
        <button
          key={icon}
          type="button"
          aria-label={label}
          title={label}
          aria-pressed={active}
          onClick={action}
          className={BTN}
        >
          <span className="material-symbols-outlined text-xl">{icon}</span>
        </button>
      ))}
    </div>
  )
}

export default function RichTextEditor({ value, onChange, rows = 4 }) {
  const editor = useEditor({
    extensions: [
      // StarterKit v3 sudah memuat underline dan link (jangan didaftarkan ulang).
      // Matikan yang di luar allowlist sanitizer agar HTML tersimpan konsisten.
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true },
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
      }),
    ],
    content: plainToHtml(value || '') || '<p></p>',
    editorProps: {
      attributes: {
        class: 'rich-note min-h-[96px] px-3 py-2.5 font-body text-body-md text-light-on-surface outline-none',
        style: `min-height: ${Math.max(rows, 3) * 26}px`,
      },
    },
    onUpdate: ({ editor: instance }) => onChange(instance.getHTML()),
  })

  // Sinkronkan saat data lama dimuat async (mode edit).
  useEffect(() => {
    // Editor sudah di-destroy (unmount/StrictMode): getHTML() akan melempar
    // karena schema-nya null.
    if (!editor || editor.isDestroyed) return
    if (value === editor.getHTML()) return
    if (htmlToText(value || '') === htmlToText(editor.getHTML())) return
    editor.commands.setContent(plainToHtml(value || '') || '<p></p>', { emitUpdate: false })
  }, [value, editor])

  return (
    <div className="overflow-hidden rounded-md border border-light-outline-variant bg-light-surface focus-within:border-light-primary">
      <Toolbar editor={editor} />
      <div
        className="max-h-[45vh] overflow-y-auto"
        onFocus={() => {
          // Jangan sampai editor tertutup keyboard di HP.
          setTimeout(() => editor?.view?.dom?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 250)
        }}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
