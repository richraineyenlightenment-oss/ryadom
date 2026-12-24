import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { createApp } from './app.ts';
import { Store } from './store.ts';

const port = Number(process.env.PORT ?? 4310);
const store = new Store(process.env.DATA_DIR ?? resolve(import.meta.dirname, '..', 'data'));

// Только loopback: демо-вход без пароля нельзя показывать сети.
const server = createApp(store).listen(port, '127.0.0.1', (error?: Error) => {
  if (error) {
    console.error((error as NodeJS.ErrnoException).code === 'EADDRINUSE'
      ? `Порт ${port} занят. Возможно, «Рядом» уже запущено: http://127.0.0.1:${port}` : error);
    process.exit(1);
  }
  console.log(`Рядом: http://127.0.0.1:${(server.address() as AddressInfo).port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => { server.close(); server.closeAllConnections(); store.close(); process.exit(0); });
}
