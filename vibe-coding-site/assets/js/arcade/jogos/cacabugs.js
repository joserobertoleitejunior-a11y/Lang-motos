/**
 * Caça-bugs 3D: jogo de tiro visto de cima (Three.js), carregado só quando alguém escolhe jogar.
 * O código do jogo fica em ferramentas/cacabugs/cacabugs.ts e é empacotado em cacabugs.bundle.js.
 */
export default {
  id: 'cacabugs', nome: 'Caça-bugs 3D', cor: '#ff5a3c', w: 192, h: 120,
  desc: 'Tiro visto de cima: defenda a caixa dourada de ondas de bugs.',
  dica: 'WASD move · mouse mira e atira · Espaço atira · X impulso', dicaToque: 'Direção move · A atira (mira sozinha) · B impulso',
  pad: ['esq', 'cima', 'baixo', 'dir', 'acao2', 'acao'],
  async carregar() {
    const modulo = await import('./cacabugs.bundle.js');
    return modulo.default;
  },
};
