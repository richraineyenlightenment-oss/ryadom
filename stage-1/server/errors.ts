export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const notFound = () =>
  new ApiError(404, 'not_found', 'Этого здесь нет или у тебя нет доступа.');
