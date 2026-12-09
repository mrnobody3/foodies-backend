import type { Request, Response } from 'express';
import { checkDatabaseConnection } from '../../prisma/client.ts';
import { HttpError } from '../helpers/HttpError.ts';

export const getHealth = async (_req: Request, res: Response) => {
  try {
    await checkDatabaseConnection();
  } catch (error) {
    console.error('Health check: database is unreachable', error);
    throw new HttpError(503, 'Database is unavailable');
  }

  res.status(200).json({
    status: 'ok',
    database: 'connected',
    timestamp: new Date().toISOString(),
  });
};
