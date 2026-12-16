-- RLS-BACKUPS (16/12/2026) -- e-mail do Supabase "Table publicly accessible" (rls_disabled_in_public, 12/12).
-- Achado: 10 tabelas de backup criadas com "create table ... as select" em nov/dez nasceram SEM RLS.
-- anon nao tinha permissao nenhuma (sem login nao lia), mas QUALQUER usuario logado lia e escrevia
-- (grant padrao pra authenticated), inclusive quem nao esta em app_users (portal do embaixador/parceiro).
-- Nenhum arquivo do app le essas tabelas: fechar nao muda tela nenhuma.
--
-- PARTE 1 -- fecha as 10 (RLS ligado sem politica = so service_role/postgres enxergam).
do $$
declare t text;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;

-- PARTE 2 -- raiz: e a 2a vez (27/09 e 12/12) que backup novo nasce aberto. Daqui pra frente toda
-- tabela criada no schema public ja nasce com RLS ligado (fecha por padrao; quem precisa de acesso
-- ganha politica na propria migration, como ja e feito).
create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare cmd record;
begin
  for cmd in
    select * from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
  loop
    if cmd.schema_name = 'public' then
      execute format('alter table if exists %s enable row level security', cmd.object_identity);
    end if;
  end loop;
end $$;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

drop event trigger if exists ensure_rls;
create event trigger ensure_rls on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();

-- CONFERENCIA (tem que voltar zero linhas):
-- select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
--  where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity;
