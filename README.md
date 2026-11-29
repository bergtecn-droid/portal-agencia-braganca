# 📰 Portal Agência Bragança PA

> **⭐ EDIÇÃO PREMIUM (branch `premium/edicao`)** — versão para revenda: marca genérica "Portal Premium" (troque o nome/logo/cores no painel para cada cliente) + página **"Anuncie aqui"** (`/anuncie`) com números reais do portal e preços editáveis no painel (Configurações → 💰 Anúncios). Para instalar para um cliente, baixe o ZIP desta branch, suba no servidor, acesse `/admin` e personalize.

Portal de notícias completo para **Bragança/PA e região**, inspirado no layout do G1 (o portal líder do Brasil), com:

- ✅ **Capa dinâmica estilo G1** — manchete principal em destaque, notícias secundárias, "Últimas notícias" em tempo real e "Mais lidas"
- ✅ **Painel de administração** (`/admin`) — o dono publica/edita/exclui notícias e editorias (abas) sem mexer em código
- ✅ **Logomarca editável** — envie a logo pelo painel (Configurações) e ela aparece no topo, no rodapé e no ícone da aba; sem logo, o portal usa as iniciais do nome automaticamente
- ✅ **Cores e temas editáveis** — painel de Aparência nas Configurações: temas prontos (Verde Bragança/PA, Natal, Azul, Roxo, Laranja) ou cores personalizadas
- ✅ **Compartilhamento com preview** — notícias compartilhadas no WhatsApp/Facebook mostram card com foto, título e link do portal (Open Graph)
- ✅ **Rádio ao vivo** — player fixo com play/pause e volume; a URL do streaming é trocada pelo painel em segundos
- ✅ **Patrocinadores editáveis** — logos, links e ordem, tudo pelo painel
- ✅ **Galeria de fotos** — envio de imagens pelo painel
- ✅ **Busca**, compartilhamento (WhatsApp/Facebook), 100% responsivo (celular, tablet e desktop)
- ✅ **Página "Anuncie aqui"** — mídia kit com estatísticas reais (visualizações, matérias, editorias), pacotes de anúncio com preços editáveis pelo painel e botão de contato no WhatsApp/Instagram
- ✅ **Zero dependências** — não precisa de `npm install`; só Node.js 22+

---

## 🚀 Como rodar (teste local)

```bash
node server.js
```

Abra `http://localhost:3000` — o portal.
Painel: `http://localhost:3000/admin`

## 🔑 Acesso ao painel (primeiro acesso)

| Campo | Valor padrão |
|---|---|
| Usuário | `admin` |
| Senha | `braganca123` |

> ⚠️ **Troque a senha em Configurações → Trocar senha** logo no primeiro acesso.
> (Ou defina a variável de ambiente `ADMIN_PASSWORD` antes do primeiro start.)

## 📻 Configurando a rádio

1. Entre no painel → **Rádio**
2. Cole a **URL do streaming** (fornecida pelo provedor da rádio — Icecast, Shoutcast, Zeno.FM, Azuracast etc.)
3. Clique em **▶ Testar áudio** e depois em **Salvar**

A URL já vem com um streaming de teste configurado. Para a Rádio Bragança PA (radiobragancapa.com.br), solicite o link direto do streaming à emissora e cole no painel.

## ✍️ Publicando uma notícia

Painel → **Notícias → + Nova notícia**: título, editoria, subtítulo, texto e imagem (JPG/PNG/WEBP/SVG até 8 MB). Marque **⭐ Destaque na capa** para a manchete principal e **Publicada** para ir ao ar. Marque **Publicada** desmarcada salva como rascunho.

## 🌐 Como hospedar (colocar no ar com o domínio da cliente)

O portal é um app Node.js puro — funciona em qualquer serviço com Node 22+:

### Opção A — Render (tem plano gratuito)
1. Suba este projeto para um repositório GitHub
2. Em [render.com](https://render.com) → **New Web Service** → conecte o repositório
3. Build command: *(vazio)* · Start command: `node server.js`
4. Depois em **Settings → Custom Domains**, adicione o domínio da cliente

### Opção B — Railway / Fly.io
Mesma ideia: aponte o start para `node server.js` e configure o domínio.

### Opção C — VPS (Hostinger, Contabo, etc.)
```bash
# na VPS
git clone <seu-repositorio> portal && cd portal
node server.js   # ou use pm2: npm i -g pm2 && pm2 start server.js --name portal
```
Aponte o Nginx do domínio para a porta 3000.

> 💾 Os dados (notícias, fotos, patrocinadores) ficam no banco `data/portal.db` e na pasta `uploads/` — **faça backup dessas pastas**.
>
> Em serviços com disco persistente em outro caminho (ex.: Render pago), defina as variáveis de ambiente `DATA_DIR` (pasta do banco) e `UPLOADS_DIR` (pasta das imagens) apontando para o disco montado, ex.: `DATA_DIR=/var/data/data` e `UPLOADS_DIR=/var/data/uploads`.

---

## 🔒 Segurança incluída

- Senhas com hash `scrypt` + salt
- Sessões `HttpOnly`/`SameSite=Lax` e tokens **CSRF** em todos os formulários
- Consultas SQL com *prepared statements* (sem risco de SQL Injection)
- Sanitização de HTML no conteúdo das notícias (bloqueia `<script>`, `on*=` etc.)
- Upload com validação de tipo e tamanho; arquivos estáticos sem path traversal

## 🗂️ Estrutura

```
server.js          → servidor HTTP e rotas
lib/db.js          → banco SQLite + seed inicial
lib/views.js       → telas do portal
lib/admin-views.js → telas do painel
routes/public.js   → lógica das páginas públicas
routes/admin.js    → lógica do painel (CRUD + auth)
public/            → CSS, JS e imagens
uploads/           → imagens enviadas pelo painel
data/              → banco de dados (criado no 1º start)
```
