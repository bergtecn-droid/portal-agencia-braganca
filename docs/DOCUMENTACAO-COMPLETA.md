# 📋 DOCUMENTAÇÃO COMPLETA — Portal Agência Bragança PA

> **Bloco de notas mestre do projeto** — tudo o que foi feito, como foi feito,
> arquivo por arquivo, para controle do dono e para permitir hospedagem em
> qualquer outro lugar caso a Render dê problema.

---

## 1. O QUE É ESTE PROJETO

Portal de notícias completo para **Bragança/PA e região**, para a empresa
**Agência Bragança PA** (Instagram: [@agenciabragancapa](https://www.instagram.com/agenciabragancapa)).

Funcionalidades entregues:

| # | Funcionalidade | Onde usar |
|---|---|---|
| 1 | Capa dinâmica estilo G1 (manchete, secundárias, últimas notícias, mais lidas) | Página inicial `/` |
| 2 | Painel de administração (publicar/editar/excluir notícias e editorias) | `/admin` |
| 3 | Logomarca editável (upload pelo painel; topo, rodapé e favicon; sem logo, usa as iniciais do nome) | Painel → Configurações → Identidade |
| 4 | Cores e temas editáveis (temas prontos: Verde Bragança/PA, Natal, Azul, Roxo, Laranja; ou cores personalizadas) | Painel → Configurações → Aparência |
| 5 | Compartilhamento com preview (Open Graph: card com foto, título e link no WhatsApp/Facebook) | Página de cada notícia |
| 6 | Rádio ao vivo (player fixo com play/pause e volume, URL trocável pelo painel) | Barra do portal + Painel → Rádio |
| 7 | Patrocinadores editáveis (logos, links e ordem pelo painel) | Capa + Painel → Patrocinadores |
| 8 | Galeria de fotos (upload de imagens pelo painel) | Capa + Painel |
| 9 | Busca de notícias | `/busca?q=` |
| 10 | Compartilhamento no WhatsApp e Facebook | Página de cada notícia |
| 11 | 100% responsivo (celular, tablet, desktop) | Todos os dispositivos |

> 💡 **Revenda / white-label:** nome, slogan, logomarca, rádio, patrocinadores,
> redes sociais e texto institucional são 100% editáveis pelo painel. Para
> atender outro cliente, basta trocar a identidade em **Configurações** —
> sem mexer em código.

---

## 2. COMO O PROJETO FOI CRIADO (histórico das decisões)

1. **Pesquisa de modelos** — foram avaliados os principais portais de notícias
   do Brasil (G1, UOL, R7, CNN Brasil, Terra). O **G1 (globo.com/g1)** foi
   escolhido como modelo por ser o padrão de mercado: hierarquia clara de
   manchete, blocos por editoria, barra de "Últimas notícias" e leitura
   confortável no celular.
2. **Construção em cima do modelo** — a capa replica a estrutura do G1
   (manchete grande à esquerda, secundárias à direita, lista de últimas com
   selos de editoria, coluna "Mais lidas"), com identidade visual própria
   (vermelho/escuro, tipografia de sistema, sem fontes externas).
3. **Tecnologia escolhida: Node.js puro, ZERO dependências** — decisão
   deliberada para o projeto ser fácil de hospedar em qualquer lugar, nunca
   quebrar por biblioteca desatualizada e não precisar de `npm install`.
   - Servidor HTTP: módulo nativo `node:http`
   - Banco de dados: SQLite nativo do Node (`node:sqlite`, incluído no Node 22.5+)
   - Senhas: hash `scrypt` nativo (`node:crypto`)
   - HTML gerado no servidor (sem framework de front-end)
4. **Auditoria antes da entrega** — revisão de rotas, sanitização de XSS
   (escape de HTML em todo conteúdo do usuário), senhas com salt+scrypt,
   sessão de admin com cookie HttpOnly, upload restrito a imagens (JPG/PNG/
   WEBP/SVG até 8 MB), e testes das páginas (previews na seção 8).

**Requisito de versão:** Node.js **22.5 ou superior** (por causa do `node:sqlite`).

---

## 3. COMPOSIÇÃO DE ARQUIVOS (inventário completo, separadinho)

```
portal-agencia-braganca/
├── server.js                  ← SERVIDOR: sobe o site, serve páginas/arquivos
├── package.json               ← identidade do projeto e comando de start
├── README.md                  ← manual rápido (rodar, painel, rádio, hospedagem)
├── .gitignore                 ← o que o git não versiona (banco, uploads)
│
├── lib/                       ← CÉREBRO DO SISTEMA (bibliotecas internas)
│   ├── db.js         (257 linhas)  Banco SQLite: tabelas, senha com scrypt,
│   │                              cria admin padrão, dados iniciais
│   ├── views.js      (340 linhas)  HTML das páginas públicas (capa, notícia,
│   │                              busca, editoria)
│   ├── admin-views.js(360 linhas)  HTML do painel (login, notícias, rádio,
│   │                              patrocinadores, configurações)
│   └── util.js       (185 linhas)  Funções auxiliares: escape de HTML,
│                                  formatação de data, slug, sessão
│
├── routes/                    ← ROTAS (o que responde cada URL)
│   ├── public.js     ( 94 linhas)  Páginas do visitante: /, /noticia/,
│   │                              /editoria/, /busca
│   └── admin.js      (422 linhas)  Painel: login/logout, CRUD de notícias,
│                                  editorias, rádio, patrocinadores, upload
│
├── public/                    ← ARQUIVOS ESTÁTICOS (o navegador busca daqui)
│   ├── css/
│   │   ├── portal.css (261 linhas)  Visual do portal (capa, notícias, player)
│   │   └── admin.css  (124 linhas)  Visual do painel administrativo
│   ├── js/
│   │   ├── portal.js   ( 81 linhas)  Player da rádio, menu mobile, busca
│   │   └── admin.js    ( 30 linhas)  Pré-visualização de imagem no painel
│   └── img/
│       ├── favicon.svg             Ícone da aba do navegador
│       ├── placeholder*.svg (7)     Imagens provisórias de matérias
│       ├── photo-*.svg (4)          Fotos de exemplo da galeria
│       └── sponsor-*.svg (4)        Logos de patrocinadores de exemplo
│
├── data/                      ← BANCO DE DADOS (não versionar em backup público)
│   ├── portal.db                  ← TODAS as notícias, rádio, patrocinadores
│   ├── portal.db-shm / -wal       ← arquivos internos do SQLite (WAL)
│
├── uploads/                   ← IMAGENS ENVIADAS PELO PAINEL
│   └── (arquivos de foto enviados + .gitkeep)
│
└── docs/
    ├── DOCUMENTACAO-COMPLETA.md   ← este arquivo
    └── previews/                  ← PRINTS DE COMO FICOU (auditoria visual)
        ├── capa-desktop.png       Capa no computador
        ├── capa-mobile.png        Capa no celular
        ├── noticia.png            Página interna de notícia
        └── admin.png              Painel de administração
```

**Total: ~2.320 linhas de código em 11 arquivos de código + imagens e banco.**

---

## 4. ARQUITETURA (como as peças se encaixam)

```
Visitante ──► server.js (node:http, porta 3000)
                │
                ├── routes/public.js ──► lib/views.js ──► HTML da capa/notícia
                │                                └──────► lib/db.js ──► data/portal.db
                ├── routes/admin.js  ──► lib/admin-views.js (painel /admin)
                │                                └──────► lib/db.js
                ├── /uploads/...  → imagens enviadas (UPLOADS_DIR)
                └── /css /js /img → public/ (estáticos)
```

- **Banco de dados:** um único arquivo `data/portal.db` (SQLite). Fazer backup
  deste arquivo + da pasta `uploads/` = backup de TODO o conteúdo.
- **Sessão do admin:** cookie `HttpOnly` assinado; login com usuário/senha.
- **Segurança:** todo texto vindo do usuário é escapado (anti-XSS); senha com
  `scrypt` + salt aleatório; upload valida tipo e tamanho.

---

## 5. ACESSOS E CONFIGURAÇÃO (variáveis de ambiente)

### Painel de administração (`/admin`)
| Campo | Valor padrão |
|---|---|
| Usuário | `admin` |
| Senha | `braganca123` (ou o valor de `ADMIN_PASSWORD`) |

> ⚠️ Trocar a senha em **Configurações → Trocar senha** no primeiro acesso.

### Variáveis de ambiente (todas opcionais)
| Variável | Para que serve | Padrão |
|---|---|---|
| `PORT` | Porta do servidor | `3000` (na Render a própria plataforma define) |
| `HOST` | Endereço de escuta | `0.0.0.0` |
| `ADMIN_PASSWORD` | Senha inicial do admin | `braganca123` |
| `DATA_DIR` | Onde fica o banco de dados | `./data` |
| `UPLOADS_DIR` | Onde ficam as imagens enviadas | `./uploads` |

---

## 6. COMO RODAR NA SUA PRÓPRIA MÁQUINA (teste local)

Requisito: Node.js 22.5+ ([nodejs.org](https://nodejs.org))

```bash
node server.js
```

- Portal: `http://localhost:3000`
- Painel: `http://localhost:3000/admin`

Não precisa `npm install` — o projeto não tem dependências.

---

## 7. COMO HOSPEDAR (atual e alternativas)

### ✅ Atual — Render (gratuito)
- Build Command: `npm install` · Start Command: `node server.js` · Branch: `main`
- Limitações do plano Free: o site "dorme" após 15 min sem visitas (~50 s para
  acordar) e o disco **não é persistente** — imagens e notícias podem se perder
  a cada novo deploy.

### Alternativa A — Railway / Fly.io
Mesma coisa: apontar o start para `node server.js`. Ambos têm disco persistente
nos planos pagos.

### Alternativa B — VPS (Hostinger, Contabo, Locaweb etc.)
```bash
# dentro da pasta do projeto, com Node 22+ instalado:
node server.js
# para rodar 24h mesmo fechando o terminal:
npm i -g pm2 && pm2 start server.js --name portal && pm2 save
```
Depois aponte o domínio (Nginx/Apache em proxy reverso para a porta 3000).

### Domínio próprio (qualquer hospedagem)
Em **Settings → Custom Domains** adicione, por exemplo, `agenciabragancapa.com.br`.

---

## 8. PREVIEWS / AUDITORIA VISUAL (como ficou)

Os prints de auditoria estão em `docs/previews/`:

- `capa-desktop.png` — capa no computador (estilo G1)
- `capa-mobile.png` — capa no celular (responsiva)
- `noticia.png` — página interna de uma notícia
- `admin.png` — painel de administração

---

## 9. BACKUP E RESTAURAÇÃO (o mais importante)

Para backup completo do conteúdo do portal, guarde:

1. **`data/portal.db`** → todas as notícias, editorias, rádio, patrocinadores, senha
2. **`uploads/`** → todas as imagens enviadas pelo painel
3. **Este repositório inteiro** → todo o código-fonte

Para restaurar em qualquer hospedagem: copie o projeto, recoloque `portal.db`
e `uploads/` nos devidos lugares (ou aponte `DATA_DIR`/`UPLOADS_DIR`), rode
`node server.js`. **Tudo volta exatamente como estava.**

---

## 10. HISTÓRICO NO GITHUB

- Repositório: `bergtecn-droid/portal-agencia-braganca`
- PR #1 (aprovado e mesclado na `main`): portal completo + painel + rádio +
  patrocinadores + previews
- Commits posteriores: suporte a disco persistente (`DATA_DIR`/`UPLOADS_DIR`)
  e esta documentação.
