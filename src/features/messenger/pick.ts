// Выбор файла. Всегда оригинал: качество 1 отдаёт исходные байты, перекодировать нечего.
import { getDocumentAsync } from 'expo-document-picker';
import { UIImagePickerPreferredAssetRepresentationMode, launchImageLibraryAsync } from 'expo-image-picker';
import type { Draft } from './pipe';
import type { Message } from './types';

type Chosen = { kind: Message['kind']; file: NonNullable<Draft['file']> };
export async function pickPhotos(): Promise<Chosen[]> {
  const r = await launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 1, allowsMultipleSelection: true, selectionLimit: 10, orderedSelection: true, exif: false, preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Current });
  return (r.assets ?? []).map((a) => ({ kind: a.type === 'video' ? 'file' : 'image', file: { uri: a.uri, name: a.fileName ?? `photo.${(a.mimeType ?? 'image/jpeg').split('/')[1]}`, type: a.mimeType ?? (a.type === 'video' ? 'video/mp4' : 'image/jpeg'), bytes: a.fileSize, width: a.width || undefined, height: a.height || undefined, seconds: a.duration ? a.duration / 1000 : undefined } }));
}
export async function pickFiles(): Promise<Chosen[]> {
  const r = await getDocumentAsync({ multiple: true, copyToCacheDirectory: true, base64: false });
  return (r.assets ?? []).map((a) => ({ kind: a.mimeType?.startsWith('audio/') || /\.(mp3|m4a|wav|aac|flac|ogg|aiff?)$/i.test(a.name) ? 'audio' : /^image\/(jpeg|png|webp|gif)$/.test(a.mimeType ?? '') ? 'image' : 'file', file: { uri: a.uri, name: a.name, type: a.mimeType, bytes: a.size } }));
}
