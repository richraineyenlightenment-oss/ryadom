import * as ImagePicker from 'expo-image-picker';
import { LIMITS } from '@/core/config';
import type { Picked } from '@/core/data/files';
import { DbError } from '@/core/db/types';

export interface PickedVideo extends Picked { width: number | null; height: number | null; seconds: number | null }
/** Видео с телефона. null: передумал. iPhone просим отдать вид, который играют и другие телефоны. */
export async function pickVideo(): Promise<PickedVideo | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible }); if (r.canceled) return null;
  // Большой файл называем сразу, а не после минуты загрузки.
  const a = r.assets[0]; if ((a.fileSize ?? 0) > LIMITS.upload) throw new DbError('too_big');
  return { uri: a.uri, name: a.fileName, type: a.mimeType ?? 'video/mp4', bytes: a.fileSize, width: a.width || null, height: a.height || null, seconds: a.duration ? a.duration / 1000 : null };
}
