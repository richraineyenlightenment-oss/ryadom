// Фото перед отправкой. Пересохранение убирает метаданные вместе с координатами съёмки и готовит лёгкую копию для сетки.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { files } from '@/core/data/files';

export interface Photo { uri: string; type: string; width: number; height: number }
const BIG = 3000, SMALL = 720;

export async function pickPhotos(limit: number): Promise<Photo[]> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: limit > 1, selectionLimit: limit, quality: 1, exif: false });
  return r.canceled ? [] : r.assets.slice(0, limit).map((a) => ({ uri: a.uri, type: a.mimeType ?? 'image/jpeg', width: a.width, height: a.height }));
}
async function copy(p: Photo, side: number, compress: number) {
  const context = ImageManipulator.manipulate(p.uri), scale = side / Math.max(p.width, p.height);
  if (scale < 1) context.resize(p.width >= p.height ? { width: side } : { height: side });
  // Прозрачность бывает только у PNG и WebP: вырезанную вещь нельзя положить на чёрный фон.
  const clear = p.type === 'image/png' || p.type === 'image/webp';
  return { ...(await (await context.renderAsync()).saveAsync({ compress, format: clear ? SaveFormat.PNG : SaveFormat.JPEG })), type: clear ? 'image/png' : 'image/jpeg' };
}
export async function uploadPhoto(p: Photo) {
  const [big, small] = await Promise.all([copy(p, BIG, 0.92), copy(p, SMALL, 0.8)]);
  const [path, thumb_path] = await Promise.all([files.put('things', { uri: big.uri, type: big.type }), files.put('things', { uri: small.uri, type: small.type })]);
  return { path, thumb_path, width: big.width, height: big.height };
}
