/**
 * Samurai: jogo 3D visto de cima, com o personagem na tela.
 * Você é um samurai que protege a lanterna sagrada de ondas de bugs (besouros). A arma é a katana:
 * corte para a frente (A / Espaço / clique) e, de longe, pegue pedras do chão e arremesse (B / X).
 * O arcade desenha esta cena 3D e o motor de letras transforma tudo em caracteres.
 *
 * Controles: WASD/setas movem · Espaço ou clique corta (mira sozinho) · X arremessa pedra · o mouse mira.
 * No celular: botões de direção, A corta, B arremessa a pedra no bug mais perto.
 */
import * as THREE from 'three';
import { criarSamurai, poseNeutra, poseGuarda, poseCorte, poseCorteVertical, mezclarEspada, unir, elipsoide, anelTorus, membro, criarRng, type PoseEspada } from './modelos';
import { geometriaBesouro, geometriaSakura, geometriaBambu, geometriaTorii, geometriaToro, geometriaRocha, geometriaPedra, geometriaPetala, geometriaLirio, geometriaKoi, criarRastro } from './cenario';

type Api = {
  w: number; h: number;
  segurando(n: string): boolean; apertou(n: string): boolean;
  ponteiro: { x: number; y: number; baixo: boolean; apertou: boolean; dentro: boolean; mexeu: boolean };
  tempo: number; fps?: number; demo?: boolean; semente?: number;
  /** Aproxima a câmera (1 = normal). Só os vídeos usam, para o personagem e os bugs ficarem maiores. */
  zoom?: number;
  /** Fase em que o jogo começa (o site guarda o progresso). */
  faseInicial?: number;
  /** Avisa a página que uma fase terminou; a página pode parar o jogo para mostrar o site desbloqueado. */
  fase?(n: number): void;
  pontuar(n: number): void; vidas(n: number): void; som(t: string): void; aviso(t?: string): void; fim(t?: string): void;
};

type Inimigo = { tipo: 0 | 1 | 2 | 3; x: number; z: number; hp: number; r: number; vel: number; ang: number; fase: number; flash: number; empurrao: number; spawn: number; mordida: number; atordoado: number; carga: number; descanso: number };
type Pedra = { x: number; y: number; z: number; vx: number; vy: number; vz: number; estado: 'chao' | 'voo' | 'nasce' | 'pega'; malha: THREE.Mesh; giro: number; quicou: boolean; idade: number };
type Particula = { x: number; y: number; z: number; vx: number; vy: number; vz: number; vida: number; total: number; cor: THREE.Color; tam: number };
type Obstaculo = { x: number; z: number; r: number };

const ESCALA = 3; // o arcade desenha a tela do jogo em w*3 x h*3
const RAIO_ARENA = 30;
const LAGO = { x: -14, z: 10, r: 5.4 };
const COR_FUNDO = 0x070a14;
const ESC_J = 1.7; // tamanho do samurai no mundo
const MAX_PEDRAS = 3;

const facil = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const limitar = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const difAng = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export default {
  id: 'samurai', nome: 'Samurai', cor: '#ff3b3b', w: 192, h: 120,
  desc: 'Samurai visto de cima: corte os bugs com a katana e arremesse pedras de longe.',
  dica: 'WASD move · Espaço ou clique corta · X arremessa pedra · mouse mira', dicaToque: 'Direção move · A corta · B arremessa pedra',
  pad: ['esq', 'cima', 'baixo', 'dir', 'acao2', 'acao'],
  tamanho(retrato: boolean) { return retrato ? { w: 120, h: 150 } : { w: 192, h: 120 }; },
  criar(api: Api) {
    const rnd = criarRng(api.semente);
    const W = api.w;
    const H = api.h;
    const retrato = H > W;

    /* ---------- renderizador, cena, câmera, luzes ---------- */
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    let escalaRender = 1;
    const dimensionar = () => renderer.setSize(Math.round(W * ESCALA * escalaRender), Math.round(H * ESCALA * escalaRender), false);
    renderer.setPixelRatio(1);
    dimensionar();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COR_FUNDO);
    scene.fog = new THREE.FogExp2(COR_FUNDO, 0.022);
    const cam = new THREE.PerspectiveCamera(retrato ? 50 : 40, W / H, 0.5, 220);
    const zoom = Math.max(0.5, api.zoom ?? 1);
    const altura = (retrato ? 11.8 : 10.5) / zoom;
    const recuo = (retrato ? 7.2 : 7.5) / zoom;
    scene.add(new THREE.HemisphereLight(0xd6e0ff, 0x35314a, 1.0));
    const sol = new THREE.DirectionalLight(0xffe4b8, 2.1);
    sol.position.set(-9, 20, 8);
    scene.add(sol);
    const contra = new THREE.DirectionalLight(0x86a8ff, 0.7);
    contra.position.set(8, 9, -12);
    scene.add(contra);
    const luzLanterna = new THREE.PointLight(0xffd36a, 3.2, 20, 1.6);
    luzLanterna.position.set(0, 1.9, 0);
    scene.add(luzLanterna);

    const matV = new THREE.MeshLambertMaterial({ vertexColors: true });
    const matBug = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x555555, emissive: 0x241a14 });
    const matPedra = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 25, specular: 0x333333, emissive: 0x25262c });
    const obstaculos: Obstaculo[] = [];
    const dummy = new THREE.Object3D();
    const naAgua = (x: number, z: number) => Math.hypot(x - LAGO.x, z - LAGO.z) < LAGO.r;

    /* ---------- chão: cascalho com ondas de ancinho (jardim de pedras) ---------- */
    {
      const N = 2048;
      const tex = document.createElement('canvas');
      tex.width = tex.height = N;
      const c = tex.getContext('2d') as CanvasRenderingContext2D;
      const upu = N / 80; // pixels por unidade do mundo
      c.fillStyle = '#020406';
      c.fillRect(0, 0, N, N);
      for (let i = 0; i < 40; i++) {
        const g = c.createRadialGradient(0, 0, 8, 0, 0, 90 + rnd() * 110);
        g.addColorStop(0, 'rgba(40,96,62,0.1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.save(); c.translate(rnd() * N, rnd() * N); c.fillStyle = g; c.fillRect(-220, -220, 440, 440); c.restore();
      }
      for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(190,200,215,${0.01 + rnd() * 0.025})`; c.beginPath(); c.arc(rnd() * N, rnd() * N, 0.8 + rnd() * 1.4, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = 'rgba(150,165,185,0.085)';
      c.lineWidth = 2.4;
      for (let r = 4.4; r < 30; r += 0.85) { c.beginPath(); c.arc(N / 2, N / 2, r * upu, 0, Math.PI * 2); c.stroke(); }
      const mapa = new THREE.CanvasTexture(tex);
      mapa.anisotropy = 4;
      mapa.colorSpace = THREE.SRGBColorSpace;
      // chão redondo (nada de borda reta no horizonte): o disco com a textura cobre a arena, e um disco escuro maior continua além dele
      scene.add(new THREE.Mesh(new THREE.CircleGeometry(40, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: mapa })));
      const alem = new THREE.Mesh(new THREE.CircleGeometry(170, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x020406 }));
      alem.position.y = -0.02;
      scene.add(alem);
    }

    /* ---------- lago com lírios e carpas ---------- */
    const lago = new THREE.Mesh(new THREE.CircleGeometry(LAGO.r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0f4a66 }));
    lago.position.set(LAGO.x, 0.04, LAGO.z);
    scene.add(lago);
    const margem = new THREE.Mesh(new THREE.RingGeometry(LAGO.r - 0.05, LAGO.r + 0.5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xa8d8ee, transparent: true, opacity: 0.32 }));
    margem.position.set(LAGO.x, 0.05, LAGO.z);
    scene.add(margem);
    const ondas: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const o = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd2ecff, transparent: true, opacity: 0.4 }));
      o.position.set(LAGO.x, 0.06, LAGO.z);
      scene.add(o);
      ondas.push(o);
    }
    const geoLirio = geometriaLirio();
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * (LAGO.r - 1);
      const l = new THREE.Mesh(geoLirio, matV);
      l.position.set(LAGO.x + Math.cos(a) * d, 0.09, LAGO.z + Math.sin(a) * d);
      l.rotation.y = rnd() * 6;
      l.scale.setScalar(0.8 + rnd() * 0.7);
      scene.add(l);
    }
    const geoKoi = geometriaKoi();
    const carpas = [0, 1, 2].map((i) => { const m = new THREE.Mesh(geoKoi, matV); m.position.y = 0.1; m.scale.setScalar(1.3); scene.add(m); return { m, fase: i * 2.1, raio: 1.8 + i * 1.1 }; });

    /* ---------- lanterna sagrada (centro), com zona de cura ---------- */
    const toro = geometriaToro();
    const lanterna = new THREE.Mesh(toro.pedra, matV);
    lanterna.scale.setScalar(1.25);
    scene.add(lanterna);
    const chamaL = new THREE.Mesh(toro.chama, new THREE.MeshBasicMaterial({ vertexColors: true }));
    chamaL.scale.setScalar(1.25);
    scene.add(chamaL);
    const zona = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.45, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd86a, transparent: true, opacity: 0.6 }));
    zona.position.y = 0.06;
    scene.add(zona);
    obstaculos.push({ x: 0, z: 0, r: 1.3 });

    /* ---------- jardim: torii, sakuras, bambu, pedras, lanternas pequenas ---------- */
    {
      const livre = (x: number, z: number, r: number) => Math.hypot(x, z) > 6 && Math.hypot(x - LAGO.x, z - LAGO.z) > LAGO.r + r + 1 && obstaculos.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 1.2);
      // portais torii em fila, levando à lanterna
      const geoTorii = geometriaTorii();
      for (const [z, e] of [[-23, 1.25], [-14.5, 0.85]] as [number, number][]) {
        const t = new THREE.Mesh(geoTorii, matV);
        t.position.set(0, 0, z);
        t.scale.setScalar(e);
        scene.add(t);
        for (const s of [-1, 1]) obstaculos.push({ x: s * 3 * e, z, r: 0.55 * e });
      }
      // caminho de pedras de passagem
      const passo = new THREE.InstancedMesh(unir([elipsoide(0x9aa0aa, 0.55, 0.06, 0.45, [0, 0.02, 0], [0, 0, 0], 10)]), matV, 12);
      for (let i = 0; i < 12; i++) { dummy.position.set((rnd() - 0.5) * 0.7, 0, -4.4 - i * 1.55); dummy.rotation.set(0, rnd() * 3, 0); dummy.scale.setScalar(0.8 + rnd() * 0.4); dummy.updateMatrix(); passo.setMatrixAt(i, dummy.matrix); }
      passo.frustumCulled = false;
      scene.add(passo);
      // sakuras ao redor
      const geoSakura = [geometriaSakura(rnd), geometriaSakura(rnd)];
      const sakuras: { x: number; z: number; v: number }[] = [];
      for (let i = 0; i < 12; i++) {
        const a = rnd() * Math.PI * 2;
        const d = 22 + rnd() * 14;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        if (Math.abs(x) < 6 && z < -10) continue;
        sakuras.push({ x, z, v: i % 2 });
        if (d < 30) obstaculos.push({ x, z, r: 0.7 });
      }
      for (const v of [0, 1]) {
        const lista = sakuras.filter((s) => s.v === v);
        const im = new THREE.InstancedMesh(geoSakura[v], matV, Math.max(1, lista.length));
        lista.forEach((s, i) => { const e = 1.1 + rnd() * 0.5; dummy.position.set(s.x, 0, s.z); dummy.rotation.set(0, rnd() * 6, 0); dummy.scale.set(e, e, e); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
        im.count = lista.length; im.frustumCulled = false;
        scene.add(im);
      }
      // bambuzal na borda
      const bam = new THREE.InstancedMesh(geometriaBambu(), matV, 38);
      for (let i = 0; i < 38; i++) {
        const a = rnd() * Math.PI * 2;
        const d = 32 + rnd() * 9;
        dummy.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
        dummy.rotation.set((rnd() - 0.5) * 0.08, rnd() * 6, (rnd() - 0.5) * 0.08);
        dummy.scale.setScalar(0.9 + rnd() * 0.6);
        dummy.updateMatrix();
        bam.setMatrixAt(i, dummy.matrix);
      }
      bam.frustumCulled = false;
      scene.add(bam);
      // rochas musgosas
      const geoRochas = [geometriaRocha(rnd, 1), geometriaRocha(rnd, 1)];
      let tentativas = 0;
      const rochas: { x: number; z: number; e: number; v: number }[] = [];
      while (rochas.length < 9 && tentativas++ < 500) {
        const a = rnd() * Math.PI * 2;
        const d = 9 + rnd() * 18;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        const e = 0.9 + rnd() * 0.7;
        if (!livre(x, z, e * 1.1)) continue;
        rochas.push({ x, z, e, v: rochas.length % 2 });
        obstaculos.push({ x, z, r: e * 1.05 });
      }
      for (const v of [0, 1]) {
        const lista = rochas.filter((r) => r.v === v);
        const im = new THREE.InstancedMesh(geoRochas[v], matV, Math.max(1, lista.length));
        lista.forEach((r, i) => { dummy.position.set(r.x, 0, r.z); dummy.rotation.set(0, rnd() * 6, 0); dummy.scale.setScalar(r.e); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
        im.count = lista.length; im.frustumCulled = false;
        scene.add(im);
      }
      // lanternas pequenas de pedra (acesas)
      const pequenas: { x: number; z: number }[] = [];
      tentativas = 0;
      while (pequenas.length < 6 && tentativas++ < 400) {
        const a = rnd() * Math.PI * 2;
        const d = 8 + rnd() * 14;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        if (!livre(x, z, 0.7)) continue;
        pequenas.push({ x, z });
        obstaculos.push({ x, z, r: 0.5 });
      }
      const imP = new THREE.InstancedMesh(toro.pedra, matV, pequenas.length);
      const imC = new THREE.InstancedMesh(toro.chama, new THREE.MeshBasicMaterial({ vertexColors: true }), pequenas.length);
      pequenas.forEach((p, i) => { dummy.position.set(p.x, 0, p.z); dummy.rotation.set(0, rnd() * 6, 0); dummy.scale.setScalar(0.55); dummy.updateMatrix(); imP.setMatrixAt(i, dummy.matrix); imC.setMatrixAt(i, dummy.matrix); });
      imP.frustumCulled = false; imC.frustumCulled = false;
      scene.add(imP, imC);
    }

    /* ---------- pétalas caindo (clima) ---------- */
    const NP = 110;
    const petalas = new THREE.InstancedMesh(geometriaPetala(), new THREE.MeshBasicMaterial({ vertexColors: true }), NP);
    petalas.frustumCulled = false;
    scene.add(petalas);
    const dadosPetalas = Array.from({ length: NP }, () => ({ x: (rnd() - 0.5) * 60, y: rnd() * 12, z: (rnd() - 0.5) * 60, f: rnd() * 6, v: 0.6 + rnd() * 0.8 }));

    /* ---------- samurai ---------- */
    const sam = criarSamurai();
    sam.raiz.scale.setScalar(ESC_J);
    scene.add(sam.raiz);
    const pedraNaMao = new THREE.Mesh(geometriaPedra(rnd), matPedra);
    pedraNaMao.scale.setScalar(0.28);
    sam.pedraMao.add(pedraNaMao);
    const sombraJ = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5 }));
    sombraJ.position.y = 0.05;
    scene.add(sombraJ);
    const anelJ = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.7, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.65 }));
    anelJ.position.y = 0.07;
    scene.add(anelJ);
    const anelAlvo = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a5a, transparent: true, opacity: 0.85 }));
    anelAlvo.position.y = 0.08;
    anelAlvo.visible = false;
    scene.add(anelAlvo);
    const rastro = criarRastro();
    scene.add(rastro.malha);

    /* ---------- besouros, pedras, partículas, curas ---------- */
    const geosBug = [0, 1, 2].map((t) => [geometriaBesouro(t as 0 | 1 | 2, 0), geometriaBesouro(t as 0 | 1 | 2, 1)]);
    const iBug = geosBug.map((par) => par.map((g) => { const m = new THREE.InstancedMesh(g, matBug, 70); m.count = 0; m.frustumCulled = false; scene.add(m); return m; }));
    const chefe = [0, 1].map((f) => { const m = new THREE.Mesh(geometriaBesouro(3, f), matBug); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    const iPart = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 280);
    iPart.count = 0; iPart.frustumCulled = false; scene.add(iPart);
    iPart.setColorAt(0, new THREE.Color(1, 1, 1));
    const curas: { x: number; z: number; malha: THREE.Group; vida: number }[] = [];
    const geoOrbe = unir([elipsoide(0x53ff9a, 0.34, 0.34, 0.34, [0, 0, 0], [0, 0, 0], 10), anelTorus(0xb6ffd6, 0.55, 0.05, [0, 0, 0], [Math.PI / 2, 0, 0], 20), membro(0xb6ffd6, [0, -0.5, 0], [0, 0.5, 0], 0.04, 0.04, 6)]);
    const geosPedra = [geometriaPedra(rnd), geometriaPedra(rnd), geometriaPedra(rnd)];

    /* ---------- estado ---------- */
    const J = { x: 0, z: 7, ang: Math.PI, hp: 5, inv: 0, dx: 0, dz: -1, andar: 0, vel: 0, cura: 0, pedras: 0, pegando: 0, parada: 0 };
    type Golpe = { t: number; dur: number; lado: number; vertical: boolean; acertou: boolean; yaw0: number; yaw: number; torcer: number };
    let golpe: Golpe | null = null;
    let ultimoGolpe = -9;
    let combo = 0;
    let recarga = 0;
    type Arremesso = { t: number; dur: number; tx: number; tz: number; solto: boolean };
    let arremesso: Arremesso | null = null;
    let inimigos: Inimigo[] = [];
    let pedras: Pedra[] = [];
    let parts: Particula[] = [];
    let onda = api.demo ? 2 : Math.max(0, Math.floor(api.faseInicial ?? 1) - 1); // cada onda é uma fase
    let faseAnunciada = false;
    let fila = 0;
    let filaTipos: (0 | 1 | 2 | 3)[] = [];
    let espera = api.demo ? 0.2 : 1.2;
    let tSpawn = 0;
    let tremor = 0;
    let tChefe = 0;
    let acabou = false;
    let tMouse = -99;
    let tAviso = 0;
    let abaixoDe = 0;
    let baixaQualidade = false;
    let tPedra = 0;
    let totalGolpes = 0;
    let totalAbates = 0;
    const alvoCam = new THREE.Vector3(J.x, 0, J.z);
    const ray = new THREE.Raycaster();
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ponto = new THREE.Vector3();
    const toque = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    api.vidas(J.hp);

    const mostrar = (txt: string, seg = 2) => { api.aviso(txt); tAviso = seg; };

    function novaPedra(x: number, z: number, estado: Pedra['estado'] = 'chao'): Pedra {
      const malha = new THREE.Mesh(geosPedra[Math.floor(rnd() * 3)], matPedra);
      malha.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      malha.scale.setScalar(estado === 'nasce' ? 0.01 : 1);
      scene.add(malha);
      const p: Pedra = { x, y: 0.22, z, vx: 0, vy: 0, vz: 0, estado, malha, giro: 0, quicou: true, idade: 0 };
      pedras.push(p);
      return p;
    }
    function pedraLivre(): { x: number; z: number } {
      for (let k = 0; k < 30; k++) {
        const a = rnd() * Math.PI * 2;
        const d = 4.5 + rnd() * 13;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        if (!naAgua(x, z) && obstaculos.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.7)) return { x, z };
      }
      return { x: 5, z: 5 };
    }
    for (let i = 0; i < 6; i++) { const p = pedraLivre(); novaPedra(p.x, p.z); }

    function proximaOnda() {
      onda++;
      const total = Math.min(46, 6 + onda * 3);
      filaTipos = [];
      for (let i = 0; i < total; i++) {
        const q = rnd();
        filaTipos.push(onda >= 4 && q < 0.13 ? 2 : onda >= 2 && q < 0.4 ? 1 : 0);
      }
      if (onda % 5 === 0) filaTipos.push(3);
      fila = filaTipos.length;
      mostrar(onda % 5 === 0 ? `Fase ${onda}: a Kuwagata gigante` : `Fase ${onda}`, 2.2);
    }

    function nascer(tipo: 0 | 1 | 2 | 3) {
      let x = 0;
      let z = 0;
      for (let k = 0; k < 8; k++) {
        const a = rnd() * Math.PI * 2;
        // no modo demonstração os bugs nascem mais perto (e mais ainda com a câmera aproximada, nos vídeos)
        const dist = api.demo ? 22 / Math.min(zoom, 1.7) : 32;
        x = Math.cos(a) * dist;
        z = Math.sin(a) * dist;
        if (Math.hypot(x - J.x, z - J.z) > (api.demo ? 12 / Math.min(zoom, 1.7) : 16)) break;
      }
      const base = [
        { r: 0.65, hp: onda >= 7 ? 3 : 2, vel: Math.min(5, 3 + onda * 0.12) },
        { r: 0.5, hp: 1, vel: Math.min(7.6, 5.2 + onda * 0.15) },
        { r: 1.1, hp: 5 + Math.floor(onda / 3), vel: 2.1 },
        { r: 2.3, hp: 36 + onda * 3, vel: 2.2 },
      ][tipo];
      inimigos.push({ tipo, x, z, hp: base.hp, r: base.r, vel: base.vel, ang: 0, fase: rnd() * 6.28, flash: 0, empurrao: 0, spawn: 0.5, mordida: 0, atordoado: 0, carga: 0, descanso: 2 + rnd() * 2 });
    }

    function explodir(x: number, y: number, z: number, cor: number, n: number, forca = 1) {
      const c = new THREE.Color(cor);
      for (let i = 0; i < n && parts.length < 270; i++) {
        const a = rnd() * 6.28;
        const v = (1.5 + rnd() * 5) * forca;
        const vida = 0.35 + rnd() * 0.45;
        parts.push({ x, y, z, vx: Math.cos(a) * v, vy: 2 + rnd() * 5 * forca, vz: Math.sin(a) * v, vida, total: vida, cor: i % 3 === 0 ? new THREE.Color(0xfff2a8) : c, tam: 0.1 + rnd() * 0.14 });
      }
    }

    function empurrar(o: { x: number; z: number }, raio: number) {
      for (const ob of obstaculos) {
        const dx = o.x - ob.x;
        const dz = o.z - ob.z;
        const d = Math.hypot(dx, dz);
        const lim = ob.r + raio;
        if (d < lim && d > 0.001) { o.x = ob.x + (dx / d) * lim; o.z = ob.z + (dz / d) * lim; }
      }
    }

    function maisPerto(maxDist = 19, cone?: { ang: number; abertura: number }): Inimigo | null {
      let melhor: Inimigo | null = null;
      let md = maxDist * maxDist;
      for (const e of inimigos) {
        if (e.spawn > 0) continue;
        if (cone && Math.abs(difAng(Math.atan2(e.x - J.x, e.z - J.z), cone.ang)) > cone.abertura) continue;
        const d = (e.x - J.x) ** 2 + (e.z - J.z) ** 2;
        if (d < md) { md = d; melhor = e; }
      }
      return melhor;
    }

    function pedraMaisPerto(maxDist: number): Pedra | null {
      let melhor: Pedra | null = null;
      let md = maxDist * maxDist;
      for (const p of pedras) {
        if (p.estado !== 'chao') continue;
        const d = (p.x - J.x) ** 2 + (p.z - J.z) ** 2;
        if (d < md) { md = d; melhor = p; }
      }
      return melhor;
    }

    /** Piloto automático (vídeo de demonstração e modo "atração"): pega pedras, arremessa de longe e corta de perto. */
    function piloto(t: number): { ix: number; iz: number; corta: boolean; joga: boolean } {
      const e = maisPerto();
      let ix = 0;
      let iz = 0;
      let corta = false;
      let joga = false;
      const perto = inimigos.filter((q) => q.spawn <= 0 && Math.hypot(q.x - J.x, q.z - J.z) < 5.5).length;
      if (e) {
        const dx = e.x - J.x;
        const dz = e.z - J.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 2.9 + e.r * 0.4) corta = true;
        if (perto >= 4) { ix = -dx / d + (-dz / d) * 0.7; iz = -dz / d + (dx / d) * 0.7; } // muitos juntos: recua em círculo cortando
        else if (d > 2.4) { ix = dx / d; iz = dz / d; } // vai ao encontro
        if (J.pedras > 0 && d > 5.5 && d < 14) joga = true;
      }
      if (!ix && !iz) {
        const pd = J.pedras < 2 ? pedraMaisPerto(14) : null;
        if (pd) { const dx = pd.x - J.x; const dz = pd.z - J.z; const d = Math.hypot(dx, dz) || 1; ix = dx / d; iz = dz / d; }
      }
      if (!ix && !iz) {
        const a = t * 0.45;
        const tx = Math.cos(a) * 8 - J.x;
        const tz = Math.sin(a) * 8 - J.z;
        const d = Math.hypot(tx, tz) || 1;
        ix = tx / d; iz = tz / d;
      }
      const r = Math.hypot(J.x, J.z);
      if (r > 24) { ix -= (J.x / r) * 1.5; iz -= (J.z / r) * 1.5; }
      const n = Math.hypot(ix, iz) || 1;
      return { ix: ix / n, iz: iz / n, corta, joga };
    }

    function iniciarGolpe() {
      const vertical = combo >= 2;
      combo = vertical ? 0 : combo + 1;
      const lado = (golpe ? -golpe.lado : (Math.floor(rnd() * 2) ? 1 : -1));
      golpe = { t: 0, dur: vertical ? 0.5 : 0.36, lado, vertical, acertou: false, yaw0: 0, yaw: 0, torcer: 0 };
      ultimoGolpe = api.tempo;
      totalGolpes++;
      api.som('corte');
    }

    function aplicarGolpe(dano: number, alcance: number, abertura: number, forca: number) {
      let acertos = 0;
      for (const e of inimigos) {
        if (e.spawn > 0 || e.hp <= 0) continue;
        const dx = e.x - J.x;
        const dz = e.z - J.z;
        const d = Math.hypot(dx, dz);
        if (d > alcance + e.r * 0.7) continue;
        if (Math.abs(difAng(Math.atan2(dx, dz), J.ang)) > abertura && d > 1.2) continue;
        acertos++;
        e.hp -= dano; e.flash = 0.14; e.empurrao = 0.25 * forca; e.atordoado = Math.max(e.atordoado, 0.25);
        e.x += (dx / (d || 1)) * 0.4 * forca; e.z += (dz / (d || 1)) * 0.4 * forca;
        explodir(e.x, 1.1, e.z, 0xfff2c0, 5, 0.7);
        if (e.hp <= 0) matar(e, acertos);
      }
      if (acertos) { J.parada = 0.05; tremor = Math.max(tremor, 0.25 * Math.min(3, acertos)); api.som('batida'); }
    }

    function matar(e: Inimigo, serie: number) {
      totalAbates++;
      const cor = [0xd0662a, 0xff3a26, 0x25c7b0, 0xb02a3c][e.tipo];
      explodir(e.x, 0.7, e.z, cor, e.tipo === 3 ? 70 : e.tipo === 2 ? 28 : 15, e.tipo === 3 ? 2 : 1);
      api.pontuar([10, 15, 30, 150][e.tipo] + (serie > 1 ? 5 * (serie - 1) : 0));
      api.som('explosao');
      if (rnd() < (e.tipo === 3 ? 1 : 0.07)) {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(geoOrbe, new THREE.MeshBasicMaterial({ vertexColors: true })));
        g.position.set(e.x, 0.9, e.z);
        scene.add(g);
        curas.push({ x: e.x, z: e.z, malha: g, vida: 14 });
      }
    }

    function iniciarArremesso() {
      // alvo: ponteiro do mouse, ou o bug mais perto na frente, ou um ponto à frente
      let tx = J.x + Math.sin(J.ang) * 9;
      let tz = J.z + Math.cos(J.ang) * 9;
      const usandoMouse = !toque && api.tempo - tMouse < 2.2 && api.ponteiro.dentro && !api.demo;
      if (usandoMouse) {
        ray.setFromCamera(new THREE.Vector2((api.ponteiro.x / W) * 2 - 1, -((api.ponteiro.y / H) * 2 - 1)), cam);
        if (ray.ray.intersectPlane(plano, ponto)) { tx = ponto.x; tz = ponto.z; }
      } else {
        const e = maisPerto(18, { ang: J.ang, abertura: 1.3 }) ?? maisPerto(18);
        if (e) { tx = e.x + (e.empurrao > 0 ? 0 : Math.sin(e.ang) * e.vel * 0.35); tz = e.z + (e.empurrao > 0 ? 0 : Math.cos(e.ang) * e.vel * 0.35); }
      }
      const d = Math.hypot(tx - J.x, tz - J.z);
      if (d > 17) { tx = J.x + ((tx - J.x) / d) * 17; tz = J.z + ((tz - J.z) / d) * 17; }
      arremesso = { t: 0, dur: 0.46, tx, tz, solto: false };
      api.som('corte');
    }

    function soltarPedra() {
      if (!arremesso) return;
      const sx = J.x + Math.sin(J.ang) * 0.9;
      const sz = J.z + Math.cos(J.ang) * 0.9;
      const pedra = novaPedra(sx, sz, 'voo');
      pedra.malha.scale.setScalar(1.1);
      const dist = Math.hypot(arremesso.tx - sx, arremesso.tz - sz);
      const T = limitar(dist / 17, 0.28, 0.95);
      const g = 24;
      const y0 = 2.5;
      pedra.y = y0;
      pedra.vx = (arremesso.tx - sx) / T;
      pedra.vz = (arremesso.tz - sz) / T;
      pedra.vy = (0.22 - y0 + 0.5 * g * T * T) / T;
      pedra.quicou = false;
      J.pedras--;
      arremesso.solto = true;
      mostrar(J.pedras ? `Pedras: ${J.pedras}` : 'Sem pedras: pegue outra no chão', 1.4);
    }

    /* ---------- laço principal ---------- */
    function atualizar(dt: number) {
      if (acabou) return;
      const t = api.tempo;
      if (J.parada > 0) { J.parada -= dt; dt *= 0.15; } // pausa curtinha no acerto, dá peso ao corte

      /* entrada */
      let ix = (api.segurando('dir') ? 1 : 0) - (api.segurando('esq') ? 1 : 0);
      let iz = (api.segurando('baixo') ? 1 : 0) - (api.segurando('cima') ? 1 : 0);
      let corta = api.segurando('acao') || (api.ponteiro.baixo && api.ponteiro.dentro);
      let joga = api.apertou('acao2');
      if (api.demo) { const p = piloto(t); ix = p.ix; iz = p.iz; corta = p.corta; joga = p.joga; }
      const nIn = Math.hypot(ix, iz);
      if (nIn > 1) { ix /= nIn; iz /= nIn; }
      if (api.ponteiro.mexeu && !toque) tMouse = t;

      /* mira (para onde o samurai olha) */
      let alvoAng = Math.atan2(J.dx, J.dz);
      const usandoMouse = !toque && t - tMouse < 2.2 && api.ponteiro.dentro && !api.demo;
      if (golpe || arremesso || corta) {
        let mx = J.dx;
        let mz = J.dz;
        if (usandoMouse) {
          ray.setFromCamera(new THREE.Vector2((api.ponteiro.x / W) * 2 - 1, -((api.ponteiro.y / H) * 2 - 1)), cam);
          if (ray.ray.intersectPlane(plano, ponto)) { mx = ponto.x - J.x; mz = ponto.z - J.z; }
        } else {
          const alvo = maisPerto(5.5);
          if (alvo) { mx = alvo.x - J.x; mz = alvo.z - J.z; }
        }
        if (Math.hypot(mx, mz) > 0.01) alvoAng = Math.atan2(mx, mz);
      }

      /* golpe de katana */
      recarga -= dt;
      if (!golpe && !arremesso && corta && recarga <= 0) iniciarGolpe();
      let avanco = 0;
      if (golpe) {
        golpe.t += dt;
        const k = golpe.t / golpe.dur;
        const kk = limitar((k - 0.2) / 0.52, 0, 1);
        golpe.torcer = (golpe.vertical ? 0 : -golpe.lado * 0.4 * (kk * 2 - 1));
        if (!golpe.acertou && kk >= 0.4) {
          golpe.acertou = true;
          if (golpe.vertical) { aplicarGolpe(4, 4.2, 0.9, 2.2); for (let i = 0; i < 14; i++) explodir(J.x + Math.sin(J.ang) * (1.4 + i * 0.16), 0.3, J.z + Math.cos(J.ang) * (1.4 + i * 0.16), 0xfff0b0, 1, 0.6); tremor = Math.max(tremor, 0.5); }
          else aplicarGolpe(2, 3.3, 1.85, 1);
        }
        if (k > 0.2 && k < 0.7 && maisPerto(6.5)) avanco = golpe.vertical ? 5 : 4;
        if (k >= 1) { golpe = null; recarga = 0.03; }
      }
      if (api.tempo - ultimoGolpe > 1.1) combo = 0;

      /* arremesso de pedra */
      if (!golpe && !arremesso && joga && J.pedras > 0 && J.pegando <= 0) iniciarArremesso();
      if (arremesso) {
        arremesso.t += dt;
        const k = arremesso.t / arremesso.dur;
        alvoAng = Math.atan2(arremesso.tx - J.x, arremesso.tz - J.z);
        if (!arremesso.solto && k >= 0.55) soltarPedra();
        if (k >= 1) arremesso = null;
      }

      /* movimento */
      J.inv = Math.max(0, J.inv - dt);
      J.pegando = Math.max(0, J.pegando - dt);
      let vel = 7.2 * (naAgua(J.x, J.z) ? 0.55 : 1);
      if (golpe) vel *= 0.35;
      if (arremesso) vel *= 0.4;
      if (J.pegando > 0) vel *= 0.3;
      const fx = Math.sin(J.ang);
      const fz = Math.cos(J.ang);
      J.x += (ix * vel + fx * avanco) * dt;
      J.z += (iz * vel + fz * avanco) * dt;
      const andando = nIn > 0.1 && !golpe;
      if (nIn > 0.1) { J.dx = ix; J.dz = iz; }
      J.vel += ((andando ? 1 : 0) - J.vel) * Math.min(1, dt * 10);
      if (andando) J.andar += dt * 10.5;
      empurrar(J, 0.8);
      const rJ = Math.hypot(J.x, J.z);
      if (rJ > RAIO_ARENA) { J.x *= RAIO_ARENA / rJ; J.z *= RAIO_ARENA / rJ; }
      if (!golpe && !arremesso && nIn > 0.1 && !corta) alvoAng = Math.atan2(ix, iz);
      J.ang += difAng(alvoAng, J.ang) * Math.min(1, dt * (golpe || arremesso ? 24 : 14));

      /* pedras: pegar do chão, voar, quicar */
      tPedra -= dt;
      const noChao = pedras.filter((p) => p.estado !== 'voo').length;
      if (noChao < 4 && tPedra <= 0) { const s = pedraLivre(); novaPedra(s.x, s.z, 'nasce'); tPedra = 3.2; }
      for (const p of pedras) {
        p.idade += dt;
        if (p.estado === 'nasce') { const k = Math.min(1, p.idade / 0.5); p.malha.scale.setScalar(Math.max(0.01, k)); if (k >= 1) p.estado = 'chao'; }
        if (p.estado === 'voo') {
          p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.vy -= 24 * dt; p.giro += dt * 14;
          for (const e of inimigos) {
            if (e.spawn > 0 || e.hp <= 0 || p.y > 2.2) continue;
            if (Math.hypot(e.x - p.x, e.z - p.z) < e.r + 0.4) {
              e.hp -= 1; e.flash = 0.14; e.atordoado = Math.max(e.atordoado, 0.5); e.empurrao = 0.18;
              e.x += (p.vx > 0 ? 1 : -1) * 0.1; explodir(p.x, 1, p.z, 0xe8eaf0, 6, 0.8); api.som('batida');
              if (e.hp <= 0) matar(e, 1);
              p.vx *= -0.2; p.vz *= -0.2; p.vy = 4; p.quicou = true;
              break;
            }
          }
          if (p.y <= 0.22) {
            p.y = 0.22;
            if (!p.quicou) { p.quicou = true; p.vy = Math.abs(p.vy) * 0.35; p.vx *= 0.4; p.vz *= 0.4; explodir(p.x, 0.3, p.z, 0x8a8f99, 6, 0.5); api.som('pulo'); }
            else { p.estado = 'chao'; p.vx = p.vz = p.vy = 0; empurrar(p, 0.3); }
          }
          const rp = Math.hypot(p.x, p.z);
          if (rp > RAIO_ARENA + 4) { p.x *= (RAIO_ARENA + 4) / rp; p.z *= (RAIO_ARENA + 4) / rp; }
        } else if (p.estado === 'chao' && J.pedras < MAX_PEDRAS && !arremesso && Math.hypot(p.x - J.x, p.z - J.z) < 1.35) {
          J.pedras++; J.pegando = 0.28; p.estado = 'pega'; scene.remove(p.malha);
          api.som('pegar');
          mostrar(`Pedras: ${J.pedras}`, 1.2);
        }
      }
      pedras = pedras.filter((p) => p.estado !== 'pega');

      /* ondas: cada onda é uma fase; ao limpar a fase, a página pode liberar um site */
      if (fila <= 0 && inimigos.length === 0) {
        if (!faseAnunciada && onda > 0) {
          faseAnunciada = true;
          api.pontuar(25 * onda);
          api.som('linha');
          mostrar(`Fase ${onda} completa!`, 2.4);
          api.fase?.(onda);
        }
        espera -= dt;
        if (espera <= 0) { proximaOnda(); espera = 2.4; faseAnunciada = false; }
      }
      tSpawn -= dt;
      if (fila > 0 && tSpawn <= 0 && inimigos.length < 36) {
        nascer(filaTipos[fila - 1]);
        fila--;
        tSpawn = api.demo ? 0.24 : Math.max(0.18, 0.55 - onda * 0.025);
      }
      if (inimigos.some((e) => e.tipo === 3)) {
        tChefe -= dt;
        if (tChefe <= 0) { tChefe = 5; nascer(1); nascer(1); }
      }

      /* inimigos */
      for (const e of inimigos) {
        e.fase += dt * (e.tipo === 1 ? 14 : 9);
        e.flash = Math.max(0, e.flash - dt);
        e.mordida = Math.max(0, e.mordida - dt);
        if (e.spawn > 0) { e.spawn -= dt; continue; }
        if (e.atordoado > 0) { e.atordoado -= dt; if (e.empurrao <= 0) continue; }
        let dx = J.x - e.x;
        let dz = J.z - e.z;
        const d = Math.hypot(dx, dz) || 1;
        dx /= d; dz /= d;
        let v = e.vel * (naAgua(e.x, e.z) ? 0.6 : 1);
        if (e.empurrao > 0) { v = -e.vel * 2.4; e.empurrao -= dt; }
        else if (e.tipo === 1) { // joaninha: zigue-zague
          const lado = Math.sin(e.fase * 0.45) * 0.8;
          const nx = dx - dz * lado;
          const nz = dz + dx * lado;
          const nn = Math.hypot(nx, nz) || 1;
          dx = nx / nn; dz = nz / nn;
        }
        if (e.tipo === 3) { // chefe: investe em linha reta depois de um aviso
          e.descanso -= dt;
          if (e.carga > 0) { e.carga -= dt; v = 15; } else if (e.descanso <= 0 && e.descanso > -0.6) { v = 0; e.flash = 0.05; } else if (e.descanso <= -0.6) { e.carga = 0.75; e.descanso = 3.2 + rnd() * 1.5; }
        }
        e.x += dx * v * dt;
        e.z += dz * v * dt;
        e.ang = Math.atan2(dx, dz);
        for (const o of inimigos) {
          if (o === e) continue;
          const sx = e.x - o.x;
          const sz = e.z - o.z;
          const sd = Math.hypot(sx, sz);
          const lim = (e.r + o.r) * 0.85;
          if (sd < lim && sd > 0.001) { const f = (lim - sd) * 0.5; e.x += (sx / sd) * f; e.z += (sz / sd) * f; }
        }
        empurrar(e, e.r);
      }

      /* mordida */
      for (const e of inimigos) {
        if (e.spawn > 0 || e.hp <= 0 || e.atordoado > 0 || e.mordida > 0) continue;
        if (Math.hypot(e.x - J.x, e.z - J.z) < e.r + 0.85) {
          e.mordida = 0.9; e.empurrao = 0.3;
          if (J.inv <= 0) {
            J.hp--; J.inv = 1.3; tremor = 0.8;
            api.vidas(J.hp); api.som('perdeu');
            explodir(J.x, 1.2, J.z, 0xff5a5a, 18, 1.2);
            if (J.hp <= 0) { acabou = true; mostrar('', 0); api.fim('Os bugs venceram'); return; }
          }
        }
      }
      inimigos = inimigos.filter((e) => e.hp > 0);

      /* curas e zona da lanterna */
      for (const c of curas) {
        c.vida -= dt;
        if (Math.hypot(c.x - J.x, c.z - J.z) < 1.5) { c.vida = 0; if (J.hp < 5) { J.hp++; api.vidas(J.hp); } api.som('ponto'); explodir(c.x, 1, c.z, 0x53ff9a, 10); }
      }
      for (let i = curas.length - 1; i >= 0; i--) if (curas[i].vida <= 0) { scene.remove(curas[i].malha); curas.splice(i, 1); }
      if (Math.hypot(J.x, J.z) < 3.3 && J.hp < 5) { J.cura += dt; if (J.cura > 6) { J.cura = 0; J.hp++; api.vidas(J.hp); api.som('linha'); } } else J.cura = Math.max(0, J.cura - dt);

      /* partículas */
      for (const p of parts) { p.vida -= dt; p.vy -= 16 * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt; }
      parts = parts.filter((p) => p.vida > 0);
      tremor = Math.max(0, tremor - dt * 2.2);
      if (tAviso > 0) { tAviso -= dt; if (tAviso <= 0) api.aviso(''); }

      /* qualidade adaptativa */
      if (api.fps && api.fps < 24) abaixoDe++; else abaixoDe = Math.max(0, abaixoDe - 2);
      if (!baixaQualidade && abaixoDe > 150) { baixaQualidade = true; escalaRender = 0.7; dimensionar(); sam.contornos.forEach((c) => { c.visible = false; }); }
    }

    const poseS = poseNeutra();
    const guardaIni: PoseEspada = poseGuarda(0);

    function desenhar(ctx: CanvasRenderingContext2D, t: number) {
      /* câmera de cima, seguindo o samurai */
      alvoCam.x += (J.x - alvoCam.x) * 0.12;
      alvoCam.z += (J.z - alvoCam.z) * 0.12;
      const sx = (Math.random() - 0.5) * tremor * 0.6;
      const sz = (Math.random() - 0.5) * tremor * 0.6;
      cam.position.set(alvoCam.x + sx, altura, alvoCam.z + recuo + sz);
      cam.lookAt(alvoCam.x, 0, alvoCam.z - 1.8);

      /* samurai: pose */
      poseS.andar = J.andar; poseS.vel = J.vel; poseS.respiro = t;
      poseS.espada = poseGuarda(t);
      poseS.torcer = 0; poseS.inclinar = 0; poseS.arremesso = -1; poseS.pedra = false;
      poseS.agachar = J.pegando > 0 ? Math.sin((J.pegando / 0.28) * Math.PI) : 0;
      let rastroVida = 0;
      if (golpe) {
        const k = golpe.t / golpe.dur;
        const kk = limitar((k - 0.2) / 0.52, 0, 1);
        const alvoPose = golpe.vertical ? poseCorteVertical(kk) : poseCorte(kk, golpe.lado);
        const ini = golpe.vertical ? poseCorteVertical(0) : poseCorte(0, golpe.lado);
        if (k < 0.2) poseS.espada = mezclarEspada(guardaIni, ini, facil(k / 0.2));
        else if (k < 0.7) poseS.espada = alvoPose;
        else poseS.espada = mezclarEspada(golpe.vertical ? poseCorteVertical(1) : poseCorte(1, golpe.lado), guardaIni, facil((k - 0.7) / 0.3));
        poseS.torcer = golpe.torcer;
        poseS.inclinar = golpe.vertical ? 0.28 * Math.sin(Math.min(1, kk) * Math.PI * 0.8) : 0.05;
        golpe.yaw = poseS.espada.yaw;
        if (!golpe.vertical && k > 0.15 && k < 0.85) {
          rastroVida = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.15;
          const a1 = J.ang + poseS.torcer + poseS.espada.yaw;
          const a0 = J.ang + golpe.lado * (0.4 + 1.5);
          rastro.definir(a0, a1, rastroVida);
        }
      }
      rastro.malha.visible = rastroVida > 0;
      if (rastroVida > 0) rastro.malha.position.set(J.x, 1.3 * ESC_J, J.z);
      if (arremesso) { poseS.arremesso = arremesso.t / arremesso.dur; poseS.pedra = !arremesso.solto; poseS.inclinar = 0.12; }
      sam.aplicar(poseS);
      sam.raiz.position.set(J.x, 0, J.z);
      sam.raiz.rotation.y = J.ang;
      sam.raiz.visible = J.inv <= 0 || Math.floor(t * 18) % 2 === 0;
      sombraJ.position.set(J.x, 0.05, J.z);
      anelJ.position.set(J.x, 0.07, J.z);
      anelJ.scale.setScalar(1 + Math.sin(t * 6) * 0.05);
      (anelJ.material as THREE.MeshBasicMaterial).opacity = J.inv > 0 ? 0.3 : 0.6;
      const alvoVisivel = !api.demo && toque ? maisPerto(5.5) : null;
      anelAlvo.visible = !!alvoVisivel;
      if (alvoVisivel) { anelAlvo.position.set(alvoVisivel.x, 0.08, alvoVisivel.z); anelAlvo.scale.setScalar(alvoVisivel.r * 2.2 + Math.sin(t * 10) * 0.1); }

      /* lanterna, lago, clima */
      (zona.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 3) * 0.2;
      luzLanterna.intensity = 3.2 + Math.sin(t * 7) * 0.35 + Math.sin(t * 13.3) * 0.2;
      chamaL.scale.setScalar(1.25 * (1 + Math.sin(t * 9) * 0.03));
      ondas.forEach((o, i) => { const f = ((t * 0.35 + i / 3) % 1); o.scale.setScalar(0.2 + f * (LAGO.r - 0.2)); (o.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - f); });
      carpas.forEach((c, i) => { const a = t * (0.35 + i * 0.07) + c.fase; c.m.position.set(LAGO.x + Math.cos(a) * c.raio, 0.1, LAGO.z + Math.sin(a) * c.raio); c.m.rotation.y = -a + Math.PI; });
      for (let i = 0; i < NP; i++) {
        const q = dadosPetalas[i];
        q.y -= q.v * 0.016 * 1.0; q.x += Math.sin(t * 0.8 + q.f) * 0.012 + 0.006; q.z += Math.cos(t * 0.6 + q.f) * 0.01;
        if (q.y < 0.1) { q.y = 11 + rnd() * 3; q.x = alvoCam.x + (rnd() - 0.5) * 50; q.z = alvoCam.z + (rnd() - 0.5) * 40; }
        dummy.position.set(q.x, q.y, q.z);
        dummy.rotation.set(t * 1.2 + q.f, t * 0.9 + q.f * 2, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        petalas.setMatrixAt(i, dummy.matrix);
      }
      petalas.instanceMatrix.needsUpdate = true;

      /* pedras */
      for (const p of pedras) {
        p.malha.position.set(p.x, p.y, p.z);
        if (p.estado === 'voo') p.malha.rotation.set(p.giro, p.giro * 0.7, 0);
      }

      /* inimigos (um InstancedMesh por tipo e por pose da perna) */
      const cont = [[0, 0], [0, 0], [0, 0]];
      chefe.forEach((c) => { c.visible = false; });
      for (const e of inimigos) {
        const nasce = e.spawn > 0 ? 1 - e.spawn / 0.5 : 1;
        const pulo = Math.abs(Math.sin(e.fase)) * (e.tipo === 1 ? 0.12 : 0.07);
        const esc = (1 + e.flash * 2.5) * nasce;
        const pose = Math.floor(e.fase * 0.9) & 1;
        if (e.tipo === 3) {
          const c = chefe[pose];
          c.visible = true;
          c.position.set(e.x, pulo, e.z);
          c.rotation.set(0, e.ang, Math.sin(e.fase) * 0.05);
          c.scale.setScalar(esc * (e.carga > 0 ? 1.05 : 1));
          continue;
        }
        const m = iBug[e.tipo][pose];
        dummy.position.set(e.x, pulo, e.z);
        dummy.rotation.set(0, e.ang, Math.sin(e.fase * 0.7) * 0.1);
        dummy.scale.setScalar(esc);
        dummy.updateMatrix();
        if (cont[e.tipo][pose] < 70) m.setMatrixAt(cont[e.tipo][pose]++, dummy.matrix);
      }
      iBug.forEach((par, i) => par.forEach((m, j) => { m.count = cont[i][j]; m.instanceMatrix.needsUpdate = true; }));

      /* partículas */
      iPart.count = parts.length;
      parts.forEach((p, i) => {
        const k = Math.max(0.05, p.vida / p.total);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(p.tam * k * 1.7);
        dummy.updateMatrix();
        iPart.setMatrixAt(i, dummy.matrix);
        iPart.setColorAt(i, p.cor);
      });
      iPart.instanceMatrix.needsUpdate = true;
      if (iPart.instanceColor) iPart.instanceColor.needsUpdate = true;
      for (const c of curas) { c.malha.position.y = 1.0 + Math.sin(t * 4) * 0.15; c.malha.rotation.y = t * 2; }

      renderer.render(scene, cam);
      ctx.drawImage(renderer.domElement, 0, 0, W, H);
    }

    const w = window as unknown as { __samurai?: unknown };
    w.__samurai = { irOnda: (n: number) => { inimigos = []; fila = 0; onda = n - 1; espera = 0; faseAnunciada = false; }, limpar: () => { inimigos = []; fila = 0; }, estado: () => ({ inimigos: inimigos.length, hp: J.hp, onda, x: J.x, z: J.z, fila, pedras: J.pedras, nochao: pedras.filter((p) => p.estado === 'chao').length, golpes: totalGolpes, abates: totalAbates, combo, triangulos: renderer.info.render.triangles, chamadas: renderer.info.render.calls, pedrasChao: pedras.filter((p) => p.estado === 'chao').map((p) => [p.x, p.z]), voando: pedras.filter((p) => p.estado === 'voo').length }) };
    proximaOnda();
    mostrar('Proteja a lanterna sagrada!', 2.4);

    return {
      atualizar,
      desenhar,
      destruir() {
        renderer.dispose();
        renderer.forceContextLoss();
        scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          const mat = m.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
        });
      },
    };
  },
};
