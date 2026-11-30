/**
 * Besouros, árvores, portal torii, lanterna de pedra, bambu e pedras do jogo Samurai.
 * Como no samurai: só formas arredondadas (esferas, tubos, anéis). Nada de caixas.
 */
import * as THREE from 'three';
import { assar, unir, elipsoide, membro, tubo, banda, disco, anelTorus, pedraGeo, criarRng, V3 } from './modelos';

const PI = Math.PI;
const v2 = (x: number, y: number) => new THREE.Vector2(x, y);

/* ------------------------------------------------------------------ */
/* Besouros (0 = kabutomushi, 1 = joaninha, 2 = besouro-atlas, 3 = kuwagata gigante) */
/* ------------------------------------------------------------------ */

function pernas(cor: number, escala: number, fase: number, largura: number, grossura = 0.045): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z0 = (0.4 - i * 0.4) * escala;
      const alt = (i + (lado > 0 ? 1 : 0) + fase) % 2 ? 1 : -1; // pernas em oposição, como no passo de um inseto
      const corpo: V3 = [lado * largura * 0.75 * escala, 0.34 * escala, z0];
      const joelho: V3 = [lado * (largura + 0.17) * escala, 0.52 * escala, z0 + alt * 0.1 * escala];
      const pe: V3 = [lado * (largura + 0.36) * escala, 0.03, z0 + alt * 0.22 * escala - (i - 1) * 0.08 * escala];
      out.push(tubo(cor, [corpo, joelho, pe], grossura * 1.35 * escala, grossura * 0.8 * escala, 8, 5));
    }
  }
  return out;
}

export function geometriaBesouro(tipo: 0 | 1 | 2 | 3, fase: number): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  if (tipo === 0) {
    // kabutomushi: besouro-rinoceronte (o nome quer dizer "inseto-capacete"), com um chifre bifurcado
    const s = 1.0;
    p.push(elipsoide(0xd0662a, 0.46, 0.34, 0.66, [0, 0.44, -0.08], [0, 0, 0], 18));
    p.push(tubo(0x6b300e, [[0, 0.77, -0.62], [0, 0.82, -0.1], [0, 0.78, 0.45]], 0.014, 0.014, 10, 5));
    p.push(elipsoide(0x8a4116, 0.34, 0.24, 0.3, [0, 0.47, 0.55]));
    p.push(elipsoide(0x2b130a, 0.2, 0.16, 0.2, [0, 0.38, 0.88]));
    p.push(tubo(0x1d0d06, [[0, 0.42, 0.98], [0, 0.62, 1.2], [0, 0.95, 1.3], [0, 1.15, 1.16]], 0.09, 0.03, 14, 8));
    for (const sx of [-1, 1]) p.push(tubo(0x1d0d06, [[0, 1.1, 1.2], [sx * 0.1, 1.2, 1.18], [sx * 0.2, 1.3, 1.1]], 0.032, 0.012, 8, 5));
    for (const sx of [-1, 1]) p.push(elipsoide(0xffe066, 0.05, 0.05, 0.05, [sx * 0.14, 0.45, 0.99], [0, 0, 0], 8));
    p.push(...pernas(0x2b130a, s, fase, 0.46));
  } else if (tipo === 1) {
    // joaninha: carapaça vermelha redonda com pintas
    const s = 0.8;
    p.push(elipsoide(0xff3a26, 0.5, 0.38, 0.52, [0, 0.4, -0.02], [0, 0, 0], 18));
    p.push(tubo(0x220806, [[0, 0.78, -0.45], [0, 0.8, -0.05], [0, 0.77, 0.42]], 0.012, 0.012, 10, 5));
    for (const [x, z] of [[0.22, 0.12], [-0.22, 0.12], [0.3, -0.2], [-0.3, -0.2], [0.1, -0.34], [-0.1, -0.34]] as [number, number][]) {
      const y = 0.4 + 0.38 * Math.sqrt(Math.max(0, 1 - (x / 0.5) ** 2 - ((z + 0.02) / 0.52) ** 2)) + 0.005;
      p.push(elipsoide(0x160606, 0.09, 0.045, 0.09, [x, y, z], [0, 0, 0], 8));
    }
    p.push(elipsoide(0x1a1010, 0.24, 0.17, 0.2, [0, 0.32, 0.56]));
    for (const sx of [-1, 1]) p.push(elipsoide(0xffffff, 0.05, 0.05, 0.04, [sx * 0.1, 0.38, 0.72], [0, 0, 0], 8));
    p.push(...pernas(0x1a1010, s, fase, 0.5, 0.05));
  } else if (tipo === 2) {
    // besouro-atlas: casca azul-esverdeada e dois chifres
    const s = 1.45;
    p.push(elipsoide(0x25c7b0, 0.5 * s, 0.38 * s, 0.7 * s, [0, 0.55, -0.12], [0, 0, 0], 20));
    p.push(tubo(0x0b4a42, [[0, 0.95, -0.8], [0, 1.0, -0.1], [0, 0.95, 0.6]], 0.02, 0.02, 10, 5));
    p.push(elipsoide(0x13867b, 0.4 * s, 0.28 * s, 0.34 * s, [0, 0.6, 0.62 * s]));
    p.push(elipsoide(0x0b3b37, 0.24 * s, 0.18 * s, 0.22 * s, [0, 0.46, 1.02 * s]));
    p.push(tubo(0x0b3b37, [[0, 0.52, 1.1 * s], [0, 0.8, 1.4 * s], [0, 1.25, 1.5 * s], [0, 1.55, 1.2 * s]], 0.13, 0.035, 16, 8));
    p.push(tubo(0x0b3b37, [[0, 0.8, 0.5 * s], [0, 1.1, 0.8 * s], [0, 1.4, 0.8 * s]], 0.1, 0.03, 12, 8));
    for (const sx of [-1, 1]) p.push(elipsoide(0xffe066, 0.07, 0.07, 0.07, [sx * 0.2, 0.54, 1.15 * s], [0, 0, 0], 8));
    p.push(...pernas(0x0b3b37, s, fase, 0.5, 0.05));
  } else {
    // kuwagata gigante (chefe): mandíbulas enormes, como a crista dourada do capacete
    const s = 2.6;
    p.push(elipsoide(0xb02a3c, 0.52, 0.36, 0.76, [0, 0.46, -0.1], [0, 0, 0], 20));
    p.push(tubo(0x4a0a14, [[0, 0.8, -0.7], [0, 0.85, -0.1], [0, 0.8, 0.5]], 0.025, 0.025, 10, 5));
    p.push(elipsoide(0x6e1424, 0.38, 0.25, 0.3, [0, 0.5, 0.62]));
    p.push(elipsoide(0x3a0a12, 0.34, 0.22, 0.28, [0, 0.42, 0.95]));
    for (const sx of [-1, 1]) {
      p.push(tubo(0xe0a63c, [[sx * 0.16, 0.4, 1.08], [sx * 0.46, 0.42, 1.38], [sx * 0.7, 0.45, 1.62], [sx * 0.55, 0.5, 1.95]], 0.12, 0.03, 18, 8));
      p.push(tubo(0xe0a63c, [[sx * 0.34, 0.42, 1.34], [sx * 0.24, 0.44, 1.6]], 0.05, 0.02, 8, 6));
      p.push(elipsoide(0xff3355, 0.07, 0.07, 0.07, [sx * 0.2, 0.52, 1.05], [0, 0, 0], 8));
    }
    p.push(...pernas(0x3a0a12, 1.15, fase, 0.52, 0.06));
    void s;
  }
  return unir(p);
}

/* ------------------------------------------------------------------ */
/* Árvores e plantas                                                    */
/* ------------------------------------------------------------------ */

export function geometriaSakura(rng: () => number): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  p.push(tubo(0x4a3224, [[0, 0, 0], [0.12, 1.2, 0.05], [-0.16, 2.4, 0.1], [0.2, 3.5, -0.1]], 0.4, 0.13, 20, 9));
  p.push(tubo(0x4a3224, [[0, 2.2, 0], [-1.0, 3.1, 0.3], [-1.8, 3.55, 0.4]], 0.15, 0.05, 12, 7));
  p.push(tubo(0x4a3224, [[0.1, 2.8, 0], [1.2, 3.5, -0.4], [2.0, 3.9, -0.6]], 0.13, 0.045, 12, 7));
  const rosas = [0xf7b3c8, 0xffcddd, 0xf29ab8, 0xffd9e5, 0xf8a8c2];
  const blobs: [number, number, number, number][] = [[0, 4.4, 0, 1.7], [-1.7, 3.9, 0.3, 1.3], [1.8, 4.2, -0.5, 1.4], [0.4, 5.1, -0.4, 1.2], [-0.5, 3.8, 1.2, 1.1], [1.0, 3.7, 1.1, 1.0], [-2.3, 4.4, -0.6, 0.9]];
  for (const [x, y, z, r] of blobs) p.push(elipsoide(rosas[Math.floor(rng() * rosas.length)], r, r * 0.68, r, [x, y, z], [0, 0, 0], 12));
  return unir(p);
}

export function geometriaBambu(): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  p.push(membro(0x4aa35a, [0, 0, 0], [0.05, 6.4, 0], 0.11, 0.075, 7));
  for (let i = 1; i < 6; i += 1) p.push(anelTorus(0x86d68a, 0.1 - i * 0.006, 0.024, [0.008 * i, i * 1.05, 0], [PI / 2, 0, 0], 7));
  for (let k = 0; k < 2; k++) {
    const y = 4.9 + k * 0.9;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2 + k;
      p.push(elipsoide(0x5cc06c, 0.05, 0.012, 0.5, [Math.sin(a) * 0.45, y - 0.15, Math.cos(a) * 0.45], [0.55, a, 0], 5));
    }
  }
  return unir(p);
}

/** Portal torii: dois pilares redondos, viga curva no alto e viga de travamento. */
export function geometriaTorii(): THREE.BufferGeometry {
  const V = 0xc1272d;
  const p: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    p.push(membro(V, [s * 3, 0.4, 0], [s * 2.95, 5.3, 0], 0.36, 0.28, 12));
    p.push(membro(0x1c1c20, [s * 3, 0, 0], [s * 3, 0.5, 0], 0.46, 0.42, 12));
  }
  p.push(tubo(0x1c1c20, [[-4.6, 6.0, 0], [-3.6, 5.62, 0], [0, 5.5, 0], [3.6, 5.62, 0], [4.6, 6.0, 0]], 0.28, 0.28, 30, 10));
  p.push(tubo(V, [[-4.0, 5.55, 0], [0, 5.25, 0], [4.0, 5.55, 0]], 0.2, 0.2, 24, 9));
  p.push(membro(V, [-3.3, 4.25, 0], [3.3, 4.25, 0], 0.17, 0.17, 10));
  p.push(elipsoide(0xe3b84c, 0.3, 0.38, 0.12, [0, 4.8, 0]));
  return unir(p);
}

/** Lanterna de pedra (tōrō). Retorna a pedra e a chama (a chama é desenhada com brilho próprio). */
export function geometriaToro(): { pedra: THREE.BufferGeometry; chama: THREE.BufferGeometry } {
  const cinza = 0x9a9ea6;
  const musgo = 0x6f8a6c;
  const pedra: THREE.BufferGeometry[] = [];
  pedra.push(assar(new THREE.LatheGeometry([v2(0.001, 0), v2(0.62, 0), v2(0.62, 0.1), v2(0.46, 0.2), v2(0.3, 0.26), v2(0.001, 0.26)], 24), (x, y) => (y < 0.12 ? musgo : cinza)));
  pedra.push(membro(cinza, [0, 0.25, 0], [0, 1.0, 0], 0.17, 0.15, 14));
  pedra.push(elipsoide(cinza, 0.27, 0.1, 0.27, [0, 0.68, 0], [0, 0, 0], 16));
  pedra.push(assar(new THREE.LatheGeometry([v2(0.001, 1.02), v2(0.4, 1.02), v2(0.44, 1.08), v2(0.4, 1.14), v2(0.001, 1.14)], 24), cinza));
  pedra.push(elipsoide(cinza, 0.3, 0.3, 0.3, [0, 1.46, 0], [0, 0, 0], 18));
  // telhado curvo
  pedra.push(assar(new THREE.LatheGeometry([v2(0.001, 2.32), v2(0.09, 2.25), v2(0.22, 2.08), v2(0.4, 1.9), v2(0.58, 1.76), v2(0.63, 1.72), v2(0.58, 1.68), v2(0.4, 1.74), v2(0.001, 1.76)], 28), cinza));
  pedra.push(elipsoide(cinza, 0.1, 0.15, 0.1, [0, 2.36, 0], [0, 0, 0], 10));
  return { pedra: unir(pedra), chama: unir([elipsoide(0xffd36a, 0.23, 0.2, 0.23, [0, 1.46, 0], [0, 0, 0], 14)]) };
}

export function geometriaRocha(rng: () => number, raio = 1): THREE.BufferGeometry {
  return unir([
    pedraGeo(0x55635a, raio, rng, 0.78),
    assar(pedraGeo(0x4a574e, raio * 0.55, rng, 0.8), 0x4a574e, [raio * 0.7, 0, raio * 0.3]),
    assar(pedraGeo(0x3f6a42, raio * 0.65, rng, 0.35), 0x3f6a42, [-raio * 0.1, raio * 0.4, 0]),
  ]);
}

export function geometriaPedra(rng: () => number): THREE.BufferGeometry {
  return pedraGeo(0xb6bac4, 0.3, rng, 0.78);
}

export function geometriaPetala(): THREE.BufferGeometry {
  return elipsoide(0xffc4d6, 0.09, 0.015, 0.06, [0, 0, 0], [0, 0, 0], 6);
}

export function geometriaLirio(): THREE.BufferGeometry {
  return unir([disco(0x3e9a4c, 0.55, 0.03, [0, 0, 0]), elipsoide(0xff9fc0, 0.12, 0.07, 0.12, [0.1, 0.06, 0.05], [0, 0, 0], 8)]);
}

export function geometriaKoi(): THREE.BufferGeometry {
  return unir([
    elipsoide(0xff7a1a, 0.14, 0.08, 0.4, [0, 0, 0]),
    elipsoide(0xfff0e0, 0.1, 0.05, 0.16, [0.02, 0.05, 0.05]),
    elipsoide(0xff8a2a, 0.15, 0.015, 0.2, [0, 0, -0.5], [0, 0.25, 0]),
  ]);
}

/** Faixa em arco para o rastro do corte (meia-lua brilhante). */
export function criarRastro(): { malha: THREE.Mesh; definir: (a0: number, a1: number, vida: number) => void } {
  const N = 28;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * 2 * 3), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * 2 * 4), 4));
  const idx: number[] = [];
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const malha = new THREE.Mesh(g, m);
  malha.frustumCulled = false;
  malha.visible = false;
  const definir = (a0: number, a1: number, vida: number) => {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const cor = g.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const a = a0 + (a1 - a0) * t;
      const interno = 0.9 + 0.5 * t;
      const externo = 2.7 + 0.2 * t;
      const s = Math.sin(a);
      const c = Math.cos(a);
      pos.setXYZ(i * 2, s * interno, 0, c * interno);
      pos.setXYZ(i * 2 + 1, s * externo, 0, c * externo);
      const al = Math.pow(t, 1.6) * vida;
      cor.setXYZW(i * 2, 1, 0.95, 0.75, al * 0.15);
      cor.setXYZW(i * 2 + 1, 1, 0.97, 0.85, al);
    }
    pos.needsUpdate = true;
    cor.needsUpdate = true;
  };
  return { malha, definir };
}

export { criarRng };
