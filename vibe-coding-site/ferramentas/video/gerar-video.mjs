/**
 * Gera os vídeos verticais (1080x1920, 30 fps) quadro a quadro, sem chaves pagas.
 *
 *   node ferramentas/video/gerar-video.mjs caixa            -> marca/videos/sai-da-caixa.mp4
 *   node ferramentas/video/gerar-video.mjs samurai          -> marca/videos/samurai-3d.mp4
 *   node ferramentas/video/gerar-video.mjs samurai --cru    -> marca/videos/samurai-3d-sem-letras.mp4 (o desenho 3D sem o efeito de letras)
 *   node ferramentas/video/gerar-video.mjs motivos          -> marca/videos/3-motivos.mp4
 *   node ferramentas/video/gerar-video.mjs caixa --previa 1,4,9   -> só PNGs de conferência em marca/videos/previa/
 *
 * Precisa de Playwright, ffmpeg e internet (fontes do Google).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const [cena = 'caixa', ...resto] = process.argv.slice(2);
const cru = resto.includes('--cru');
const iPrevia = resto.indexOf('--previa');
const previas = iPrevia >= 0 ? resto[iPrevia + 1].split(',').map(Number) : null;
const NOMES = { caixa: 'sai-da-caixa', samurai: 'samurai-3d', motivos: '3-motivos' };
const FPS = 30;

const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
const servidor = http.createServer((q, s) => {
  const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
}).listen(0);

const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const erros = [];
pagina.on('pageerror', (e) => erros.push(String(e).slice(0, 200)));
await pagina.goto(`http://127.0.0.1:${servidor.address().port}/ferramentas/video/quadro.html?cena=${cena}${cru ? '&cru=1' : ''}`);
await pagina.waitForFunction(() => window.pronto, null, { timeout: 120000 });
const duracao = await pagina.evaluate(() => window.duracao);

fs.mkdirSync(path.join(raiz, 'marca/videos/previa'), { recursive: true });
if (previas) {
  for (const t of previas) {
    await pagina.evaluate((t) => window.desenharQuadro(t), t);
    await pagina.screenshot({ path: path.join(raiz, `marca/videos/previa/${cena}-${t}s.png`) });
    console.log('previa', t);
  }
} else {
  const saida = path.join(raiz, `marca/videos/${NOMES[cena]}${cru ? '-sem-letras' : ''}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-vcodec', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-r', String(FPS), saida], { stdio: ['pipe', 'inherit', 'inherit'] });
  const total = Math.round(duracao * FPS);
  const inicio = Date.now();
  for (let f = 0; f < total; f++) {
    await pagina.evaluate((t) => window.desenharQuadro(t), f / FPS);
    const buf = await pagina.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 30 === 0) console.log(`${cena}: quadro ${f}/${total} (${Math.round((Date.now() - inicio) / 1000)} s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log('pronto', saida);
}
if (erros.length) console.log('ERROS DA PÁGINA', erros.slice(0, 4));
await navegador.close();
servidor.close();
