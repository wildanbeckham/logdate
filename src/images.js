// Upload rules shared by the memory editor and the finance ledger.
export const MAX_UPLOAD_BYTES = 500 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
export const FINANCE_TYPES = [...PHOTO_TYPES, 'application/pdf'];
const MAX_SIDE = 1600;

export const formatBytes = bytes => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// Photos can be shrunk in the browser; GIFs (animation) and PDFs must already be small enough.
export function uploadProblem(file, types) {
  if (!types.includes(file.type)) return `${file.name}: ${types.includes('application/pdf') ? 'hanya foto (JPG, PNG, GIF, WebP) atau PDF' : 'hanya foto JPG, PNG, GIF, atau WebP'}.`;
  const shrinkable = file.type !== 'image/gif' && file.type.startsWith('image/');
  if (!shrinkable && file.size > MAX_UPLOAD_BYTES) return `${file.name} ${formatBytes(file.size)}, maksimal 500 KB.`;
  return '';
}

// Resize and re-encode a photo as JPEG until it fits in 500 KB, so phone photos upload without manual editing.
export async function shrinkPhoto(file) {
  if (file.type === 'image/gif' || !file.type.startsWith('image/') || (file.size <= MAX_UPLOAD_BYTES && file.type !== 'image/png')) return file;
  const bitmap = await createImageBitmap(file);
  let scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  try {
    for (let attempt = 0; attempt < 6; attempt++) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.72, 0.6]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (blob && blob.size <= MAX_UPLOAD_BYTES) return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
      }
      scale *= 0.75;
    }
  } finally {
    bitmap.close?.();
  }
  throw new Error(`${file.name} tidak bisa diperkecil sampai 500 KB.`);
}
