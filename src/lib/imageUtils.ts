import type { CompressedImage } from '../types';

const MAX_WIDTH = 1080;
const JPEG_QUALITY = 0.75;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не удалось прочитать изображение'));
    img.src = src;
  });
}

export async function compressImageFile(file: Blob): Promise<CompressedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const scale = img.naturalWidth > MAX_WIDTH ? MAX_WIDTH / img.naturalWidth : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Браузер не поддерживает обработку изображения');
    }

    ctx.fillStyle = '#0E0F12';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    const base64 = dataUrl.split(',')[1] ?? '';
    if (!base64) {
      throw new Error('Не удалось сжать изображение');
    }

    const sizeKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));

    return {
      base64,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
      width,
      height,
      sizeKb,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
