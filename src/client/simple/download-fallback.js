// @ts-check
/**
 * Trigger a browser blob download as an offline fallback when native ~/Downloads export is unavailable.
 * @param {Blob} blob
 * @param {string} filename
 * @returns {void}
 */
export function saveBlobDownload(blob, filename) {
  const a = document.createElement('a')
  a.download = filename
  a.href = URL.createObjectURL(blob)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
