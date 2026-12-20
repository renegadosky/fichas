-- =====================================================================
--  Mestre de Campanha — banco de dados (Supabase / Postgres)
--  Cole este arquivo inteiro em: Supabase → SQL Editor → New query → Run
--
--  Segurança em resumo:
--   * Tabelas com RLS: o jogador NÃO lê nem escreve nelas diretamente.
--   * Tudo que o jogador faz (entrar, escolher personagem, extrair, comprar,
--     receber da caixa, resgatar código) é uma função aqui no servidor, que
--     confere saldo, limites e sorteia. Não dá para "editar o próprio saldo".
--   * A campanha que o jogador recebe já vem FILTRADA pelo servidor:
--     pecadores que ele não tem, itens não revelados, códigos promocionais e
--     mensagens de outros jogadores nem chegam ao aparelho dele.
-- =====================================================================


-- ---------- tabelas ----------
create table if not exists public.campaigns (
  id      uuid primary key default gen_random_uuid(),
  owner   uuid not null references auth.users(id) on delete cascade,
  name    text not null default 'CAMPANHA',
  code    text unique,
  data    jsonb not null default '{}'::jsonb,
  updated timestamptz not null default now()
);

create table if not exists public.members (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  slot        text,
  state       jsonb not null default '{}'::jsonb,
  joined      timestamptz not null default now(),
  primary key (campaign_id, user_id)
);
-- um personagem só pode pertencer a uma conta (garantido pelo banco)
create unique index if not exists members_slot_uq on public.members (campaign_id, slot) where slot is not null;

create table if not exists public.assets (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  id          text not null,
  data        text not null,
  primary key (campaign_id, id)
);

create table if not exists public.attempts (
  user_id uuid not null,
  kind    text not null,
  at      timestamptz not null default now()
);
create index if not exists attempts_idx on public.attempts (user_id, kind, at);

create or replace function public._touch() returns trigger language plpgsql as $$
begin new.updated := now(); return new; end $$;
drop trigger if exists campaigns_touch on public.campaigns;
create trigger campaigns_touch before update on public.campaigns for each row execute function public._touch();

-- ---------- RLS: só o mestre mexe nas tabelas; jogadores só via funções ----------
alter table public.campaigns enable row level security;
alter table public.members   enable row level security;
alter table public.assets    enable row level security;
alter table public.attempts  enable row level security;

drop policy if exists campaigns_owner on public.campaigns;
create policy campaigns_owner on public.campaigns for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists members_owner_select on public.members;
create policy members_owner_select on public.members for select to authenticated
  using (exists (select 1 from public.campaigns c where c.id = campaign_id and c.owner = auth.uid()));
drop policy if exists members_owner_update on public.members;
create policy members_owner_update on public.members for update to authenticated
  using (exists (select 1 from public.campaigns c where c.id = campaign_id and c.owner = auth.uid()))
  with check (exists (select 1 from public.campaigns c where c.id = campaign_id and c.owner = auth.uid()));
drop policy if exists members_owner_delete on public.members;
create policy members_owner_delete on public.members for delete to authenticated
  using (exists (select 1 from public.campaigns c where c.id = campaign_id and c.owner = auth.uid()));

drop policy if exists assets_owner on public.assets;
create policy assets_owner on public.assets for all to authenticated
  using (exists (select 1 from public.campaigns c where c.id = campaign_id and c.owner = auth.uid()))
  with check (exists (select 1 from public.campaigns c where c.id = campaign_id and c.owner = auth.uid()));

revoke all on public.campaigns, public.members, public.assets, public.attempts from anon;
revoke all on public.attempts from authenticated;

-- ---------- auxiliares (não expostos) ----------
create or replace function public._uname() returns text language sql stable security definer set search_path = public as $$
  select coalesce(raw_user_meta_data->>'name', split_part(email, '@', 1)) from auth.users where id = auth.uid()
$$;

create or replace function public._role(p_cid uuid) returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from campaigns where id = p_cid and owner = auth.uid()) then 'owner'
    when exists (select 1 from members where campaign_id = p_cid and user_id = auth.uid()) then 'member'
  end
$$;

create or replace function public._norm(st jsonb, d jsonb) returns jsonb language sql as $$
  select jsonb_build_object(
    'wallet',  coalesce(st->'wallet', d->'start', '{}'::jsonb),
    'inv',     coalesce(st->'inv', '{}'::jsonb),
    'read',    coalesce(st->'read', '{}'::jsonb),
    'claimed', coalesce(st->'claimed', '{}'::jsonb),
    'bought',  coalesce(st->'bought', '{}'::jsonb),
    'pity',    coalesce(st->'pity', '{}'::jsonb),
    'codes',   coalesce(st->'codes', '{}'::jsonb),
    'hist',    coalesce(st->'hist', '[]'::jsonb),
    'sound',   coalesce(st->'sound', 'true'::jsonb),
    'acct',    coalesce(st->'acct', to_jsonb((floor(random() * 9e9) + 1e9)::bigint::text)))
$$;

create or replace function public._curname(d jsonb, cur text) returns text language sql stable as $$
  select coalesce(d->'labels'->>cur, (select c->>'name' from jsonb_array_elements(coalesce(d->'currencies', '[]'::jsonb)) c where c->>'id' = cur limit 1), cur)
$$;

-- soma uma recompensa ao estado. Só vale moeda fixa ou criada pelo mestre na campanha.
create or replace function public._give(st jsonb, r jsonb, d jsonb) returns jsonb language plpgsql as $$
declare k text; it text; v numeric;
begin
  r := coalesce(r, '{}'::jsonb);
  for k in select jsonb_object_keys(r) loop
    continue when k = 'items';
    continue when not (k in ('lunacy', 'tickets', 'res2', 'enk', 'shard') or exists (select 1 from jsonb_array_elements(coalesce(d->'currencies', '[]'::jsonb)) c where c->>'id' = k));
    v := coalesce(nullif(r->>k, '')::numeric, 0);
    if v <> 0 then st := jsonb_set(st, array['wallet', k], to_jsonb(coalesce((st->'wallet'->>k)::numeric, 0) + v)); end if;
  end loop;
  for it in select jsonb_array_elements_text(coalesce(r->'items', '[]'::jsonb)) loop
    st := jsonb_set(st, array['inv', it], to_jsonb(coalesce((st->'inv'->>it)::int, 0) + 1));
  end loop;
  return st;
end $$;

create or replace function public._has_reward(r jsonb) returns boolean language sql immutable as $$
  select r is not null and (
    exists (select 1 from jsonb_each_text(r) e(k, v) where k <> 'items' and v ~ '^-?[0-9]+(\.[0-9]+)?$' and v::numeric <> 0) or
    jsonb_array_length(coalesce(r->'items', '[]'::jsonb)) > 0)
$$;

create or replace function public._pick(ws numeric[], rs int[], minr int) returns int language plpgsql as $$
declare tot numeric := 0; r numeric; i int; last int;
begin
  for i in 1..array_length(ws, 1) loop if rs[i] >= minr then tot := tot + ws[i]; last := i; end if; end loop;
  r := random() * tot;
  for i in 1..array_length(ws, 1) loop
    if rs[i] >= minr then r := r - ws[i]; if r <= 0 then return i; end if; end if;
  end loop;
  return last;
end $$;

create or replace function public._lock_member(p_cid uuid) returns public.members language plpgsql security definer set search_path = public as $$
declare m members%rowtype;
begin
  select * into m from members where campaign_id = p_cid and user_id = auth.uid() for update;
  if not found then raise exception 'Você não está nesta campanha.'; end if;
  if m.slot is null then raise exception 'Escolha um personagem primeiro.'; end if;
  return m;
end $$;

-- ---------- funções que o app chama ----------
create or replace function public.my_campaigns()
returns table (id uuid, name text, role text, code text, updated timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, 'owner', c.code, c.updated from campaigns c where c.owner = auth.uid()
  union all
  select c.id, c.name, 'member', null::text, c.updated from members m join campaigns c on c.id = m.campaign_id
   where m.user_id = auth.uid() and c.owner <> auth.uid()
$$;

create or replace function public.new_code(p_cid uuid) returns text language plpgsql security definer set search_path = public as $$
declare al text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_code text; i int; n int := 0;
begin
  if _role(p_cid) is distinct from 'owner' then raise exception 'Só o mestre pode fazer isso.'; end if;
  loop
    v_code := ''; for i in 1..6 loop v_code := v_code || substr(al, 1 + floor(random() * length(al))::int, 1); end loop;
    exit when not exists (select 1 from campaigns c2 where c2.code = v_code);
    n := n + 1; if n > 50 then raise exception 'Não consegui gerar um código.'; end if;
  end loop;
  update campaigns set code = v_code where id = p_cid;
  return v_code;
end $$;

create or replace function public.join_campaign(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare cid uuid; d jsonb;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if (select count(*) from attempts where user_id = auth.uid() and kind = 'join' and at > now() - interval '10 minutes') >= 10 then
    return jsonb_build_object('error', 'Muitas tentativas. Espere alguns minutos.');
  end if;
  select id, data into cid, d from campaigns where code = upper(btrim(coalesce(p_code, '')));
  if cid is null then
    insert into attempts (user_id, kind) values (auth.uid(), 'join');
    return jsonb_build_object('error', 'Código inválido.');
  end if;
  insert into members (campaign_id, user_id, name, state) values (cid, auth.uid(), _uname(), _norm('{}'::jsonb, d)) on conflict do nothing;
  return jsonb_build_object('id', cid, 'slot', _autoslot(cid, auth.uid()));
end $$;

create or replace function public.get_campaign(p_cid uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare r text := _role(p_cid); c campaigns%rowtype; m members%rowtype; d jsonb; own jsonb; own_items text[];
begin
  if r is null then raise exception 'Campanha não encontrada.'; end if;
  select * into c from campaigns where id = p_cid;
  if r = 'owner' then return jsonb_build_object('name', c.name, 'role', 'owner', 'code', c.code, 'data', c.data); end if;
  select * into m from members where campaign_id = p_cid and user_id = auth.uid();
  d := c.data;
  own := coalesce((select p->'sinners' from jsonb_array_elements(coalesce(d->'players', '[]'::jsonb)) p where p->>'id' = m.slot), '[]'::jsonb);
  d := jsonb_set(d, '{codes}', '[]'::jsonb);
  d := jsonb_set(d, '{mail}', coalesce((select jsonb_agg(x order by o) from jsonb_array_elements(coalesce(d->'mail', '[]'::jsonb)) with ordinality t(x, o)
        where coalesce(x->>'to', '') = '' or x->>'to' = coalesce(m.slot, '')), '[]'::jsonb));
  d := jsonb_set(d, '{players}', coalesce((select jsonb_agg(case when p->>'id' = m.slot then p else jsonb_set(p, '{sinners}', '[]'::jsonb) end order by o)
        from jsonb_array_elements(coalesce(d->'players', '[]'::jsonb)) with ordinality t(p, o)), '[]'::jsonb));
  d := jsonb_set(d, '{sinners}', coalesce((select jsonb_agg(case when own ? (s->>'id') then s
        else jsonb_build_object('id', s->>'id', 'name', '???', 'img', '', 'desc', '', 'hp', 0, 'speed', 0, 'def', 0, 'sanity', 0) end order by o)
        from jsonb_array_elements(coalesce(d->'sinners', '[]'::jsonb)) with ordinality t(s, o)), '[]'::jsonb));
  -- IDs/EGOs: o acervo é de todos. 'active' = false some para quem não tem; 'secret' vira ??? até o jogador obter
  -- 'owner' = personagem para quem o mestre atribuiu a ID/EGO (só ele vê). Vazio = acervo geral.
  own_items := array(select k from jsonb_each_text(coalesce(m.state->'inv', '{}'::jsonb)) e(k, v) where v::numeric > 0)
            || array(select i->>'id' from jsonb_array_elements(coalesce(d->'items', '[]'::jsonb)) i where m.slot is not null and coalesce(i->>'owner', '') = m.slot);
  d := jsonb_set(d, '{items}', coalesce((select jsonb_agg(
          case when coalesce((i->>'secret')::boolean, false) and not ((i->>'id') = any (own_items)) and (coalesce(i->>'owner', '') = '' or coalesce(i->>'owner', '') = coalesce(m.slot, ''))
               then jsonb_build_object('id', i->>'id', 'type', i->'type', 'rarity', i->'rarity', 'name', '???', 'secret', true, 'active', i->'active', 'order', i->'order',
                    'sinner', '', 'sin', '', 'sins', '[]'::jsonb, 'dmg', '', 'tier', 0, 'img', '', 'desc', '', 'skills', '[]'::jsonb, 'passives', '[]'::jsonb,
                    'effects', '[]'::jsonb, 'resist', '[]'::jsonb, 'attrs', '[]'::jsonb, 'extra', '[]'::jsonb, 'info', '', 'icon', '')
               when coalesce(i->>'owner', '') <> '' and coalesce(i->>'owner', '') <> coalesce(m.slot, '') and not ((i->>'id') = any (own_items))
               then jsonb_build_object('id', i->>'id', 'type', i->'type', 'rarity', i->'rarity', 'name', '???', 'secret', true, 'foreign', true, 'active', true, 'order', i->'order',
                    'sinner', '', 'sin', '', 'sins', '[]'::jsonb, 'dmg', '', 'tier', 0, 'img', '', 'desc', '', 'skills', '[]'::jsonb, 'passives', '[]'::jsonb,
                    'effects', '[]'::jsonb, 'resist', '[]'::jsonb, 'attrs', '[]'::jsonb, 'extra', '[]'::jsonb, 'info', '', 'icon', '')
               else i end order by o)
        from jsonb_array_elements(coalesce(d->'items', '[]'::jsonb)) with ordinality t(i, o)
        where (coalesce((i->>'active')::boolean, true) or (i->>'id') = any (own_items))), '[]'::jsonb));
  return jsonb_build_object('name', c.name, 'role', 'member', 'data', d, 'slot', m.slot);
end $$;

create or replace function public.get_version(p_cid uuid) returns text language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  if _role(p_cid) is null then return null; end if;
  select extract(epoch from c.updated)::text || ':' || coalesce((select m.slot from members m where m.campaign_id = c.id and m.user_id = auth.uid()), '') into v from campaigns c where c.id = p_cid;
  return v;
end $$;

create or replace function public.get_me(p_cid uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare m members%rowtype; d jsonb;
begin
  select * into m from members where campaign_id = p_cid and user_id = auth.uid();
  if not found then raise exception 'Você não está nesta campanha.'; end if;
  select data into d from campaigns where id = p_cid;
  return jsonb_build_object('slot', m.slot, 'state', _norm(m.state, d));
end $$;

create or replace function public.get_assets(p_cid uuid, p_ids text[]) returns table (id text, data text)
language plpgsql stable security definer set search_path = public as $$
begin
  if _role(p_cid) is null then raise exception 'Campanha não encontrada.'; end if;
  return query select a.id, a.data from assets a where a.campaign_id = p_cid and a.id = any (p_ids);
end $$;

-- Personagens são atribuídos NA ORDEM de entrada: o 1º jogador que entra fica com o 1º personagem da lista, e assim por diante.
-- (o mestre não conta, ele não é "membro"). Se não houver vaga livre, o jogador espera o mestre criar mais personagens.
create or replace function public._autoslot(p_cid uuid, p_uid uuid) returns text language plpgsql security definer set search_path = public as $$
declare m members%rowtype; d jsonb; pid text;
begin
  perform 1 from campaigns where id = p_cid for update;   -- serializa entradas simultâneas
  select * into m from members where campaign_id = p_cid and user_id = p_uid;
  if not found then return null; end if;
  if m.slot is not null then return m.slot; end if;
  select data into d from campaigns where id = p_cid;
  select p->>'id' into pid from jsonb_array_elements(coalesce(d->'players', '[]'::jsonb)) with ordinality t(p, o)
   where not exists (select 1 from members x where x.campaign_id = p_cid and x.slot = p->>'id') order by o limit 1;
  if pid is null then return null; end if;
  update members set slot = pid where campaign_id = p_cid and user_id = p_uid;
  return pid;
end $$;

create or replace function public.ensure_slot(p_cid uuid) returns text language plpgsql security definer set search_path = public as $$
begin
  if _role(p_cid) is distinct from 'member' then raise exception 'Você não está nesta campanha.'; end if;
  return _autoslot(p_cid, auth.uid());
end $$;

-- preferências inofensivas: marcar como lido e som
create or replace function public.save_prefs(p_cid uuid, p_read jsonb, p_sound boolean) returns void language plpgsql security definer set search_path = public as $$
declare m members%rowtype; d jsonb; st jsonb;
begin
  select * into m from members where campaign_id = p_cid and user_id = auth.uid() for update;
  if not found then raise exception 'Você não está nesta campanha.'; end if;
  select data into d from campaigns where id = p_cid;
  st := _norm(m.state, d);
  st := jsonb_set(st, '{read}', (st->'read') || coalesce((select jsonb_object_agg(k, 1) from jsonb_object_keys(coalesce(p_read, '{}'::jsonb)) k where k ~ '^[a-z]+:[A-Za-z0-9_-]{1,40}$'), '{}'::jsonb));
  if p_sound is not null then st := jsonb_set(st, '{sound}', to_jsonb(p_sound)); end if;
  update members set state = st where campaign_id = p_cid and user_id = auth.uid();
end $$;

-- ---------- ações de jogo ----------
create or replace function public.act_extract(p_cid uuid, p_banner text, p_n int) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  m members%rowtype; d jsonb; b jsonb; st jsonb; n int; cost numeric; cur text; bal numeric;
  ids text[]; ws numeric[]; rs int[]; ows text[]; res text[] := '{}'; rr int[] := '{}'; ro text[] := '{}';
  shv int; shs int[] := '{}'; peek jsonb := '{}'::jsonb; itj jsonb;
  minr int; pn int; g int; pity int; pity0 int; i int; sel int; hist jsonb;
begin
  m := _lock_member(p_cid); select data into d from campaigns where id = p_cid;
  n := case when p_n >= 10 then 10 else 1 end;
  select x into b from jsonb_array_elements(coalesce(d->'banners', '[]'::jsonb)) x where x->>'id' = p_banner;
  if b is null then raise exception 'Extração não encontrada.'; end if;
  select array_agg(iid order by ord), array_agg(wt order by ord), array_agg(rar order by ord), array_agg(ow order by ord) into ids, ws, rs, ows from (
    select p->>'itemId' as iid, ord, greatest(0, coalesce(nullif(p->>'weight', '')::numeric, 0)) as wt, coalesce(nullif(it->>'rarity', '')::int, 1) as rar, coalesce(it->>'owner', '') as ow
      from jsonb_array_elements(coalesce(b->'pool', '[]'::jsonb)) with ordinality t(p, ord)
      join jsonb_array_elements(coalesce(d->'items', '[]'::jsonb)) it on it->>'id' = p->>'itemId' and coalesce((it->>'active')::boolean, true)) q where wt > 0;
  if ids is null then raise exception 'Esta extração ainda não tem itens.'; end if;
  st := _norm(m.state, d);
  cost := nullif(case when n >= 10 then b->>'cost10' else b->>'cost1' end, '')::numeric;
  if cost is null or cost < 0 then raise exception 'Custo inválido.'; end if;
  cur := coalesce(nullif(b->>'currency', ''), 'tickets');
  bal := coalesce((st->'wallet'->>cur)::numeric, 0);
  if bal < cost then raise exception '% insuficiente.', _curname(d, cur); end if;
  st := jsonb_set(st, array['wallet', cur], to_jsonb(bal - cost));
  minr := coalesce(nullif(b->>'pityMin', '')::int, 0); if minr = 0 then minr := 3; end if;
  pn := coalesce(nullif(b->>'pityN', '')::int, 0); g := coalesce(nullif(b->>'guarantee10', '')::int, 0);
  pity0 := coalesce((st->'pity'->>p_banner)::int, 0); pity := pity0;
  for i in 1..n loop
    pity := pity + 1;
    if pn > 0 and pity >= pn and exists (select 1 from unnest(rs) r where r >= minr) then sel := _pick(ws, rs, minr); else sel := _pick(ws, rs, 0); end if;
    if rs[sel] >= minr then pity := 0; end if;
    res := res || ids[sel]; rr := rr || rs[sel]; ro := ro || ows[sel];
  end loop;
  if n >= 10 and g > 0 and not exists (select 1 from unnest(rr) r where r >= g) and exists (select 1 from unnest(rs) r where r >= g) then
    sel := _pick(ws, rs, g); res[n] := ids[sel]; rr[n] := rs[sel]; ro[n] := ows[sel];
    pity := pity0; for i in 1..n loop pity := pity + 1; if rr[i] >= minr then pity := 0; end if; end loop;
  end if;
  st := jsonb_set(st, array['pity', p_banner], to_jsonb(pity));
  -- ID/EGO atribuída a OUTRO jogador não vai para ele nem para quem sorteou: vira shard de quem sorteou
  for i in 1..n loop
    if ro[i] <> '' and ro[i] is distinct from coalesce(m.slot, '') then
      shv := coalesce(nullif(d->'shards'->>(rr[i])::text, '')::int, case rr[i] when 3 then 100 when 2 then 30 else 10 end);
      if shv < 0 then shv := 0; end if;
      st := jsonb_set(st, '{wallet,shard}', to_jsonb(coalesce((st->'wallet'->>'shard')::numeric, 0) + shv));
      shs := shs || shv;
      select x into itj from jsonb_array_elements(coalesce(d->'items', '[]'::jsonb)) x where x->>'id' = res[i];
      peek := peek || jsonb_build_object(res[i], jsonb_build_object('id', res[i], 'type', itj->'type', 'rarity', itj->'rarity', 'name', itj->'name', 'sin', itj->'sin', 'dmg', itj->'dmg', 'tier', itj->'tier', 'img', ''));
    else
      shs := shs || 0;
      st := jsonb_set(st, array['inv', res[i]], to_jsonb(coalesce((st->'inv'->>res[i])::int, 0) + 1));
    end if;
  end loop;
  hist := jsonb_build_array(jsonb_build_object('t', (extract(epoch from clock_timestamp()) * 1000)::bigint, 'b', b->>'name', 'ids', to_jsonb(res))) || (st->'hist');
  st := jsonb_set(st, '{hist}', (select coalesce(jsonb_agg(x order by o), '[]'::jsonb) from jsonb_array_elements(hist) with ordinality t(x, o) where o <= 60));
  update members set state = st where campaign_id = p_cid and user_id = auth.uid();
  return jsonb_build_object('ids', to_jsonb(res), 'shards', to_jsonb(shs), 'peek', peek, 'state', st);
end $$;

create or replace function public.act_buy(p_cid uuid, p_shop text) returns jsonb language plpgsql security definer set search_path = public as $$
declare m members%rowtype; d jsonb; s jsonb; st jsonb; cur text; lim int; bought int; price numeric; bal numeric;
begin
  m := _lock_member(p_cid); select data into d from campaigns where id = p_cid;
  select x into s from jsonb_array_elements(coalesce(d->'shop', '[]'::jsonb)) x where x->>'id' = p_shop;
  if s is null then raise exception 'Item não encontrado.'; end if;
  st := _norm(m.state, d);
  cur := coalesce(nullif(s->>'currency', ''), 'lunacy'); lim := coalesce(nullif(s->>'stock', '')::int, 0);
  bought := coalesce((st->'bought'->>p_shop)::int, 0);
  if lim > 0 and bought >= lim then raise exception 'Esgotado.'; end if;
  price := nullif(s->>'price', '')::numeric; if price is null or price < 0 then raise exception 'Preço inválido.'; end if;
  bal := coalesce((st->'wallet'->>cur)::numeric, 0);
  if bal < price then raise exception '% insuficiente.', _curname(d, cur); end if;
  st := jsonb_set(st, array['wallet', cur], to_jsonb(bal - price));
  st := jsonb_set(st, array['bought', p_shop], to_jsonb(bought + 1));
  st := _give(st, s->'give', d);
  update members set state = st where campaign_id = p_cid and user_id = auth.uid();
  return jsonb_build_object('state', st);
end $$;

create or replace function public.act_claim(p_cid uuid, p_ids text[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare m members%rowtype; d jsonb; st jsonb; x jsonb; got text[] := '{}';
begin
  m := _lock_member(p_cid); select data into d from campaigns where id = p_cid;
  st := _norm(m.state, d);
  for x in select e from jsonb_array_elements(coalesce(d->'mail', '[]'::jsonb)) e loop
    if (x->>'id') = any (coalesce(p_ids, '{}')) and (coalesce(x->>'to', '') = '' or x->>'to' = m.slot)
       and _has_reward(x->'reward') and not (st->'claimed' ? (x->>'id')) then
      st := jsonb_set(st, array['claimed', x->>'id'], '1'::jsonb);
      st := _give(st, x->'reward', d); got := got || (x->>'id');
    end if;
  end loop;
  update members set state = st where campaign_id = p_cid and user_id = auth.uid();
  return jsonb_build_object('state', st, 'ids', to_jsonb(got));
end $$;

create or replace function public.act_redeem(p_cid uuid, p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare m members%rowtype; d jsonb; st jsonb; cd jsonb; v_code text := upper(btrim(coalesce(p_code, '')));
begin
  m := _lock_member(p_cid); select data into d from campaigns where id = p_cid;
  if v_code = '' then return jsonb_build_object('error', 'Digite o código.'); end if;
  if (select count(*) from attempts where user_id = auth.uid() and kind = 'redeem' and at > now() - interval '10 minutes') >= 15 then
    return jsonb_build_object('error', 'Muitas tentativas. Espere alguns minutos.');
  end if;
  select x into cd from jsonb_array_elements(coalesce(d->'codes', '[]'::jsonb)) x where upper(coalesce(x->>'code', '')) = v_code;
  if cd is null then
    insert into attempts (user_id, kind) values (auth.uid(), 'redeem');
    return jsonb_build_object('error', 'Código inválido.');
  end if;
  st := _norm(m.state, d);
  if st->'codes' ? v_code then return jsonb_build_object('error', 'Código já usado.'); end if;
  st := jsonb_set(st, array['codes', v_code], '1'::jsonb);
  st := _give(st, cd->'reward', d);
  update members set state = st where campaign_id = p_cid and user_id = auth.uid();
  return jsonb_build_object('state', st, 'reward', coalesce(cd->'reward', '{}'::jsonb));
end $$;

-- ---------- permissões: só usuários logados chamam as funções públicas ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' loop
    execute format('revoke all on function %s from public, anon', f.sig);
    if left(f.proname, 1) <> '_' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
