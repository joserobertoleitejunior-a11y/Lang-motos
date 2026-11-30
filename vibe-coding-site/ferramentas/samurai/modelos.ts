/**
 * Modelos 3D do jogo Samurai. Tudo é feito de curvas (esferas, anéis, tubos, arcos): nada de caixas.
 * Referências: armaduras japonesas (kabuto com crista kuwagata, shikoro em faixas, sode largos,
 * kusazuri em painéis, do em lamelas), katana com curvatura (sori), tsuba redonda e tsuka com trançado.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
type CorFn = (x: number, y: number, z: number) => number;
const PI = Math.PI;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const v2 = (x: number, y: number) => new THREE.Vector2(x, y);

export function criarRng(semente?: number): () => number {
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

/* ------------------------------------------------------------------ */
/* Ferramentas de geometria                                             */
/* ------------------------------------------------------------------ */

/** Peça pronta: geometria sem uv, com cor por vértice e posição/escala/rotação já aplicadas. */
export function assar(geo: THREE.BufferGeometry, cor: number | CorFn, p: V3 = [0, 0, 0], e: V3 = [1, 1, 1], r: V3 = [0, 0, 0]): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  g.applyMatrix4(new THREE.Matrix4().compose(v3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), v3(...e)));
  const n = g.attributes.position.count;
  const cores = new Float32Array(n * 3);
  const c = new THREE.Color();
  if (typeof cor === 'number') {
    c.set(cor);
    for (let i = 0; i < n; i++) { cores[i * 3] = c.r; cores[i * 3 + 1] = c.g; cores[i * 3 + 2] = c.b; }
  } else {
    const pos = g.attributes.position;
    for (let i = 0; i < n; i++) {
      c.set(cor(pos.getX(i), pos.getY(i), pos.getZ(i)));
      cores[i * 3] = c.r; cores[i * 3 + 1] = c.g; cores[i * 3 + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  return g;
}
export const unir = (l: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(l, false) as THREE.BufferGeometry;
const esfera = (seg = 10) => new THREE.SphereGeometry(1, seg, Math.max(6, seg >> 1));

export function elipsoide(cor: number | CorFn, rx: number, ry: number, rz: number, p: V3, r: V3 = [0, 0, 0], seg = 14): THREE.BufferGeometry {
  return assar(esfera(seg), cor, p, [rx, ry, rz], r);
}

/** Cápsula afunilada entre dois pontos (braço, perna, cabo). */
export function membro(cor: number | CorFn, a: V3, b: V3, r0: number, r1: number, seg = 12): THREE.BufferGeometry {
  const A = v3(...a);
  const B = v3(...b);
  const dir = B.clone().sub(A);
  const L = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir.clone().normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  const mid = A.clone().add(B).multiplyScalar(0.5);
  return unir([
    assar(new THREE.CylinderGeometry(r1, r0, L, seg, 1, true), cor, [mid.x, mid.y, mid.z], [1, 1, 1], [e.x, e.y, e.z]),
    assar(esfera(seg), cor, a, [r0, r0, r0]),
    assar(esfera(seg), cor, b, [r1, r1, r1]),
  ]);
}

/** Tubo curvo que afina ao longo do caminho (chifres, cordas, galhos, cerdas). */
export function tubo(cor: number | CorFn, pontos: V3[], r0: number, r1: number, seg = 18, rad = 8): THREE.BufferGeometry {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => v3(...p)));
  const frames = curva.computeFrenetFrames(seg, false);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const P = curva.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = r0 + (r1 - r0) * t;
    for (let j = 0; j < rad; j++) {
      const a = (j / rad) * PI * 2;
      const cx = Math.cos(a) * r;
      const sx = Math.sin(a) * r;
      pos.push(P.x + cx * N.x + sx * B.x, P.y + cx * N.y + sx * B.y, P.z + cx * N.z + sx * B.z);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < rad; j++) {
      const a = i * rad + j;
      const b = i * rad + ((j + 1) % rad);
      const c = (i + 1) * rad + j;
      const d = (i + 1) * rad + ((j + 1) % rad);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const ini = pontos[0];
  const fim = pontos[pontos.length - 1];
  return unir([assar(g, cor), assar(esfera(8), cor, ini, [r0, r0, r0]), assar(esfera(8), cor, fim, [r1, r1, r1])]);
}

/**
 * Faixa curva de armadura: um arco de "tubo achatado" (secção elíptica) em volta do eixo Y, com pontas arredondadas.
 * ang0/ang1 em radianos, medidos de +Z para +X. Dois arcos completos (0 a 2π) viram um anel.
 */
export function banda(cor: number | CorFn, R: number, a: number, b: number, ang0: number, ang1: number, y: number, o: { cx?: number; cz?: number; sx?: number; sz?: number } = {}): THREE.BufferGeometry[] {
  const cx = o.cx ?? 0;
  const cz = o.cz ?? 0;
  const sx = o.sx ?? 1;
  const sz = o.sz ?? 1;
  a *= 0.62; // placas finas na horizontal e altas na vertical
  const perfil: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) { const t = (i / 8) * PI * 2; perfil.push(v2(R + a * Math.cos(t), b * Math.sin(t))); }
  const seg = Math.max(3, Math.ceil(Math.abs(ang1 - ang0) / 0.28));
  const saida = [assar(new THREE.LatheGeometry(perfil, seg, ang0, ang1 - ang0), cor, [cx, y, cz], [sx, 1, sz])];
  if (Math.abs(ang1 - ang0) < PI * 2 - 0.01) {
    for (const ang of [ang0, ang1]) saida.push(assar(esfera(6), cor, [cx + R * Math.sin(ang) * sx, y, cz + R * Math.cos(ang) * sz], [a, b, a]));
  }
  return saida;
}

/** Disco com a borda arredondada (eixo Y). */
export function disco(cor: number | CorFn, r: number, g: number, p: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): THREE.BufferGeometry {
  const rr = g / 2;
  const pts: THREE.Vector2[] = [v2(0, -rr), v2(Math.max(0.001, r - rr), -rr)];
  for (let i = 1; i < 6; i++) { const t = -PI / 2 + (i / 6) * PI; pts.push(v2(r - rr + rr * Math.cos(t), rr * Math.sin(t))); }
  pts.push(v2(Math.max(0.001, r - rr), rr), v2(0, rr));
  return assar(new THREE.LatheGeometry(pts, 22), cor, p, [1, 1, 1], rot);
}

export function anelTorus(cor: number | CorFn, R: number, r: number, p: V3, rot: V3 = [0, 0, 0], seg = 20): THREE.BufferGeometry {
  return assar(new THREE.TorusGeometry(R, r, 6, seg), cor, p, [1, 1, 1], rot);
}

/** Pedra arredondada (nada de quinas): esfera deformada por ruído suave. */
export function pedraGeo(cor: number, raio: number, rng: () => number, achatar = 0.72): THREE.BufferGeometry {
  const bruta = new THREE.IcosahedronGeometry(1, 2);
  bruta.deleteAttribute('normal');
  bruta.deleteAttribute('uv');
  const g = mergeVertices(bruta, 1e-4); // vértices compartilhados: sombreamento liso, sem "facetas"
  const pos = g.attributes.position;
  const a = rng() * 10;
  const b = rng() * 10;
  const c = rng() * 10;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); const y = pos.getY(i); const z = pos.getZ(i);
    const ruido = 1 + 0.16 * Math.sin(x * 2.3 + a) * Math.cos(y * 2.1 + b) + 0.1 * Math.sin(z * 3.1 + c);
    pos.setXYZ(i, x * ruido, y * ruido * achatar, z * ruido);
  }
  g.computeVertexNormals();
  return assar(g, cor, [0, 0, 0], [raio, raio, raio]);
}

/* ------------------------------------------------------------------ */
/* Paleta                                                               */
/* ------------------------------------------------------------------ */
export const COR = {
  preto: 0x2a2e44, ferro: 0x3a3f58, vermelho: 0xc0282a, vermelhoEscuro: 0x7a1517, ouro: 0xe3b84c, azul: 0x24366e, azulEscuro: 0x1a2550,
  marrom: 0x4a3222, pele: 0xe0ac8e, marfim: 0xeee6d2, aco: 0xcfd6e2, acoBrilho: 0xffffff, couro: 0x3a281c,
};

/* ------------------------------------------------------------------ */
/* Katana                                                               */
/* ------------------------------------------------------------------ */

/** Lâmina curva (sori) com dorso, ponta (kissaki) e fio brilhante (hamon). Eixo +Z, dorso para +Y. */
function lamina(L: number, larguraBase: number, larguraPonta: number, esp: number, sori: number): THREE.BufferGeometry {
  const N = 30;
  const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const secao = (t: number) => {
    const yc = -sori * 4 * t * (1 - t) + sori * 0.12 * t; // meio mais baixo, ponta sobe
    const w = larguraBase + (larguraPonta - larguraBase) * t;
    const u = Math.max(0, (t - 0.93) / 0.07); // kissaki: afina até virar ponta
    const dorso = w * 0.72 * (1 - Math.pow(u, 1.1));
    const fio = w * (1 - u * u);
    const e = esp * (1 - u) * (0.9 + 0.1 * (1 - t));
    return { yc, dorso, fio, e };
  };
  const perfil = (s: ReturnType<typeof secao>): V3[] => [[s.e / 2, s.dorso, 0], [s.e / 2, -s.fio * 0.12, 0], [0, -s.fio, 0], [-s.e / 2, -s.fio * 0.12, 0], [-s.e / 2, s.dorso, 0]];
  const pos: number[] = [];
  const cor: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  let base = 0;
  const arestas = 5; // 4 lados do perfil + o topo (dorso)
  for (let k = 0; k < arestas; k++) {
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const s = secao(t);
      const pr = perfil(s);
      for (const q of [pr[k], pr[(k + 1) % 5]]) {
        pos.push(q[0], s.yc + q[1], t * L);
        // aço fosco no dorso e fio brilhante (hamon ondulado) perto do gume
        const limite = -s.fio * (0.18 + 0.16 * Math.sin(t * 38));
        c.set(q[1] < limite ? 0xffffff : q[1] < s.dorso * 0.2 ? 0xdfe6f2 : 0xaab4c6);
        cor.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < N; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    base += (N + 1) * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Katana inteira no espaço local: tsuba na origem, lâmina para +Z, cabo para -Z. */
export function geometriaKatana(): { lamina: THREE.BufferGeometry; guarda: THREE.BufferGeometry } {
  const L = 1.1;
  const bl = lamina(L, 0.056, 0.042, 0.016, 0.08);
  const guarda: THREE.BufferGeometry[] = [];
  guarda.push(disco(COR.ferro, 0.066, 0.014, [0, 0, 0], [PI / 2, 0, 0]));
  guarda.push(anelTorus(COR.ouro, 0.066, 0.0065, [0, 0, 0], [0, 0, 0], 28));
  guarda.push(anelTorus(COR.ouro, 0.022, 0.006, [0, 0, -0.03]));
  guarda.push(elipsoide(COR.ouro, 0.014, 0.034, 0.03, [0, 0, 0.04])); // habaki
  guarda.push(membro(COR.azulEscuro, [0, 0, -0.33], [0, 0, -0.03], 0.021, 0.019)); // tsuka
  for (let i = 0; i < 9; i++) guarda.push(anelTorus(i % 2 ? COR.ouro : 0xb8923a, 0.0215, 0.0038, [0, 0, -0.06 - i * 0.03]));
  guarda.push(elipsoide(COR.ouro, 0.025, 0.025, 0.02, [0, 0, -0.34])); // kashira
  return { lamina: bl, guarda: unir(guarda) };
}

/* ------------------------------------------------------------------ */
/* Samurai                                                              */
/* ------------------------------------------------------------------ */

/** Pose da katana no espaço do tronco. yaw: para onde aponta; elev: inclinação; roll: giro da lâmina (o gume vai para o lado). */
export type PoseEspada = { x: number; y: number; z: number; yaw: number; elev: number; roll: number };
export type PoseSamurai = {
  andar: number; vel: number; respiro: number;
  espada: PoseEspada; torcer: number; inclinar: number; agachar: number;
  arremesso: number; // -1 sem arremesso; 0..1 progresso
  pedra: boolean;
};

export const poseNeutra = (): PoseSamurai => ({ andar: 0, vel: 0, respiro: 0, espada: poseGuarda(0), torcer: 0, inclinar: 0, agachar: 0, arremesso: -1, pedra: false });

/** Guarda (chūdan): katana à frente, ponta levemente para cima. */
export function poseGuarda(t: number): PoseEspada {
  return { x: 0.02 + Math.sin(t * 1.3) * 0.005, y: 0.27 + Math.sin(t * 2.1) * 0.008, z: 0.3, yaw: 0, elev: 0.5, roll: 0 };
}
const facil = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** Corte horizontal. lado = +1 varre da direita para a esquerda; -1, o contrário. k vai de 0 a 1. */
export function poseCorte(k: number, lado: number): PoseEspada {
  const e = facil(k);
  const yaw = lado * (1.5 - e * 2.7);
  return { x: -lado * 0.1 + Math.sin(yaw) * 0.12, y: 0.3 - e * 0.04, z: 0.2 + Math.cos(yaw) * 0.12, yaw, elev: 0.28 - e * 0.32, roll: lado * 1.45 };
}
/** Corte de cima para baixo (golpe final). */
export function poseCorteVertical(k: number): PoseEspada {
  const e = facil(k);
  return { x: 0.02, y: 0.55 - e * 0.3, z: 0.05 + e * 0.38, yaw: 0, elev: 1.55 - e * 1.75, roll: 0 };
}

type Osso = { de: THREE.Vector3; ate: THREE.Vector3 };
export function mezclarEspada(a: PoseEspada, b: PoseEspada, t: number): PoseEspada {
  const f = (x: number, y: number) => x + (y - x) * t;
  return { x: f(a.x, b.x), y: f(a.y, b.y), z: f(a.z, b.z), yaw: f(a.yaw, b.yaw), elev: f(a.elev, b.elev), roll: f(a.roll, b.roll) };
}
function ik2(base: THREE.Vector3, alvo: THREE.Vector3, l1: number, l2: number, polo: THREE.Vector3): { cotovelo: THREE.Vector3; mao: THREE.Vector3 } {
  const dir = alvo.clone().sub(base);
  let d = dir.length();
  const maximo = l1 + l2 - 0.002;
  if (d > maximo) { dir.setLength(maximo); d = maximo; }
  if (d < 0.05) { dir.set(0, -1, 0).setLength(0.05); d = 0.05; }
  const u = dir.clone().normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = polo.clone().sub(u.clone().multiplyScalar(polo.dot(u)));
  if (p.lengthSq() < 1e-6) p.set(0, -1, 0);
  p.normalize();
  const cotovelo = base.clone().add(u.clone().multiplyScalar(a)).add(p.multiplyScalar(h));
  return { cotovelo, mao: base.clone().add(dir) };
}

export type Samurai = {
  raiz: THREE.Group;
  /** Aplica a pose (chame uma vez por quadro). */
  aplicar(p: PoseSamurai): void;
  materiais: THREE.Material[];
  katana: THREE.Group;
  /** Grupo na mão direita onde a pedra aparece durante o arremesso. */
  pedraMao: THREE.Group;
  /** Cascas do contorno dourado (podem ser escondidas para ganhar desempenho). */
  contornos: THREE.Mesh[];
  /** Posição da ponta da lâmina em coordenadas do mundo (para o rastro e o acerto). */
  pontaDaLamina(alvo: THREE.Vector3): THREE.Vector3;
};

/** Contorno (casca invertida): copia a malha, empurra os vértices ao longo da normal e pinta só o lado de trás. */
export function adicionarContorno(raiz: THREE.Object3D, cor: number, espessura: number): THREE.Mesh[] {
  const mat = new THREE.MeshBasicMaterial({ color: cor, side: THREE.BackSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.espessura = { value: espessura };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float espessura;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * espessura;');
  };
  const alvos: THREE.Mesh[] = [];
  raiz.traverse((o) => { if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.attributes.color) alvos.push(o as THREE.Mesh); });
  const feitos: THREE.Mesh[] = [];
  for (const a of alvos) { const c = new THREE.Mesh(a.geometry, mat); c.frustumCulled = false; a.add(c); feitos.push(c); }
  return feitos;
}

export function criarSamurai(): Samurai {
  const mat = (extra: THREE.MeshPhongMaterialParameters = {}) => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 55, specular: 0x555566, side: THREE.DoubleSide, ...extra });
  const materialArmadura = mat({ emissive: 0x2a2634 });
  const materialPano = mat({ shininess: 6, specular: 0x111111, emissive: 0x1c1c28 });
  const materialAco = mat({ shininess: 140, specular: 0xffffff });
  const materiais = [materialArmadura, materialPano, materialAco];
  const malha = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };

  const raiz = new THREE.Group();

  /* ---------- pernas (hakama larga + pé) ---------- */
  const listras = (a: number, b: number): CorFn => (x, _y, z) => ((Math.floor(Math.atan2(z, x) * 9) & 1) ? a : b);
  const hakamaPerfil = (r0: number, r1: number, comp: number) => { const p: THREE.Vector2[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; p.push(v2(r0 + (r1 - r0) * Math.pow(t, 1.4) + Math.sin(t * PI) * 0.012, -comp * t)); } p.push(v2(0.001, -comp)); return p; };
  const coxaG = assar(new THREE.LatheGeometry(hakamaPerfil(0.125, 0.18, 0.46), 18), listras(COR.azulEscuro, 0x202b5c));
  const canelaG = unir([
    assar(new THREE.LatheGeometry(hakamaPerfil(0.18, 0.25, 0.4), 18), listras(COR.azulEscuro, 0x202b5c)),
    assar(new THREE.LatheGeometry([v2(0.25, -0.4), v2(0.255, -0.43), v2(0.25, -0.455), v2(0.001, -0.455)], 18), 0x16183a),
    elipsoide(COR.marfim, 0.062, 0.05, 0.07, [0, -0.46, 0.0]),
    elipsoide(COR.couro, 0.07, 0.042, 0.135, [0, -0.5, 0.06]),
    elipsoide(COR.couro, 0.05, 0.038, 0.06, [0, -0.5, 0.17], [-0.3, 0, 0]),
  ]);
  const pernas = [-1, 1].map((s) => {
    const quadril = new THREE.Group();
    quadril.position.set(s * 0.11, 0.98, 0);
    quadril.add(malha(coxaG, materialPano));
    const joelho = new THREE.Group();
    joelho.position.set(0, -0.46, 0);
    joelho.add(malha(canelaG, materialPano));
    quadril.add(joelho);
    raiz.add(quadril);
    return { quadril, joelho };
  });

  /* ---------- tronco (do, obi, kusazuri, sashimono, bainhas) ---------- */
  const tronco = new THREE.Group();
  tronco.position.set(0, 1.0, 0);
  raiz.add(tronco);
  const T: THREE.BufferGeometry[] = [];
  const TP: THREE.BufferGeometry[] = []; // partes de pano
  // do: lamelas pretas com cordões vermelhos entre elas
  for (let i = 0; i < 7; i++) {
    const y = 0.07 + i * 0.07;
    const R = 0.185 + 0.03 * Math.sin((i / 6) * PI * 0.9) - (i === 6 ? 0.02 : 0);
    T.push(...banda(COR.preto, R, 0.016, 0.037, 0, PI * 2, y, { sx: 1.22, sz: 0.86 }));
    T.push(...banda(COR.vermelho, R - 0.006, 0.012, 0.011, 0, PI * 2, y + 0.037, { sx: 1.22, sz: 0.86 }));
  }
  // placa do peito (dourada) e gola
  T.push(...banda(COR.ouro, 0.205, 0.012, 0.03, -0.9, 0.9, 0.36, { sx: 1.22, sz: 0.86 }));
  T.push(...banda(COR.ouro, 0.2, 0.012, 0.022, -0.9, 0.9, 0.22, { sx: 1.22, sz: 0.86 }));
  T.push(...banda(COR.vermelho, 0.17, 0.02, 0.03, 0, PI * 2, 0.56, { sx: 1.1, sz: 0.9 }));
  T.push(...banda(COR.ouro, 0.168, 0.012, 0.012, 0, PI * 2, 0.6, { sx: 1.1, sz: 0.9 }));
  T.push(anelTorus(COR.vermelho, 0.032, 0.011, [0, 0.3, 0.2], [0, 0, 0])); // nó do cordão no peito
  // obi (faixa dourada) com laço atrás
  T.push(...banda(COR.ouro, 0.205, 0.024, 0.04, 0, PI * 2, 0.0, { sx: 1.2, sz: 0.88 }));
  T.push(elipsoide(COR.ouro, 0.06, 0.05, 0.035, [0, 0.0, -0.215]));
  T.push(membro(COR.ouro, [0.02, -0.02, -0.22], [0.09, -0.2, -0.26], 0.017, 0.012));
  T.push(membro(COR.ouro, [-0.02, -0.02, -0.22], [-0.1, -0.17, -0.25], 0.017, 0.012));
  // kusazuri: painéis pendurados na cintura, com a barra dourada
  const paineis = 8;
  for (let k = 0; k < paineis; k++) {
    const c = (k + 0.5) * ((PI * 2) / paineis);
    const a0 = c - (PI / paineis) * 0.82;
    const a1 = c + (PI / paineis) * 0.82;
    for (let j = 0; j < 4; j++) {
      const y = -0.075 - j * 0.092;
      const R = 0.26 + j * 0.034;
      T.push(...banda(j === 3 ? COR.ouro : COR.preto, R, 0.015, 0.046, a0, a1, y, { sx: 1.25, sz: 0.95 }));
      if (j < 3) T.push(...banda(COR.vermelho, R + 0.01, 0.01, 0.014, a0 + 0.02, a1 - 0.02, y - 0.047, { sx: 1.25, sz: 0.95 }));
    }
  }
  // sashimono: haste com bandeira redonda nas costas
  T.push(membro(COR.ouro, [0, 0.1, -0.2], [0, 1.2, -0.27], 0.013, 0.01));
  const bandeira = new THREE.Group();
  TP.push(disco(COR.vermelho, 0.14, 0.014, [0, 1.12, -0.29], [PI / 2, 0, 0]));
  T.push(anelTorus(COR.ouro, 0.14, 0.012, [0, 1.12, -0.29], [0, 0, 0], 28));
  T.push(disco(COR.ouro, 0.05, 0.02, [0, 1.12, -0.298], [PI / 2, 0, 0]));
  T.push(disco(COR.preto, 0.025, 0.024, [0, 1.12, -0.304], [PI / 2, 0, 0]));
  void bandeira;
  // bainhas (katana vazia e wakizashi) presas na faixa, do lado esquerdo
  T.push(membro(COR.preto, [-0.23, 0.02, 0.2], [-0.33, -0.1, -0.66], 0.03, 0.026));
  T.push(anelTorus(COR.ouro, 0.03, 0.008, [-0.23, 0.02, 0.2], [0.35, 0.1, 0]));
  T.push(elipsoide(COR.ouro, 0.03, 0.03, 0.03, [-0.33, -0.1, -0.67]));
  T.push(tubo(COR.vermelho, [[-0.24, 0.0, 0.18], [-0.34, -0.1, 0.1], [-0.3, -0.24, -0.1]], 0.008, 0.008, 12, 5));
  T.push(membro(COR.vermelhoEscuro, [-0.2, 0.07, 0.17], [-0.28, -0.01, -0.34], 0.026, 0.021));
  T.push(membro(COR.azulEscuro, [-0.2, 0.07, 0.17], [-0.17, 0.09, 0.36], 0.017, 0.017));
  T.push(anelTorus(COR.ouro, 0.03, 0.006, [-0.2, 0.07, 0.17], [0.4, 0.1, 0]));
  T.push(elipsoide(COR.ouro, 0.02, 0.02, 0.016, [-0.165, 0.09, 0.38]));
  // sode: ombreiras largas em faixas, penduradas dos dois ombros
  for (const s of [-1, 1]) {
    const a0 = s > 0 ? 0.0 : -PI - 0.0;
    const centro = s > 0 ? PI / 2 : -PI / 2;
    void a0;
    for (let j = 0; j < 5; j++) {
      const y = 0.545 - j * 0.082;
      const R = 0.135 + j * 0.02;
      T.push(...banda(j === 4 ? COR.ouro : COR.preto, R, 0.016, 0.04, centro - 1.45, centro + 1.45, y, { cx: s * 0.32, cz: 0.0 }));
      if (j < 4) T.push(...banda(COR.vermelho, R + 0.012, 0.011, 0.012, centro - 1.4, centro + 1.4, y - 0.041, { cx: s * 0.32 }));
    }
    T.push(elipsoide(COR.ouro, 0.075, 0.03, 0.09, [s * 0.34, 0.585, 0.0]));
    T.push(elipsoide(COR.vermelho, 0.05, 0.022, 0.065, [s * 0.345, 0.6, 0.0]));
  }
  tronco.add(malha(unir(T), materialArmadura));
  tronco.add(malha(unir(TP), materialPano));

  /* ---------- cabeça com kabuto ---------- */
  const cabeca = new THREE.Group();
  cabeca.position.set(0, 0.7, 0.02);
  tronco.add(cabeca);
  const C: THREE.BufferGeometry[] = [];
  const CP: THREE.BufferGeometry[] = [];
  CP.push(membro(COR.pele, [0, -0.16, 0], [0, -0.02, 0], 0.055, 0.052));
  CP.push(elipsoide(COR.pele, 0.105, 0.12, 0.115, [0, 0.03, 0.0], [0, 0, 0], 18));
  for (const sx of [-1, 1]) {
    CP.push(elipsoide(0xf4efe6, 0.02, 0.011, 0.012, [sx * 0.045, 0.052, 0.103]));
    CP.push(elipsoide(0x120808, 0.009, 0.009, 0.01, [sx * 0.045, 0.052, 0.113]));
    CP.push(tubo(0x161010, [[sx * 0.02, 0.07, 0.112], [sx * 0.05, 0.078, 0.108], [sx * 0.075, 0.066, 0.098]], 0.005, 0.003, 8, 5));
  }
  // menpo (máscara vermelha de laca cobrindo o queixo)
  C.push(assar(new THREE.SphereGeometry(1, 20, 10, PI / 2 - 1.05, 2.1, 1.5, 1.05), COR.vermelhoEscuro, [0, 0.03, 0.005], [0.122, 0.135, 0.128]));
  C.push(elipsoide(0x0c0606, 0.04, 0.007, 0.02, [0, -0.045, 0.118]));
  for (const sx of [-1, 1]) C.push(tubo(0x15100c, [[sx * 0.005, -0.012, 0.138], [sx * 0.04, -0.02, 0.128], [sx * 0.085, -0.005, 0.1]], 0.008, 0.003, 10, 5));
  C.push(elipsoide(COR.vermelho, 0.014, 0.018, 0.016, [0, 0.0, 0.128]));
  // tigela do capacete com rebites e nervuras douradas
  C.push(assar(new THREE.SphereGeometry(1, 24, 14, 0, PI * 2, 0, 0.5 * PI), COR.ferro, [0, 0.085, 0], [0.145, 0.125, 0.155]));
  for (const th of [0.35, 0.65, 0.98]) {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const f = (i / n) * PI * 2;
      C.push(elipsoide(COR.ouro, 0.0085, 0.0085, 0.0085, [0.146 * Math.sin(th) * Math.cos(f), 0.085 + 0.126 * Math.cos(th), 0.156 * Math.sin(th) * Math.sin(f)], [0, 0, 0], 6));
    }
  }
  for (let i = 0; i < 8; i++) {
    const f = (i / 8) * PI * 2;
    const pts: V3[] = [];
    for (let k = 0; k <= 5; k++) { const th = 0.04 + (k / 5) * 1.5; pts.push([0.15 * Math.sin(th) * Math.cos(f), 0.085 + 0.13 * Math.cos(th), 0.16 * Math.sin(th) * Math.sin(f)]); }
    C.push(tubo(COR.ouro, pts, 0.0045, 0.0045, 8, 4));
  }
  // aba frontal (mabizashi) e shikoro (proteção do pescoço, em faixas que se abrem)
  C.push(...banda(COR.preto, 0.158, 0.022, 0.013, -1.25, 1.25, 0.082, { cz: 0.004 }));
  C.push(...banda(COR.ouro, 0.168, 0.01, 0.01, -1.2, 1.2, 0.066, { cz: 0.004 }));
  for (let j = 0; j < 4; j++) {
    const y = -0.005 - j * 0.058;
    const R = 0.168 + j * 0.04;
    C.push(...banda(COR.preto, R, 0.014, 0.031, 0.78, PI * 2 - 0.78, y, { cz: -0.012 }));
    if (j < 3) C.push(...banda(COR.vermelho, R + 0.012, 0.01, 0.011, 0.8, PI * 2 - 0.8, y - 0.03, { cz: -0.012 }));
  }
  C.push(...banda(COR.ouro, 0.29, 0.011, 0.013, 0.78, PI * 2 - 0.78, -0.213, { cz: -0.012 }));
  // fukigaeshi: abas dobradas para fora, nos cantos da frente
  for (const s of [-1, 1]) {
    C.push(elipsoide(COR.vermelho, 0.07, 0.06, 0.014, [s * 0.158, 0.012, 0.095], [0, s * 1.0, s * 0.2]));
    C.push(elipsoide(COR.ouro, 0.036, 0.03, 0.017, [s * 0.162, 0.015, 0.1], [0, s * 1.0, s * 0.2]));
  }
  // maedate (crista dourada em V, tipo kuwagata) com medalhão no centro
  for (const s of [-1, 1]) {
    C.push(tubo(COR.ouro, [[s * 0.012, 0.15, 0.148], [s * 0.06, 0.2, 0.152], [s * 0.13, 0.285, 0.14], [s * 0.2, 0.41, 0.11]], 0.017, 0.004, 22, 8));
    C.push(tubo(COR.ouro, [[s * 0.07, 0.205, 0.15], [s * 0.145, 0.235, 0.14], [s * 0.2, 0.3, 0.13]], 0.008, 0.003, 12, 6));
  }
  C.push(disco(COR.ouro, 0.036, 0.014, [0, 0.165, 0.16], [PI / 2, 0, 0]));
  C.push(disco(COR.vermelho, 0.02, 0.018, [0, 0.165, 0.168], [PI / 2, 0, 0]));
  C.push(elipsoide(COR.ouro, 0.02, 0.02, 0.02, [0, 0.205, 0.0], [0, 0, 0], 8));
  cabeca.add(malha(unir(C), materialArmadura));
  cabeca.add(malha(unir(CP), materialPano));

  /* ---------- braços (cinemática inversa para segurar a katana) ---------- */
  const COMP_BRACO = 0.29;
  const COMP_ANTEBRACO = 0.28;
  const bracoG = unir([membro(COR.azulEscuro, [0, 0, 0], [0, COMP_BRACO, 0], 0.07, 0.058), ...banda(COR.ouro, 0.062, 0.008, 0.012, 0, PI * 2, COMP_BRACO - 0.02)]);
  const antebracoG = unir([
    membro(COR.ferro, [0, 0, 0], [0, COMP_ANTEBRACO, 0], 0.052, 0.044),
    ...banda(COR.ouro, 0.052, 0.009, 0.014, 0, PI * 2, 0.06),
    ...banda(COR.ouro, 0.048, 0.009, 0.014, 0, PI * 2, 0.14),
    ...banda(COR.ouro, 0.044, 0.009, 0.014, 0, PI * 2, 0.22),
    elipsoide(COR.vermelhoEscuro, 0.036, 0.1, 0.03, [0, 0.14, 0.04]),
  ]);
  const maoG = unir([elipsoide(COR.ferro, 0.05, 0.055, 0.05, [0, 0, 0]), elipsoide(COR.ouro, 0.045, 0.02, 0.045, [0, 0.04, 0])]);
  const bracos = [-1, 1].map((s) => {
    const sup = malha(bracoG, materialArmadura);
    const inf = malha(antebracoG, materialArmadura);
    const mao = malha(maoG, materialArmadura);
    tronco.add(sup, inf, mao);
    return { s, sup, inf, mao, ombro: v3(s * 0.27, 0.47, 0.0) };
  });

  /* ---------- katana ---------- */
  const kat = geometriaKatana();
  const katana = new THREE.Group();
  katana.add(malha(kat.lamina, materialAco), malha(kat.guarda, materialArmadura));
  tronco.add(katana);
  const pedraMao = new THREE.Group();
  tronco.add(pedraMao);

  /* ---------- animação ---------- */
  const Y = v3(0, 1, 0);
  const orienta = (m: THREE.Object3D, de: THREE.Vector3, ate: THREE.Vector3) => { m.position.copy(de); m.quaternion.setFromUnitVectors(Y, ate.clone().sub(de).normalize()); };
  const qEspada = new THREE.Quaternion();
  const eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const mundo = new THREE.Vector3();

  function aplicar(p: PoseSamurai): void {
    const passo = Math.sin(p.andar);
    const balanco = p.vel;
    // pernas: passo largo com joelho dobrando
    pernas.forEach((pn, i) => {
      const f = Math.sin(p.andar + (i ? PI : 0));
      pn.quadril.rotation.x = f * 0.7 * balanco + p.agachar * 0.35;
      pn.joelho.rotation.x = Math.max(0, -Math.cos(p.andar + (i ? PI : 0))) * 0.8 * balanco + p.agachar * 0.4;
      pn.quadril.rotation.z = (i ? -1 : 1) * 0.03 * balanco;
    });
    // corpo: oscilação, respiração, giro do tronco e inclinação
    tronco.position.y = 1.0 - p.agachar * 0.12 + Math.abs(passo) * 0.03 * balanco + Math.sin(p.respiro * 2.2) * 0.006;
    tronco.rotation.y = p.torcer;
    tronco.rotation.x = p.inclinar + 0.04 * balanco;
    cabeca.rotation.y = -p.torcer * 0.45;
    cabeca.rotation.x = -p.inclinar * 0.5;

    // katana: pose no espaço do tronco
    const e = p.espada;
    let ex = e.x; let ey = e.y; let ez = e.z; let yaw = e.yaw; let elev = e.elev; let roll = e.roll;
    if (p.arremesso >= 0) { ex = -0.26; ey = 0.12; ez = 0.14; yaw = 0.35; elev = -0.55; roll = 0.3; } // na mão esquerda, baixa, enquanto a direita arremessa
    katana.position.set(ex, ey, ez);
    eul.set(-elev, yaw, roll, 'YXZ');
    qEspada.setFromEuler(eul);
    katana.quaternion.copy(qEspada);
    katana.updateMatrix();
    const grip = (z: number) => v3(0, 0, z).applyQuaternion(qEspada).add(v3(ex, ey, ez));
    const frente = grip(-0.085);
    const tras = grip(-0.255);
    const polo = (s: number) => v3(s * 0.7, -0.8, -0.1);

    for (const b of bracos) {
      let alvo = b.s > 0 ? frente : tras; // mão direita perto da guarda, esquerda no fim do cabo
      if (p.arremesso >= 0 && b.s > 0) {
        const k = Math.min(1, p.arremesso);
        const subida = facil(k / 0.55);
        const solta = facil((k - 0.5) / 0.35);
        alvo = v3(0.24 - solta * 0.1, 0.6 - subida * 0.05 - solta * 0.1, -0.28 + solta * 0.8 + (1 - subida) * 0.2);
      } else if (p.arremesso >= 0) {
        alvo = grip(-0.1);
      }
      const r = ik2(b.ombro, alvo, COMP_BRACO, COMP_ANTEBRACO, polo(b.s));
      orienta(b.sup, b.ombro, r.cotovelo);
      orienta(b.inf, r.cotovelo, r.mao);
      b.mao.position.copy(r.mao);
      if (p.pedra && b.s > 0) pedraMao.position.copy(r.mao).add(v3(0, 0.07, 0.02));
    }
    pedraMao.visible = p.pedra;
    // bandeira e haste balançam um pouco com o passo
    tronco.rotation.z = Math.sin(p.andar * 0.5) * 0.015 * balanco;
  }

  function pontaDaLamina(alvo: THREE.Vector3): THREE.Vector3 {
    raiz.updateMatrixWorld(true);
    return katana.localToWorld(alvo.set(0, 0.05, 1.08));
  }

  void mundo;
  void (null as unknown as Osso);
  const contornos = adicionarContorno(raiz, 0xffe0a0, 0.011);
  return { raiz, aplicar, materiais, katana, pontaDaLamina, pedraMao, contornos };
}
