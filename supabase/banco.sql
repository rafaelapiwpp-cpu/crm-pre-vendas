-- CRM de pré-vendas: o banco online do site (Supabase).
--
-- Como usar: no Supabase, abra SQL Editor, clique em New query, cole este arquivo inteiro e clique em Run.
-- Pode rodar de novo quando quiser: não apaga nada do que já está guardado.
--
-- Uma tabela só, com um documento por linha, do mesmo jeito que o painel guarda os dados (leads/…, numeros/…, config/geral…).
-- Ninguém de fora lê nem grava: a segurança por linha fica ligada e sem regras, e só o servidor do site chega aqui,
-- com a chave secreta que fica nas variáveis da Netlify (nunca na página).

create sequence if not exists public.crm_seq;

create table if not exists public.crm_docs (
  caminho    text primary key check (caminho ~ '^[a-z]{1,40}/[^/[:cntrl:][:space:]]{1,200}$'),
  dados      jsonb,          -- vazio = apagado: a marca fica 7 dias, para os outros perfis do Chrome saberem que saiu
  seq        bigint not null default nextval('public.crm_seq'),
  atualizado timestamptz not null default now()
);
comment on table public.crm_docs is 'CRM de pré-vendas: um documento do painel por linha. Só o servidor do site lê e grava.';
create index if not exists crm_docs_seq on public.crm_docs (seq);
create index if not exists crm_docs_apagados on public.crm_docs (atualizado) where dados is null;

-- Cada mudança ganha um número novo e crescente: é por ele que cada perfil pergunta "o que mudou desde a última vez?".
create or replace function public.crm_marca() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.seq := nextval('public.crm_seq');
  new.atualizado := now();
  return new;
end $$;
create or replace trigger crm_marca before insert or update on public.crm_docs
  for each row execute function public.crm_marca();

-- Mistura um pedaço novo num documento, como o painel faz: objetos se juntam campo a campo; o resto (texto, número,
-- lista, vazio) troca o que havia.
create or replace function public.crm_mescla(a jsonb, b jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; r jsonb := a;
begin
  if jsonb_typeof(a) is distinct from 'object' or jsonb_typeof(b) is distinct from 'object' then return b; end if;
  for k, v in select e.key, e.value from jsonb_each(b) e loop
    if jsonb_typeof(v) = 'object' and jsonb_typeof(r -> k) = 'object' then
      r := r || jsonb_build_object(k, public.crm_mescla(r -> k, v));
    else
      r := r || jsonb_build_object(k, v);
    end if;
  end loop;
  return r;
end $$;

-- Grava um lote de mudanças de uma vez: set (troca o documento), update (mistura) ou delete (apaga).
-- Devolve, na mesma ordem, o número e o documento como ficou, ou o motivo de não ter gravado aquele item.
create or replace function public.crm_gravar(ops jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  op jsonb; c text; tipo text; d jsonb; atual jsonb; s bigint;
  res jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(ops) is distinct from 'array' or jsonb_array_length(ops) > 500 then
    raise exception 'ops: esperava uma lista com até 500 mudanças' using errcode = '22023';
  end if;
  -- Uma gravação por vez: assim a ordem dos números é a ordem em que as mudanças valeram, e ninguém perde mudança.
  perform pg_advisory_xact_lock(7262701);
  for op in select e.value from jsonb_array_elements(ops) e loop
    c := op ->> 'caminho'; tipo := op ->> 'op'; d := op -> 'dados'; s := null;
    if c is null or c !~ '^[a-z]{1,40}/[^/[:cntrl:][:space:]]{1,200}$' or tipo is null
       or tipo not in ('set', 'update', 'delete') or (tipo <> 'delete' and jsonb_typeof(d) is distinct from 'object') then
      res := res || jsonb_build_array(jsonb_build_object('erro', 'invalid_argument'));
      continue;
    end if;
    if tipo = 'update' then
      select t.dados into atual from public.crm_docs t where t.caminho = c and t.dados is not null;
      if not found then
        res := res || jsonb_build_array(jsonb_build_object('erro', 'not_found'));
        continue;
      end if;
      d := public.crm_mescla(atual, d);
    end if;
    if tipo <> 'delete' and octet_length(d::text) > 1000000 then
      res := res || jsonb_build_array(jsonb_build_object('erro', 'quota_exceeded'));
      continue;
    end if;
    if tipo = 'delete' then
      update public.crm_docs t set dados = null where t.caminho = c and t.dados is not null returning t.seq into s;
      if s is null then select t.seq into s from public.crm_docs t where t.caminho = c; end if;
      d := null;
    else
      insert into public.crm_docs as t (caminho, dados) values (c, d)
        on conflict (caminho) do update set dados = excluded.dados
        returning t.seq, t.dados into s, d;
    end if;
    res := res || jsonb_build_array(jsonb_build_object('seq', s, 'dados', d));
  end loop;
  return res;
end $$;

-- Só o servidor do site (a chave secreta, papel service_role) mexe aqui. A chave pública não lê nem grava nada.
alter table public.crm_docs enable row level security;
revoke all on table public.crm_docs from anon, authenticated;
revoke all on sequence public.crm_seq from anon, authenticated;
revoke all on function public.crm_marca() from public, anon, authenticated;
revoke all on function public.crm_mescla(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.crm_gravar(jsonb) from public, anon, authenticated;
grant select, insert, update, delete on table public.crm_docs to service_role;
grant usage, select on sequence public.crm_seq to service_role;
grant execute on function public.crm_mescla(jsonb, jsonb) to service_role;
grant execute on function public.crm_gravar(jsonb) to service_role;

-- Avisa a API do Supabase que a tabela e a função novas existem.
notify pgrst, 'reload schema';
