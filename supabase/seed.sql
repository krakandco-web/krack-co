-- Local development fixtures only. Do not run on production.
insert into public.categories(slug,name,display_order,active) values
 ('south-indian','South Indian',1,true), ('north-indian','North Indian',2,true), ('brownies-sweets','Brownies & Sweets',3,true);
insert into public.suppliers(name) values ('Fixture South'), ('Fixture North'), ('Fixture Bakery');

with items(slug,name,description,category,supplier,sku,pack_size,price_paise) as (
  values
    ('original-murukku','Original Murukku','Golden, crisp South Indian spirals.','south-indian','Fixture South','FIX-ORG','200 g',24900),
    ('peri-peri-murukku','Peri Peri Murukku','A fiery twist on South Indian murukku.','south-indian','Fixture South','FIX-PERI','200 g',24900),
    ('nimki','Nimki','Crisp, savoury triangles.','north-indian','Fixture North','FIX-NIMKI','200 g',19900),
    ('chocolate-brownie','Chocolate Brownie','Rich chocolate brownies.','brownies-sweets','Fixture Bakery','FIX-BROWNIE','4 pcs',29900)
), inserted as (
  insert into public.products(slug,name,description,category_id,supplier_id,active,featured)
    select x.slug,x.name,x.description,c.id,s.id,true,true from items x
    join public.categories c on c.slug=x.category join public.suppliers s on s.name=x.supplier returning id,slug
), variants as (
  insert into public.product_variants(product_id,sku,pack_size,price_paise,active)
    select p.id,x.sku,x.pack_size,x.price_paise,true from inserted p join items x on x.slug=p.slug returning id
)
insert into public.inventory(variant_id,on_hand) select id,25 from variants;

insert into public.shipping_rates(pin_prefix,fee_paise,cod_enabled,active) values ('600',4900,true,true);
