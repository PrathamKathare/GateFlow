import { AppError, type ErrorBody } from '@gateflow/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';

export const notFound: RequestHandler = () => {
  throw new AppError(404, 'NOT_FOUND', 'No such route.');
};

/** Errors raised by express.json() carry a `type` string. */
function toAppError(error: unknown): AppError | undefined {
  if (error instanceof AppError) return error;
  const type = error instanceof Error && 'type' in error ? error.type : undefined;
  if (type === 'entity.parse.failed') {
    return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
  if (type === 'entity.too.large') {
    return new AppError(413, 'BODY_TOO_LARGE', 'The request body is too large.');
  }
  return undefined;
}

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  // A half-sent response cannot be replaced; let Express close the connection.
  if (res.headersSent) {
    next(error);
    return;
  }
  const known = toAppError(error);
  if (!known) req.log.error({ err: error }, 'unhandled error');

  const { status, code, message, details } =
    known ?? new AppError(500, 'INTERNAL_ERROR', 'Something went wrong.');
  const body: ErrorBody = {
    error: { code, message, requestId: typeof req.id === 'string' ? req.id : 'unknown', details },
  };
  res.status(status).json(body);
};
