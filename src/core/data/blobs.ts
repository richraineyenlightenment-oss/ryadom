import { Directory, File, Paths } from 'expo-file-system';

const dir = () => { const d = new Directory(Paths.document, 'local'); if (!d.exists) d.create({ intermediates: true }); return d; };
export const bytes = (uri: string): Promise<ArrayBuffer> => new File(uri).arrayBuffer();
export async function localPut(name: string, data: Uint8Array<ArrayBuffer>, _type?: string | null) { await new File(dir(), name).write(data); return name; }
export const localGet = async (name: string) => new File(dir(), name).uri;
export async function localDrop(name: string) { const f = new File(dir(), name); if (f.exists) f.delete(); }
