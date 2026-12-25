# Always Delicious With Sona

Formerly called Sona Recipe.

A cookbook app for blind and sighted cooks: 901 recipes from old cookbooks,
classic cookbooks and modern government kitchens, 41 home remedies, 143 more
drinks (89 of them mixed drinks for adults), 30 meals for one, 21 breads and
pastries, plus your own family recipes,
with step-by-step cooking, a kitchen timer, favorites and nutrition facts.

## Sections

- **Old recipes** (200): from The Virginia Housewife by Mary Randolph, 1824,
  kept in their old wording. An Old cooking words list explains words like gill,
  yelk and quick oven.
- **Classic recipes** (310): from The Boston Cooking-School Cook Book by Fannie
  Farmer, 1910 edition, with measured ingredients.
- **New recipes** (391): modern, healthy recipes from the National Heart, Lung,
  and Blood Institute and the U.S. Department of Veterans Affairs, with times,
  servings and published nutrition facts.
- **Family recipes**: recipes handed down in your family.
- **My recipes**: your own recipes.
- **Home remedies** (41): traditional remedies for stomach bugs, nausea and upset
  stomach, headaches, colds, coughs and sore throats, sleep and stress, skin, and
  other herbal remedies. Every remedy has safety notes and says when to get
  medical help. Herb safety notes follow the U.S. National Center for
  Complementary and Integrative Health (NCCIH); the oral rehydration drink is the
  World Health Organization home recipe. Home remedies are for mild problems and
  are not a substitute for a doctor.
- **Drinks and beverages** (89): smoothies and shakes, teas, coffee and cocoa,
  lemonades and juices, punches and mocktails, mixed drinks with alcohol (clearly
  marked for adults 21 and over), and infused waters and spritzers, plus the
  drinks from the old, classic and new recipes. Mixed drinks are also sorted
  by liquor, so you can find what to make with the bottle you have: Jack
  Daniel's and other Tennessee whiskey, Evan Williams and other bourbon,
  Bacardi and other rum, vodka, gin, tequila, Scotch, Irish whiskey, brandy,
  wine, beer, and liqueurs. A drink with more than one liquor, like a Long
  Island Iced Tea, is in each of their lists, and every recipe is the same.
- **Lighter recipes for weight loss** (313): recipes with no more than 350
  calories and 15 grams of fat per serving, chosen from published nutrition facts.
- **Diabetes-friendly recipes** (241): recipes with no more than 30 grams of
  carbohydrate per serving, or 20 grams for desserts and drinks, chosen from
  published nutrition facts. Neither section is medical advice; ask your doctor
  or a registered dietitian what is right for you.
- **Desserts** (202): every dessert from all the sections, sorted into cakes,
  pies and tarts, cookies and bars, puddings, frozen desserts, candy, fruit
  desserts, and frostings and fillings.
- **Breads and pastries** (73): yeast breads, quick breads and muffins,
  biscuits and scones, rolls, flatbreads, and pastries, with 21 breads written
  for the app and the breads from the old, classic and new recipes.
- **Meals for one** (61): 30 recipes written to make one serving (chicken,
  fish, beef, pork, vegetables, breakfast, soups, salads, pasta and desserts),
  plus the built-in recipes that already make one serving.

## Make it for one person

Any recipe that says how many it serves has a Make it for one person button
(key O). It works out the ingredient amounts for one, moving small amounts to
smaller measures (cups to tablespoons to teaspoons, pounds to ounces, a pinch
for tiny amounts of salt or spice), and reads them aloud. Cooking step by step
and the Ingredients button then use the amounts for one. The 1824 and 1910
recipes do not say how many they serve, so they cannot be made smaller.

In every section, recipes are sorted by kind of meal: chicken and turkey, fish
and seafood, beef, pork, lamb and other meats, vegetables and vegetarian, soups
and stews, salads, pasta, rice and beans, eggs and breakfast, breads, desserts,
drinks, sauces and dips, and snacks. Each kind can show all recipes or only easy,
medium or hard ones.

## On a recipe

- Cook step by step: one step at a time, read aloud. When a step names a time,
  like bake twenty minutes, one key starts a kitchen timer for it.
- Add to favorites, or remove from favorites.
- Read it all, hear the ingredients, hear the nutrition facts.
- I cooked this, to keep track of what you have made.
- Copy to share, to paste the recipe into a message or email.
- Your own recipes can be changed or deleted.

## My favorite recipes

Every recipe you add to favorites goes into My favorite recipes, so you never
have to look for it again. It is the first button on the home page, the V key
opens it from any page, and every recipe list and recipe has a button for it.
Favorites are grouped by kind of meal, each with its section and difficulty,
and going back from a favorite returns you to your favorites.

## Nutrition facts

- New recipes: the nutrition facts per serving published by their source.
- Classic recipes and your own: an estimate for the whole recipe, worked out
  from the measured ingredients with standard food values, clearly marked as an
  estimate. When too many ingredients have no amounts, the app says so.
- Old recipes from 1824 have no measured amounts, so the app says nutrition facts
  are not available instead of guessing.
- You can type nutrition facts for your own recipes.

## Add a recipe

Type the name, who it is from, the section (Family recipes or My recipes), the
kind of meal (or let the app guess), the difficulty, servings, time, the
ingredients one on each line, the steps one on each line, notes and nutrition
facts.

## Sign in and save progress

Make a profile with your name and an optional password, or continue as a guest.
Your own recipes, favorites, what you have cooked and looked at, and your
settings are saved for you. My progress shows, for each section, how many
recipes you have looked at and cooked, by difficulty.

## Made to be accessible

- The app reads every page aloud with its own voice, and you can turn it off if
  you use a screen reader. It works with Linda and Orca on Linux, NVDA, JAWS and
  Narrator on Windows, TalkBack on Android and VoiceOver on iPhone.
- Every action has a key and a button.
- Keys on the home page: 1 old, 2 classic, 3 new, 4 family, 5 my recipes,
  6 home remedies, 7 drinks, 8 meals for one, 9 lighter recipes,
  0 diabetes-friendly, D desserts, B breads and pastries,
  A add a recipe, S search, T timer, W old cooking words, P progress.
- V opens My favorite recipes from any page.
- On a recipe: C cook step by step, F favorite, R read it all, I ingredients,
  N nutrition facts, O make it for one person, D I cooked this, Y copy,
  E edit your own recipe.
- Cooking: Right arrow, N or Enter next step; Left arrow or P step before;
  R or Space repeat; T timer; I ingredients; D done.
- Anywhere: F1 help, F2 voice on or off, F3 sound effects, Escape go back.
- Large text, high contrast and voice speed are in Settings. Every sound is made
  by the app as 24-bit, 48,000 Hz stereo sound.

## Install on any Linux

    curl -fsSL https://raw.githubusercontent.com/sona-groop/sona-recipe/main/scripts/build-linux.sh | bash

## Use it

- Linux (GTK 3 with GJS): `nix-build`, then `result/bin/sona-recipe`.
- Android: `cd mobile/android && nix-shell sdk.nix --run ./build.sh`.
- Windows: `nix-shell -p curl unzip zip nsis librsvg imagemagick python3 --run windows/build.sh`.
- Any web browser, iPhone and iPad too: https://sona-groop.github.io/sona-recipe/

## Tests

- `node tests/test_recipes.js`: checks every recipe, the sections, kinds of
  meals, difficulty, nutrition, search, saving and sounds.
- `electron tests/web_smoke.js`: uses the web app with keys and buttons.
- `SONA_RECIPE_SELFTEST=1 SONA_RECIPE_SILENT=1 result/bin/sona-recipe` opens
  every page of the Linux app on a hidden screen.

## Where the recipes come from

The built-in recipes from cookbooks and government kitchens are in the public
domain. The home remedies, the added drinks, the meals for one and the breads and
pastries were written for Always Delicious With Sona.
Sources:

- The Virginia Housewife by Mary Randolph, 1824, Project Gutenberg ebook 12519.
- The Boston Cooking-School Cook Book by Fannie Merritt Farmer, 1910 edition,
  Project Gutenberg ebook 65061.
- Healthy eating recipes from the National Heart, Lung, and Blood Institute,
  U.S. National Institutes of Health.
- Recipes from the U.S. Department of Veterans Affairs, Nutrition and Food
  Services.

Text was tidied (spacing, quotes, sentences split into steps), but the wording
is kept. Difficulty and kind of meal were worked out by the app. Old recipes keep
their old instructions; use modern food safety, such as cooking meat and eggs
all the way through.

## License

Always Delicious With Sona is free software under the GNU Affero General Public License,
version 3 or later. See LICENSE.
Copyright (C) 2026 Carol and Josh (jhdrummer3).
