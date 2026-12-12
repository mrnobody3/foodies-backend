import type { Request, Response } from 'express';

import * as areasService from '../services/areas.service.ts';

export const getAreas = async (_req: Request, res: Response) => {
  const areas = await areasService.getAreas();

  res.status(200).json(areas);
};
