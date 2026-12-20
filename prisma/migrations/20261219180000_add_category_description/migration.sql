-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "description" TEXT;

-- Fill descriptions for the seeded categories (no-op on an empty DB)
UPDATE "categories" SET "description" = 'Dive into seafood recipes: delicate fish fillets, juicy prawns, mussels and squid, cooked simply to let the fresh taste of the sea shine.' WHERE "id" = '6462a6cd4c3d0ddd28897f8a'; -- Seafood
UPDATE "categories" SET "description" = 'Discover lamb dishes full of character: slow-roasted legs, tender chops and fragrant stews seasoned with herbs and warming spices.' WHERE "id" = '6462a6cd4c3d0ddd28897f8b'; -- Lamb
UPDATE "categories" SET "description" = 'Start your meal right with appetizers and small plates: crisp bites, fresh dips and light dishes that awaken the appetite.' WHERE "id" = '6462a6cd4c3d0ddd28897f8c'; -- Starter
UPDATE "categories" SET "description" = 'Discover chicken dishes for every day and every occasion: from crispy roasts and juicy grilled fillets to comforting stews and spicy curries full of flavour.' WHERE "id" = '6462a6cd4c3d0ddd28897f8d'; -- Chicken
UPDATE "categories" SET "description" = 'Enjoy hearty beef recipes: perfectly seared steaks, rich braises, juicy burgers and slow-cooked dishes packed with deep, savoury flavour.' WHERE "id" = '6462a6cd4c3d0ddd28897f8e'; -- Beef
UPDATE "categories" SET "description" = 'Go on a taste journey, where every sip is a sophisticated creative chord, and every dessert is an expression of the most refined gastronomic desires.' WHERE "id" = '6462a6cd4c3d0ddd28897f8f'; -- Dessert
UPDATE "categories" SET "description" = 'Explore vegan recipes made entirely from plants: colourful bowls, creamy curries and bakes that prove meat- and dairy-free food can be generous and satisfying.' WHERE "id" = '6462a6cd4c3d0ddd28897f90'; -- Vegan
UPDATE "categories" SET "description" = 'Cook with pork in all its forms: crackling roasts, sticky ribs, tender loins and sausages for cosy family dinners and festive tables.' WHERE "id" = '6462a6cd4c3d0ddd28897f91'; -- Pork
UPDATE "categories" SET "description" = 'Find vegetarian dishes full of colour and flavour: seasonal vegetables, cheeses, eggs and grains combined into nourishing everyday meals.' WHERE "id" = '6462a6cd4c3d0ddd28897f92'; -- Vegetarian
UPDATE "categories" SET "description" = 'Browse recipes that defy categories: unusual combinations, sauces, snacks and kitchen experiments waiting to become your new favourites.' WHERE "id" = '6462a6cd4c3d0ddd28897f93'; -- Miscellaneous
UPDATE "categories" SET "description" = 'Twirl into pasta recipes: silky carbonara, rich bolognese, baked lasagne and light summer dishes, from quick weeknight meals to slow Sunday cooking.' WHERE "id" = '6462a6cd4c3d0ddd28897f94'; -- Pasta
UPDATE "categories" SET "description" = 'Begin the day deliciously with breakfast ideas: fluffy pancakes, eggs any style, porridge and toasts that give you energy until lunch.' WHERE "id" = '6462a6cd4c3d0ddd28897f95'; -- Breakfast
UPDATE "categories" SET "description" = 'Complete your plate with side dishes: roasted vegetables, crispy potatoes, fresh salads and grains that pair perfectly with any main course.' WHERE "id" = '6462a6cd4c3d0ddd28897f96'; -- Side
UPDATE "categories" SET "description" = 'Try goat recipes from cuisines around the world: aromatic curries, slow-cooked stews and roasts with a rich, distinctive taste.' WHERE "id" = '6462a6cd4c3d0ddd28897f97'; -- Goat
UPDATE "categories" SET "description" = 'Warm up with soups for every season: clear broths, creamy purées, hearty stews and chilled summer bowls served by the spoonful.' WHERE "id" = '6462a6cd4c3d0ddd28897f98'; -- Soup
