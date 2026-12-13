import type { Request, Response } from 'express';

import * as testimonialsService from '../services/testimonials.service.ts';

export const getTestimonials = async (_req: Request, res: Response) => {
  const testimonials = await testimonialsService.getTestimonials();

  res.status(200).json(testimonials);
};
