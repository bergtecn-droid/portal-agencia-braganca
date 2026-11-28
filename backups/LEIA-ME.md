# 💾 Backup recuperado — Agência Bragança (28/11/2026)

- `portal-banco-recuperado-2026-11-28.db` = banco SQLite enviado pela cliente (Google Drive).
  Contém: 10 matérias publicadas (com visualizações), 14 editorias, 4 patrocinadores,
  logomarca/rádio/tema/instagram configurados.
  ⚠️ As fotos de `/uploads/` NÃO estão neste arquivo — foram perdidas quando o disco do
  Render foi zerado (serverless/free tier apaga o disco a cada restart/redeploy).
- Restaurar: substituir o arquivo `data/portal.db` do servidor por este e reiniciar.
- O servidor ao vivo (Render) reinicia a cada poucas horas e APAGA o banco — migrar
  para hospedagem com disco persistente (LocalWeb) e restaurar este arquivo lá.
