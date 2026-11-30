/** Comportamento do site: passo a passo para criar o site, cubo do topo e o jogo do samurai que libera sites. */
import { linkWhatsApp } from './config.js';
import { iniciarPasso } from './passo.js';
import { iniciarSites } from './sites.js';

const $ = (s, r = document) => r.querySelector(s);

/* ---------- links de WhatsApp (só o do rodapé) ---------- */
function whatsapp() {
  document.querySelectorAll('[data-zap]').forEach((a) => {
    const url = linkWhatsApp(a.dataset.zap);
    if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  });
}

/* ---------- partes pesadas só quando chegam perto da tela ---------- */
function quandoPerto(el, fn, margem = '300px') {
  const io = new IntersectionObserver((ents) => { if (ents.some((x) => x.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margem });
  io.observe(el);
}

function cubo() {
  const caixa = $('#vitrine');
  quandoPerto(caixa, async () => {
    try { const { iniciarHero } = await import('./hero.js'); await iniciarHero(caixa, $('#cubo-letras'), $('#hud-cubo')); }
    catch { caixa.classList.add('sem-webgl'); }
  }, '100px');
}

/* ---------- passo a passo ---------- */
const passo = iniciarPasso($('#passo'));

/** Leva a pessoa até o passo a passo e põe o foco na pergunta. */
function irParaCriar() {
  const alvo = $('#criar');
  alvo.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  setTimeout(() => passo.foco(), 450);
}
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-criar]');
  if (!a) return;
  ev.preventDefault();
  irParaCriar();
});

/* ---------- jogo do samurai: cada fase libera um site ---------- */
const sites = iniciarSites({
  galeria: $('#galeria'), contador: $('#gal-n'), total: $('#gal-total'), mensagem: $('#gal-msg'), modal: $('#modal'),
  aoQuero: (site) => { passo.preencher({ ramo: site.ramo }); irParaCriar(); },
});

function jogo() {
  const raiz = $('#vcp-arcade');
  quandoPerto(raiz, async () => {
    try {
      const { criarArcade, JOGOS } = await import('./arcade/arcade.js');
      window.__arcade = await criarArcade(raiz, {
        jogos: [JOGOS.find((j) => j.id === 'samurai')],
        intro: { rotulo: 'Samurai 3D', titulo: 'Você é o samurai', texto: 'Corte os bugs com a katana e, de longe, pegue pedras do chão e arremesse. Vença a fase e desbloqueie um site de verdade.', botao: 'Jogar' },
        faseInicial: () => sites.faseInicial(),
        aoFase: (n, continuar) => sites.aoFase(n, continuar),
        botaoFim: { rotulo: 'Criar o meu site', acao: irParaCriar },
        hashDesafio: '#jogo',
      });
    } catch (e) {
      raiz.innerHTML = '<p class="arc-carregando mono">Este aparelho não conseguiu abrir o jogo (WebGL indisponível). Tente em outro navegador.</p>';
      console.error(e);
    }
  });
}

$('#ano').textContent = String(new Date().getFullYear());
whatsapp();
cubo();
jogo();
