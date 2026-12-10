const defaultMessages: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error',
};

export class HttpError extends Error {
  status: number;

  constructor(
    status: number,
    message: string = defaultMessages[status] ?? 'Error',
  ) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export default HttpError;
