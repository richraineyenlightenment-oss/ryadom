// Файлы. Путь в базе бывает трёх видов: asset:things/film (в приложении), local:… (подставной режим), <id>/… (сервер).
import { useQuery } from '@tanstack/react-query';
import { Image } from 'react-native';
import { LIMITS } from '../config';
import { uuid } from '../db/local';
import { DbError } from '../db/types';
import { ASSETS, type AssetName } from './assets.gen';
import { bytes, localGet, localPut } from './blobs';
import { clean } from './clean';
import { supabase } from './client';
import { useSession } from './who';

export type Bucket = 'things' | 'talks' | 'worlds';
export interface Picked { uri: string; name?: string | null; type?: string | null; bytes?: number | null }
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/wav': 'wav', 'video/mp4': 'mp4', 'video/quicktime': 'mov' };
const extOf = (f: Picked) => (/\.([a-z0-9]{1,5})$/i.exec(f.name ?? '')?.[1] ?? EXT[f.type ?? ''] ?? 'bin').toLowerCase();

export const assetOf = (path: string) => (path.startsWith('asset:') ? (ASSETS[path.slice(6) as AssetName] ?? null) : null);

export const files = {
  /** Загрузить оригинал без места съёмки. Возвращает путь, который кладут в базу. */
  async put(bucket: Bucket, file: Picked): Promise<string> {
    const me = useSession.getState().id; if (!me) throw new DbError('signed_out');
    if ((file.bytes ?? 0) > LIMITS.upload) throw new DbError('too_big');
    const name = `${uuid()}.${extOf(file)}`;
    const raw = new Uint8Array(await bytes(file.uri)); if (raw.byteLength > LIMITS.upload) throw new DbError('too_big');
    const body = clean(raw) as Uint8Array<ArrayBuffer>;
    if (!supabase) return `local:${await localPut(name, body, file.type)}`;
    const path = `${me}/${name}`, { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: file.type ?? undefined });
    if (error) throw new DbError(/network|fetch/i.test(error.message) ? 'offline' : 'other', error.message);
    return path;
  },
  /** Адрес для показа. Закрытые файлы открываются по временной ссылке на час. */
  async url(bucket: Bucket, path: string): Promise<string> {
    const asset = assetOf(path); if (asset) return resolveAsset(asset);
    if (path.startsWith('local:')) return localGet(path.slice(6));
    if (/^(https?|data|blob|file):/.test(path)) return path;
    if (!supabase) throw new DbError('no_file');
    if (bucket === 'worlds') return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600); if (error) throw new DbError('no_file', error.message);
    return data.signedUrl;
  },
  async drop(bucket: Bucket, path: string) { if (supabase && !path.includes(':')) await supabase.storage.from(bucket).remove([path]); },
};
const resolveAsset = (id: number) => (typeof id === 'number' && Image.resolveAssetSource ? Image.resolveAssetSource(id)!.uri : ((id as unknown as { uri?: string }).uri ?? String(id)));

/** Источник для Image: число для встроенных, { uri } для остальных, null пока не готово. */
export function useFile(bucket: Bucket, path: string | null | undefined) {
  const asset = path ? assetOf(path) : null;
  const { data } = useQuery({ queryKey: ['file', bucket, path], queryFn: () => files.url(bucket, path!), enabled: !!path && !asset, staleTime: 50 * 60_000 });
  return asset ?? (data ? { uri: data, cacheKey: path! } : null);
}
