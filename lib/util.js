'use strict';

const crypto = require('node:crypto');

const sessions = new Map();
const SESSION_TTL = 1000 * 60 * 60 * 12;
const COOKIE_NAME = 'abp_session';

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function randomToken() {
  return crypto.randomBytes(32).toString('hex');
}

function createSession(username) {
  const token = randomToken();
  sessions.set(token, { username, csrf: randomToken(), expires: Date.now() + SESSION_TTL });
  return token;
}

function getSession(req) {
  const cookie = req.headers.cookie || '';
  const match = cookie.split(/;\s*/).find((c) => c.startsWith(`${COOKIE_NAME}=`));
  if (!match) return null;
  const token = match.slice(COOKIE_NAME.length + 1);
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expires) {
    sessions.delete(token);
    return null;
  }
  return { token, ...session };
}

function destroySession(req) {
  const cookie = req.headers.cookie || '';
  const match = cookie.split(/;\s*/).find((c) => c.startsWith(`${COOKIE_NAME}=`));
  if (match) sessions.delete(match.slice(COOKIE_NAME.length + 1));
}

function sessionCookie(token) {
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL / 1000}`;
}

function clearCookie() {
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

function readBody(req, limit = 40 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseUrlEncoded(buffer) {
  const params = new URLSearchParams(buffer.toString('utf8'));
  const out = {};
  for (const [k, v] of params) {
    if (Object.prototype.hasOwnProperty.call(out, k)) {
      out[k] = Array.isArray(out[k]) ? [...out[k], v] : [out[k], v];
    } else {
      out[k] = v;
    }
  }
  return out;
}

function parseMultipart(buffer, contentType) {
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  if (!boundaryMatch) return { fields: {}, files: [] };
  const boundary = `--${boundaryMatch[1] || boundaryMatch[2]}`;
  const body = buffer;
  const bBoundary = Buffer.from(boundary);
  const files = {};
  const fields = {};

  let start = body.indexOf(bBoundary);
  while (start !== -1) {
    const next = body.indexOf(bBoundary, start + bBoundary.length);
    if (next === -1) break;
    let part = body.slice(start + bBoundary.length, next);
    if (part.slice(0, 2).toString() === '\r\n') part = part.slice(2);
    if (part.slice(-2).toString() === '\r\n') part = part.slice(0, -2);

    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd !== -1) {
      const rawHeaders = part.slice(0, headerEnd).toString('utf8');
      const content = part.slice(headerEnd + 4);
      const nameMatch = /name="([^"]*)"/i.exec(rawHeaders);
      const fileMatch = /filename="([^"]*)"/i.exec(rawHeaders);
      const typeMatch = /content-type:\s*([^\r\n]+)/i.exec(rawHeaders);
      if (nameMatch) {
        const name = nameMatch[1];
        if (fileMatch && fileMatch[1]) {
          const entry = {
            field: name,
            filename: fileMatch[1].replace(/[^\w.\-]/g, '_'),
            contentType: (typeMatch ? typeMatch[1] : 'application/octet-stream').trim(),
            data: content,
          };
          if (files[name] === undefined) files[name] = entry;
          else if (Array.isArray(files[name])) files[name].push(entry);
          else files[name] = [files[name], entry];
        } else {
          fields[name] = content.toString('utf8');
        }
      }
    }
    start = next;
  }
  return { fields, files };
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

function saveUpload(file, uploadsDir) {
  const fs = require('node:fs');
  const path = require('node:path');
  if (!ALLOWED_IMAGE_TYPES.has(file.contentType)) return null;
  if (file.data.length > 15 * 1024 * 1024) return null;
  const ext = path.extname(file.filename).toLowerCase() || '.jpg';
  const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'].includes(ext) ? ext : '.jpg';
  const name = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`;
  fs.writeFileSync(path.join(uploadsDir, name), file.data);
  return `/uploads/${name}`;
}

/**
 * Devolve o motivo pelo qual a imagem foi recusada (ou null se esta ok).
 * Motivos principais: foto HEIC (padrao novo do iPhone) e foto pesada demais.
 */
function uploadProblem(file) {
  if (!file) return null;
  const isHeic = /heic|heif/i.test(file.contentType) || /\.hei[cf]$/i.test(file.filename);
  if (isHeic) return 'A foto est\u00e1 em formato HEIC (padr\u00e3o do iPhone). Solu\u00e7\u00e3o r\u00e1pida: no iPhone, v\u00e1 em Ajustes \u203a C\u00e2mera \u203a Formatos \u203a escolha \u201cMais compat\u00edvel\u201d e tire a foto de novo; ou converta em heictojpg.com.';
  if (!ALLOWED_IMAGE_TYPES.has(file.contentType)) return 'Formato de foto n\u00e3o aceito. Envie JPG, PNG ou WEBP.';
  if (file.data.length > 15 * 1024 * 1024) return 'A foto \u00e9 muito grande (m\u00e1x. 15 MB). Reduza em iloveimg.com/pt-br antes de enviar.';
  return null;
}

/** CRC32 p/ arquivo ZIP */
let CRC_TABLE = null;
function crc32(buf) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buf[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

/**
 * Monta um ZIP em memória (método "stored", sem compressão) com os arquivos
 * passados. Usado pela cópia de segurança do painel: banco + fotos.
 */
function buildZip(entries) {
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = (((now.getFullYear() - 1980) & 0x7f) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const crc = crc32(e.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(e.data.length, 18);
    local.writeUInt32LE(e.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, name, e.data);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(0, 10);
    cd.writeUInt16LE(dosTime, 12);
    cd.writeUInt16LE(dosDate, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(e.data.length, 20);
    cd.writeUInt32LE(e.data.length, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([cd, name]));
    offset += 30 + name.length + e.data.length;
  }
  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, cdBuf, eocd]);
}

function youtubeId(link) {
  const m = String(link || '').match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/**
 * Aceita links de video de varias plataformas e devolve o embed pronto.
 * Plataformas: YouTube, Vimeo, Facebook, TikTok e Google Drive.
 * Retorna null quando o link nao pertence a nenhuma delas.
 */
function videoEmbed(link) {
  const url = String(link || '').trim();
  if (!url || !/^https:\/\//i.test(url)) return null;
  let m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (m) return { provider: 'YouTube', embed: `https://www.youtube-nocookie.com/embed/${m[1]}` };
  m = url.match(/vimeo\.com\/(?:video\/)?(\d{6,})/);
  if (m) return { provider: 'Vimeo', embed: `https://player.vimeo.com/video/${m[1]}` };
  m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([A-Za-z0-9_-]{10,})/);
  if (m) return { provider: 'Google Drive', embed: `https://drive.google.com/file/d/${m[1]}/preview` };
  m = url.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/);
  if (m) return { provider: 'TikTok', embed: `https://www.tiktok.com/embed/v2/${m[1]}` };
  if (/facebook\.com\/[A-Za-z0-9./-]*videos?\/|^https:\/\/(www\.)?fb\.watch\//i.test(url)) {
    return { provider: 'Facebook', embed: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false` };
  }
  return null;
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'AB';
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

function formatDateTime(sqlDate) {
  if (!sqlDate) return '';
  const d = new Date(String(sqlDate).replace(' ', 'T') + (String(sqlDate).includes('Z') ? '' : 'Z'));
  if (Number.isNaN(d.getTime())) return String(sqlDate);
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem' });
}

function timeAgo(sqlDate) {
  if (!sqlDate) return '';
  const d = new Date(String(sqlDate).replace(' ', 'T') + (String(sqlDate).includes('Z') ? '' : 'Z'));
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'agora mesmo';
  if (min < 60) return `há ${min} min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `há ${days} d`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', timeZone: 'America/Belem' });
}

function excerpt(html, max = 160) {
  const text = String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

module.exports = {
  esc,
  initials,
  createSession,
  getSession,
  destroySession,
  sessionCookie,
  clearCookie,
  readBody,
  parseUrlEncoded,
  parseMultipart,
  saveUpload,
  uploadProblem,
  buildZip,
  youtubeId,
  videoEmbed,
  formatDateTime,
  timeAgo,
  excerpt,
};
