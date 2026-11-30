# Vibe Coding Process — site

Site da **Vibe Coding Process**: soluções com IA para o comércio local, feito em Itapetininga-SP por Jose Roberto.

- `index.html`: página única e simples. Topo com um botão, o cubo de letras, o **passo a passo para criar um site** e o **jogo do samurai**, que libera um site a cada fase vencida
- `jogos.html`: VCP Arcade completo em tela cheia. Abra direto um jogo com `jogos.html#samurai`, `#blocos`, `#cobrinha`, `#voo`, `#invasores`, `#pong`, `#quebra-blocos` ou `#areia`

O site é estático: HTML, CSS e JavaScript puros, sem etapa de build.

## Como o site funciona

1. **Tudo leva a um lugar só:** todo botão de destaque aponta para o passo a passo (`#criar`).
2. **Passo a passo** (`assets/js/passo.js`): 6 perguntas, uma por tela. No fim a pessoa escolhe como fechar, pelo WhatsApp (mais em conta) ou em reunião presencial, e o WhatsApp abre com as respostas prontas.
3. **Jogo** (`ferramentas/samurai`): cada fase vencida libera um site (`assets/js/projetos.js`). A galeria de medalhões (`assets/js/sites.js`) guarda o progresso só no aparelho da pessoa.

## Onde mudar as coisas

| O que | Arquivo |
|---|---|
| WhatsApp, Instagram e cidade | `assets/js/config.js` |
| Preço mostrado nos dois caminhos e a chave `roboAtivo` (ligue só quando o robô do WhatsApp estiver respondendo) | `OFERTA`, em `assets/js/config.js` |
| Perguntas do passo a passo, opções de ramo e texto da mensagem | `assets/js/passo.js` |
| Sites que o jogo libera (nome, texto, link, imagem, fase) | `assets/js/projetos.js` + imagem em `assets/img/portfolio/<id>.jpg` (960×600). Exemplos sem nome de cliente: `ferramentas/cartao.html` |
| Textos e títulos da página | `index.html` |
| Cores e fontes | começo de `assets/css/site.css` (`:root`) |
| Outros jogos do arcade | `assets/js/arcade/jogos/*.js` (um arquivo por jogo) |
| Motor que transforma desenho em letras | `assets/js/letras.js` |
| Imagem de compartilhamento (WhatsApp/Instagram) | abra `ferramentas/og.html` e tire o print em 1200×630 |

Para tirar um site do jogo enquanto o cliente não autoriza, use `mostrar: false` em `assets/js/projetos.js`.

## Rodar no computador

```bash
npm run dev      # abre em http://localhost:8080
npm test         # testes de ponta a ponta (Playwright)
npm run lint     # Biome
```

## Colocar no ar

**GitHub Pages:** no GitHub, abra o repositório → Settings → Pages → *Build and deployment* → Source: **Deploy from a branch** → Branch: **main** e pasta **/ (root)** → Save. Em 1 a 2 minutos o site fica em `https://joserobertoleitejunior-a11y.github.io/vibe-coding-process/`.

**Netlify (recomendado para manter o endereço antigo):** os selos “Desenvolvido por Vibe Coding Process” dos sistemas dos clientes apontam para `vibecodingprocess.netlify.app`. No painel da Netlify, abra esse site → Site configuration → Build & deploy → *Link repository* → escolha este repositório (branch `main`, sem comando de build, pasta de publicação `.`). Depois troque o endereço nas tags `canonical`/`og:url` de `index.html` e `jogos.html`, em `robots.txt` e em `sitemap.xml`.

## Atualizar o jogo Samurai 3D

O código do jogo (Three.js) fica em `ferramentas/samurai/`: `samurai.ts` (regras e controles), `modelos.ts` (o samurai, a katana e as peças de armadura) e `cenario.ts` (besouros, jardim, torii, lanternas). Tudo é feito de curvas, sem caixas. Para gerar de novo o pacote que o site carrega:

```bash
cd ferramentas/samurai
npm install      # esbuild, three e typescript
npm run build    # escreve assets/js/arcade/jogos/samurai.bundle.js
npm run vitrine  # monta ferramentas/samurai/vitrine.html, para ver o modelo de todos os lados
```

Imagens e vídeos da marca: `ferramentas/gerar-marca.mjs` (imagens) e `ferramentas/video/` (vídeos).

Padrões técnicos da agência: `PADROES-AGENCIA.md`. Plano e próximos passos: `PLANO.md`.
