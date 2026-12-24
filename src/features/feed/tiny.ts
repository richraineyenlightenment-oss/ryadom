import { Image } from 'expo-image';
import { unblur } from './tone';

/** Крошечная копия картинки точками. null: не вышло, вещь выйдет и без цвета. */
export async function tiny(uri: string): Promise<ArrayLike<number> | null> { try { const hash = await Image.generateBlurhashAsync(uri, [9, 9]); return hash ? unblur(hash) : null; } catch { return null; } }
