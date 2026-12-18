export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly fields?: Record<string, string[]>;

  constructor(
    code: string,
    message: string,
    statusCode = 400,
    fields?: Record<string, string[]>,
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.fields = fields;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
