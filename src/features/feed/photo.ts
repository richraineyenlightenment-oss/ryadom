// Фото перед отправкой: оригинал и лёгкая копия для сетки.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { files } from '@/core/data/files';
import { tiny } from './tiny';
import { lookMeta } from './tone';

export interface Photo { uri: string; type: string; width: number; height: number }
const BIG = 4000, SMALL = 720, SAFE = ['image/jpeg', 'image/png', 'image/webp'];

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
/** Оригинал остаётся оригиналом, место съёмки убирает files.put. HEIC открывается не везде, его переводим в JPEG. */
export async function uploadPhoto(p: Photo) {
  const shown = SAFE.includes(p.type), [big, small] = await Promise.all([shown ? p : copy(p, BIG, 0.94), copy(p, SMALL, 0.8)]);
  const [path, thumb_path] = await Promise.all([files.put('things', { uri: big.uri, type: big.type }), files.put('things', { uri: small.uri, type: small.type })]);
  return { path, thumb_path, width: big.width, height: big.height };
}
/** Цвета и отпечаток для meta файла: по цветам ищет «По вайбу», по отпечатку находятся повторы. */
export const photoMeta = async (p: Photo) => lookMeta(await tiny(p.uri));
