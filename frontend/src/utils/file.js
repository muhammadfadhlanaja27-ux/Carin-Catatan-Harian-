export function buildAttachmentFileName(fallbackTitle, title, attachmentId, filePath, date) {
  const slug = (title || fallbackTitle)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'dokumentasi';
  const rawExt = (filePath || '').split('?')[0].split('.').pop() || '';
  const extension = /^[a-z0-9]{2,5}$/i.test(rawExt) ? rawExt : 'jpg';
  return `bukti-${slug}-${date || 'tanpa-tanggal'}-${attachmentId}.${extension}`;
}
