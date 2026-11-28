begin;

create table public.admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users on delete set null,
  operation text not null,
  entity_id uuid not null,
  detail jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.admin_audit enable row level security;
revoke all on public.admin_audit from anon, authenticated;
grant select,insert on public.admin_audit to service_role;

create function public.update_fulfillment(p_actor uuid,p_order uuid,p_supplier uuid,p_status text,p_carrier text,p_tracking text)
returns void language plpgsql set search_path = ''
as $$
declare order_state text; shipment_state text;
begin
  if not exists(select 1 from public.staff_roles where user_id=p_actor and role='admin') then
    raise exception 'ADMIN_REQUIRED';
  end if;
  select status into order_state from public.orders where id=p_order for update;
  if order_state is distinct from 'confirmed' then raise exception 'ORDER_NOT_READY'; end if;
  select status into shipment_state from public.order_fulfillments where order_id=p_order and supplier_id=p_supplier;
  if not found or (shipment_state,p_status) not in (('pending','processing'),('processing','shipped'),('shipped','delivered')) then
    raise exception 'INVALID_FULFILLMENT_TRANSITION';
  end if;
  if p_status = 'shipped' and (coalesce(p_carrier,'') = '' or coalesce(p_tracking,'') = '') then
    raise exception 'TRACKING_REQUIRED';
  end if;
  update public.order_fulfillments set status=p_status,carrier=coalesce(p_carrier,carrier),tracking_number=coalesce(p_tracking,tracking_number)
    where order_id=p_order and supplier_id=p_supplier;
  if not exists(select 1 from public.order_fulfillments where order_id=p_order and status <> 'delivered') then
    update public.orders set status='fulfilled' where id=p_order;
  end if;
  insert into public.admin_audit(actor_id,operation,entity_id,detail)
    values(p_actor,'fulfillment',p_order,jsonb_build_object('supplier_id',p_supplier,'status',p_status));
end $$;

create function public.record_cod_collection(p_actor uuid,p_order uuid)
returns void language plpgsql set search_path = ''
as $$
begin
  if not exists(select 1 from public.staff_roles where user_id=p_actor and role='admin') then
    raise exception 'ADMIN_REQUIRED';
  end if;
  perform id from public.orders where id=p_order and payment_method='cod' and status in ('confirmed','fulfilled') for update;
  if not found then raise exception 'ORDER_NOT_READY'; end if;
  update public.payments set status='cod_collected',verified_at=now() where order_id=p_order and status='cod_due';
  if found then
    insert into public.admin_audit(actor_id,operation,entity_id,detail)
      values(p_actor,'cod_collection',p_order,'{}');
  end if;
end $$;

create function public.adjust_inventory(p_actor uuid,p_variant uuid,p_on_hand integer)
returns void language plpgsql set search_path = ''
as $$
begin
  if not exists(select 1 from public.staff_roles where user_id=p_actor and role='admin') then
    raise exception 'ADMIN_REQUIRED';
  end if;
  update public.inventory set on_hand=p_on_hand where variant_id=p_variant and p_on_hand >= reserved;
  if not found then raise exception 'INVALID_INVENTORY'; end if;
  insert into public.admin_audit(actor_id,operation,entity_id,detail)
    values(p_actor,'inventory',p_variant,jsonb_build_object('on_hand',p_on_hand));
end $$;

revoke all on function public.update_fulfillment(uuid,uuid,uuid,text,text,text), public.record_cod_collection(uuid,uuid), public.adjust_inventory(uuid,uuid,integer) from public, anon, authenticated;
grant execute on function public.update_fulfillment(uuid,uuid,uuid,text,text,text), public.record_cod_collection(uuid,uuid), public.adjust_inventory(uuid,uuid,integer) to service_role;

commit;
