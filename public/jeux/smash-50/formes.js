// Fabrique de formes : plusieurs morceaux colorés fondus en un seul maillage, léger pour le casque et le cellulaire.
import * as T from '../mecafab/three.js';
const E = new T.Euler(), Q = new T.Quaternion(), M = new T.Matrix4(), C = new T.Color();
export const boite = (l, h, p) => new T.BoxGeometry(l, h, p);
export const boule = (r, a = 20, b = 14) => new T.SphereGeometry(r, a, b);
export const tube = (r1, r2, h, n = 20) => new T.CylinderGeometry(r1, r2, h, n);
export const pilule = (r, h) => new T.CapsuleGeometry(r, h, 6, 14);
export const anneau = (R, r, arc = Math.PI * 2, n = 28) => new T.TorusGeometry(R, r, 10, n, arc);
export const dome = (r, part = .5) => new T.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI * part);
// Une plaque découpée dans un contour [[x, y], ...], arrondie par une courbe.
export function plaque(points, ep, courbe = true) {
  const s = new T.Shape(), v = points.map(([x, y]) => new T.Vector2(x, y));
  if (courbe) { const c = new T.SplineCurve([...v, v[0]]); s.setFromPoints(c.getPoints(60)); } else s.setFromPoints(v);
  const g = new T.ExtrudeGeometry(s, { depth: ep, bevelEnabled: false, curveSegments: 12 }); g.translate(0, 0, -ep / 2); return g;
}
// morceaux : [géométrie, couleur, [x,y,z], [rx,ry,rz], échelle | [sx,sy,sz]]
export function fondre(morceaux) {
  const pos = [], nor = [], col = [];
  for (const [g0, couleur, p = [0, 0, 0], r = [0, 0, 0], s = 1] of morceaux) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(), e = Array.isArray(s) ? s : [s, s, s];
    M.compose(new T.Vector3(...p), Q.setFromEuler(E.set(...r)), new T.Vector3(...e)); g.applyMatrix4(M); C.set(couleur);
    const a = g.attributes.position.array, b = g.attributes.normal.array;
    for (let i = 0; i < a.length; i++) { pos.push(a[i]); nor.push(b[i]); }
    for (let i = 0; i < a.length / 3; i++) col.push(C.r, C.g, C.b);
    g.dispose();
  }
  const f = new T.BufferGeometry();
  f.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  f.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  f.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return f;
}
export const mat = new T.MeshLambertMaterial({ vertexColors: true });
export const matLustre = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .05 });
export function piece(morceaux, lustre = false, ombre = true) {
  const m = new T.Mesh(fondre(morceaux), lustre ? matLustre : mat); m.castShadow = ombre; m.receiveShadow = !ombre; return m;
}
export function image(l, h, dessin, repete) {
  const c = document.createElement('canvas'); c.width = l; c.height = h; dessin(c.getContext('2d'), l, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (repete) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repete); }
  return t;
}
