import { Router } from 'express';

import { getCategories } from '../controllers/categories.controller.ts';
import '../schemas/categories.schemas.ts';

const categoriesRouter = Router();

categoriesRouter.get('/', getCategories);

export default categoriesRouter;
