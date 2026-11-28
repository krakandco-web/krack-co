begin;

create function public.quote_order(p_lines jsonb, p_pin text, p_method text)
returns jsonb language plpgsql set search_path = ''
as $$
declare
  expected integer;
  matched integer;
  subtotal bigint;
  rate public.shipping_rates;
  priced jsonb;
begin
  if p_method not in ('cod', 'razorpay') or jsonb_typeof(p_lines) <> 'array' then
    raise exception 'INVALID_CHECKOUT';
  end if;
  expected := jsonb_array_length(p_lines);
  if expected not between 1 and 30 then raise exception 'INVALID_CHECKOUT'; end if;
  select sr.* into rate from public.shipping_rates sr
    where sr.active and starts_with(p_pin, sr.pin_prefix)
    order by length(sr.pin_prefix) desc limit 1;
  if not found or (p_method = 'cod' and not rate.cod_enabled) then
    raise exception 'DELIVERY_UNAVAILABLE';
  end if;

  select count(*), sum(v.price_paise::bigint * l.quantity),
    jsonb_agg(jsonb_build_object('variant_id',v.id,'supplier_id',p.supplier_id,
      'sku',v.sku,'product_name',p.name,'pack_size',v.pack_size,
      'quantity',l.quantity,'unit_price_paise',v.price_paise))
  into matched, subtotal, priced
  from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity integer)
  join public.product_variants v on v.id = l.variant_id and v.active
  join public.products p on p.id = v.product_id and p.active
  join public.categories c on c.id = p.category_id and c.active
  join public.suppliers s on s.id = p.supplier_id and s.active
  join public.inventory i on i.variant_id = v.id
  where l.quantity between 1 and 99 and i.on_hand - i.reserved >= l.quantity;
  if matched <> expected or expected <> (select count(distinct l.variant_id)
    from jsonb_to_recordset(p_lines) as l(variant_id uuid)) then
    raise exception 'STOCK_UNAVAILABLE';
  end if;
  if subtotal + rate.fee_paise > 100000000 then raise exception 'INVALID_CHECKOUT'; end if;
  return jsonb_build_object('subtotal',subtotal,'shipping',rate.fee_paise,
    'total',subtotal + rate.fee_paise,'items',priced);
end $$;

create function public.place_order(p_key uuid, p_token_hash text, p_request_hash text, p_user uuid, p_email text,
  p_address jsonb, p_method text, p_lines jsonb, p_expected_total integer)
returns jsonb language plpgsql set search_path = ''
as $$
declare
  order_row public.orders;
  quote jsonb;
  gateway text;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select * into order_row from public.orders where checkout_key = p_key;
  if found then
    if order_row.guest_token_hash is distinct from p_token_hash or order_row.user_id is distinct from p_user
      or order_row.request_hash is distinct from p_request_hash then
      raise exception 'CHECKOUT_CONFLICT';
    end if;
    select gateway_order_id into gateway from public.payments where order_id = order_row.id;
    return jsonb_build_object('id',order_row.id,'total',order_row.total_paise,
      'status',order_row.status,'gateway',gateway,'created',false);
  end if;

  perform i.variant_id from public.inventory i
    join jsonb_to_recordset(p_lines) as l(variant_id uuid) on l.variant_id = i.variant_id
    order by i.variant_id for update of i;
  quote := public.quote_order(p_lines, p_address->>'pin', p_method);
  if (quote->>'total')::integer is distinct from p_expected_total then
    raise exception 'PRICE_CHANGED';
  end if;

  insert into public.orders(checkout_key,guest_token_hash,request_hash,user_id,email,address,subtotal_paise,shipping_paise,payment_method,status)
    values (p_key,p_token_hash,p_request_hash,p_user,p_email,p_address,(quote->>'subtotal')::integer,
      (quote->>'shipping')::integer,p_method,case when p_method = 'cod' then 'confirmed' else 'awaiting_payment' end)
    returning * into order_row;
  insert into public.order_fulfillments(order_id,supplier_id)
    select distinct order_row.id, supplier_id from jsonb_to_recordset(quote->'items') as x(supplier_id uuid);
  insert into public.order_items(order_id,variant_id,supplier_id,sku,product_name,pack_size,quantity,unit_price_paise)
    select order_row.id,x.* from jsonb_to_recordset(quote->'items')
      as x(variant_id uuid,supplier_id uuid,sku text,product_name text,pack_size text,quantity integer,unit_price_paise integer);
  update public.inventory i set
    on_hand = on_hand - case when p_method = 'cod' then x.quantity else 0 end,
    reserved = reserved + case when p_method = 'razorpay' then x.quantity else 0 end
    from public.order_items x where x.order_id = order_row.id and x.variant_id = i.variant_id;
  insert into public.payments(order_id,status) values(order_row.id, case when p_method = 'cod' then 'cod_due' else 'pending' end);
  return jsonb_build_object('id',order_row.id,'total',order_row.total_paise,'status',order_row.status,'created',true);
end $$;

create function public.capture_order_payment(p_event text, p_gateway text, p_payment text, p_amount integer)
returns void language plpgsql set search_path = ''
as $$
declare
  pay public.payments;
  ord public.orders;
begin
  select * into pay from public.payments where gateway_order_id = p_gateway;
  if not found then raise exception 'PAYMENT_NOT_LINKED'; end if;
  select * into ord from public.orders where id = pay.order_id for update;
  select * into pay from public.payments where order_id = ord.id;
  if ord.total_paise <> p_amount or ord.payment_method <> 'razorpay' then raise exception 'PAYMENT_MISMATCH'; end if;
  insert into public.payment_events(id) values (p_event) on conflict do nothing;
  if not found then return; end if;
  if pay.status = 'captured' and pay.gateway_payment_id = p_payment then return; end if;
  if ord.status <> 'awaiting_payment' or pay.status <> 'pending' then raise exception 'PAYMENT_STATE_CONFLICT'; end if;
  perform i.variant_id from public.inventory i join public.order_items l on l.variant_id = i.variant_id
    where l.order_id = ord.id order by i.variant_id for update of i;
  update public.inventory i set on_hand = on_hand - x.quantity, reserved = reserved - x.quantity
    from public.order_items x where x.order_id = ord.id and x.variant_id = i.variant_id;
  update public.payments set gateway_payment_id = p_payment, status = 'captured', verified_at = now() where order_id = ord.id;
  update public.orders set status = 'confirmed' where id = ord.id;
end $$;

create function public.cancel_unpaid_order(p_order uuid)
returns void language plpgsql set search_path = ''
as $$
declare state text;
begin
  select status into state from public.orders where id = p_order for update;
  if state is distinct from 'awaiting_payment' then return; end if;
  perform i.variant_id from public.inventory i join public.order_items l on l.variant_id = i.variant_id
    where l.order_id = p_order order by i.variant_id for update of i;
  update public.inventory i set reserved = reserved - x.quantity
    from public.order_items x where x.order_id = p_order and x.variant_id = i.variant_id;
  update public.order_fulfillments set status = 'cancelled' where order_id = p_order;
  update public.payments set status = 'cancelled' where order_id = p_order;
  update public.orders set status = 'cancelled' where id = p_order;
end $$;

revoke all on function public.quote_order(jsonb,text,text), public.place_order(uuid,text,text,uuid,text,jsonb,text,jsonb,integer),
  public.capture_order_payment(text,text,text,integer), public.cancel_unpaid_order(uuid) from public, anon, authenticated;
grant execute on function public.quote_order(jsonb,text,text), public.place_order(uuid,text,text,uuid,text,jsonb,text,jsonb,integer),
  public.capture_order_payment(text,text,text,integer), public.cancel_unpaid_order(uuid) to service_role;

commit;

