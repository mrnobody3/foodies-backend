import { Router } from 'express';

import { getIngredients } from '../controllers/ingredients.controller.ts';
import '../schemas/ingredients.schemas.ts';

const ingredientsRouter = Router();

ingredientsRouter.get('/', getIngredients);

export default ingredientsRouter;
