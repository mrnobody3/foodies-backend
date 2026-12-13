import { Router } from 'express';

import { getAreas } from '../controllers/areas.controller.ts';
import '../schemas/areas.schemas.ts';

const areasRouter = Router();

areasRouter.get('/', getAreas);

export default areasRouter;
