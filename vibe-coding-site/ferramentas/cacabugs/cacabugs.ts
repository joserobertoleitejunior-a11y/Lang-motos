/**
 * Caça-bugs 3D: jogo de tiro visto de cima, com o personagem na tela.
 * Você defende a caixa dourada da Vibe Coding Process de ondas de bugs.
 * O arcade desenha esta cena 3D e o motor de letras transforma tudo em caracteres.
 *
 * Controles: WASD/setas movem · mouse mira e clica atira · Espaço atira (mira sozinha) · X/B dá um impulso.
 * No celular: botões de direção, A atira (mira sozinha no bug mais perto), B impulso.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Api = {
  w: number; h: number;
  segurando(n: string): boolean; apertou(n: string): boolean;
  ponteiro: { x: number; y: number; baixo: boolean; apertou: boolean; dentro: boolean; mexeu: boolean };
  tempo: number; fps?: number; demo?: boolean; semente?: number;
  /** Aproxima a câmera (1 = normal). Só os vídeos usam, para o personagem e os bugs ficarem maiores. */
  zoom?: number;
  pontuar(n: number): void; vidas(n: number): void; som(t: string): void; aviso(t?: string): void; fim(t?: string): void;
};

type Inimigo = { tipo: 0 | 1 | 2 | 3; x: number; z: number; hp: number; r: number; vel: number; ang: number; fase: number; flash: number; empurrao: number; spawn: number };
type Tiro = { x: number; z: number; dx: number; dz: number; vida: number };
type Particula = { x: number; y: number; z: number; vx: number; vy: number; vz: number; vida: number; total: number; cor: THREE.Color; tam: number };
type Obstaculo = { x: number; z: number; r: number };

const ESCALA = 3; // o arcade desenha a tela do jogo em w*3 x h*3
const RAIO_ARENA = 30;
const LAGO = { x: -13, z: 9, r: 6 };
const COR_FUNDO = 0x06080c;

function criarRng(semente?: number): () => number {
  if (semente === undefined) return Math.random;
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Peça de um modelo: geometria + cor + posição/escala/rotação, já "assada" com cor por vértice. */
function peca(geo: THREE.BufferGeometry, cor: number, p: [number, number, number], e: [number, number, number] = [1, 1, 1], r: [number, number, number] = [0, 0, 0]): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...e));
  g.applyMatrix4(m);
  const c = new THREE.Color(cor);
  const n = g.attributes.position.count;
  const cores = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { cores[i * 3] = c.r; cores[i * 3 + 1] = c.g; cores[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  return g;
}
const unir = (partes: THREE.BufferGeometry[]) => mergeGeometries(partes, false) as THREE.BufferGeometry;
const caixaG = new THREE.BoxGeometry(1, 1, 1);
const icosaG = new THREE.IcosahedronGeometry(1, 0);
const conoG = new THREE.ConeGeometry(1, 1, 6);
const cilG = new THREE.CylinderGeometry(1, 1, 1, 6);

function geometriaBug(cor: number, escuro: number, escala: number, espinhos = false): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  p.push(peca(icosaG, cor, [0, 0.5, 0], [0.55 * escala, 0.38 * escala, 0.75 * escala]));
  p.push(peca(icosaG, escuro, [0, 0.5, 0.72 * escala], [0.3 * escala, 0.25 * escala, 0.3 * escala]));
  p.push(peca(caixaG, 0xfff2a8, [-0.13 * escala, 0.6, 0.98 * escala], [0.1 * escala, 0.1 * escala, 0.06]));
  p.push(peca(caixaG, 0xfff2a8, [0.13 * escala, 0.6, 0.98 * escala], [0.1 * escala, 0.1 * escala, 0.06]));
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      p.push(peca(caixaG, escuro, [lado * 0.55 * escala, 0.28, (i - 1) * 0.42 * escala], [0.75 * escala, 0.07, 0.09], [0, 0, lado * -0.35]));
    }
    p.push(peca(caixaG, escuro, [lado * 0.12 * escala, 0.85 * escala, 1.0 * escala], [0.05, 0.5 * escala, 0.05], [0.5, 0, lado * -0.3]));
  }
  if (espinhos) for (let i = 0; i < 5; i++) p.push(peca(conoG, escuro, [(i % 2 ? 0.25 : -0.25) * escala, 0.95 * escala, (i - 2) * 0.28 * escala], [0.14 * escala, 0.5 * escala, 0.14 * escala]));
  return unir(p);
}

function geometriaPinheiro(): THREE.BufferGeometry {
  return unir([
    peca(cilG, 0x5a3b22, [0, 0.5, 0], [0.22, 1, 0.22]),
    peca(conoG, 0x1f5a34, [0, 1.7, 0], [1.2, 2.0, 1.2]),
    peca(conoG, 0x2a7040, [0, 2.9, 0], [0.95, 1.8, 0.95]),
    peca(conoG, 0x358a4c, [0, 3.9, 0], [0.62, 1.5, 0.62]),
  ]);
}
function geometriaArvore(): THREE.BufferGeometry {
  return unir([
    peca(cilG, 0x5a3b22, [0, 0.9, 0], [0.26, 1.8, 0.26]),
    peca(icosaG, 0x2f7d3a, [0, 2.5, 0], [1.4, 1.2, 1.4]),
    peca(icosaG, 0x3c9a48, [0.5, 3.1, 0.2], [0.9, 0.8, 0.9]),
  ]);
}

export default {
  id: 'cacabugs', nome: 'Caça-bugs 3D', cor: '#ff5a3c', w: 192, h: 120,
  desc: 'Visto de cima: defenda a caixa dourada de ondas de bugs.',
  dica: 'WASD move · mouse mira e atira · Espaço atira · X impulso', dicaToque: 'Direção move · A atira (mira sozinha) · B impulso',
  pad: ['esq', 'cima', 'baixo', 'dir', 'acao2', 'acao'],
  tamanho(retrato: boolean) { return retrato ? { w: 120, h: 150 } : { w: 192, h: 120 }; },
  criar(api: Api) {
    const rnd = criarRng(api.semente);
    const W = api.w;
    const H = api.h;
    const retrato = H > W;

    /* ---------- renderizador e cena ---------- */
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    let escalaRender = 1;
    const dimensionar = () => renderer.setSize(Math.round(W * ESCALA * escalaRender), Math.round(H * ESCALA * escalaRender), false);
    renderer.setPixelRatio(1);
    dimensionar();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COR_FUNDO);
    scene.fog = new THREE.FogExp2(COR_FUNDO, 0.026);
    const cam = new THREE.PerspectiveCamera(retrato ? 52 : 40, W / H, 0.5, 220);
    const zoom = Math.max(0.5, api.zoom ?? 1);
    const altura = (retrato ? 19 : 15) / zoom;
    const recuo = 11 / zoom;
    scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x3a4a2a, 1.05));
    const sol = new THREE.DirectionalLight(0xffe6b8, 1.9);
    sol.position.set(-9, 20, 7);
    scene.add(sol);

    const matVert = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const matVertBrilho = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: new THREE.Color(0x2a2a2a) });
    const obstaculos: Obstaculo[] = [];
    const dummy = new THREE.Object3D();

    /* ---------- chão, lago, caixa dourada ---------- */
    {
      // chão escuro com grade de "terminal": nas letras vira uma grade fina e o resto fica vazio, destacando quem importa
      const tex = document.createElement('canvas');
      tex.width = tex.height = 512;
      const c = tex.getContext('2d') as CanvasRenderingContext2D;
      c.fillStyle = '#040c07';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 18; i++) {
        const g = c.createRadialGradient(0, 0, 4, 0, 0, 70 + rnd() * 60);
        g.addColorStop(0, 'rgba(30,86,50,0.10)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.save(); c.translate(rnd() * 512, rnd() * 512); c.fillStyle = g; c.fillRect(-140, -140, 280, 280); c.restore();
      }
      c.strokeStyle = '#0c2a18';
      c.lineWidth = 5;
      for (let i = 0; i <= 512; i += 128) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 512); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(512, i); c.stroke(); }
      c.fillStyle = '#1f6b3c';
      for (let x = 0; x <= 512; x += 128) for (let y = 0; y <= 512; y += 128) { c.fillRect(x - 16, y - 3, 32, 6); c.fillRect(x - 3, y - 16, 6, 32); }
      const mapa = new THREE.CanvasTexture(tex);
      mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping;
      mapa.repeat.set(130 / 16, 130 / 16);
      mapa.anisotropy = 4;
      mapa.colorSpace = THREE.SRGBColorSpace;
      const chao = new THREE.Mesh(new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: mapa }));
      scene.add(chao);
    }
    const lago = new THREE.Mesh(new THREE.CircleGeometry(LAGO.r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b2f6e }));
    lago.position.set(LAGO.x, 0.04, LAGO.z);
    scene.add(lago);
    const margem = new THREE.Mesh(new THREE.RingGeometry(LAGO.r - 0.05, LAGO.r + 0.45, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.35 }));
    margem.position.set(LAGO.x, 0.05, LAGO.z);
    scene.add(margem);
    const ondas: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const o = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.4 }));
      o.position.set(LAGO.x, 0.06, LAGO.z);
      scene.add(o);
      ondas.push(o);
    }

    const caixaVCP = new THREE.Group();
    const corpoCaixa = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), new THREE.MeshBasicMaterial({ color: 0xc9a84c, transparent: true, opacity: 0.28 }));
    const arestas = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.4, 2.4, 2.4)), new THREE.LineBasicMaterial({ color: 0xffe9a8 }));
    const nucleo = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }));
    caixaVCP.add(corpoCaixa, arestas, nucleo);
    caixaVCP.position.set(0, 1.7, 0);
    scene.add(caixaVCP);
    const zona = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.45, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd86a, transparent: true, opacity: 0.6 }));
    zona.position.y = 0.06;
    scene.add(zona);
    obstaculos.push({ x: 0, z: 0, r: 1.5 });

    /* ---------- árvores, pedras, capim ---------- */
    {
      const pinheiros: Obstaculo[] = [];
      const arvores: Obstaculo[] = [];
      const livre = (x: number, z: number, r: number) => Math.hypot(x, z) > 7 && Math.hypot(x - LAGO.x, z - LAGO.z) > LAGO.r + r + 1 && obstaculos.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 1.5);
      for (let i = 0; i < 150; i++) {
        const a = rnd() * Math.PI * 2;
        const d = 33 + rnd() * 20;
        (rnd() < 0.62 ? pinheiros : arvores).push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0 });
      }
      let tentativas = 0;
      while (obstaculos.length < 15 && tentativas++ < 400) {
        const a = rnd() * Math.PI * 2;
        const d = 9 + rnd() * 18;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        if (!livre(x, z, 0.9)) continue;
        obstaculos.push({ x, z, r: 0.85 });
        (rnd() < 0.5 ? pinheiros : arvores).push({ x, z, r: 0.85 });
      }
      const montar = (geo: THREE.BufferGeometry, lista: Obstaculo[]) => {
        const m = new THREE.InstancedMesh(geo, matVert, lista.length);
        const cor = new THREE.Color();
        lista.forEach((t, i) => {
          const e = 0.85 + rnd() * 0.5;
          dummy.position.set(t.x, 0, t.z);
          dummy.rotation.set(0, rnd() * 6.28, 0);
          dummy.scale.set(e, e * (0.9 + rnd() * 0.3), e);
          dummy.updateMatrix();
          m.setMatrixAt(i, dummy.matrix);
          const v = 0.8 + rnd() * 0.35;
          m.setColorAt(i, cor.setRGB(v, v, v));
        });
        m.frustumCulled = false;
        scene.add(m);
      };
      montar(geometriaPinheiro(), pinheiros);
      montar(geometriaArvore(), arvores);

      const pedras: Obstaculo[] = [];
      tentativas = 0;
      while (pedras.length < 12 && tentativas++ < 400) {
        const a = rnd() * Math.PI * 2;
        const d = 8 + rnd() * 20;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        if (!livre(x, z, 0.8)) continue;
        pedras.push({ x, z, r: 0.75 });
        obstaculos.push({ x, z, r: 0.75 });
      }
      const geoPedra = unir([peca(icosaG, 0x8a8f99, [0, 0.4, 0], [0.9, 0.7, 0.8]), peca(icosaG, 0x6f747d, [0.5, 0.25, 0.3], [0.5, 0.4, 0.5])]);
      const mp = new THREE.InstancedMesh(geoPedra, matVert, pedras.length);
      pedras.forEach((p, i) => { dummy.position.set(p.x, 0, p.z); dummy.rotation.set(0, rnd() * 6.28, 0); dummy.scale.setScalar(0.9 + rnd() * 0.5); dummy.updateMatrix(); mp.setMatrixAt(i, dummy.matrix); });
      mp.frustumCulled = false;
      scene.add(mp);

      const capim = new THREE.InstancedMesh(unir([peca(conoG, 0x3f8a4a, [0, 0.22, 0], [0.1, 0.45, 0.1]), peca(conoG, 0x357a41, [0.14, 0.18, 0.05], [0.08, 0.36, 0.08])]), matVert, 170);
      for (let i = 0; i < 170; i++) {
        const a = rnd() * Math.PI * 2;
        const d = Math.sqrt(rnd()) * 34;
        dummy.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
        dummy.rotation.set(0, rnd() * 6.28, 0);
        dummy.scale.setScalar(0.8 + rnd() * 1.0);
        dummy.updateMatrix();
        capim.setMatrixAt(i, dummy.matrix);
      }
      capim.frustumCulled = false;
      scene.add(capim);
    }

    /* ---------- personagem ---------- */
    const jogador = new THREE.Group();
    const lamb = (c: number, em = 0x000000) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, emissive: em });
    const bloco = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
      const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      me.position.set(x, y, z);
      jogador.add(me);
      return me;
    };
    const perna1 = bloco(0.3, 0.75, 0.34, lamb(0x1c1c22), -0.26, 0.38, 0);
    const perna2 = bloco(0.3, 0.75, 0.34, lamb(0x1c1c22), 0.26, 0.38, 0);
    perna1.geometry.translate(0, 0.3, 0); perna1.position.y = 0.08;
    perna2.geometry.translate(0, 0.3, 0); perna2.position.y = 0.08;
    bloco(1.0, 0.9, 0.62, lamb(0xf5ecd0, 0x4a4026), 0, 1.15, 0);
    bloco(0.72, 0.6, 0.66, lamb(0xe4c97e, 0x4a3a10), 0, 1.88, 0.02);
    bloco(0.56, 0.18, 0.1, lamb(0x1a1a20), 0, 1.9, 0.36);
    bloco(0.7, 0.8, 0.34, lamb(0xc9a84c, 0x3a2f0c), 0, 1.2, -0.48);
    bloco(0.14, 0.14, 0.05, lamb(0x53ff9a, 0x1a9948), 0, 1.4, -0.63);
    bloco(0.22, 0.24, 1.2, lamb(0x30343b), 0.5, 1.15, 0.72);
    bloco(0.12, 0.12, 0.45, lamb(0xe4c97e, 0x3a2f0c), 0.5, 1.15, 1.4);
    const clarao = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.55), new THREE.MeshBasicMaterial({ color: 0xfff2a8 }));
    clarao.position.set(0.5, 1.15, 1.8);
    clarao.visible = false;
    jogador.add(clarao);
    const sombraJ = new THREE.Mesh(new THREE.CircleGeometry(0.95, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 }));
    sombraJ.position.y = 0.05;
    scene.add(sombraJ);
    jogador.scale.setScalar(1.3);
    scene.add(jogador);
    const anelJ = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85 }));
    anelJ.position.y = 0.07;
    scene.add(anelJ);
    const anelAlvo = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a5a, transparent: true, opacity: 0.8 }));
    anelAlvo.position.y = 0.08;
    anelAlvo.visible = false;
    scene.add(anelAlvo);

    /* ---------- inimigos, tiros, partículas, curas ---------- */
    const geosBug = [geometriaBug(0xff5a3c, 0x3a0f08, 1), geometriaBug(0xffd34d, 0x4a3a0a, 0.78), geometriaBug(0xa44bff, 0x2a0f45, 1.45, true)];
    const iBug = geosBug.map((g) => { const m = new THREE.InstancedMesh(g, matVertBrilho, 90); m.count = 0; m.frustumCulled = false; scene.add(m); return m; });
    const chefe = new THREE.Mesh(geometriaBug(0xff3355, 0x3a0614, 2.6, true), matVertBrilho);
    chefe.visible = false;
    scene.add(chefe);
    const iTiro = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 1.5), new THREE.MeshBasicMaterial({ color: 0xfff2a8 }), 90);
    iTiro.count = 0; iTiro.frustumCulled = false; scene.add(iTiro);
    const iPart = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 260);
    iPart.count = 0; iPart.frustumCulled = false; scene.add(iPart);
    iPart.setColorAt(0, new THREE.Color(1, 1, 1));
    const curas: { x: number; z: number; malha: THREE.Group; vida: number }[] = [];
    const geoCruz = [new THREE.BoxGeometry(0.9, 0.3, 0.3), new THREE.BoxGeometry(0.3, 0.9, 0.3)];

    /* ---------- estado ---------- */
    const J = { x: 0, z: 6, ang: 0, hp: 5, inv: 0, dash: 0, dashRec: 0, dx: 0, dz: 1, cd: 0, clarao: 0, andar: 0, cura: 0 };
    let inimigos: Inimigo[] = [];
    let tiros: Tiro[] = [];
    let parts: Particula[] = [];
    let onda = api.demo ? 2 : 0;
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
    let semTiro = 0;
    const alvoCam = new THREE.Vector3(J.x, 0, J.z);
    const ray = new THREE.Raycaster();
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.1);
    const ponto = new THREE.Vector3();
    const toque = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    api.vidas(J.hp);

    const mostrar = (txt: string, seg = 2) => { api.aviso(txt); tAviso = seg; };

    function proximaOnda() {
      onda++;
      const total = Math.min(48, 6 + onda * 3);
      filaTipos = [];
      for (let i = 0; i < total; i++) {
        const q = rnd();
        filaTipos.push(onda >= 4 && q < 0.13 ? 2 : onda >= 2 && q < 0.4 ? 1 : 0);
      }
      if (onda % 5 === 0) filaTipos.push(3);
      fila = filaTipos.length;
      mostrar(onda % 5 === 0 ? `Onda ${onda}: o Mega Bug` : `Onda ${onda}`, 2.2);
    }

    function nascer(tipo: 0 | 1 | 2 | 3) {
      let x = 0;
      let z = 0;
      for (let k = 0; k < 8; k++) {
        const a = rnd() * Math.PI * 2;
        // no modo demonstração os bugs nascem mais perto (e mais ainda quando a câmera está aproximada, nos vídeos)
        const dist = api.demo ? 22 / Math.min(zoom, 1.7) : 34;
        x = Math.cos(a) * dist;
        z = Math.sin(a) * dist;
        if (Math.hypot(x - J.x, z - J.z) > (api.demo ? 12 / Math.min(zoom, 1.7) : 16)) break;
      }
      const base = [
        { r: 0.55, hp: onda >= 7 ? 2 : 1, vel: Math.min(5.2, 3.3 + onda * 0.12) },
        { r: 0.42, hp: 1, vel: Math.min(8, 5.4 + onda * 0.15) },
        { r: 0.95, hp: 5 + Math.floor(onda / 3), vel: 2.2 },
        { r: 2.0, hp: 40 + onda * 3, vel: 2.4 },
      ][tipo];
      inimigos.push({ tipo, x, z, hp: base.hp, r: base.r, vel: base.vel, ang: 0, fase: rnd() * 6.28, flash: 0, empurrao: 0, spawn: 0.5 });
    }

    function explodir(x: number, y: number, z: number, cor: number, n: number, forca = 1) {
      const c = new THREE.Color(cor);
      for (let i = 0; i < n && parts.length < 255; i++) {
        const a = rnd() * 6.28;
        const v = (1.5 + rnd() * 5) * forca;
        const vida = 0.35 + rnd() * 0.45;
        parts.push({ x, y, z, vx: Math.cos(a) * v, vy: 2 + rnd() * 5 * forca, vz: Math.sin(a) * v, vida, total: vida, cor: i % 3 === 0 ? new THREE.Color(0xfff2a8) : c, tam: 0.14 + rnd() * 0.16 });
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
    const naAgua = (x: number, z: number) => Math.hypot(x - LAGO.x, z - LAGO.z) < LAGO.r;

    function maisPerto(): Inimigo | null {
      let melhor: Inimigo | null = null;
      let md = 19 * 19;
      for (const e of inimigos) {
        if (e.spawn > 0) continue;
        const d = (e.x - J.x) ** 2 + (e.z - J.z) ** 2;
        if (d < md) { md = d; melhor = e; }
      }
      return melhor;
    }

    /** Piloto automático (vídeo de demonstração e modo "atração"). */
    function piloto(t: number): { ix: number; iz: number; atira: boolean; impulso: boolean } {
      const e = maisPerto();
      let ix = 0;
      let iz = 0;
      if (e) {
        const dx = J.x - e.x;
        const dz = J.z - e.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 9) { ix = dx / d + (-dz / d) * 0.9; iz = dz / d + (dx / d) * 0.9; }
      }
      if (!ix && !iz) {
        const a = t * 0.45;
        const tx = Math.cos(a) * 8 - J.x; // roda perto da caixa dourada, longe do lago
        const tz = Math.sin(a) * 8 - J.z;
        const d = Math.hypot(tx, tz) || 1;
        ix = tx / d; iz = tz / d;
      }
      const r = Math.hypot(J.x, J.z);
      if (r > 24) { ix -= (J.x / r) * 1.5; iz -= (J.z / r) * 1.5; }
      const n = Math.hypot(ix, iz) || 1;
      return { ix: ix / n, iz: iz / n, atira: !!e, impulso: !!e && Math.hypot(e.x - J.x, e.z - J.z) < 2.4 };
    }

    function atualizar(dt: number) {
      if (acabou) return;
      const t = api.tempo;
      /* entrada */
      let ix = (api.segurando('dir') ? 1 : 0) - (api.segurando('esq') ? 1 : 0);
      let iz = (api.segurando('baixo') ? 1 : 0) - (api.segurando('cima') ? 1 : 0);
      let atira = api.segurando('acao') || (api.ponteiro.baixo && api.ponteiro.dentro);
      let impulso = api.apertou('acao2');
      if (api.demo) { const p = piloto(t); ix = p.ix; iz = p.iz; atira = p.atira; impulso = p.impulso; }
      const nIn = Math.hypot(ix, iz);
      if (nIn > 1) { ix /= nIn; iz /= nIn; }
      if (api.ponteiro.mexeu && !toque) tMouse = t;

      /* movimento */
      J.inv = Math.max(0, J.inv - dt);
      J.dashRec = Math.max(0, J.dashRec - dt);
      if (impulso && J.dashRec <= 0 && (nIn > 0.1 || true)) {
        J.dash = 0.17; J.dashRec = 1.1; J.inv = Math.max(J.inv, 0.3);
        if (nIn < 0.1) { ix = J.dx; iz = J.dz; }
        api.som('pulo');
      }
      let vel = 8.6 * (naAgua(J.x, J.z) ? 0.55 : 1);
      if (J.dash > 0) { J.dash -= dt; vel = 26; if (nIn < 0.1) { ix = J.dx; iz = J.dz; } }
      J.x += ix * vel * dt;
      J.z += iz * vel * dt;
      if (nIn > 0.1) { J.dx = ix; J.dz = iz; J.andar += dt * 11; }
      empurrar(J, 0.6);
      const rJ = Math.hypot(J.x, J.z);
      if (rJ > RAIO_ARENA) { J.x *= RAIO_ARENA / rJ; J.z *= RAIO_ARENA / rJ; }

      /* mira */
      let alvo: Inimigo | null = null;
      let mx = J.dx;
      let mz = J.dz;
      const usandoMouse = !toque && t - tMouse < 2.2 && api.ponteiro.dentro && !api.demo;
      if (usandoMouse) {
        ray.setFromCamera(new THREE.Vector2((api.ponteiro.x / W) * 2 - 1, -((api.ponteiro.y / H) * 2 - 1)), cam);
        if (ray.ray.intersectPlane(plano, ponto)) { mx = ponto.x - J.x; mz = ponto.z - J.z; const d = Math.hypot(mx, mz) || 1; mx /= d; mz /= d; }
      } else {
        alvo = maisPerto();
        if (alvo) { mx = alvo.x - J.x; mz = alvo.z - J.z; const d = Math.hypot(mx, mz) || 1; mx /= d; mz /= d; }
      }
      const alvoAng = Math.atan2(mx, mz);
      let dAng = alvoAng - J.ang;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      J.ang += dAng * Math.min(1, dt * 18);

      /* tiro */
      J.cd -= dt;
      J.clarao = Math.max(0, J.clarao - dt);
      if (atira && J.cd <= 0) {
        J.cd = 0.13;
        const a = J.ang + (rnd() - 0.5) * 0.07;
        const dx = Math.sin(a);
        const dz = Math.cos(a);
        if (tiros.length < 88) tiros.push({ x: J.x + dx * 1.7 + dz * -0.5 * 0, z: J.z + dz * 1.7, dx, dz, vida: 0.75 });
        J.clarao = 0.05;
        if (++semTiro % 3 === 0) api.som('tiro');
      }

      /* ondas */
      if (fila <= 0 && inimigos.length === 0) {
        espera -= dt;
        if (espera <= 0) { if (onda > 0) api.pontuar(25 * onda); proximaOnda(); espera = 2.4; }
      }
      tSpawn -= dt;
      if (fila > 0 && tSpawn <= 0 && inimigos.length < 38) {
        nascer(filaTipos[fila - 1]);
        fila--;
        tSpawn = api.demo ? 0.22 : Math.max(0.16, 0.5 - onda * 0.025);
      }
      if (inimigos.some((e) => e.tipo === 3)) {
        tChefe -= dt;
        if (tChefe <= 0) { tChefe = 4.5; nascer(1); nascer(1); }
      }

      /* inimigos */
      for (const e of inimigos) {
        e.fase += dt * (e.tipo === 1 ? 14 : 9);
        e.flash = Math.max(0, e.flash - dt);
        if (e.spawn > 0) { e.spawn -= dt; continue; }
        let dx = J.x - e.x;
        let dz = J.z - e.z;
        const d = Math.hypot(dx, dz) || 1;
        dx /= d; dz /= d;
        let v = e.vel * (naAgua(e.x, e.z) ? 0.6 : 1);
        if (e.empurrao > 0) { v = -e.vel * 2.2; e.empurrao -= dt; }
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

      /* tiros */
      for (const b of tiros) {
        b.x += b.dx * 34 * dt;
        b.z += b.dz * 34 * dt;
        b.vida -= dt;
        for (const e of inimigos) {
          if (e.spawn > 0 || e.hp <= 0) continue;
          if (Math.hypot(e.x - b.x, e.z - b.z) < e.r + 0.25) {
            e.hp--; e.flash = 0.1; b.vida = 0;
            explodir(b.x, 1, b.z, 0xfff2a8, 3, 0.5);
            if (e.hp <= 0) {
              const cor = [0xff5a3c, 0xffd34d, 0xa44bff, 0xff3355][e.tipo];
              explodir(e.x, 0.6, e.z, cor, e.tipo === 3 ? 60 : e.tipo === 2 ? 26 : 14, e.tipo === 3 ? 2 : 1);
              api.pontuar([10, 15, 30, 150][e.tipo]);
              api.som('explosao');
              if (rnd() < (e.tipo === 3 ? 1 : 0.07)) { const g = new THREE.Group(); for (const gg of geoCruz) g.add(new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: 0x53ff9a }))); g.position.set(e.x, 0.9, e.z); scene.add(g); curas.push({ x: e.x, z: e.z, malha: g, vida: 14 }); }
            }
            break;
          }
        }
      }
      tiros = tiros.filter((b) => b.vida > 0 && Math.hypot(b.x, b.z) < 50);

      /* contato */
      for (const e of inimigos) {
        if (e.spawn > 0 || e.hp <= 0) continue;
        if (Math.hypot(e.x - J.x, e.z - J.z) < e.r + 0.55) {
          if (J.inv <= 0) {
            J.hp--; J.inv = 1.4; tremor = 0.8;
            api.vidas(J.hp); api.som('perdeu');
            explodir(J.x, 1, J.z, 0xff5a5a, 18, 1.2);
            if (J.hp <= 0) { acabou = true; mostrar('', 0); api.fim('Os bugs venceram'); return; }
          }
          if (e.tipo === 0 || e.tipo === 1) { e.hp = 0; explodir(e.x, 0.5, e.z, e.tipo ? 0xffd34d : 0xff5a3c, 12); } else e.empurrao = 0.35;
        }
      }
      inimigos = inimigos.filter((e) => e.hp > 0);

      /* curas e zona da caixa */
      for (const c of curas) {
        c.vida -= dt;
        if (Math.hypot(c.x - J.x, c.z - J.z) < 1.3) { c.vida = 0; if (J.hp < 5) { J.hp++; api.vidas(J.hp); } api.som('ponto'); explodir(c.x, 1, c.z, 0x53ff9a, 10); }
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
      if (!baixaQualidade && abaixoDe > 150) { baixaQualidade = true; escalaRender = 0.7; dimensionar(); }

      void alvo;
    }

    function desenhar(ctx: CanvasRenderingContext2D, t: number) {
      /* câmera de cima, seguindo o personagem */
      alvoCam.x += (J.x - alvoCam.x) * 0.12;
      alvoCam.z += (J.z - alvoCam.z) * 0.12;
      const sx = (Math.random() - 0.5) * tremor * 0.6;
      const sz = (Math.random() - 0.5) * tremor * 0.6;
      cam.position.set(alvoCam.x + sx, altura, alvoCam.z + recuo + sz);
      cam.lookAt(alvoCam.x, 0, alvoCam.z - 1.5);

      /* personagem */
      jogador.position.set(J.x, 0, J.z);
      jogador.rotation.y = J.ang;
      const swing = Math.sin(J.andar) * 0.7 * (Math.hypot(J.dx, J.dz) > 0 && J.andar > 0 ? 1 : 0);
      perna1.rotation.x = swing;
      perna2.rotation.x = -swing;
      jogador.position.y = Math.abs(Math.sin(J.andar)) * 0.06;
      jogador.visible = J.inv <= 0 || Math.floor(t * 18) % 2 === 0;
      clarao.visible = J.clarao > 0;
      sombraJ.position.set(J.x, 0.05, J.z);
      anelJ.position.set(J.x, 0.07, J.z);
      anelJ.scale.setScalar(1 + Math.sin(t * 6) * 0.06);
      (anelJ.material as THREE.MeshBasicMaterial).opacity = J.inv > 0 ? 0.35 : 0.85;
      const alvoVisivel = !api.demo && toque ? maisPerto() : null;
      anelAlvo.visible = !!alvoVisivel;
      if (alvoVisivel) { anelAlvo.position.set(alvoVisivel.x, 0.08, alvoVisivel.z); anelAlvo.scale.setScalar(alvoVisivel.r * 2.4 + Math.sin(t * 10) * 0.1); }

      /* caixa dourada, lago */
      caixaVCP.rotation.y = t * 0.6;
      caixaVCP.position.y = 1.7 + Math.sin(t * 1.6) * 0.15;
      nucleo.rotation.set(t * 1.4, t * 1.1, 0);
      (zona.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 3) * 0.2;
      ondas.forEach((o, i) => { const f = ((t * 0.35 + i / 3) % 1); o.scale.setScalar(0.2 + f * (LAGO.r - 0.2)); (o.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - f); });

      /* inimigos (um InstancedMesh por tipo) */
      const cont = [0, 0, 0];
      chefe.visible = false;
      for (const e of inimigos) {
        const nasce = e.spawn > 0 ? 1 - e.spawn / 0.5 : 1;
        const pulo = Math.abs(Math.sin(e.fase)) * (e.tipo === 1 ? 0.18 : 0.12);
        const esc = (1 + e.flash * 3) * nasce * 1.25;
        if (e.tipo === 3) {
          chefe.visible = true;
          chefe.position.set(e.x, pulo, e.z);
          chefe.rotation.set(0, e.ang, Math.sin(e.fase) * 0.06);
          chefe.scale.setScalar(esc);
          continue;
        }
        const m = iBug[e.tipo];
        dummy.position.set(e.x, pulo, e.z);
        dummy.rotation.set(0, e.ang, Math.sin(e.fase * 0.7) * 0.12);
        dummy.scale.setScalar(esc);
        dummy.updateMatrix();
        if (cont[e.tipo] < 90) m.setMatrixAt(cont[e.tipo]++, dummy.matrix);
      }
      iBug.forEach((m, i) => { m.count = cont[i]; m.instanceMatrix.needsUpdate = true; });

      /* tiros */
      iTiro.count = tiros.length;
      tiros.forEach((b, i) => { dummy.position.set(b.x, 1.15, b.z); dummy.rotation.set(0, Math.atan2(b.dx, b.dz), 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); iTiro.setMatrixAt(i, dummy.matrix); });
      iTiro.instanceMatrix.needsUpdate = true;

      /* partículas */
      iPart.count = parts.length;
      parts.forEach((p, i) => {
        const k = Math.max(0.05, p.vida / p.total);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(t * 6 + i, t * 5, 0);
        dummy.scale.setScalar(p.tam * k * 1.6);
        dummy.updateMatrix();
        iPart.setMatrixAt(i, dummy.matrix);
        iPart.setColorAt(i, p.cor);
      });
      iPart.instanceMatrix.needsUpdate = true;
      if (iPart.instanceColor) iPart.instanceColor.needsUpdate = true;

      for (const c of curas) { c.malha.position.y = 0.9 + Math.sin(t * 4) * 0.15; c.malha.rotation.y = t * 2; }

      renderer.render(scene, cam);
      ctx.drawImage(renderer.domElement, 0, 0, W, H);
    }

    const w = window as unknown as { __cacabugs?: unknown };
    w.__cacabugs = { estado: () => ({ inimigos: inimigos.length, hp: J.hp, onda, x: J.x, z: J.z, fila }) };
    proximaOnda();
    mostrar('Defenda a caixa dourada!', 2.4);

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
