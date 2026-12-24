// Файлы, которые ждут отправки. Исходник из галереи система может стереть в любой момент, поэтому держим свою копию.
import { Directory, File, Paths } from 'expo-file-system';
import { dropPlace, mayHavePlace } from './clean';

const dir = () => { const d = new Directory(Paths.document, 'waiting'); if (!d.exists) d.create({ intermediates: true }); return d; };
export const vault = {
  /** Возвращает размер. */
  async put(name: string, file: { uri: string; type?: string | null; name?: string | null }): Promise<number> {
    const from = new File(file.uri), to = new File(dir(), name);
    if (mayHavePlace(file.type, file.name)) { const b = new Uint8Array(await from.arrayBuffer()); if (dropPlace(b)) { to.create(); await to.write(b); return b.length; } }
    await from.copy(to); return to.size;
  },
  url: async (name: string) => new File(dir(), name).uri,
  async drop(name: string) { const f = new File(dir(), name); if (f.exists) f.delete(); },
};
