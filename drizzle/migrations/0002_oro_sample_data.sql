INSERT INTO categories (id, name, slug, description, sort_order, active) VALUES
('11111111-1111-4111-8111-111111111101','Coffee','coffee','Single-origin espresso and slow-brewed coffee',1,true),
('11111111-1111-4111-8111-111111111102','Bakery','bakery','Freshly baked pastries and cakes',2,true),
('11111111-1111-4111-8111-111111111103','Kitchen','kitchen','All-day brunch and savoury plates',3,true),
('11111111-1111-4111-8111-111111111104','Cold Drinks','cold-drinks','Iced coffee, shakes and fresh juices',4,true)
ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO menu_items (id, name, slug, description, category_id, price, available, is_featured, dietary_tags, allergens, prep_minutes, sort_order) VALUES
('22222222-2222-4222-8222-222222222201','Signature Espresso','signature-espresso','Double shot of our house-roasted Chattogram blend.',(SELECT id FROM categories WHERE slug='coffee'),32000,true,true,'Vegan','',3,1),
('22222222-2222-4222-8222-222222222202','Oro Flat White','oro-flat-white','Velvety microfoam over a rich double ristretto.',(SELECT id FROM categories WHERE slug='coffee'),42000,true,true,'Vegetarian','Milk',4,2),
('22222222-2222-4222-8222-222222222203','Cold Brew Tonic','cold-brew-tonic','18-hour cold brew topped with tonic and citrus.',(SELECT id FROM categories WHERE slug='cold-drinks'),45000,true,false,'Vegan','',3,3),
('22222222-2222-4222-8222-222222222204','Butter Croissant','butter-croissant','Flaky, golden, baked fresh every morning.',(SELECT id FROM categories WHERE slug='bakery'),28000,true,true,'Vegetarian','Gluten, Dairy',2,4),
('22222222-2222-4222-8222-222222222205','Basque Cheesecake','basque-cheesecake','Burnt-top cheesecake with a creamy centre.',(SELECT id FROM categories WHERE slug='bakery'),52000,true,false,'Vegetarian','Dairy, Egg',2,5),
('22222222-2222-4222-8222-222222222206','Avocado Toast','avocado-toast','Sourdough, smashed avocado, chilli flakes and lime.',(SELECT id FROM categories WHERE slug='kitchen'),48000,true,true,'Vegan','Gluten',8,6),
('22222222-2222-4222-8222-222222222207','Chicken Club Sandwich','chicken-club-sandwich','Grilled chicken, lettuce, tomato and garlic aioli.',(SELECT id FROM categories WHERE slug='kitchen'),62000,true,false,'','Gluten, Egg, Dairy',12,7),
('22222222-2222-4222-8222-222222222208','Mango Lassi','mango-lassi','Chilled yoghurt blended with ripe mango.',(SELECT id FROM categories WHERE slug='cold-drinks'),38000,true,false,'Vegetarian','Dairy',4,8)
ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO menu_item_sizes (id, menu_item_id, label, price_delta, is_default) VALUES
('33333333-3333-4333-8333-333333333301',(SELECT id FROM menu_items WHERE slug='oro-flat-white'),'Regular',0,true),
('33333333-3333-4333-8333-333333333302',(SELECT id FROM menu_items WHERE slug='oro-flat-white'),'Large',8000,false),
('33333333-3333-4333-8333-333333333303',(SELECT id FROM menu_items WHERE slug='cold-brew-tonic'),'Regular',0,true),
('33333333-3333-4333-8333-333333333304',(SELECT id FROM menu_items WHERE slug='cold-brew-tonic'),'Large',7000,false)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO menu_item_addons (id, menu_item_id, name, price, active) VALUES
('44444444-4444-4444-8444-444444444401',(SELECT id FROM menu_items WHERE slug='signature-espresso'),'Extra shot',6000,true),
('44444444-4444-4444-8444-444444444402',(SELECT id FROM menu_items WHERE slug='oro-flat-white'),'Oat milk',5000,true),
('44444444-4444-4444-8444-444444444403',(SELECT id FROM menu_items WHERE slug='avocado-toast'),'Poached egg',7000,true),
('44444444-4444-4444-8444-444444444404',(SELECT id FROM menu_items WHERE slug='chicken-club-sandwich'),'Extra cheese',5000,true)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO ingredients (id, name, unit, stock_qty, low_stock_threshold, cost_per_unit) VALUES
('55555555-5555-4555-8555-555555555501','Coffee beans','g',5000,1000,120),
('55555555-5555-4555-8555-555555555502','Whole milk','ml',20000,4000,12),
('55555555-5555-4555-8555-555555555503','Butter','g',3000,500,90),
('55555555-5555-4555-8555-555555555504','Flour','g',10000,2000,8),
('55555555-5555-4555-8555-555555555505','Avocado','pcs',40,10,18000),
('55555555-5555-4555-8555-555555555506','Sourdough bread','pcs',30,8,12000),
('55555555-5555-4555-8555-555555555507','Chicken breast','g',4000,800,60),
('55555555-5555-4555-8555-555555555508','Mango pulp','ml',3000,500,25)
ON CONFLICT (name) DO NOTHING;
--> statement-breakpoint
INSERT INTO recipes (id, menu_item_id, name, status, yield_qty, notes) VALUES
('66666666-6666-4666-8666-666666666601',(SELECT id FROM menu_items WHERE slug='signature-espresso'),'Signature Espresso','active',1,'18g dose, 36g yield'),
('66666666-6666-4666-8666-666666666602',(SELECT id FROM menu_items WHERE slug='oro-flat-white'),'Oro Flat White','active',1,'Double ristretto with steamed milk'),
('66666666-6666-4666-8666-666666666603',(SELECT id FROM menu_items WHERE slug='avocado-toast'),'Avocado Toast','active',1,'One slice per serving'),
('66666666-6666-4666-8666-666666666604',(SELECT id FROM menu_items WHERE slug='chicken-club-sandwich'),'Chicken Club Sandwich','draft',1,'Draft — awaiting chef confirmation')
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO recipe_ingredients (id, recipe_id, ingredient_id, qty_per_serving) VALUES
('77777777-7777-4777-8777-777777777701','66666666-6666-4666-8666-666666666601',(SELECT id FROM ingredients WHERE name='Coffee beans'),18),
('77777777-7777-4777-8777-777777777702','66666666-6666-4666-8666-666666666602',(SELECT id FROM ingredients WHERE name='Coffee beans'),18),
('77777777-7777-4777-8777-777777777703','66666666-6666-4666-8666-666666666602',(SELECT id FROM ingredients WHERE name='Whole milk'),150),
('77777777-7777-4777-8777-777777777704','66666666-6666-4666-8666-666666666603',(SELECT id FROM ingredients WHERE name='Avocado'),1),
('77777777-7777-4777-8777-777777777705','66666666-6666-4666-8666-666666666603',(SELECT id FROM ingredients WHERE name='Sourdough bread'),1)
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
INSERT INTO tables (id, table_number, label, qr_token, active) VALUES
('88888888-8888-4888-8888-888888888801','01','Window seat','orotbl01a7f3c9d2e4b6a8c0d1e2f3a4b5c6',true),
('88888888-8888-4888-8888-888888888802','02','Window seat','orotbl02b8e4d0f3c5a7b9d2e3f4a5b6c7d8',true),
('88888888-8888-4888-8888-888888888803','03','Garden terrace','orotbl03c9f5e1a4d6b8c0e3f4a5b6c7d8e9',true),
('88888888-8888-4888-8888-888888888804','04','Garden terrace','orotbl04d0a6f2b5e7c9d1f4a5b6c7d8e9f0',true),
('88888888-8888-4888-8888-888888888805','05','Mezzanine','orotbl05e1b7a3c6f8d0e2a5b6c7d8e9f0a1',true),
('88888888-8888-4888-8888-888888888806','06','Mezzanine','orotbl06f2c8b4d7a9e1f3b6c7d8e9f0a1b2',true)
ON CONFLICT (table_number) DO NOTHING;
--> statement-breakpoint
INSERT INTO site_content (key, value_json) VALUES
('hero','{"title":"Slow-roasted coffee, served at your table.","subtitle":"Scan the QR code on your table, browse our menu, and order without waiting. Freshly brewed, freshly baked, every time."}'::jsonb),
('contact','{"address":"GEC Circle, Chattogram, Bangladesh","phone":"+880 1800-000000","hours":"Daily 8:00 AM – 11:00 PM","email":"hello@ororoasters.com","tagline":"Specialty coffee, slow-roasted in Chattogram. Scan, order, and enjoy at your table."}'::jsonb),
('about','{"story":"ORO Roasters is a specialty coffee house in the heart of Chattogram. We roast in small batches, bake fresh every morning, and serve every cup with care. Scan the QR code at your table to order — we will bring it to you."}'::jsonb)
ON CONFLICT (key) DO NOTHING;
--> statement-breakpoint
INSERT INTO offers (id, code, title, description, discount_type, discount_value, min_order, active) VALUES
('99999999-9999-4999-8999-999999999901','ORO10','10% off your first order','Sample offer — replace with your own promotion.', 'percent',10,0,true)
ON CONFLICT (code) DO NOTHING;
--> statement-breakpoint
INSERT INTO settings (key, value_json) VALUES
('tax_percent','5'::jsonb),
('service_charge_percent','0'::jsonb),
('restaurant_name','"ORO Roasters"'::jsonb)
ON CONFLICT (key) DO NOTHING;
--> statement-breakpoint
INSERT INTO gallery_images (id, title, image_url, caption, sort_order, active) VALUES
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01','Our roastery','https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=1200&q=80','Small-batch roasting in Chattogram',1,true),
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02','Morning pastries','https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1200&q=80','Baked fresh every morning',2,true),
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03','The café','https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1200&q=80','A calm corner for slow mornings',3,true)
ON CONFLICT (id) DO NOTHING;
