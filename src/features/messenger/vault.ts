// Файлы, которые ждут отправки. Исходник из галереи система может стереть в любой момент, поэтому держим свою копию.
import { Directory, File, Paths } from 'expo-file-system';

const dir = () => { const d = new Directory(Paths.document, 'waiting'); if (!d.exists) d.create({ intermediates: true }); return d; };
export const vault = {
  /** Возвращает размер. */
  async put(name: string, file: { uri: string }): Promise<number> { const to = new File(dir(), name); await new File(file.uri).copy(to); return to.size; },
  url: async (name: string) => new File(dir(), name).uri,
  async drop(name: string) { const f = new File(dir(), name); if (f.exists) f.delete(); },
};
