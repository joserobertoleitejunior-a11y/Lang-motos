/** Gera os pacotes: `npm run build` (jogo) ou `npm run vitrine` (página de revisão do modelo). */
import { build } from 'esbuild';
import path from 'node:path';

const aqui = path.dirname(new URL(import.meta.url).pathname);
const alvo = process.argv[2] || 'jogo';
const config = alvo === 'vitrine'
  ? { entry: 'vitrine.ts', saida: path.join(aqui, 'vitrine.bundle.js') }
  : { entry: 'samurai.ts', saida: path.join(aqui, '../../assets/js/arcade/jogos/samurai.bundle.js') };
const r = await build({
  entryPoints: [path.join(aqui, config.entry)], bundle: true, minify: alvo !== 'vitrine', format: 'esm', target: 'es2020', platform: 'browser',
  outfile: config.saida, legalComments: 'none', logLevel: 'error',
});
console.log('ok', config.saida, r.errors.length ? 'com erros' : '');
