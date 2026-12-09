-- =====================================================================
-- App Lucas Zani — banco de dados seguro (Supabase)
-- Rode este arquivo inteiro UMA vez no SQL Editor do Supabase.
-- Antes de rodar, troque o e-mail na última parte (ADMINISTRADOR).
-- =====================================================================
-- Quem pode o quê:
--   * Equipe (tabela membros): vê e altera todos os dados da imobiliária.
--   * Administrador: além disso, inclui e tira pessoas da equipe.
--   * Cliente do site: vê só o próprio cadastro, o andamento do próprio
--     atendimento e a vitrine (imóveis e lançamentos). Não vê mais nada.
--   * Quem não entrou com Google: não vê nada.
-- As regras ficam no próprio banco (Row Level Security): mesmo que alguém
-- mexa no aplicativo, o banco recusa o que não for permitido.
-- =====================================================================

-- ---------- Funções de apoio ----------
-- E-mail de quem está conectado, só quando a entrada foi pelo Google.
create or replace function public.meu_email() returns text
language sql stable set search_path = '' as $$
  select case when (auth.jwt() -> 'app_metadata' ->> 'provider') = 'google'
              then lower(coalesce(auth.jwt() ->> 'email', ''))
              else '' end
$$;

-- ---------- Equipe ----------
create table if not exists public.membros (
  email     text primary key check (email = lower(email) and email like '%@%'),
  nome      text check (char_length(nome) <= 120),
  papel     text not null default 'corretor' check (papel in ('admin', 'corretor')),
  criado_em timestamptz not null default now()
);

create or replace function public.eh_membro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m where m.email = public.meu_email() and public.meu_email() <> '')
$$;

create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m where m.email = public.meu_email() and m.papel = 'admin' and public.meu_email() <> '')
$$;

alter table public.membros enable row level security;
create policy "equipe vê a equipe"      on public.membros for select to authenticated using (public.eh_membro());
create policy "admin inclui na equipe"  on public.membros for insert to authenticated with check (public.eh_admin());
create policy "admin altera a equipe"   on public.membros for update to authenticated using (public.eh_admin()) with check (public.eh_admin());
create policy "admin tira da equipe"    on public.membros for delete to authenticated using (public.eh_admin() and email <> public.meu_email());

-- ---------- Dados da imobiliária (só a equipe) ----------
-- Cada parte do aplicativo (clientes, imóveis, vendas...) é guardada numa linha.
-- "versao" impede que duas pessoas gravem uma por cima da outra sem perceber.
create table if not exists public.colecoes (
  nome           text primary key check (nome in ('negocios','corretores','interesse','vendas','tarefas','clientes','imoveis','lancamentos','sitio')),
  conteudo       jsonb not null,
  versao         bigint not null default 1,
  atualizado_em  timestamptz not null default now(),
  atualizado_por text
);
alter table public.colecoes enable row level security;
create policy "equipe lê os dados"     on public.colecoes for select to authenticated using (public.eh_membro());
create policy "equipe cria os dados"   on public.colecoes for insert to authenticated with check (public.eh_membro());
create policy "equipe altera os dados" on public.colecoes for update to authenticated using (public.eh_membro()) with check (public.eh_membro());

-- Grava uma parte só se ninguém tiver gravado antes (devolve a versão nova, ou nulo se houve conflito).
create or replace function public.salvar_colecao(p_nome text, p_conteudo jsonb, p_versao bigint) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare v bigint;
begin
  if not public.eh_membro() then raise exception 'sem acesso'; end if;
  if p_versao = 0 then
    insert into public.colecoes (nome, conteudo, versao, atualizado_por)
    values (p_nome, p_conteudo, 1, public.meu_email())
    on conflict (nome) do nothing
    returning versao into v;
  else
    update public.colecoes
       set conteudo = p_conteudo, versao = versao + 1, atualizado_em = now(), atualizado_por = public.meu_email()
     where nome = p_nome and versao = p_versao
    returning versao into v;
  end if;
  return v;
end $$;

-- ---------- Vitrine (imóveis e lançamentos que os clientes podem ver) ----------
-- A equipe publica aqui uma cópia sem dados internos (sem nome de comprador, sem captador).
create table if not exists public.vitrine (
  nome          text primary key check (nome in ('imoveis','lancamentos')),
  conteudo      jsonb not null,
  atualizado_em timestamptz not null default now()
);
alter table public.vitrine enable row level security;
create policy "quem entrou vê a vitrine" on public.vitrine for select to authenticated using (public.meu_email() <> '');
create policy "equipe publica a vitrine" on public.vitrine for insert to authenticated with check (public.eh_membro());
create policy "equipe atualiza a vitrine" on public.vitrine for update to authenticated using (public.eh_membro()) with check (public.eh_membro());

-- ---------- Portal do cliente ----------
-- Cadastro que o próprio cliente preenche (um por conta Google).
create table if not exists public.portal_clientes (
  user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  email         text not null,
  cadastro      jsonb not null check (jsonb_typeof(cadastro) = 'object' and octet_length(cadastro::text) <= 20000),
  atualizado_em timestamptz not null default now()
);
alter table public.portal_clientes enable row level security;
create policy "cliente vê o próprio cadastro"   on public.portal_clientes for select to authenticated using (user_id = auth.uid() or public.eh_membro());
create policy "cliente cria o próprio cadastro" on public.portal_clientes for insert to authenticated
  with check (user_id = auth.uid() and email = public.meu_email() and public.meu_email() <> '');
create policy "cliente altera o próprio cadastro" on public.portal_clientes for update to authenticated
  using (user_id = auth.uid() or public.eh_membro())
  with check ((user_id = auth.uid() and email = public.meu_email()) or public.eh_membro());

-- Interesse do cliente num imóvel ("Tenho interesse").
create table if not exists public.portal_interesses (
  id        bigint generated always as identity primary key,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  imovel    text not null check (char_length(imovel) between 1 and 200),
  det       jsonb check (det is null or octet_length(det::text) <= 2000),
  criado_em timestamptz not null default now(),
  recebido  boolean not null default false
);
alter table public.portal_interesses enable row level security;
create policy "cliente vê os próprios interesses" on public.portal_interesses for select to authenticated using (user_id = auth.uid() or public.eh_membro());
create policy "cliente registra interesse" on public.portal_interesses for insert to authenticated
  with check (user_id = auth.uid() and recebido = false and public.meu_email() <> '');
create policy "equipe marca como recebido" on public.portal_interesses for update to authenticated using (public.eh_membro()) with check (public.eh_membro());

-- Andamento do atendimento, escrito pela equipe e lido só pelo próprio cliente.
create table if not exists public.portal_status (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  conteudo      jsonb not null,
  atualizado_em timestamptz not null default now()
);
alter table public.portal_status enable row level security;
create policy "cliente vê o próprio andamento" on public.portal_status for select to authenticated using (user_id = auth.uid() or public.eh_membro());
create policy "equipe escreve o andamento"     on public.portal_status for insert to authenticated with check (public.eh_membro());
create policy "equipe atualiza o andamento"    on public.portal_status for update to authenticated using (public.eh_membro()) with check (public.eh_membro());

-- ---------- Fotos e vídeos dos imóveis ----------
-- Pasta pública só para LEITURA (são fotos de anúncio); enviar e apagar, só a equipe.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imoveis', 'imoveis', true, 209715200, array['image/jpeg','image/png','image/webp','image/heic','image/heif','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "equipe envia fotos"   on storage.objects for insert to authenticated with check (bucket_id = 'imoveis' and public.eh_membro());
create policy "equipe troca fotos"   on storage.objects for update to authenticated using (bucket_id = 'imoveis' and public.eh_membro()) with check (bucket_id = 'imoveis' and public.eh_membro());
create policy "equipe apaga fotos"   on storage.objects for delete to authenticated using (bucket_id = 'imoveis' and public.eh_membro());

-- ---------- Ninguém sem login acessa nada ----------
revoke all on public.membros, public.colecoes, public.vitrine, public.portal_clientes, public.portal_interesses, public.portal_status from anon;
revoke execute on function public.salvar_colecao(text, jsonb, bigint) from anon, public;
grant execute on function public.salvar_colecao(text, jsonb, bigint) to authenticated;

-- =====================================================================
-- ADMINISTRADOR: troque o e-mail abaixo pelo e-mail do Google do Lucas.
-- =====================================================================
insert into public.membros (email, nome, papel)
values (lower('TROQUE-PELO-EMAIL@gmail.com'), 'Lucas Zani', 'admin')
on conflict (email) do update set papel = 'admin';
