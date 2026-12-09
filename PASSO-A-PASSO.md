# Passo a passo: app no domínio próprio, com dados seguros e login pelo Google

Este guia mostra o que fazer para o App Lucas Zani:

- funcionar no **domínio da imobiliária** (exemplo: `app.zaniimoveis.com.br`);
- guardar todos os dados num **banco de dados protegido** (Supabase), e não mais só no celular;
- deixar entrar **só com conta Google**:
  - **equipe:** só os e-mails autorizados pelo administrador veem os dados da imobiliária;
  - **clientes do site:** qualquer pessoa que entrar e não for da equipe vira cliente, e vê **somente o próprio atendimento**, os imóveis e os lançamentos.

O código já está pronto. Faltam as contas e as configurações, que precisam ser feitas por quem é dono delas (o Lucas).

---

## Resumo: quem faz o quê

| Parte | O que é | Quem faz | Tempo |
|---|---|---|---|
| 1 | Comprar o domínio | Lucas | 15 min |
| 2 | Criar a conta paga do Supabase e o banco | Lucas | 20 min |
| 3 | Criar o login do Google | Lucas | 20 min |
| 4 | Ligar o Google ao Supabase | Lucas | 5 min |
| 5 | Ligar o app ao banco e ao domínio | Bruno (com o Claude) | 10 min |
| 6 | Primeiro acesso e liberar a equipe | Lucas | 5 min |

> **Atalho:** nas partes 2, 3 e 4, o Lucas pode convidar o Bruno para ajudar (veja a **Parte 2, passo 7**). Assim o Bruno faz as configurações, e o Lucas só cria as contas e paga.

---

## Parte 1 — Comprar o domínio (Lucas)

1. Acesse **registro.br** e entre (ou crie uma conta com o CPF/CNPJ da imobiliária).
2. Pesquise o nome desejado, por exemplo `zaniimoveis.com.br`, e compre. Custa cerca de **R$ 40 por ano**.
3. Depois da compra, abra o domínio no painel do Registro.br e vá em **DNS › Editar zona**. Se pedir, ative o "modo avançado".
4. Adicione **uma entrada** com estes dados:
   - **Tipo:** `CNAME`
   - **Nome:** `app`
   - **Dados / Destino:** `brunodiasef.github.io`
5. Salve. Pode levar algumas horas para funcionar.

Com isso, o endereço do app fica `https://app.zaniimoveis.com.br`. O endereço principal (`zaniimoveis.com.br`) continua livre para o site da imobiliária.

---

## Parte 2 — Conta paga do Supabase e o banco de dados (Lucas)

O Supabase é onde os dados e as fotos ficam guardados, protegidos por regras.

1. Acesse **supabase.com** e clique em **Start your project**. Entre com a conta Google do Lucas.
2. Crie uma **organização** com o nome `Zani Imóveis` e escolha o plano **Pro**:
   - custa **US$ 25 por mês**, cobrados no cartão;
   - inclui 100 GB para fotos e vídeos, 8 GB de banco de dados e **cópia de segurança diária**.
3. Clique em **New project** e preencha:
   - **Name:** `app-lucas-zani`
   - **Database Password:** clique em **Generate a password** e **guarde essa senha** num lugar seguro. Ela não vai para o app.
   - **Region:** `South America (São Paulo)`
4. Espere o projeto ficar pronto (1 a 2 minutos).
5. No menu da esquerda, abra **SQL Editor › New query**.
6. Abra o arquivo **`supabase/banco.sql`** (está junto com o app):
   1. Copie tudo.
   2. Na **última parte**, troque `TROQUE-PELO-EMAIL@gmail.com` pelo **e-mail do Google do Lucas**.
   3. Cole no SQL Editor e clique em **Run**. Deve aparecer "Success".
7. **(Opcional: atalho)** Para o Bruno fazer as próximas configurações:
   1. Vá em **Organization settings › Team › Invite**.
   2. Convide o e-mail do Bruno com a função **Developer**.
8. Vá em **Project Settings › API Keys** (ou **Data API**) e copie dois dados:
   - **Project URL** (começa com `https://` e termina com `.supabase.co`);
   - a **chave pública**, chamada `anon` ou `publishable`.

   Envie esses dois dados para o Bruno.

> ⚠️ **Nunca envie a chave `service_role` ou `secret`.** Ela abre tudo e não deve sair do painel do Supabase.

---

## Parte 3 — Criar o login do Google (Lucas)

1. Acesse **console.cloud.google.com** com a conta Google do Lucas.
2. No topo, clique no seletor de projetos › **Novo projeto** › nome `App Zani` › **Criar**.
3. No menu, abra **APIs e serviços › Tela de permissão OAuth** (ou **Google Auth Platform**) e preencha:
   - **Nome do app:** `Zani Imóveis`
   - **E-mail de suporte:** o e-mail do Lucas
   - **Público:** `Externo`
   - **Domínios autorizados:**
     - `zaniimoveis.com.br`
     - o endereço do Supabase sem o `https://`, por exemplo `abcdefghijk.supabase.co`
   - **Contato do desenvolvedor:** o e-mail do Lucas
4. Em **Público** (ou **Status de publicação**), clique em **Publicar app** para ficar **Em produção**. O app só pede nome e e-mail, então o Google não exige revisão.
5. Vá em **Clientes** (ou **Credenciais › Criar credenciais › ID do cliente OAuth**):
   - **Tipo:** `Aplicativo da Web`
   - **Nome:** `App Zani`
   - **Origens JavaScript autorizadas:**
     - `https://app.zaniimoveis.com.br`
     - `https://brunodiasef.github.io`
   - **URIs de redirecionamento autorizados:** `https://SEU-PROJETO.supabase.co/auth/v1/callback`. Troque `SEU-PROJETO` pelo código do seu projeto, que é o mesmo do Project URL.
6. Clique em **Criar** e copie o **ID do cliente** e a **Chave secreta do cliente**. Eles vão na Parte 4.

---

## Parte 4 — Ligar o Google ao Supabase (Lucas)

1. No Supabase, abra **Authentication › Sign In / Providers**:
   1. Abra **Google**, ative, cole o **ID do cliente** e a **Chave secreta do cliente** da Parte 3 e salve.
   2. Abra **Email** e **desative** (o app só aceita Google).
2. Ainda em **Authentication**, abra **URL Configuration**:
   - **Site URL:** `https://app.zaniimoveis.com.br`
   - **Redirect URLs** (adicione os dois):
     - `https://app.zaniimoveis.com.br/**`
     - `https://brunodiasef.github.io/app-lucas-zani/**`

---

## Parte 5 — Ligar o app ao banco e ao domínio (Bruno, com o Claude)

Com os dados da Parte 2 (Project URL e chave pública) e o domínio da Parte 1, é só pedir ao Claude:

> "Liga o app ao Supabase: URL `...`, chave `...`. O domínio é `app.zaniimoveis.com.br`."

O Claude vai:

1. preencher o arquivo `config.js`;
2. configurar o domínio no GitHub Pages e ligar o **HTTPS**;
3. publicar e testar.

---

## Parte 6 — Primeiro acesso e liberar a equipe (Lucas)

1. Abra `https://app.zaniimoveis.com.br` e toque em **Entrar com Google** com o e-mail que você colocou no `banco.sql`.
2. Na tela **Banco de dados novo**, escolha **Começar do zero**. Isso apaga os exemplos de demonstração.
3. Vá em **Cadastro › Acesso** e adicione o **e-mail do Google** de cada corretor.
4. Peça para cada corretor abrir o app e entrar com Google. Quem **não** estiver na lista entra como **cliente** e não vê os dados da imobiliária.
5. No celular, use **Adicionar à tela inicial** para ficar como aplicativo.
6. Se o site da imobiliária tiver o botão **Acessar aplicativo**, troque o endereço desse botão para o domínio novo.

---

## Como os dados ficam protegidos

- **Login só pelo Google:** ninguém cria senha fraca, e o Google cuida da verificação em duas etapas.
- **Regras dentro do próprio banco:** mesmo que alguém tente burlar o aplicativo, o banco **recusa** o que não for permitido:
  - **equipe:** vê e altera os dados da imobiliária;
  - **administrador:** é o único que dá e tira acesso da equipe;
  - **cliente:** vê só o próprio cadastro e o andamento do próprio atendimento, além dos imóveis e lançamentos (sem nome de comprador e sem dados internos);
  - **sem login:** não vê nada.
- **Conexão segura (HTTPS)** em tudo.
- **Cópia de segurança diária** do banco, no plano Pro.
- **Ao sair**, o app apaga do aparelho os dados que tinha guardado.
- **Fotos e vídeos dos imóveis** ficam numa pasta própria. Só a equipe pode enviar ou apagar. Para ver, basta ter o endereço da foto, como acontece num anúncio. Por isso, **não envie documentos pessoais como foto de imóvel**.

### Recomendações

- Ative a **verificação em duas etapas** na conta Google do Lucas e de cada corretor.
- Ative a **verificação em duas etapas** também na conta do Supabase: **Account › Security**.
- Quando um corretor sair da equipe, tire o acesso dele em **Cadastro › Acesso** no mesmo dia.

---

## Custos

| Item | Valor |
|---|---|
| Domínio `.com.br` | cerca de R$ 40 por ano |
| Supabase Pro | US$ 25 por mês (mais uso extra, se passar de 100 GB de fotos) |
| Login com Google | grátis |
| Hospedagem do app (GitHub Pages) | grátis |
