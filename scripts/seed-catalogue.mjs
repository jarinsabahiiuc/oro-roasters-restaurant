// Seeds the ORO Roasters 13-category catalogue + gallery.
// Chittagong-specific items are published; Dhaka-branch catalogue items are saved as unpublished drafts.
// Prices are INDICATIVE placeholders pending confirmation by the owner (no verified Chittagong price list yet).
import pg from "pg";
import fs from "node:fs";
import path from "node:path";

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL missing"); process.exit(1); }
const c = new pg.Client({ connectionString: url });
await c.connect();

const manifestPath = "/workspace/work/menu/manifest.json";
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
const imgDir = "/workspace/app/client/public/menu";
const hasImg = (slug) => fs.existsSync(path.join(imgDir, `${slug}.jpg`));

const CATS = [
  ["Starters", "starters", "Crispy bites and small plates to begin"],
  ["Soups", "soups", "Warm, comforting bowls"],
  ["Chicken & Fish Platters", "chicken-fish-platters", "Grilled, stuffed and crispy mains with sides"],
  ["Pasta", "pasta", "Creamy and spicy pasta plates"],
  ["Salads", "salads", "Fresh greens and light plates"],
  ["Desserts & Cakes", "desserts-cakes", "Cakes, cheesecakes and sweet treats"],
  ["Coffee", "coffee", "Espresso, lattes and hot chocolate"],
  ["Frappes", "frappes", "Blended iced coffee and matcha"],
  ["Iced Drinks", "iced-drinks", "Chilled teas and fruit coolers"],
  ["Mocktails", "mocktails", "Sparkling, fruit-forward alcohol-free mixes"],
  ["Boba Tea", "boba-tea", "Milk tea with tapioca pearls"],
  ["Shakes", "shakes", "Thick milkshakes blended to order"],
  ["Add-ons", "add-ons", "Sides, sauces and extras"],
];

// [slug, name, categorySlug, priceBDT, description, chittagongVerified, featured, bestseller, dietary, allergens]
const ITEMS = [
  // ── Chittagong-specific (published) ──
  ["peri-peri-chicken-platter", "Peri Peri Chicken Platter", "chicken-fish-platters", 720, "Grilled chicken with a spicy, tangy peri-peri marinade, served with rice and sides.", true, true, true, "", "Gluten"],
  ["garlic-chicken-platter", "Garlic Chicken Platter", "chicken-fish-platters", 720, "Tender chicken in a creamy garlic sauce, served with rice and accompanying sides.", true, true, false, "", "Dairy, Gluten"],
  ["marry-me-chicken", "Marry Me Chicken", "chicken-fish-platters", 680, "Chicken served with a rich, creamy and flavourful sauce.", true, false, false, "", "Dairy"],
  ["creamy-chicken-wings", "Creamy Chicken Wings", "chicken-fish-platters", 520, "Chicken wings coated in a creamy, savoury sauce.", true, false, false, "", "Dairy"],
  ["seafood-pasta", "Seafood Pasta", "pasta", 620, "Pasta prepared with seafood such as shrimp, calamari and other seafood ingredients.", true, true, false, "", "Gluten, Shellfish"],
  ["fish-and-chips", "Fish and Chips", "chicken-fish-platters", 560, "Crispy battered fish served with golden fries.", true, false, false, "", "Gluten, Fish"],
  ["cream-of-mushroom-soup", "Cream of Mushroom Soup", "soups", 320, "Creamy mushroom soup served with bread.", true, false, false, "Vegetarian", "Dairy, Gluten"],
  ["fried-calamari", "Fried Calamari", "starters", 480, "Crispy, seasoned squid rings served with dipping sauce.", true, false, false, "", "Gluten, Shellfish"],
  ["san-sebastian-cheesecake", "San Sebastian Cheesecake", "desserts-cakes", 420, "Creamy baked cheesecake with a deeply caramelized top.", true, true, true, "Vegetarian", "Dairy, Egg, Gluten"],
  ["red-velvet-cupcake", "Red Velvet Cupcake", "desserts-cakes", 220, "Soft red velvet cake with creamy frosting.", true, false, false, "Vegetarian", "Dairy, Egg, Gluten"],
  ["brownie", "Brownie", "desserts-cakes", 260, "Rich chocolate dessert with a soft, fudgy texture.", true, false, true, "Vegetarian", "Dairy, Egg, Gluten"],
  ["tiramisu-cake", "Tiramisu Cake", "desserts-cakes", 380, "Coffee-inspired layered dessert with a creamy texture.", true, false, false, "Vegetarian", "Dairy, Egg, Gluten"],
  ["nutella-cheesecake", "Nutella Cheesecake", "desserts-cakes", 420, "Cheesecake with a rich chocolate-hazelnut flavour.", true, false, false, "Vegetarian", "Dairy, Egg, Gluten, Nuts"],
  ["caramel-tart", "Caramel Tart", "desserts-cakes", 240, "Buttery pastry filled with smooth caramel.", true, false, false, "Vegetarian", "Dairy, Egg, Gluten"],
  ["apple-mousse", "Apple Mousse", "desserts-cakes", 280, "Light, airy dessert with an apple flavour.", true, false, false, "Vegetarian", "Dairy"],

  // ── Dhaka catalogue (drafts, unpublished) ──
  ["american-fish-finger-fries", "American Fish Finger Served with Fries", "starters", 420, "Four pieces of seasoned, crispy fried dory fish served with fries.", false, false, false, "", "Gluten, Fish"],
  ["american-drumstick-mushroom", "American Drumstick with Sauté Mushroom", "starters", 460, "Two chicken drumsticks served with sautéed mushrooms.", false, false, false, "", ""],
  ["golden-fried-prawn-fries", "Golden Fried Prawn Served with Fries", "starters", 520, "Four marinated prawns, deep-fried until crisp and served with fries.", false, false, false, "", "Gluten, Shellfish"],
  ["spanish-fried-calamari", "Spanish Fried Calamari", "starters", 480, "Breadcrumb-coated, seasoned calamari served with sauce.", false, false, false, "", "Gluten, Shellfish"],
  ["french-fries", "French Fries", "starters", 220, "Crispy, golden fried potato strips.", false, false, false, "Vegan", ""],
  ["thai-soup", "Thai Soup", "soups", 340, "Aromatic soup with lemongrass, chilli, herbs and savoury broth.", false, false, false, "", "Shellfish"],
  ["nutella-cheese-brownie", "Nutella Cheese Brownie", "desserts-cakes", 320, "Chocolate brownie with Nutella and cheese.", false, false, false, "Vegetarian", "Dairy, Egg, Gluten, Nuts"],
  ["chocolate-mousse", "Chocolate Mousse", "desserts-cakes", 300, "Smooth, silky chocolate mousse.", false, false, false, "Vegetarian", "Dairy, Egg"],
  ["strawberry-mousse", "Strawberry Mousse", "desserts-cakes", 300, "Light strawberry mousse with cream.", false, false, false, "Vegetarian", "Dairy"],
  ["oro-chocolate-slice-cake", "Oro Chocolate Slice Cake", "desserts-cakes", 320, "Rich chocolate cake served by the slice.", false, false, false, "Vegetarian", "Dairy, Egg, Gluten"],
  ["basque-burn-cheese-cake", "Basque Burn Cheese Cake", "desserts-cakes", 420, "Creamy baked cheesecake with a caramelized top.", false, false, false, "Vegetarian", "Dairy, Egg, Gluten"],
  ["oreo-cheese-cake", "Oreo Cheese Cake", "desserts-cakes", 400, "Cheesecake with crushed Oreo biscuits.", false, false, false, "Vegetarian", "Dairy, Egg, Gluten"],
  ["molten-lava", "Molten Lava", "desserts-cakes", 360, "Chocolate cake with a warm, flowing centre.", false, false, false, "Vegetarian", "Dairy, Egg, Gluten"],
  ["chocolate-chips-cookies", "Chocolate Chips Cookies", "desserts-cakes", 180, "Cookies containing chocolate chips.", false, false, false, "Vegetarian", "Dairy, Egg, Gluten"],
  ["red-velvet-slice-cake", "Red Velvet Slice Cake", "desserts-cakes", 320, "Red velvet cake layered with cream cheese frosting.", false, false, false, "Vegetarian", "Dairy, Egg, Gluten"],
  ["spanish-stuffed-chicken", "Spanish Stuffed Chicken", "chicken-fish-platters", 720, "Tender stuffed chicken with herbs, garlic and special sauce.", false, false, false, "", "Dairy"],
  ["spanish-grilled-chicken", "Spanish Grilled Chicken", "chicken-fish-platters", 680, "Grilled chicken seasoned with aromatic herbs and spices.", false, false, false, "", ""],
  ["butterfly-chicken", "Butterfly Chicken", "chicken-fish-platters", 650, "Juicy butterfly-cut chicken with seasoning.", false, false, false, "", ""],
  ["peri-peri-chicken", "Peri Peri Chicken", "chicken-fish-platters", 650, "Chicken marinated in a spicy peri-peri seasoning.", false, false, false, "", ""],
  ["oro-special-fish-platter", "Oro Special Fish Platter", "chicken-fish-platters", 690, "Crispy fish served as a platter.", false, false, false, "", "Fish, Gluten"],
  ["espresso", "Espresso", "coffee", 220, "A concentrated shot of freshly brewed coffee.", false, false, false, "Vegan", ""],
  ["macchiato", "Macchiato", "coffee", 260, "Espresso topped with a small amount of foamed milk.", false, false, false, "Vegetarian", "Dairy"],
  ["americano", "Americano", "coffee", 240, "Espresso diluted with hot water.", false, false, false, "Vegan", ""],
  ["cappuccino", "Cappuccino", "coffee", 300, "Espresso with steamed milk and thick milk foam.", false, false, false, "Vegetarian", "Dairy"],
  ["cafe-latte", "Café Latte", "coffee", 320, "Espresso with smooth steamed milk.", false, false, false, "Vegetarian", "Dairy"],
  ["spanish-latte", "Spanish Latte", "coffee", 360, "Espresso with condensed milk.", false, false, false, "Vegetarian", "Dairy"],
  ["affogato", "Affogato", "coffee", 340, "Vanilla ice cream topped with espresso.", false, false, false, "Vegetarian", "Dairy"],
  ["cafe-mocha", "Café Mocha", "coffee", 360, "Espresso combined with chocolate and steamed milk.", false, false, false, "Vegetarian", "Dairy"],
  ["hazelnut-latte", "Hazelnut Latte", "coffee", 380, "Latte flavoured with sweet hazelnut.", false, false, false, "Vegetarian", "Dairy, Nuts"],
  ["caramel-latte", "Caramel Latte", "coffee", 380, "Espresso and milk with caramel syrup.", false, false, false, "Vegetarian", "Dairy"],
  ["butterscotch-latte", "Butterscotch Latte", "coffee", 380, "Latte with a sweet butterscotch flavour.", false, false, false, "Vegetarian", "Dairy"],
  ["tiramisu-latte", "Tiramisu Latte", "coffee", 400, "Creamy latte inspired by tiramisu.", false, false, false, "Vegetarian", "Dairy"],
  ["matcha-latte", "Matcha Latte", "coffee", 400, "Matcha powder blended with steamed milk.", false, false, false, "Vegetarian", "Dairy"],
  ["black-hot-chocolate", "Black Hot Chocolate", "coffee", 340, "Rich hot chocolate drink.", false, false, false, "Vegetarian", "Dairy"],
  ["white-hot-chocolate", "White Hot Chocolate", "coffee", 360, "Creamy white chocolate drink.", false, false, false, "Vegetarian", "Dairy"],
  ["red-velvet-frappe", "Red Velvet Frappe", "frappes", 420, "Iced blended drink with red velvet crumbs and milk.", false, false, false, "Vegetarian", "Dairy, Gluten"],
  ["butterscotch-frappe", "Butterscotch Frappe", "frappes", 400, "Smooth blended drink with butterscotch flavour.", false, false, false, "Vegetarian", "Dairy"],
  ["brownie-frappe", "Brownie Frappe", "frappes", 440, "Blended drink with chocolate brownie pieces.", false, false, false, "Vegetarian", "Dairy, Gluten"],
  ["dark-mocha-frappe", "Dark Mocha Frappe", "frappes", 420, "Iced blended coffee with dark mocha flavour.", false, false, false, "Vegetarian", "Dairy"],
  ["white-mocha-frappe", "White Mocha Frappe", "frappes", 420, "Blended coffee with white mocha.", false, false, false, "Vegetarian", "Dairy"],
  ["matcha-frappe", "Matcha Frappe", "frappes", 440, "Iced blended matcha drink.", false, false, false, "Vegetarian", "Dairy"],
  ["hazelnut-frappe", "Hazelnut Frappe", "frappes", 420, "Blended coffee with hazelnut syrup.", false, false, false, "Vegetarian", "Dairy, Nuts"],
  ["orange-iced-tea", "Orange Iced Tea", "iced-drinks", 280, "Chilled tea with orange flavour.", false, false, false, "Vegan", ""],
  ["peach-iced-tea", "Peach Iced Tea", "iced-drinks", 280, "Iced tea with sweet peach flavour.", false, false, false, "Vegan", ""],
  ["mango-iced-tea", "Mango Iced Tea", "iced-drinks", 280, "Brewed tea with mango flavour.", false, false, false, "Vegan", ""],
  ["benefit-rosella-iced-tea", "Benefit Rosella Iced Tea", "iced-drinks", 300, "Tangy iced tea with rosella extract.", false, false, false, "Vegan", ""],
  ["strawberry-rio", "Strawberry Rio", "iced-drinks", 300, "Chilled strawberry-flavoured beverage.", false, false, false, "Vegan", ""],
  ["cinnamon-iced-tea", "Cinnamon Iced Tea", "iced-drinks", 280, "Iced tea with aromatic cinnamon.", false, false, false, "Vegan", ""],
  ["lemon-raz", "Lemon Raz", "iced-drinks", 300, "Refreshing lemon and raspberry-flavoured drink.", false, false, false, "Vegan", ""],
  ["virgin-mojito", "Virgin Mojito", "mocktails", 320, "Lime, fresh mint and sparkling soda.", false, false, false, "Vegan", ""],
  ["blackberry-moon", "Blackberry Moon", "mocktails", 340, "Blackberry syrup, lime and soda.", false, false, false, "Vegan", ""],
  ["strawberry-peach", "Strawberry Peach", "mocktails", 340, "Strawberry and peach with chilled soda.", false, false, false, "Vegan", ""],
  ["blue-sky", "Blue Sky", "mocktails", 320, "Refreshing syrup-based mocktail.", false, false, false, "Vegan", ""],
  ["cindrella-rio", "Cindrella Rio", "mocktails", 360, "Mixed fruit juice, syrup, soda and ice.", false, false, false, "Vegan", ""],
  ["dragon-fizz", "Dragon Fizz", "mocktails", 360, "Dragon fruit, fresh lime and soda.", false, false, false, "Vegan", ""],
  ["mint-pina-colada", "Mint Pina-Colada", "mocktails", 360, "Mint and pineapple with crushed ice.", false, false, false, "Vegan", ""],
  ["tropical-paradise", "Tropical Paradise", "mocktails", 360, "Tropical fruit syrup, juice and sparkling water.", false, false, false, "Vegan", ""],
  ["matcha-boba", "Matcha Boba", "boba-tea", 400, "Matcha, cold milk, sugar and tapioca pearls.", false, false, false, "Vegetarian", "Dairy"],
  ["blueberry-boba", "Blueberry Boba", "boba-tea", 380, "Blueberry puree, milk and boba pearls.", false, false, false, "Vegetarian", "Dairy"],
  ["strawberry-boba", "Strawberry Boba", "boba-tea", 380, "Strawberry syrup, milk and boba pearls.", false, false, false, "Vegetarian", "Dairy"],
  ["chocolate-shake", "Chocolate Shake", "shakes", 380, "Chocolate syrup, chilled milk and ice cream.", false, false, false, "Vegetarian", "Dairy"],
  ["nutella-shake", "Nutella Shake", "shakes", 420, "Nutella, milk, ice cream and chocolate syrup.", false, false, false, "Vegetarian", "Dairy, Nuts"],
  ["biscoff-shake", "Biscoff Shake", "shakes", 420, "Biscoff spread blended with milk and ice cream.", false, false, false, "Vegetarian", "Dairy, Gluten"],
  ["coconut-shake", "Coconut Shake", "shakes", 380, "Coconut milk, sweet syrup and ice.", false, false, false, "Vegan", ""],
  ["blueberry-shake", "Blueberry Shake", "shakes", 400, "Blueberry blended with milk and ice cream.", false, false, false, "Vegetarian", "Dairy"],
  ["oreo-shake", "Oreo Shake", "shakes", 400, "Oreo cookies, milk and vanilla ice cream.", false, false, false, "Vegetarian", "Dairy, Gluten"],
  ["kitkat-shake", "Kitkat Shake", "shakes", 420, "Milkshake blended with KitKat chocolate.", false, false, false, "Vegetarian", "Dairy, Gluten"],
  ["asian-rice", "Asian Rice", "add-ons", 180, "Seasoned Asian-style rice.", false, false, false, "Vegan", ""],
  ["mexican-rice", "Mexican Rice", "add-ons", 180, "Spiced rice with herbs and vegetables.", false, false, false, "Vegan", ""],
  ["honey", "Honey", "add-ons", 80, "Natural honey for desserts and beverages.", false, false, false, "Vegetarian", ""],
  ["mashed-potato", "Mashed Potato", "add-ons", 160, "Creamy mashed potatoes with butter and seasoning.", false, false, false, "Vegetarian", "Dairy"],
  ["chocolate-sauce", "Chocolate Sauce", "add-ons", 80, "Rich chocolate sauce for desserts and drinks.", false, false, false, "Vegetarian", "Dairy"],
  ["naga", "Naga", "add-ons", 60, "Extra-spicy Naga chilli paste.", false, false, false, "Vegan", ""],
  ["grilled-chicken-salad", "Grilled Chicken Salad", "salads", 480, "Grilled chicken with fresh greens and dressing.", false, false, false, "", ""],
  ["cashewnut-salad", "Cashewnut Salad", "salads", 420, "Roasted cashews with fresh vegetables and herbs.", false, false, false, "Vegetarian", "Nuts"],
  ["creamy-chicken-carbona", "Creamy Chicken Carbona", "pasta", 560, "Creamy pasta with chicken and cheese.", false, false, false, "", "Dairy, Gluten"],
  ["american-prawn-arabiata", "American Prawn Arabiata", "pasta", 580, "Prawn pasta with spicy, tangy tomato sauce.", false, false, false, "", "Gluten, Shellfish"],
];


// 1. Categories
for (let i = 0; i < CATS.length; i++) {
  const [name, slug, description] = CATS[i];
  await c.query(
    `INSERT INTO categories (name, slug, description, sort_order, active) VALUES ($1,$2,$3,$4,true)
     ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description, sort_order=EXCLUDED.sort_order, active=true`,
    [name, slug, description, i + 1],
  );
}
const catRows = (await c.query(`SELECT id, slug FROM categories`)).rows;
const catId = Object.fromEntries(catRows.map((r) => [r.slug, r.id]));

// 2. Menu items
let published = 0, drafts = 0, withImg = 0;
for (let i = 0; i < ITEMS.length; i++) {
  const [slug, name, cat, price, desc, verified, featured, bestseller, dietary, allergens] = ITEMS[i];
  const imageUrl = hasImg(slug) ? `/menu/${slug}.jpg` : null;
  if (imageUrl) withImg++;
  const m = manifest[slug];
  const credit = m ? `${m.title ?? ""} — ${m.license ?? ""}${m.page ? " — " + m.page : ""}`.slice(0, 300) : null;
  await c.query(
    `INSERT INTO menu_items (name, slug, description, category_id, price, image_url, available, published, is_featured, is_bestseller, image_credit, dietary_tags, allergens, prep_minutes, sort_order)
     VALUES ($1,$2,$3,$4,$5,$6,true,$7,$8,$9,$10,$11,$12,10,$13)
     ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description, category_id=EXCLUDED.category_id,
       price=EXCLUDED.price, image_url=EXCLUDED.image_url, published=EXCLUDED.published, is_featured=EXCLUDED.is_featured,
       is_bestseller=EXCLUDED.is_bestseller, image_credit=EXCLUDED.image_credit, dietary_tags=EXCLUDED.dietary_tags,
       allergens=EXCLUDED.allergens, sort_order=EXCLUDED.sort_order`,
    [name, slug, desc, catId[cat], Math.round(price * 100), imageUrl, verified, featured, bestseller, credit, dietary || null, allergens || null, i + 1],
  );
  if (verified) published++; else drafts++;
}

// 3. Sizes for drinks (published Chittagong items only get sizes where sensible)
const sizeTargets = ["peri-peri-chicken-platter", "garlic-chicken-platter", "seafood-pasta", "fish-and-chips"];
for (const slug of sizeTargets) {
  const r = (await c.query(`SELECT id FROM menu_items WHERE slug=$1`, [slug])).rows[0];
  if (!r) continue;
  const existing = (await c.query(`SELECT count(*)::int n FROM menu_item_sizes WHERE menu_item_id=$1`, [r.id])).rows[0].n;
  if (existing === 0) {
    await c.query(`INSERT INTO menu_item_sizes (menu_item_id, label, price_delta, is_default) VALUES ($1,'Regular',0,true),($1,'Large',12000,false)`, [r.id]);
  }
}

// 4. Add-ons for platters/pasta
const addonTargets = ["peri-peri-chicken-platter", "garlic-chicken-platter", "marry-me-chicken", "seafood-pasta", "fish-and-chips"];
for (const slug of addonTargets) {
  const r = (await c.query(`SELECT id FROM menu_items WHERE slug=$1`, [slug])).rows[0];
  if (!r) continue;
  const existing = (await c.query(`SELECT count(*)::int n FROM menu_item_addons WHERE menu_item_id=$1`, [r.id])).rows[0].n;
  if (existing === 0) {
    await c.query(
      `INSERT INTO menu_item_addons (menu_item_id, name, price, active) VALUES ($1,'Asian Rice',18000,true),($1,'Mashed Potato',16000,true),($1,'Naga (extra spicy)',6000,true)`,
      [r.id],
    );
  }
}

// 5. Gallery: seed from published Chittagong items + coffee/dessert photos
const GAL_CAT = {
  "chicken-fish-platters": "Chicken & Platters",
  "pasta": "Pasta & Seafood",
  "starters": "Pasta & Seafood",
  "soups": "Signature Dishes",
  "desserts-cakes": "Desserts & Cakes",
  "coffee": "Coffee",
  "frappes": "Cold Drinks",
  "iced-drinks": "Cold Drinks",
  "mocktails": "Cold Drinks",
  "boba-tea": "Cold Drinks",
  "shakes": "Cold Drinks",
  "salads": "Signature Dishes",
  "add-ons": "Signature Dishes",
};
const galSlugs = [
  ...ITEMS.filter((x) => x[5]).map((x) => x[0]),
  "espresso", "cappuccino", "spanish-latte", "matcha-latte", "red-velvet-frappe", "brownie-frappe",
  "virgin-mojito", "dragon-fizz", "matcha-boba", "chocolate-shake", "nutella-shake", "grilled-chicken-salad",
  "creamy-chicken-carbona", "american-prawn-arabiata", "spanish-grilled-chicken", "oro-special-fish-platter",
];
let galAdded = 0;
for (let i = 0; i < galSlugs.length; i++) {
  const slug = galSlugs[i];
  if (!hasImg(slug)) continue;
  const item = ITEMS.find((x) => x[0] === slug);
  if (!item) continue;
  const [s, name, cat, , desc] = item;
  const title = name;
  const exists = (await c.query(`SELECT id FROM gallery_images WHERE image_url=$1`, [`/menu/${s}.jpg`])).rows[0];
  if (exists) continue;
  const m = manifest[s];
  await c.query(
    `INSERT INTO gallery_images (title, image_url, caption, category, is_featured, source_url, sort_order, active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,true)`,
    [title, `/menu/${s}.jpg`, desc, GAL_CAT[cat] ?? "Signature Dishes", i < 6, m?.page ?? null, i + 1],
  );
  galAdded++;
}

console.log(JSON.stringify({ categories: CATS.length, items: ITEMS.length, published, drafts, withImg, galAdded }, null, 2));
await c.end();
