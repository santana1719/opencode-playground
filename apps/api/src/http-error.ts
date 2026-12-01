// Explicit API errors shared by the authenticated personal-data routes and the
// single Express error handler. No stack trace or raw error text reaches clients.

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }

  get body(): ApiErrorBody {
    return { error: { code: this.code, message: this.message } };
  }
}

export class UnauthenticatedError extends HttpError {
  constructor() {
    super(401, 'UNAUTHENTICATED', 'Authentication required.');
    this.name = 'UnauthenticatedError';
  }
}

export class InvalidOriginError extends HttpError {
  constructor() {
    super(403, 'INVALID_ORIGIN', 'Invalid origin.');
    this.name = 'InvalidOriginError';
  }
}

export class ValidationError extends HttpError {
  constructor(message: string) {
    super(400, 'VALIDATION_ERROR', message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends HttpError {
  constructor(message: string) {
    super(404, 'NOT_FOUND', message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends HttpError {
  constructor(message: string) {
    super(409, 'CONFLICT', message);
    this.name = 'ConflictError';
  }
}

export class PersonalDataUnavailableError extends HttpError {
  constructor() {
    super(500, 'PERSONAL_DATA_UNAVAILABLE', 'Could not load personal data.');
    this.name = 'PersonalDataUnavailableError';
  }
}
