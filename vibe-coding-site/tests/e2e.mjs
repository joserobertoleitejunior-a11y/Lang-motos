/**
 * Testes de ponta a ponta (Playwright): npm test
 * Sobe um servidor local, abre o site no computador e no celular e confere o caminho principal:
 * página simples sem rolagem lateral, passo a passo que gera a mensagem do WhatsApp (robô e reunião),
 * jogo do samurai que libera um site a cada fase, e o arcade completo.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };

const servidor = http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (u.endsWith('/')) u += 'index.html';
  const f = path.join(raiz, u);
  if (!f.startsWith(raiz) || !fs.existsSync(f)) { s.writeHead(404); s.end('404'); return; }
  s.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
}).listen(0);
const base = `http://127.0.0.1:${servidor.address().port}`;
const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let falhas = 0;

async function teste(nome, fn) {
  try { await fn(); console.log(`  ok  ${nome}`); }
  catch (e) { falhas++; console.log(`  FALHOU  ${nome}\n        ${String(e.message || e).split('\n')[0]}`); }
}

const navegador = await chromium.launch({ args });
async function pagina(celular = false, ctxExistente = null) {
  const ctx = ctxExistente || await navegador.newContext(celular ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  return { p, erros, ctx };
}

/** Elementos que passam da largura da tela (o body esconde a rolagem lateral, então olhamos um por um). */
const estouros = () => [...document.querySelectorAll('main *, header *, footer *')]
  .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > window.innerWidth + 1 && !el.closest('canvas'); })
  .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`)
  .slice(0, 5);

/** Responde o passo a passo até a escolha de como fechar e escolhe o caminho. */
async function ateContato(p, caminho) {
  await p.fill('#p-negocio', 'Pizzaria do Zé');
  await p.locator('.passo-form button[type=submit]').click();
  await p.locator('.escolha', { hasText: 'Alimentação' }).click();
  await p.locator('legend', { hasText: 'O que o seu site precisa fazer?' }).waitFor();
  await p.locator('.escolha', { hasText: 'Receber pedidos' }).click();
  await p.locator('.escolha', { hasText: 'Google' }).click();
  await p.locator('.passo-form button[type=submit]').click();
  await p.locator('.escolha', { hasText: 'só o logo' }).click();
  await p.locator('legend', { hasText: 'Como você prefere fechar' }).waitFor();
  await p.locator('.escolha', { hasText: caminho }).click();
  await p.locator('legend', { hasText: 'Para quem a gente responde' }).waitFor();
}

console.log('Site Vibe Coding Process');

for (const celular of [false, true]) {
  const nomeTela = celular ? 'celular' : 'computador';
  await teste(`página inicial no ${nomeTela}: simples, sem rolagem lateral e sem erros`, async () => {
    const { p, erros, ctx } = await pagina(celular);
    await p.goto(base + '/');
    await p.waitForTimeout(1200);
    const [sw, iw] = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.ok(sw <= iw, `rolagem lateral: ${sw} > ${iw}`);
    assert.deepEqual(await p.evaluate(estouros), []);
    assert.ok((await p.locator('main section').count()) <= 2, 'o início tem só o topo e o passo a passo');
    const botoes = await p.locator('main a.bt-ouro, header a.bt-ouro').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    assert.ok(botoes.length >= 2, 'faltam os botões de criar o site');
    assert.equal(await p.locator('canvas').count(), 0, 'o início não carrega jogo nem animação pesada');
    assert.ok(await p.locator('#passo .passo-card').isVisible(), 'o passo a passo já aparece');
    for (const h of botoes) assert.equal(h, '#criar', 'todo botão principal leva ao passo a passo');
    assert.deepEqual(erros, []);
    await ctx.close();
  });
}

await teste('passo a passo (pelo WhatsApp): perguntas, validação e mensagem pronta', async () => {
  const { p, ctx } = await pagina();
  await p.goto(base + '/');
  await p.evaluate(() => { window.__abertos = []; window.open = (u) => { window.__abertos.push(u); return {}; }; });
  // validação do primeiro passo
  await p.locator('.passo-form button[type=submit]').click();
  assert.match(await p.locator('.erro').textContent(), /nome do seu negócio/i);
  await ateContato(p, 'Pelo WhatsApp');
  // voltar mantém o que foi respondido
  await p.locator('[data-voltar]').click();
  await p.locator('legend', { hasText: 'Como você prefere fechar' }).waitFor();
  assert.ok(await p.locator('input[name=caminho][value=robo]').isChecked());
  await p.locator('.passo-form button[type=submit]').click();
  // contato: nome e telefone válidos
  await p.fill('#p-nome', 'Zé');
  await p.fill('#p-whats', '123');
  await p.locator('.passo-form button[type=submit]').click();
  assert.match(await p.locator('.erro').textContent(), /WhatsApp/i);
  await p.fill('#p-whats', '15 99999-1234');
  await p.locator('.passo-form button[type=submit]').click();
  const [url] = await p.evaluate(() => window.__abertos);
  assert.ok(url?.startsWith('https://wa.me/5515996688070?text='), 'link do WhatsApp');
  const texto = decodeURIComponent(url.split('text=')[1]);
  for (const trecho of ['*Negócio:* Pizzaria do Zé', '*Cidade:* Itapetininga - SP', '*Ramo:* Alimentação e delivery', '*O site precisa:* Aparecer no Google e no Maps, Receber pedidos', '*Logo e fotos:* Tenho só o logo', '*Como fechar:* Robô (mais em conta)', '*Nome:* Zé', '*WhatsApp:* (15) 99999-1234']) assert.ok(texto.includes(trecho), `faltou: ${trecho}`);
  assert.ok(!texto.includes('*Reunião:*'), 'sem reunião neste caminho');
  assert.match(await p.locator('.passo-card.fim').textContent(), /Abrimos o WhatsApp/);
  assert.equal(await p.evaluate(() => localStorage.getItem('vcp-passo')), null, 'o passo a passo não guarda nada depois do envio');
  await ctx.close();
});

await teste('passo a passo (reunião presencial): pergunta quando e onde', async () => {
  const { p, ctx } = await pagina();
  await p.goto(base + '/');
  await p.evaluate(() => { window.__abertos = []; window.open = (u) => { window.__abertos.push(u); return {}; }; });
  await ateContato(p, 'Reunião presencial');
  assert.match(await p.locator('.passo-form button[type=submit]').textContent(), /Marcar reunião/i);
  await p.fill('#p-nome', 'Ana');
  await p.fill('#p-whats', '(15) 3272-1234');
  await p.locator('.passo-form button[type=submit]').click();
  assert.match(await p.locator('.erro').textContent(), /quando/i);
  await p.locator('.opcao', { hasText: 'Esta semana' }).click();
  await p.locator('.passo-form button[type=submit]').click();
  assert.match(await p.locator('.erro').textContent(), /onde/i);
  await p.locator('.opcao', { hasText: 'No meu negócio' }).click();
  await p.locator('.passo-form button[type=submit]').click();
  const [url] = await p.evaluate(() => window.__abertos);
  const texto = decodeURIComponent(url.split('text=')[1]);
  assert.ok(texto.includes('*Como fechar:* Reunião presencial'));
  assert.ok(texto.includes('*Reunião:* Esta semana, no meu negócio'));
  assert.ok(texto.includes('*WhatsApp:* (15) 3272-1234'));
  await ctx.close();
});

/** Liga o robô só dentro da página de teste (no site de verdade isso fica em assets/js/config.js). */
async function ligarRobo(p) {
  await p.evaluate(async () => {
    const m = await import('/assets/js/config.js');
    m.OFERTA.roboAtivo = true;
    m.OFERTA.leadUrl = `${location.origin}/lead`;
    window.__abertos = [];
    window.open = (u) => { window.__abertos.push(u); return {}; };
  });
}

await teste('com o robô ligado: a caixa de consentimento manda os dados ao robô e confirma', async () => {
  const { p, ctx } = await pagina();
  const envios = [];
  await p.route(`${base}/lead`, async (r) => { envios.push(JSON.parse(r.request().postData())); await r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await p.goto(base + '/');
  await ligarRobo(p);
  await ateContato(p, 'robô monta');
  assert.match(await p.locator('.passo-nota').textContent(), /Marcando a caixinha/);
  assert.equal(await p.locator('.isca').evaluate((el) => el.getBoundingClientRect().right < 0), true, 'o campo-isca fica fora da tela');
  await p.fill('#p-nome', 'Zé');
  await p.fill('#p-whats', '15 99999-1234');
  await p.locator('.consentimento').click();
  assert.equal(await p.locator('.consentimento input').isChecked(), true);
  await p.locator('.passo-form button[type=submit]').click();
  await p.locator('.passo-card.fim').waitFor();
  assert.match(await p.locator('.passo-card.fim').textContent(), /Já estamos te chamando no WhatsApp/);
  assert.equal(envios.length, 1);
  assert.deepEqual(envios[0].dados, { negocio: 'Pizzaria do Zé', cidade: 'Itapetininga - SP', ramo: 'alimentacao', recursos: ['google', 'pedidos'], material: 'logo', nome: 'Zé', telefone: '15999991234', caminho: 'robo' });
  assert.equal(envios[0].consentimento, true);
  assert.match(envios[0].consentimentoTexto, /Aceito receber uma mensagem/);
  assert.equal(envios[0].website, '');
  assert.deepEqual(await p.evaluate(() => window.__abertos), [], 'não abriu o WhatsApp: o robô chamou a pessoa');
  assert.equal(await p.evaluate(() => localStorage.getItem('vcp-passo')), null);
  await ctx.close();
});

await teste('com o robô ligado, mas o robô fora do ar: cai no WhatsApp de sempre, sem perder o pedido', async () => {
  const { p, ctx } = await pagina();
  await p.route(`${base}/lead`, (r) => r.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false}' }));
  await p.goto(base + '/');
  await ligarRobo(p);
  await ateContato(p, 'robô monta');
  await p.fill('#p-nome', 'Zé');
  await p.fill('#p-whats', '15 99999-1234');
  await p.locator('.consentimento').click();
  assert.equal(await p.locator('.consentimento input').isChecked(), true);
  await p.locator('.passo-form button[type=submit]').click();
  await p.locator('.passo-card.fim').waitFor();
  const [url] = await p.evaluate(() => window.__abertos);
  assert.ok(url?.startsWith('https://wa.me/5515996688070?text='));
  assert.match(await p.locator('.passo-card.fim').textContent(), /Abrimos o WhatsApp/);
  await ctx.close();
});

await teste('com o robô ligado, sem marcar a caixinha: nada é enviado ao robô', async () => {
  const { p, ctx } = await pagina();
  let chamadas = 0;
  await p.route(`${base}/lead`, async (r) => { chamadas++; await r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await p.goto(base + '/');
  await ligarRobo(p);
  await ateContato(p, 'robô monta');
  assert.equal(await p.locator('.consentimento input').isChecked(), false, 'a caixinha começa desmarcada');
  await p.fill('#p-nome', 'Zé');
  await p.fill('#p-whats', '15 99999-1234');
  await p.locator('.passo-form button[type=submit]').click();
  await p.locator('.passo-card.fim').waitFor();
  assert.equal(chamadas, 0);
  assert.ok((await p.evaluate(() => window.__abertos))[0]?.startsWith('https://wa.me/'));
  await ctx.close();
});

await teste('passo a passo no celular: cabe na tela do começo ao fim', async () => {
  const { p, ctx } = await pagina(true);
  await p.goto(base + '/');
  await p.evaluate(() => { window.__abertos = []; window.open = (u) => { window.__abertos.push(u); return {}; }; });
  await ateContato(p, 'Reunião presencial');
  assert.deepEqual(await p.evaluate(estouros), [], 'passo final passa da tela');
  await p.locator('[data-voltar]').click();
  assert.deepEqual(await p.evaluate(estouros), [], 'passo dos caminhos passa da tela');
  await ctx.close();
});

await teste('jogo do samurai: cada fase vencida libera um site, e o progresso fica salvo', async () => {
  const { p, erros, ctx } = await pagina();
  await p.goto(base + '/samurai.html');
  await p.waitForFunction(() => window.__arcade, null, { timeout: 30000 });
  assert.equal(await p.locator('.medalhao.aberto').count(), 0, 'começa tudo trancado');
  await p.locator('[data-acao="jogar"]').click();
  await p.waitForFunction(() => window.__samurai && window.__samurai.estado().onda >= 1, null, { timeout: 90000 });
  await p.evaluate(() => window.__samurai.limpar()); // vence a fase 1
  await p.waitForSelector('#modal:not([hidden]) .modal-caixa', { timeout: 20000 });
  assert.match(await p.locator('#modal .rotulo').textContent(), /Fase 1 completa/);
  assert.match(await p.locator('#modal h3').textContent(), /Pizza em Dobro/);
  assert.equal(await p.evaluate(() => window.__arcade.estado), 'fase', 'o jogo para enquanto o site aparece');
  assert.equal(await p.locator('#gal-n').textContent(), '1');
  assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem('vcp-sites'))), ['pizza-em-dobro']);
  await p.locator('#modal [data-fechar]', { hasText: 'Continuar' }).click();
  assert.equal(await p.locator('#modal').isHidden(), true);
  assert.equal(await p.evaluate(() => window.__arcade.estado), 'jogando', 'o jogo continua');
  await p.locator('.medalhao.aberto').click(); // reabrir pela galeria
  await p.waitForSelector('#modal:not([hidden])');
  assert.doesNotMatch(await p.locator('#modal .rotulo').textContent(), /completa/);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('#modal').isHidden(), true);
  // trancado: avisa qual fase vencer
  await p.locator('.medalhao:not(.aberto)').first().click();
  assert.match(await p.locator('#gal-msg').textContent(), /fase 2/i);
  assert.deepEqual(erros, []);
  // volta outro dia: o jogo retoma da fase 2
  await p.reload();
  await p.waitForFunction(() => window.__arcade, null, { timeout: 30000 });
  assert.equal(await p.locator('#gal-n').textContent(), '1');
  await p.locator('[data-acao="jogar"]').click();
  await p.waitForFunction(() => window.__samurai && window.__samurai.estado().onda >= 1, null, { timeout: 90000 });
  assert.equal(await p.evaluate(() => window.__samurai.estado().onda), 2, 'retoma da fase 2');
  await ctx.close();
});

await teste('“Quero um site assim” (página do samurai) leva ao passo a passo com o ramo já escolhido', async () => {
  const { p, ctx } = await pagina();
  await p.goto(base + '/samurai.html');
  await p.waitForFunction(() => window.__arcade, null, { timeout: 30000 });
  await p.locator('[data-acao="jogar"]').click();
  await p.waitForFunction(() => window.__samurai && window.__samurai.estado().onda >= 1, null, { timeout: 90000 });
  await p.evaluate(() => window.__samurai.limpar());
  await p.waitForSelector('#modal:not([hidden]) .modal-caixa', { timeout: 20000 });
  await p.locator('#modal [data-quero]').click();
  await p.waitForURL(/\?ramo=alimentacao#criar$/);
  await p.locator('#p-negocio').waitFor();
  await p.fill('#p-negocio', 'Pizzaria do Zé');
  await p.locator('.passo-form button[type=submit]').click();
  await p.locator('legend', { hasText: 'O que o seu negócio faz?' }).waitFor();
  assert.ok(await p.locator('input[name=ramo][value=alimentacao]').isChecked(), 'ramo da Pizza em Dobro já vem marcado');
  await ctx.close();
});

await teste('arcade completo: abre todos os jogos sem erro', async () => {
  const { p, erros, ctx } = await pagina();
  await p.goto(base + '/jogos.html');
  await p.waitForFunction(() => window.__arcade, null, { timeout: 20000 });
  const n = await p.evaluate(() => window.__arcade.jogos.length);
  assert.ok(n >= 8);
  for (let i = 0; i < n; i++) {
    await p.evaluate((i) => window.__arcade.iniciar(i), i);
    await p.keyboard.press('Space');
    await p.waitForTimeout(600);
    const estado = await p.evaluate(() => window.__arcade.estado);
    assert.ok(['jogando', 'fim'].includes(estado), `jogo ${i}: ${estado}`);
  }
  assert.deepEqual(erros, []);
  await ctx.close();
});

await teste('Samurai 3D: carrega, corta com a katana e os bugs aparecem', async () => {
  const { p, erros, ctx } = await pagina();
  await p.goto(base + '/jogos.html#samurai');
  await p.waitForFunction(() => window.__arcade && window.__arcade.estado === 'jogando', null, { timeout: 90000 });
  await p.keyboard.down('Space');
  await p.waitForTimeout(2500);
  await p.keyboard.up('Space');
  const est = await p.evaluate(() => window.__samurai.estado());
  assert.ok(est.onda >= 1 && est.hp > 0 && est.golpes >= 1 && est.nochao >= 1, JSON.stringify(est));
  assert.deepEqual(erros, []);
  await ctx.close();
});

await navegador.close();
servidor.close();
console.log(falhas ? `\n${falhas} teste(s) falharam` : '\nTodos os testes passaram');
process.exit(falhas ? 1 : 0);
