export function buildAttachmentFileName(fallbackTitle, title, attachmentId, filePath, date) {
  const slug = (title || fallbackTitle)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'dokumentasi';
  const rawExt = (filePath || '').split('?')[0].split('.').pop() || '';
  const extension = /^[a-z0-9]{2,5}$/i.test(rawExt) ? rawExt : 'jpg';
  return `bukti-${slug}-${date || 'tanpa-tanggal'}-${attachmentId}.${extension}`;
}

export function isImageUrl(url) {
  return /\.(jpe?g|png|webp|gif)(\?|#|$)/i.test(url || '');
}

export function thumbUrl(url) {
  if (!isImageUrl(url)) return url;
  return url.replace(/(\.\w{2,5})(\?|#|$)/, '-thumb$1$2');
}
