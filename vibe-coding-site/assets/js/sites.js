/**
 * Sites desbloqueados pelo jogo: galeria de medalhões e janela com o site.
 * Cada fase vencida no Samurai libera o próximo site; o progresso fica guardado só neste aparelho.
 */
import { SITES } from './projetos.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CHAVE = 'vcp-sites';

function lerIds() {
  try { const v = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}
function gravarIds(ids) { try { localStorage.setItem(CHAVE, JSON.stringify(ids)); } catch { /* sem armazenamento */ } }

const FOTO = (s) => `assets/img/portfolio/${esc(s.imagem)}.jpg`;
const TRAVA = '<svg class="trava" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';

/**
 * @param {{galeria: HTMLElement, contador: HTMLElement, total: HTMLElement, mensagem: HTMLElement, modal: HTMLElement, aoQuero: (site: object) => void}} el
 */
export function iniciarSites({ galeria, contador, total, mensagem, modal, aoQuero }) {
  const abertos = new Set(lerIds().filter((id) => SITES.some((s) => s.id === id)));

  function desenharGaleria(novoId) {
    galeria.innerHTML = SITES.map((s, i) => {
      const aberto = abertos.has(s.id);
      const rotulo = aberto ? `Fase ${i + 1}: ${s.nome}, desbloqueado. Abrir.` : `Fase ${i + 1}: bloqueado. Vença a fase ${i + 1} para desbloquear.`;
      return `<li><button type="button" class="medalhao${aberto ? ' aberto' : ''}${s.id === novoId ? ' novo' : ''}" data-id="${esc(s.id)}" aria-label="${esc(rotulo)}">
        <span class="disco">${aberto ? `<img src="${FOTO(s)}" alt="" width="96" height="96" loading="lazy">` : TRAVA}</span>
        <span class="leg">${aberto ? esc(s.nome) : `Fase ${i + 1}`}</span></button></li>`;
    }).join('');
    contador.textContent = String(abertos.size);
    total.textContent = String(SITES.length);
  }

  /* ---------- janela do site ---------- */
  let anterior = null;
  let aoFechar = null;
  let preso = null;
  function fechar() {
    if (modal.hidden) return;
    modal.hidden = true; modal.innerHTML = '';
    document.body.classList.remove('com-modal');
    document.removeEventListener('keydown', preso);
    anterior?.focus?.({ preventScroll: true });
    const f = aoFechar; aoFechar = null;
    f?.();
  }
  function abrir(site, { fase, novo = false, completa = false, continuar = null }) {
    anterior = document.activeElement; aoFechar = continuar;
    const ultimo = fase === SITES.length;
    modal.innerHTML = `<div class="modal-fundo" data-fechar></div>
      <div class="modal-caixa" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">
        <button type="button" class="modal-x" data-fechar aria-label="Fechar">✕</button>
        <p class="rotulo">${completa ? (novo ? `Fase ${fase} completa · site desbloqueado` : `Fase ${fase} completa`) : `Fase ${fase}`}</p>
        <figure class="modal-foto"><img src="${FOTO(site)}" alt="${site.url ? `Página inicial do projeto ${esc(site.nome)}` : `Ilustração do exemplo: ${esc(site.nome)}`}" width="960" height="600"></figure>
        <h3 id="modal-titulo">${esc(site.nome)}</h3>
        <p class="modal-resumo">${esc(site.resumo)}</p>
        <div class="modal-acoes">
          ${site.url ? `<a class="bt bt-ouro" href="${esc(site.url)}" target="_blank" rel="noopener noreferrer">Abrir o site ↗</a>` : ''}
          <button type="button" class="bt ${site.url ? 'bt-linha' : 'bt-ouro'}" data-quero>Quero um site assim</button>
          ${completa ? `<button type="button" class="bt bt-texto" data-fechar>${ultimo ? 'Fechar' : 'Continuar jogando'}</button>` : ''}
        </div>
      </div>`;
    modal.hidden = false;
    document.body.classList.add('com-modal');
    const focaveis = () => [...modal.querySelectorAll('a[href], button')];
    focaveis().find((b) => b.classList.contains('bt'))?.focus?.({ preventScroll: true });
    preso = (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); fechar(); return; }
      if (ev.key !== 'Tab') return;
      const l = focaveis();
      const i = l.indexOf(document.activeElement);
      if (ev.shiftKey && i <= 0) { ev.preventDefault(); l[l.length - 1].focus(); } else if (!ev.shiftKey && i === l.length - 1) { ev.preventDefault(); l[0].focus(); }
    };
    document.addEventListener('keydown', preso);
    modal.onclick = (ev) => {
      if (ev.target.closest('[data-fechar]')) fechar();
      else if (ev.target.closest('[data-quero]')) { fechar(); aoQuero?.(site); }
    };
  }

  galeria.addEventListener('click', (ev) => {
    const b = ev.target.closest('.medalhao');
    if (!b) return;
    const i = SITES.findIndex((s) => s.id === b.dataset.id);
    if (abertos.has(b.dataset.id)) { mensagem.textContent = ''; abrir(SITES[i], { fase: i + 1 }); }
    else mensagem.textContent = `Vença a fase ${i + 1} no jogo para desbloquear este site.`;
  });

  desenharGaleria();
  return {
    /** Primeira fase que ainda não liberou o site (o jogo retoma dali). Com tudo liberado, recomeça da fase 1. */
    faseInicial() { const i = SITES.findIndex((s) => !abertos.has(s.id)); return i < 0 ? 1 : i + 1; },
    /** O jogo avisa que a fase `n` terminou: libera o site e mostra a janela. `continuar` solta o jogo de novo. */
    aoFase(n, continuar) {
      const site = SITES[n - 1];
      if (!site) { continuar(); return; }
      const novo = !abertos.has(site.id);
      if (novo) { abertos.add(site.id); gravarIds([...abertos]); mensagem.textContent = ''; desenharGaleria(site.id); }
      abrir(site, { fase: n, novo, completa: true, continuar });
    },
    get liberados() { return abertos.size; },
  };
}
