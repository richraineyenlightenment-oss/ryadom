const TOKEN = 'ryadom.demo.token';

export class RequestError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// sessionStorage свой у каждой вкладки, поэтому окна независимо выбирают участника.
export const session = {
  get: () => sessionStorage.getItem(TOKEN),
  set: (token: string) => sessionStorage.setItem(TOKEN, token),
  clear: () => sessionStorage.removeItem(TOKEN),
};

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = session.get();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers });
  } catch {
    throw new RequestError(0, 'offline', 'Связь прервалась.');
  }
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new RequestError(res.status, error?.code ?? 'unknown', error?.message ?? 'Сервер не ответил. Попробуй ещё раз.');
  }
  return res;
}

async function read<T>(res: Response): Promise<T> {
  try {
    return await res.json() as T;
  } catch {
    throw new RequestError(0, 'offline', 'Связь прервалась.');
  }
}

export const api = {
  get: async <T,>(path: string) => read<T>(await send(path)),
  blob: async (path: string) => (await send(path)).blob(),
  json: async <T,>(path: string, body: unknown) =>
    read<T>(await send(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })),
  form: async <T,>(path: string, form: FormData, key: string) =>
    read<T>(await send(path, { method: 'POST', body: form, headers: { 'Idempotency-Key': key } })),
  put: (path: string) => send(path, { method: 'PUT' }),
  patch: (path: string) => send(path, { method: 'PATCH' }),
  del: (path: string) => send(path, { method: 'DELETE' }),
};

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Что-то пошло не так.');
