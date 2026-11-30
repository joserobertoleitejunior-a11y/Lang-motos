/** Página do jogo: cada fase vencida do samurai libera um site feito pela Vibe Coding Process. */
import { iniciarSites } from './sites.js';

const $ = (s, r = document) => r.querySelector(s);
const criar = (ramo) => { location.href = ramo ? `./?ramo=${encodeURIComponent(ramo)}#criar` : './#criar'; };

const sites = iniciarSites({
  galeria: $('#galeria'), contador: $('#gal-n'), total: $('#gal-total'), mensagem: $('#gal-msg'), modal: $('#modal'),
  aoQuero: (site) => criar(site.ramo),
});

try {
  const { criarArcade, JOGOS } = await import('./arcade/arcade.js');
  window.__arcade = await criarArcade($('#vcp-arcade'), {
    jogos: [JOGOS.find((j) => j.id === 'samurai')],
    intro: { rotulo: 'Samurai 3D', titulo: 'Você é o samurai', texto: 'Corte os bugs com a katana e, de longe, pegue pedras do chão e arremesse. Vença a fase e desbloqueie um site de verdade.', botao: 'Jogar' },
    faseInicial: () => sites.faseInicial(),
    aoFase: (n, continuar) => sites.aoFase(n, continuar),
    botaoFim: { rotulo: 'Criar o meu site', acao: () => criar() },
    hashDesafio: '#jogo',
  });
} catch (e) {
  $('#vcp-arcade').innerHTML = '<p class="arc-carregando mono">Este aparelho não conseguiu abrir o jogo (WebGL indisponível). Tente em outro navegador.</p>';
  console.error(e);
}
