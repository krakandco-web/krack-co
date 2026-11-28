import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { test } from "node:test";

const fixture = `
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema auth;
  create table auth.users(id uuid primary key, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated, anon;
  grant execute on function auth.uid() to authenticated, anon;
  create schema storage;
  create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects(id uuid default gen_random_uuid(), bucket_id text);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated;
`;
const ids = {
  a: "a0000000-0000-4000-8000-000000000001",
  b: "a0000000-0000-4000-8000-000000000002",
  admin: "a0000000-0000-4000-8000-000000000003",
  v1: "b0000000-0000-4000-8000-000000000001",
  v2: "b0000000-0000-4000-8000-000000000002",
  key: "c0000000-0000-4000-8000-000000000001",
  onlineKey: "c0000000-0000-4000-8000-000000000002",
  cancelKey: "c0000000-0000-4000-8000-000000000003",
};

async function role(db, who, user = "") {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  await db.exec(`set role ${who}`);
}

test("Supabase migrations enforce catalogue visibility, ownership and atomic checkout", async () => {
  const db = new PGlite();
  try {
    await db.exec(fixture);
    const migrations = new URL("../supabase/migrations/", import.meta.url);
    for (const path of (await readdir(migrations)).sort()) {
      await db.exec(await readFile(new URL(path, migrations), "utf8"));
    }
    await db.exec(`
      insert into auth.users(id) values ('${ids.a}'), ('${ids.b}'), ('${ids.admin}');
      insert into public.staff_roles values ('${ids.admin}','admin');
      insert into public.categories(slug,name,active) values ('snacks','Snacks',true), ('drafts','Drafts',false);
      insert into public.suppliers(name) values ('One'),('Two');
      insert into public.products(slug,name,description,category_id,supplier_id,active)
      select x.slug,x.name,'Snack',c.id,s.id,x.active
      from (values ('first','First','One',true),('second','Second','Two',true),('draft','Draft','One',false)) x(slug,name,supplier,active)
      join public.categories c on c.slug='snacks' join public.suppliers s on s.name=x.supplier;
      insert into public.product_variants(id,product_id,sku,pack_size,price_paise,active)
      select '${ids.v1}'::uuid,id,'A','200 g',24900,true from public.products where slug='first'
      union all select '${ids.v2}'::uuid,id,'B','4 pcs',29900,true from public.products where slug='second';
      insert into public.inventory(variant_id,on_hand) values ('${ids.v1}',3),('${ids.v2}',2);
      insert into public.shipping_rates values ('600',5000,true,true), ('601',6000,false,true);
    `);

    await role(db, "anon");
    assert.deepEqual((await db.query("select slug from public.products order by slug")).rows, [{ slug: "first" }, { slug: "second" }]);
    await assert.rejects(db.query("select supplier_id from public.products"), /permission denied/);
    await assert.rejects(db.query("select * from public.inventory"), /permission denied/);
    await assert.rejects(db.query("select public.quote_order('[]','600001','cod')"), /permission denied/);

    await role(db, "authenticated", ids.a);
    await db.query("insert into public.addresses(full_name,phone,line1,city,state,pin) values ('A','9999999999','Street','City','State','600001')");
    await assert.rejects(db.query("insert into public.staff_roles values ($1,'admin')", [ids.a]), /permission denied/);
    await assert.rejects(db.query("insert into public.shipping_rates values ('1',1,false,true)"), /row-level security/);

    await role(db, "authenticated", ids.b);
    assert.equal((await db.query("select id from public.addresses")).rows.length, 0);

    await role(db, "authenticated", ids.admin);
    await db.query("update public.inventory set on_hand=3 where variant_id=$1", [ids.v1]);
    assert.equal((await db.query("select variant_id from public.inventory")).rows.length, 2);
    await db.query("insert into public.site_settings(key,value) values ('storefront','{\"heroLabel\":\"Test\"}'::jsonb)");

    await role(db, "anon");
    assert.equal((await db.query("select key from public.site_settings")).rows.length, 1);
    await assert.rejects(db.query("insert into public.site_settings(key,value) values ('bad','{}'::jsonb)"), /permission denied/);

    await role(db, "service_role");
    const lines = JSON.stringify([{ variant_id: ids.v1, quantity: 1 }, { variant_id: ids.v2, quantity: 1 }]);
    const single = JSON.stringify([{ variant_id: ids.v1, quantity: 1 }]);
    const quote = async (cart, pin, method) => (await db.query("select public.quote_order($1,$2,$3) as result", [cart,pin,method])).rows[0].result;
    assert.equal((await quote(lines, "600001", "cod")).total, 59800);
    await assert.rejects(quote(lines, "601001", "cod"), /DELIVERY_UNAVAILABLE/);
    await assert.rejects(quote(JSON.stringify([{ variant_id: ids.v1, quantity: 99 }]), "600001", "cod"), /STOCK_UNAVAILABLE/);

    const place = async (key, method, cart, total, hash = "1".repeat(64)) => (await db.query(
      "select public.place_order($1,$2,$3,$4,$5,$6,$7,$8,$9) as result",
      [key,"proof",hash,ids.a,"a@example.test",'{"pin":"600001"}',method,cart,total],
    )).rows[0].result;
    await assert.rejects(place(ids.key,"cod",lines,59801), /PRICE_CHANGED/);
    const cod = await place(ids.key,"cod",lines,59800);
    assert.equal(cod.status,"confirmed");
    assert.equal((await place(ids.key,"cod",lines,59800)).id,cod.id);
    await assert.rejects(place(ids.key,"cod",lines,59800,"2".repeat(64)), /CHECKOUT_CONFLICT/);
    assert.equal((await db.query("select supplier_id from public.order_fulfillments where order_id=$1",[cod.id])).rows.length,2);

    const online = await place(ids.onlineKey,"razorpay",single,29900);
    const cancelled = await place(ids.cancelKey,"razorpay",single,29900);
    await db.query("select public.cancel_unpaid_order($1)",[cancelled.id]);
    await db.query("update public.payments set gateway_order_id='order_a' where order_id=$1",[online.id]);
    await assert.rejects(db.query("select public.capture_order_payment('evt_bad','order_a','pay_a',1)"), /PAYMENT_MISMATCH/);
    await db.query("select public.capture_order_payment('evt_a','order_a','pay_a',29900)");
    await db.query("select public.capture_order_payment('evt_a','order_a','pay_a',29900)");
    await db.query("select public.capture_order_payment('evt_b','order_a','pay_a',29900)");
    assert.deepEqual((await db.query("select on_hand,reserved from public.inventory where variant_id=$1",[ids.v1])).rows,[{on_hand:1,reserved:0}]);

    await role(db, "authenticated", ids.b);
    assert.equal((await db.query("select id from public.orders")).rows.length,0);
    assert.equal((await db.query("select status from public.payments")).rows.length,0);
    await role(db, "authenticated", ids.a);
    assert.equal((await db.query("select id from public.orders")).rows.length,3);
    assert.equal((await db.query("select status from public.payments")).rows.length,3);
    await assert.rejects(db.query("update public.orders set status='fulfilled'"), /permission denied/);
    await assert.rejects(db.query("select guest_token_hash from public.orders"), /permission denied/);
  } finally {
    await db.close();
  }
});

