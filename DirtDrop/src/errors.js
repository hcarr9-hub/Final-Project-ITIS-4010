/** An expected failure safe to serialize at the HTTP boundary. */
export class HttpError extends Error {
  constructor(status, code, message, fields, headers) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    if (fields && Object.keys(fields).length) this.fields = fields;
    if (headers && Object.keys(headers).length) this.headers = headers;
  }
}

export function invalid(field, message) {
  return new HttpError(400, 'VALIDATION_ERROR', message, field ? { [field]: message } : undefined);
}
