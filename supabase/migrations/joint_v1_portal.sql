-- JOINT-V1 · portal do parceiro de joint (14/12/2026) — RASCUNHO, AINDA NÃO RODADO. Só roda depois do OK do Gustavo,
-- e depois de conferir: (1) os nomes de etapa que contam como "fechado"/"encerrado" na base; (2) o e-mail do parceiro
-- no cadastro `parceiros` (tipo 'lp') e a conta dele criada em Authentication › Users (signups estão fechados).
-- Mesmo desenho do portal do embaixador (embaixadores_v4_portal.sql): o isolamento é do BANCO.
--   * lp_contatos: o parceiro não é dono nem delegado → a RLS existente devolve 0 linhas pra ele.
--   * joint_portal (view segura): SÓ os negócios com dados.joint = true cujo dados.joint_com é ele (pelo e-mail do login
--     ou pelo primeiro nome, que é como o "quem toca" guarda parceiro sem conta). Só nome, etapa, prêmio, % e próximo passo.
--     Telefone, renda, histórico, notas e o resto do funil não existem na resposta.
-- Só leitura: não há função de escrita pro parceiro.

create or replace function public.joint_eu() returns bigint language sql stable security definer set search_path = public as $$
  select p.id from public.parceiros p
   where p.tipo = 'lp' and coalesce(p.ativo, true)
     and coalesce(auth.jwt()->>'email','') <> '' and lower(p.email) = lower(auth.jwt()->>'email')
   order by p.id limit 1 $$;
revoke all on function public.joint_eu() from public, anon;
grant execute on function public.joint_eu() to authenticated;

create or replace function public.joint_portal_eu() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nome', split_part(p.nome,' ',1)) from public.parceiros p where p.id = public.joint_eu() $$;
revoke all on function public.joint_portal_eu() from public, anon;
grant execute on function public.joint_portal_eu() to authenticated;

-- CONFERIR antes de rodar: as listas de etapa abaixo são palpite pelos rótulos do funil (Funil & Etapas).
create or replace function public.joint_grupo(p_dados jsonb) returns text language sql immutable as $$
  select case
    when lower(coalesce(p_dados->>'etapa','')) in ('apólice emitida','apolice emitida','entrega de apólice','entrega de apolice','emitida','entrega') then 'fechado'
    when lower(coalesce(p_dados->>'etapa','')) in ('não','nao','proposta cancelada','apólice cancelada','apolice cancelada') then 'encerrado'
    else 'andamento' end $$;

create or replace view public.joint_portal with (security_barrier = true) as
  select c.id,
         c.dados->>'nome'  as nome,
         c.dados->>'etapa' as etapa,
         public.joint_grupo(c.dados) as grupo,
         nullif(c.dados->>'pm','')::numeric as pm,
         coalesce(nullif(c.dados->>'joint_pct','')::numeric, 50) as pct,
         t.quando as prox_quando, t.tit as prox_tit
    from public.lp_contatos c
    join public.parceiros p on p.id = public.joint_eu()
    left join lateral (
      select x->>'quando' as quando, x->>'tit' as tit
        from jsonb_array_elements(case when jsonb_typeof(c.dados->'tarefas') = 'array' then c.dados->'tarefas' else '[]'::jsonb end) x
       where coalesce(x->>'feito','') in ('','false') and coalesce(x->>'quando','') <> ''
       order by x->>'quando' limit 1) t on true
   where c.dados->>'joint' = 'true'
     and lower(coalesce(c.dados->>'joint_com','')) in (lower(p.email), lower(split_part(p.nome,' ',1)), lower(p.nome));
revoke all on public.joint_portal from public, anon;
grant select on public.joint_portal to authenticated;
