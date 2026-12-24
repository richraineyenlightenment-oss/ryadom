import { Directory, File, Paths } from 'expo-file-system';

const dir = () => { const d = new Directory(Paths.document, 'local'); if (!d.exists) d.create({ intermediates: true }); return d; };
export const bytes = (uri: string): Promise<ArrayBuffer> => new File(uri).arrayBuffer();
export async function localPut(name: string, uri: string) { await new File(uri).copy(new File(dir(), name)); return name; }
export const localGet = async (name: string) => new File(dir(), name).uri;
