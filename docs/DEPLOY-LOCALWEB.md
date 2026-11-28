# 🚀 Colocar o Portal Agência Bragança na LocalWeb (passo a passo)

Este guia é para qualquer pessoa conseguir, seguindo na ordem. Nada aqui apaga o
portal do Render — a migração é paralela e só trocamos o endereço no final.

## ✅ O que você precisa antes de começar

1. **Conta na LocalWeb com um plano de hospedagem que tenha "Aplicativo Node.js"**
   (no cPanel aparece como **"Setup Node.js App"** ou **"Implantar Aplicativo Node.js"**).
2. **O domínio** do portal (ex.: `agenciabragancapa.com.br`) já apontado para a
   LocalWeb (ou cadastrado dentro da LocalWeb).
3. **⚠️ Versão do Node:** o portal precisa de **Node 22.5 ou maior** (por causa do
   banco SQLite embutido). No cPanel → "Aplicativo Node.js" → lista "Node.js
   version": se a maior for menor que 22.5, **PARE e me avise** que eu adapto o
   portal para rodar na versão que houver.

## 📦 Passo 1 — Baixar o portal (pacote pronto)

1. Acesse o repositório: `https://github.com/bergtecn-droid/portal-agencia-braganca`
2. Troque o **branch** para `localweb/deploy` (seletor no canto superior esquerdo,
   onde está escrito `main`)
3. Botão verde **`<> Code`** → **`Download ZIP`**
4. Vai baixar `portal-agencia-braganca-localweb-deploy.zip` — **não precisa descompactar**

> 💾 O banco recuperado com as 10 matérias já vai dentro, na pasta `backups/`.

## 🖥️ Passo 2 — Subir os arquivos no cPanel

1. Entre no **cPanel da LocalWeb** → **Gerenciador de Arquivos** (File Manager)
2. Entre na pasta do domínio (ex.: `public_html` — ou crie uma pasta
   `portal` dentro do `home` da conta e use ela como pasta do aplicativo; o
   assistente do Passo 3 indica a pasta certa)
3. Clique em **Enviar** (Upload) e envie o ZIP baixado
4. Volte na lista de arquivos → clique com o **botão direito no ZIP** →
   **Extrair** (Extract)
5. Renomeie a pasta extraída para `portal` (se preferir)

## 🧩 Passo 3 — Criar o aplicativo Node.js

1. No cPanel, busque **"Node.js"** → abra **"Setup Node.js App"** (ou "Implantar
   Aplicativo Node.js")
2. Clique em **Create Application** e preencha:
   - **Node.js version**: a mais alta disponível (tem que ser **22.5+**)
   - **Application mode**: **Production**
   - **Application root**: `portal` (a pasta extraída no Passo 2)
   - **Application URL**: o domínio do portal (ex.: `agenciabragancapa.com.br`)
   - **Application startup file**: `server.js`
3. Clique em **Create**
4. Ainda na tela do aplicativo, em **Environment variables**, adicione:
   - Nome: `NODE_ENV` · Valor: `production`
   - Nome: `ADMIN_PASSWORD` · Valor: **uma senha forte** (anote! é a senha do painel)
5. Clique em **Restart** (Reiniciar) no topo da tela

## 🗄️ Passo 4 — Restaurar as matérias da cliente

O aplicativo criou a pasta `data` com um banco vazio na primeira execução.

1. No **Gerenciador de Arquivos**, entre em `portal/data`
2. **Apague** o `portal.db` que está lá (se existir) e também `portal.db-wal` / `portal.db-shm`
3. Entre em `portal/backups`, copie o arquivo
   **`portal-banco-recuperado-2026-11-28.db`** para `portal/data`
4. Renomeie a cópia dentro de `data` para **`portal.db`**
5. No cPanel → **Aplicativo Node.js** → **Restart**

Pronto: as 10 matérias, editorias, patrocinadores e a configuração da rádio
voltam a aparecer no portal. ✅

## 🌐 Passo 5 — Domínio e HTTPS

1. Se o domínio ainda não aponta para a LocalWeb: no painel da LocalWeb
   (ou no registrador onde o domínio foi comprado), aponte os **DNS** para a
   LocalWeb — o suporte deles faz isso em minutos se você pedir
2. No cPanel → **SSL/TLS Status** → **Run AutoSSL** — instala o cadeado
   (certificado grátis Let's Encrypt) para o portal abrir em `https://`

## 🧪 Passo 6 — Checklist final (testar tudo)

- [ ] Portal abre no domínio: capa com as matérias antigas
- [ ] Clique numa matéria → abre, foto da capa pode estar faltando (ler abaixo)
- [ ] `/admin` → entra com usuário `admin` e a **senha forte** que você definiu
- [ ] Publique uma matéria de teste → aparece na capa
- [ ] Rádio toca (botão play no topo)
- [ ] Compartilhe uma matéria no WhatsApp → mostra título + foto
- [ ] **Configurações → 💾 Cópia de segurança** → baixe o ZIP e **guarde** (faça isso 1x por semana!)

## 📷 Sobre as fotos perdidas

As fotos das 10 matérias antigas e a logomarca estavam na pasta `uploads/` do
Render e **foram apagadas junto** (não estavam no arquivo do banco). Solução:

- A cliente reenvia as fotos pelo painel (**Notícias → editar → trocar foto**) —
  as imagens provavelmente estão no celular dela ou nos sites de onde ela tirou
  as notícias
- **OU** ela manda as fotos para o responsável, que as entrega para restauração
  direta no banco

## 🧯 Depois de migrar: nunca mais perder nada

- Na LocalWeb o disco é **persistente**: o que postar fica gravado de verdade
- Mesmo assim: **1x por semana** baixe a 💾 Cópia de segurança e guarde no
  celular/computador (e de preferência suba no Google Drive)
- Quando estiver tudo certo na LocalWeb, **desligue o portal do Render**
  (ele continuaria apagando o banco a cada reinício — não serve mais)
