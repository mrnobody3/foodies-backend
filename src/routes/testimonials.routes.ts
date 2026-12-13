import { Router } from 'express';

import { getTestimonials } from '../controllers/testimonials.controller.ts';
import '../schemas/testimonials.schemas.ts';

const testimonialsRouter = Router();

testimonialsRouter.get('/', getTestimonials);

export default testimonialsRouter;
