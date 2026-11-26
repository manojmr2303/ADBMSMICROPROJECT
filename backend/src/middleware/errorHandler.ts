import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public isOperational = true
  ) {
    super(message);
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function errorHandler(
  err: Error | AppError | any,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; '),
    });
    return;
  }

  const msg = String(err?.message || '');
  if (msg.includes('ORA-00001')) {
    res.status(409).json({ error: 'A record with this unique value already exists.' });
    return;
  }
  if (msg.includes('ORA-02292')) {
    res.status(409).json({ error: 'Cannot delete this record because it is referenced by existing transactions or stock.' });
    return;
  }
  if (msg.includes('ORA-02291')) {
    res.status(400).json({ error: 'Referenced parent record (branch, medicine, customer, or supplier) does not exist.' });
    return;
  }
  if (msg.includes('ORA-01400')) {
    res.status(400).json({ error: 'Missing required field for database insert.' });
    return;
  }

  console.error('Unexpected error:', err);
  res.status(500).json({
    error: err?.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}
