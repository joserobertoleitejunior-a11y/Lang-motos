/** Página de revisão do modelo: mostra o samurai (e os outros modelos) de qualquer ângulo, para conferir o visual. */
import * as THREE from 'three';
import { criarSamurai, poseNeutra, poseGuarda, poseCorte, poseCorteVertical } from './modelos';
import { geometriaBesouro, geometriaSakura, geometriaBambu, geometriaTorii, geometriaToro, geometriaRocha, geometriaPedra, geometriaKoi, geometriaLirio, criarRng } from './cenario';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(640, 640, false);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2b2f38);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x403a30, 1.1));
const sol = new THREE.DirectionalLight(0xfff0d8, 2.2); sol.position.set(-4, 8, 6); scene.add(sol);
const contra = new THREE.DirectionalLight(0x88aaff, 0.9); contra.position.set(4, 5, -6); scene.add(contra);
const chao = new THREE.Mesh(new THREE.CircleGeometry(3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x15171c }));
scene.add(chao);
const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
const s = criarSamurai();
scene.add(s.raiz);
const matV = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x333333, side: THREE.DoubleSide });
const grupoBesouros = new THREE.Group();
[0, 1, 2, 3].forEach((t, i) => {
  [0, 1].forEach((f) => {
    const m = new THREE.Mesh(geometriaBesouro(t as 0 | 1 | 2 | 3, f), matV);
    m.position.set((i - 1.5) * 3.2 + f * 0.0, 0, f * 4.2 - 2.1);
    m.rotation.y = 0.6;
    grupoBesouros.add(m);
  });
});
grupoBesouros.visible = false;
scene.add(grupoBesouros);
const grupoCenario = new THREE.Group();
{
  const rng = criarRng(7);
  const sak = new THREE.Mesh(geometriaSakura(rng), matV); sak.position.set(-9, 0, 0); grupoCenario.add(sak);
  const tor = new THREE.Mesh(geometriaTorii(), matV); tor.position.set(0, 0, -6); grupoCenario.add(tor);
  const toro = geometriaToro();
  const t1 = new THREE.Mesh(toro.pedra, matV); t1.position.set(6, 0, 0); grupoCenario.add(t1);
  const t2 = new THREE.Mesh(toro.chama, new THREE.MeshBasicMaterial({ vertexColors: true })); t2.position.set(6, 0, 0); grupoCenario.add(t2);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(geometriaBambu(), matV); b.position.set(-4 + i * 0.5, 0, 3); grupoCenario.add(b); }
  const r = new THREE.Mesh(geometriaRocha(rng, 1.2), matV); r.position.set(3, 0, 4); grupoCenario.add(r);
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(geometriaPedra(rng), matV); p.position.set(1 + i * 0.8, 0.2, 2); grupoCenario.add(p); }
  const k = new THREE.Mesh(geometriaKoi(), matV); k.position.set(-2, 0.1, 5); grupoCenario.add(k);
  const l = new THREE.Mesh(geometriaLirio(), matV); l.position.set(-1, 0.1, 5); grupoCenario.add(l);
}
grupoCenario.visible = false;
scene.add(grupoCenario);

type Opcoes = { w?: number; h?: number; fundo?: number; semChao?: boolean; semContorno?: boolean; ver?: string; tx?: number; tz?: number; az?: number; el?: number; d?: number; ty?: number; pose?: string; k?: number; andar?: number; vel?: number; fov?: number; pedra?: boolean };
(window as unknown as { vitrine: (o: Opcoes) => string }).vitrine = (o: Opcoes) => {
  const p = poseNeutra();
  p.respiro = 0.5;
  p.andar = o.andar ?? 0; p.vel = o.vel ?? 0; p.pedra = !!o.pedra;
  const k = o.k ?? 0;
  switch (o.pose) {
    case 'corteA': p.espada = poseCorte(k, 1); p.torcer = -0.5 * (k * 2 - 1); break;
    case 'corteB': p.espada = poseCorte(k, -1); p.torcer = 0.5 * (k * 2 - 1); break;
    case 'vertical': p.espada = poseCorteVertical(k); p.inclinar = 0.2 * k; break;
    case 'arremesso': p.arremesso = k; break;
    default: p.espada = poseGuarda(0);
  }
  const largura = o.w ?? 640; const altura = o.h ?? 640;
  renderer.setSize(largura, altura, false); cam.aspect = largura / altura;
  scene.background = new THREE.Color(o.fundo ?? 0x2b2f38); chao.visible = !o.semChao;
  s.aplicar(p);
  s.contornos.forEach((c) => { c.visible = !o.semContorno; });
  s.raiz.visible = !o.ver || o.ver === 'samurai';
  grupoBesouros.visible = o.ver === 'besouros';
  grupoCenario.visible = o.ver === 'cenario';
  const az = o.az ?? 0.5; const el = o.el ?? 0.25; const d = o.d ?? 6; const ty = o.ty ?? 1.0;
  cam.fov = o.fov ?? 35; cam.updateProjectionMatrix();
  const tx = o.tx ?? 0; const tz = o.tz ?? 0;
  cam.position.set(tx + Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, tz + Math.cos(az) * Math.cos(el) * d);
  cam.lookAt(tx, ty, tz);
  renderer.render(scene, cam);
  (window as unknown as { __tri: number }).__tri = renderer.info.render.triangles;
  return canvas.toDataURL('image/png');
};
(window as unknown as { pronto: boolean }).pronto = true;
