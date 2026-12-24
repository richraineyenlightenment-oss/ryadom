import { createServer } from 'vite';
import '../server/main.ts';

const vite = await createServer();
await vite.listen();
console.log('Для разработки открой:');
vite.printUrls();
