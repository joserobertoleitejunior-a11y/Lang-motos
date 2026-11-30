/**
 * Gera as imagens da marca em marca/ (e versões com guias de corte em marca/guias/ para conferência).
 * Uso: node ferramentas/gerar-marca.mjs [item]   (item: perfil, perfil-limpo, capa, destaque, post, slide)
 * Precisa do Playwright instalado (npm i -D playwright) e de internet para as fontes do Google.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const saida = path.join(raiz, 'marca');
fs.mkdirSync(path.join(saida, 'guias'), { recursive: true });

const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const servidor = http.createServer((q, s) => {
  const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
}).listen(0);
const base = `http://127.0.0.1:${servidor.address().port}/ferramentas/marca.html`;

const LISTA = [
  { item: 'perfil', arquivo: 'perfil-cubo', w: 1000, h: 1000 },
  { item: 'perfil-limpo', arquivo: 'perfil-cubo-limpo', w: 1000, h: 1000 },
  { item: 'capa', arquivo: 'capa-facebook', w: 1640, h: 624 },
  ...['projetos', 'arcade', 'caca-bugs', 'contato'].map((nome, n) => ({ item: 'destaque', n, arquivo: `destaque-${nome}`, w: 1080, h: 1920 })),
  { item: 'post', arquivo: 'post-fixado-apresentacao', w: 1080, h: 1350 },
  ...Array.from({ length: 7 }, (_, n) => ({ item: 'slide', n, arquivo: `carrossel-${n + 1}`, w: 1080, h: 1350 })),
];

const filtro = process.argv[2];
const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const it of LISTA.filter((i) => !filtro || i.item === filtro)) {
  for (const guia of [false, true]) {
    const ctx = await navegador.newContext({ viewport: { width: it.w, height: it.h }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(String(e)));
    await p.goto(`${base}?item=${it.item}&n=${it.n ?? 0}${guia ? '&guia=1' : ''}`);
    await p.waitForFunction(() => window.pronto, null, { timeout: 60000 });
    await p.waitForTimeout(400);
    const arq = guia ? path.join(saida, 'guias', `${it.arquivo}.png`) : path.join(saida, `${it.arquivo}.png`);
    await p.screenshot({ path: arq });
    await ctx.close();
    if (erros.length) console.log('ERRO', it.arquivo, erros[0].slice(0, 160));
  }
  console.log('ok', it.arquivo);
}
await navegador.close();
servidor.close();
