/** Gera o pacote do jogo: npm run build (nesta pasta). */
import { build } from 'esbuild';
import path from 'node:path';

const aqui = path.dirname(new URL(import.meta.url).pathname);
const saida = path.join(aqui, '../../assets/js/arcade/jogos/cacabugs.bundle.js');
const r = await build({
  entryPoints: [path.join(aqui, 'cacabugs.ts')], bundle: true, minify: true, format: 'esm', target: 'es2020', platform: 'browser',
  outfile: saida, legalComments: 'none', logLevel: 'error',
});
console.log('ok', saida, r.errors.length ? 'com erros' : '');
