/* The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
 */
import {
  Vector3 as N,
  BoxGeometry as xi,
  Group as An,
  Group as Ar,
  MeshStandardMaterial as es,
  DoubleSide as Be,
  Mesh as pe,
  SphereGeometry as Qn,
  CylinderGeometry as ws,
  TorusGeometry as Rr,
  BufferGeometry as De,
  BufferAttribute as me,
  CatmullRomCurve3 as Es,
  Float32BufferAttribute as ce,
  Color as Pt,
  ConeGeometry as Ts,
  Texture as Ae,
  SRGBColorSpace as Le,
  RepeatWrapping as vs,
  MeshBasicMaterial as _i,
  HemisphereLight as Lr,
  DirectionalLight as As,
  CanvasTexture as Cr,
  PlaneGeometry as ts,
} from '../../jeux/mecafab/three.js'

// Scène 3D issue de Ramasse-360.html. Chaque projection crée sa propre distribution.
export function createScene(fh) {
  var Rs = new N()
  function He(i, t, e, n, s, r) {
    let a = (2 * Math.PI * s) / 4,
      o = Math.max(r - 2 * s, 0),
      l = Math.PI / 4
    ;(Rs.copy(t), (Rs[n] = 0), Rs.normalize())
    let c = (0.5 * a) / (a + o),
      h = 1 - Rs.angleTo(i) / l
    return Math.sign(Rs[e]) === 1 ? h * c : o / (a + o) + c + c * (1 - h)
  }
  var Or = class extends xi {
    constructor(t = 1, e = 1, n = 1, s = 2, r = 0.1) {
      if (
        ((s = s * 2 + 1),
        (r = Math.min(t / 2, e / 2, n / 2, r)),
        super(1, 1, 1, s, s, s),
        s === 1)
      )
        return
      let a = this.toNonIndexed()
      ;((this.index = null),
        (this.attributes.position = a.attributes.position),
        (this.attributes.normal = a.attributes.normal),
        (this.attributes.uv = a.attributes.uv))
      let o = new N(),
        l = new N(),
        c = new N(t, e, n).divideScalar(2).subScalar(r),
        h = this.attributes.position.array,
        u = this.attributes.normal.array,
        f = this.attributes.uv.array,
        d = h.length / 6,
        g = new N(),
        x = 0.5 / s
      for (let m = 0, p = 0; m < h.length; m += 3, p += 2)
        switch (
          (o.fromArray(h, m),
          l.copy(o),
          (l.x -= Math.sign(l.x) * x),
          (l.y -= Math.sign(l.y) * x),
          (l.z -= Math.sign(l.z) * x),
          l.normalize(),
          (h[m + 0] = c.x * Math.sign(o.x) + l.x * r),
          (h[m + 1] = c.y * Math.sign(o.y) + l.y * r),
          (h[m + 2] = c.z * Math.sign(o.z) + l.z * r),
          (u[m + 0] = l.x),
          (u[m + 1] = l.y),
          (u[m + 2] = l.z),
          Math.floor(m / d))
        ) {
          case 0:
            ;(g.set(1, 0, 0),
              (f[p + 0] = He(g, l, 'z', 'y', r, n)),
              (f[p + 1] = 1 - He(g, l, 'y', 'z', r, e)))
            break
          case 1:
            ;(g.set(-1, 0, 0),
              (f[p + 0] = 1 - He(g, l, 'z', 'y', r, n)),
              (f[p + 1] = 1 - He(g, l, 'y', 'z', r, e)))
            break
          case 2:
            ;(g.set(0, 1, 0),
              (f[p + 0] = 1 - He(g, l, 'x', 'z', r, t)),
              (f[p + 1] = He(g, l, 'z', 'x', r, n)))
            break
          case 3:
            ;(g.set(0, -1, 0),
              (f[p + 0] = 1 - He(g, l, 'x', 'z', r, t)),
              (f[p + 1] = 1 - He(g, l, 'z', 'x', r, n)))
            break
          case 4:
            ;(g.set(0, 0, 1),
              (f[p + 0] = 1 - He(g, l, 'x', 'y', r, t)),
              (f[p + 1] = 1 - He(g, l, 'y', 'x', r, e)))
            break
          case 5:
            ;(g.set(0, 0, -1),
              (f[p + 0] = He(g, l, 'x', 'y', r, t)),
              (f[p + 1] = 1 - He(g, l, 'y', 'x', r, e)))
            break
        }
    }
  }
  var rh = []
  function al(i, t, e, n) {
    let s = n.split(' '),
      r = 0,
      a = s.map((c) => {
        let [h, u] = c.split('/'),
          f = +u || 1
        return ((r += f), [h, f])
      }),
      o = [[i - 0.08, 'x']],
      l = (t - i) / r
    for (let [c, h] of a) {
      let u = [...c].map((d) =>
          d === d.toUpperCase() ? 4 : 'mpfvsz'.includes(d) ? 0.48 : 1,
        ),
        f = u.reduce((d, g) => d + g)
      for (let d = 0; d < c.length; d++)
        (o.push([i, c[d].toLowerCase()]), (i += (h * l * u[d]) / f))
    }
    ;(o.push([t, 'x']), rh.push({ keys: o, who: e }))
  }
  var Ht = (i, t, e) => al(i, t, 1, e),
    Me = (i, t, e) => al(i, t, 2, e),
    Pn = (i, t, e) => al(i, t, 3, e)
  Ht(4.11, 5.75, 'e ba a sa O/1.4')
  Ht(5.81, 6.99, 'a kOr a kOr')
  Ht(7, 8.64, 'o a siE su a ab')
  Ht(8.72, 9.82, 'a kOr a kOr')
  Ht(9.87, 11.58, 'si a e e re pE')
  Ht(11.66, 12.89, 'a kOr a kOr')
  Ht(12.96, 14.11, 'fe o a pAr')
  Ht(14.18, 16.22, 'fe o u e fOr/3.8')
  Me(17.32, 18.83, 'fe mo po zib')
  Me(18.86, 20.25, 'se zUr se zUr')
  Me(20.27, 22.17, 'voa pa u sit e e zOr')
  Me(22.4, 23.19, 'se sur')
  Me(23.49, 26, 'fe pa e spRe e e me a bU/1.7')
  Me(26.09, 28.92, 'me se e i zem pAr e su tU/1.7')
  Ht(29.18, 31.08, 'ze pa E a mEr/3.3')
  Ht(31.4, 34.17, 'ze pa e pEr pu u vEr/2.6')
  Ht(34.31, 35.68, 'e moa u pU/1.6')
  Ht(35.73, 39.54, 'se e pro me mo kEr/7')
  function ll(i, t, e = !1) {
    let n = i.slice(0, -1),
      s = [
        'ra maS ra maS ra maS u pU/1.35',
        'o zem o zem o zem ka me a dU',
        'sa siAl sa siAl me sa iE e bU',
        'o e eu E dur me eu kEr fU',
        'o spAr o spi o spo u pU',
        'o ri o plEr o vi a dU',
        'ra maS ra maS ra maS u pU/1.35',
        'o zem pa rEi a ot pi bOr el a dU/3',
      ]
    ;(e &&
      ((s[1] = 'o zem o zem o zem a dU/2'),
      (s[4] = s[0]),
      (s[5] = 'o ri o plEr me o rEs dU')),
      n.forEach((r, a) => Pn(r, a == 7 ? t : i[a + 1] - 0.1, s[a])))
  }
  ll([39.67, 42.24, 45, 47.68, 50.23, 52.83, 55.46, 58.12, 61.64], 61.64)
  Ht(63.02, 64.48, 'ra brU le rEd')
  Ht(64.49, 65.54, 'a kOr a kOr')
  Ht(65.57, 67.02, 'u skOl su o sEl')
  Ht(67.04, 68.23, 'a kOr a kOr')
  Ht(68.29, 70.87, 'ra mas e miEt o vEr o bOl')
  Ht(70.91, 73.43, 'ze la pre sio e pOr e u e ko trOl')
  Me(73.52, 76, 'se voa fa se me sa ku pAb')
  Me(76.12, 78.86, 'me kas a e zOk pa drOl mi nAb')
  Me(78.92, 81.58, 've a pra a voAr plu vit ka vA')
  Me(81.66, 84.09, 'pa sus ka u kri a plE mi ieu u sa lO')
  Ht(84.17, 85.83, 've fEr ma pAr/2')
  Me(85.86, 87.65, 've be se e tO/2')
  Pn(87.71, 89.37, 'o e a mEm sAr/2')
  Pn(89.41, 91.52, 'pa a dU me zO/3')
  Pn(91.55, 95.45, 'OU/2 OA/2 Aa/3')
  ll(
    [95.56, 98.15, 100.8, 103.5, 106.09, 108.77, 111.38, 114.04, 118.5],
    118.56,
  )
  Pn(118.59, 126.77, 'oOA/2 aO/1.3 oO/2 oOA/2 aO/1.5 oO/2')
  Ht(127.19, 129.35, 'se pa toa kOtr mOa/2')
  Ht(130.01, 132.41, 'se nu koTr e bOr dEl/2')
  Ht(132.62, 135.12, 'se pa o me naS a tOa/2')
  Ht(135.27, 137.81, 'se not vi not mo dEl/2')
  Ht(138.01, 140.48, 'si u pli u pe o or gEi')
  Ht(140.62, 142.99, 've pli e me bra kroa zE')
  Ht(143.08, 145.77, 'o va pli e otr lIn a sAb')
  Ht(145.89, 149.39, 'o si kan vo se a sE/4')
  Me(151.41, 153.53, 'se soar ze fe e ba lE/1.7')
  Ht(153, 154.11, 'a kOr a kOr')
  Me(154.15, 157.09, 'sOr i e vi aS a va ke u e re mArk tro fOr')
  Ht(157.14, 159.75, 'se voa su rir a koe se ko nE')
  Ht(159.82, 162.45, 'u va dir ke se nor mAl me e fiEr pa rEi')
  Me(162.5, 164.15, 'viE me ko lE/2')
  Ht(164.02, 165.22, 'a kOr a kOr')
  Me(165.23, 166.55, 'a me a mo dO')
  Ht(166.56, 167.91, 'zu bli me tOr')
  Pn(167.92, 170.47, 'o sos in pu e ba pu u e viE')
  Pn(170.48, 176.86, 'me o fo ia zus nu de ke ve gar dE/9')
  ll(
    [176.93, 179.55, 182.17, 184.86, 187.49, 190.12, 192.82, 195.48, 199.6],
    199.61,
    !0,
  )
  for (let i of [199.65, 202.18, 204.8])
    Ht(i, i + (i > 204 ? 4.55 : 2.45), 'ra mas u pU/5')
  for (let i of [209.64, 212.36, 220.1, 222.78])
    (Me(i, i + 1.25, 'ra mas u pU'), Ht(i + 1.27, i + 2.52, 'ra mas u pU'))
  Pn(214.93, 219.94, 'o zem a dU o zem a dU/6')
  Pn(225.52, 228.04, 'o zem pa rEi/2')
  Ht(228.25, 231.76, 'a ot pi bOr el a dU/3')
  var ol = {
    x: [0.85, 0, 0],
    m: [0.74, 0, 0],
    p: [0.68, 0, 0],
    b: [0.71, 0, 0],
    a: [1, 1, 0.88],
    e: [1.04, 0.49, 1],
    i: [1.12, 0.27, 1],
    o: [0.63, 0.76, 0.15],
    u: [0.48, 0.45, 0.08],
    f: [0.87, 0.16, 1],
    v: [0.87, 0.14, 1],
    s: [0.86, 0.19, 1],
    z: [0.82, 0.22, 1],
    r: [0.8, 0.34, 0.52],
    l: [0.9, 0.28, 0.76],
    k: [0.8, 0.34, 0.64],
    t: [0.81, 0.22, 0.9],
    n: [0.87, 0.24, 0.82],
    d: [0.83, 0.27, 0.96],
    g: [0.8, 0.4, 0.75],
  }
  function cl(i, t) {
    i += 0.035
    let e = rh.find(
      ({ keys: h, who: u }) =>
        u & (t ? 1 : 2) && i >= h[0][0] && i < h.at(-1)[0],
    )
    if (!e) return { pose: ol.x, sing: !1 }
    let n = e.keys,
      s = n.findIndex(([h]) => h > i),
      [r, a] = n[s - 1],
      [o, l] = n[s],
      c = Math.max(0, 1 - (o - i) / Math.min(0.085, (o - r) * 0.8))
    return (
      (c = c * c * (3 - 2 * c)),
      {
        pose: ol[a].map(
          (h, u) =>
            (h * (1 - c) + ol[l][u] * c) *
            (u === 1 ? 0.96 + 0.04 * Math.sin(16 * i) : 1),
        ),
        sing: !0,
      }
    )
  }
  var {
      sin: Et,
      cos: be,
      abs: jn,
      sqrt: Fr,
      pow: Ig,
      max: Se,
      min: Ln,
      PI: We,
      atan2: Zg,
    } = Math,
    Pg = N,
    Un = (...i) => new Pg(...i),
    zr = (i) => Ln(1, Se(0, i)),
    Mi = (i) => zr(i) ** 2 * (3 - 2 * zr(i)),
    en = (i, t, e) => i + (t - i) * e,
    ze = [-1, 1],
    un = new Ar(),
    fn = new An()
  un.add(fn)
  var se = (i, t = 0, e = 0, n = 0) => {
      let s = new An()
      return (i.add(s), s.position.set(t, e, n), s)
    },
    hl = new Map()
  function hn(i, t, e, n = 0, s = 0, r = 0) {
    hl.has(e) ||
      hl.set(
        e,
        new es({
          color: e,
          roughness: 0.71,
          side: Be,
          vertexColors: !!t.attributes.color,
        }),
      )
    let a = new pe(t, hl.get(e))
    return (i.add(a), a.position.set(n, s, r), a)
  }
  var Lg = [new Qn(1, 10, 7), new Qn(1, 18, 13), new Qn(1, 36, 25)]
  function kt(i, t, e, n, s, r, a = r, o = r, l = 0) {
    let c = hn(i, Lg[l], t, e, n, s)
    return (c.scale.set(r, a, o), c)
  }
  function nn(i, t, e, n, s, r, a, o, l = 0.008) {
    return hn(i, new Or(r, a, o, 2, l), t, e, n, s)
  }
  function Xe(i, t, e, n, s, r, a, o = r) {
    return hn(i, new ws(r, o, a, 32), t, e, n, s)
  }
  function Us(i, t, e, n, s, r, a) {
    let o = hn(i, new Rr(r, a, 8, 36), t, e, n, s)
    return ((o.rotation.x = We / 2), o)
  }
  function kr(i, t, e, n = !0) {
    let s = new De(),
      r = [],
      a = new me(new Float32Array(i * t * 3), 3)
    s.setAttribute('position', a)
    for (let o = 1; o < t; o++)
      for (let l = 0; l < i - (n ? 0 : 1); l++) {
        let c = o * i + l,
          h = o * i + ((l + 1) % i)
        r.push(c - i, h - i, c, h - i, h, c)
      }
    return (
      s.setIndex(r),
      (s.update = (o) => {
        for (let l = 0; l < t; l++)
          for (let c = 0; c < i; c++)
            a.setXYZ(l * i + c, ...o(c / (n ? i : i - 1), l / (t - 1), l, c))
        return ((a.needsUpdate = !0), s.computeVertexNormals(), s)
      }),
      e ? s.update(e) : (s.dyn = !0),
      s
    )
  }
  function oh(i, t, e, n = 26, s) {
    let r = new Es(e.map(([l, c, h]) => Un(c, l, h))),
      a = r.getPoints((e.length - 1) * 3),
      o = kr(n, a.length, (l, c, h) => {
        let { x: u, y: f, z: d } = a[h],
          g = 2 * We * l
        return s ? s(u, f, d, g) : [u * Et(g), f, d * be(g)]
      })
    return hn(i, o, t)
  }
  function Ge(i, t, e, n = 14, s = 8) {
    let r = new Es(e.map(([c, h, u]) => Un(c, h, u))),
      a = r.getPoints(n),
      o = Un(0, 0, 1),
      l = []
    for (let c = 0; c <= n; c++) {
      let h = r.getTangent(c / n),
        u = Un().crossVectors(h, o).normalize()
      o = Un().crossVectors(u, h).normalize()
      let f = (c / n) * (e.length - 1),
        d = Ln(e.length - 2, Math.floor(f)),
        g = en(e[d][3], e[d + 1][3], f - d)
      l.push([a[c], u.multiplyScalar(g), o.clone().multiplyScalar(g)])
    }
    return hn(
      i,
      kr(s, n + 1, (c, h, u) => {
        let [f, d, g] = l[u]
        return f
          .clone()
          .addScaledVector(d, Et(c * 2 * We))
          .addScaledVector(g, be(c * 2 * We))
          .toArray()
      }),
      t,
    )
  }
  function ul(i, t, e, n, s = n) {
    let r = e.clone().sub(t)
    return (
      i.position.copy(t).lerp(e, 0.5),
      i.scale.set(n, r.length() * 0.5 + n * 0.55, s),
      i.quaternion.setFromUnitVectors(Un(0, 1, 0), r.normalize()),
      i
    )
  }
  var ah = 16756091
  var gl = 3676696,
    Vr = 16755729
  var Dn = 16773069,
    fl = 2634571
  function Ug(i, t) {
    let e = se(i),
      n = t ? 6891536 : 3546396,
      s = t ? ah : 15966573,
      r = t ? 0.206 : 0.236,
      a = t ? 0.245 : 0.259,
      o = t ? 0.212 : 0.225,
      l = (M) =>
        Fr(Se(0, 1 - (M / a) ** 2)) * (1 + (t ? -0.12 : 0.075) * Mi(-M * 8)),
      c = (M, S) =>
        o *
          Fr(
            Se(
              0,
              1 -
                (S / a) ** 2 -
                (M / r / (1 + (t ? -0.12 : 0.075) * Mi(-S * 8))) ** 2,
            ),
          ) +
        0.013 *
          Math.exp(-((jn(M) - 0.105) ** 2 / 0.003 + (S + 0.052) ** 2 / 0.0018)),
      h = kr(64, 45, (M, S) => {
        let I = M * We * 2,
          A = a * Et((S - 0.5) * We),
          w = l(A) * r * Et(I)
        return [w, A, be(I) > 0 ? c(w, A) : o * be(I) * be((S - 0.5) * We)]
      }),
      u = [],
      f = h.attributes.position
    for (let M = 0; M < f.count; M++) {
      let S = jn(f.getX(M)),
        I = f.getY(M),
        A = f.getZ(M),
        w =
          Math.exp(-((S - 0.12) ** 2 / 0.003 + (I + 0.06) ** 2 / 0.002)) *
          zr(A * 6),
        R =
          Mi((I - 0.105) * 9) * 0.42 +
          Mi((-I - 0.15) * 10) * 0.27 +
          (t ? 0 : 0.15 * Mi((-I - 0.055) * 40)),
        b = new Pt(s).lerp(new Pt(15684411), w * 0.72).lerp(new Pt(8006441), R)
      u.push(b.r, b.g, b.b)
    }
    ;(h.setAttribute('color', new ce(u, 3)), hn(e, h, 16777215))
    let d = [],
      g = []
    for (let M of ze) {
      ;(kt(e, s, M * r * 0.98, -0.031, -0.004, 0.042, 0.056, 0.032, 1),
        kt(e, 12936517, M * r, -0.031, 0.022, 0.024, 0.032, 0.012),
        t && kt(e, 16763729, M * 0.206, -0.077, 0.018, 0.012))
      let S = M * (t ? 0.085 : 0.087),
        I = se(e, S, 0.007, c(S, 0) - 0.006)
      I.rotation.y = M * 0.32
      let A = se(I),
        w = t ? 0.064 : 0.059
      ;(kt(A, 8205602, 0, 0.004, 0, w * 1.06, 0.054, 0.027, 1),
        kt(A, 16773851, 0, 0, 0.002, w, 0.048, 0.029, 2))
      let R = se(A, -M * 0.008, 0, 0.03)
      for (let [C, B, O] of [
        [1381671, 1, 0],
        [t ? 1473698 : 10310433, 0.9, 0.002],
        [920855, 0.62, 0.004],
      ]) {
        let z = t ? 0.036 : 0.032
        kt(R, C, 0, 0, O, z * B, z * B, 0.003, 1)
      }
      ;(kt(R, 16775657, -0.011, 0.013, 0.009, 0.008, 0.008, 0.003),
        kt(R, 16772555, 0.01, -0.009, 0.008, 0.003),
        Ge(A, gl, [
          [-M * w, 0, 0.006, 0.001],
          [-M * 0.027, 0.042, 0.014, 0.004],
          [M * 0.015, 0.048, 0.014, 0.005],
          [M * 0.05, 0.027, 0.016, 0.005],
          [M * (w + 0.013), 0.009, 0.013, 2e-4],
        ]))
      let b = se(I, 0, 0.076, -0.004)
      Ge(b, n, [
        [-M * 0.058, -0.006, 0.004, 0.005],
        [-M * 0.035, 0.001, 0.002, t ? 0.011 : 0.017],
        [M * 0.023, 0.012, -0.001, t ? 0.01 : 0.016],
        [M * 0.053, 0.004, -0.014, 0.008],
        [M * 0.071, -0.012, -0.022, 0.001],
      ])
      let v = Ge(I, n, [
        [-M * w, 0.002, 0.011, 0.001],
        [-M * 0.029, -0.012, 0.02, 0.004],
        [M * 0.026, -0.014, 0.021, 0.0046],
        [M * 0.06, -0.003, 0.013, 0.004],
        [M * 0.071, 0.003, 0.01, 1e-4],
      ])
      ;((v.visible = !1),
        d.push({ s: M, brow: b, iris: R, globe: A, lid: v }),
        t ||
          Ge(e, n, [
            [M * 0.001, -0.077, 0.232, 0.011],
            [M * 0.028, -0.076, 0.231, 0.021],
            [M * 0.065, -0.085, 0.217, 0.019],
            [M * 0.093, -0.089, 0.206, 0.013],
            [M * 0.106, -0.078, 0.201, 0.001],
          ]))
    }
    ;(kt(e, s, 0, -0.013, o - 0.009, t ? 0.021 : 0.032, 0.061, 0.023, 1),
      kt(
        e,
        t ? 16751728 : 16028260,
        0,
        -0.045,
        o + 0.014,
        t ? 0.03 : 0.047,
        t ? 0.023 : 0.033,
        t ? 0.026 : 0.043,
        2,
      ))
    for (let M of ze)
      kt(
        e,
        11948857,
        M * (t ? 0.014 : 0.024),
        t ? -0.057 : -0.062,
        o + (t ? 0.031 : 0.045),
        0.005,
        0.0027,
        0.004,
      )
    let x = t ? 11943988 : 10176565,
      m = t ? -0.112 : -0.133,
      p = [x, 4723230, 16772559, 14506594].map(
        (M) => hn(e, kr(25, 6, null, !1), M).geometry,
      )
    function T([M, S, I], A) {
      let w = M * 0.07,
        R = S * 0.055
      p.forEach((b, v) =>
        b.update((C, B) => {
          let O = C * 2 - 1,
            z = Fr(Se(0, 1 - O * O)),
            Z = O * (w + (v === 0 ? 0.006 : 0)),
            V = m + A * O * O * 0.022 + z * (R * 0.25 + 0.001),
            K = R * z + 0.001,
            G =
              v === 0
                ? V + z * 0.005 - B * (K + z * 0.014)
                : v === 1
                  ? V - B * K
                  : v === 2
                    ? V - B * Ln(K * 0.48, 0.011 * I * z)
                    : V - K + Ln(K * 0.26, 0.011) * B * z * z
          return [Z, G, c(Z, G) + 0.002 + v * 0.0016 + z * 0.003]
        }),
      )
    }
    if ((kt(e, n, 0, 0.077, -0.069, r * 1.06, 0.205, 0.198, 2), t)) {
      for (let M of ze)
        for (let S = 0; S < 8; S++) {
          let I = S / 7,
            A = 0.231 - 0.145 * I * I,
            w = 0.099 - 0.337 * I,
            R = 0.046 + 0.021 * I,
            b = [
              [0.022, 0.22, 0.11, 0.021],
              [M * 0.089, 0.237, 0.084 - 0.08 * I, 0.068],
              [M * A * 0.85, 0.146, w + 0.044, 0.062],
              [M * A, 0.044, w, 0.048],
              [M * (A + 0.012), -0.065, w - 0.034, R],
              [M * (A + 0.032), -0.19, w - 0.06, R],
              [M * A, -0.305, w - 0.066, R * 0.92],
              [M * (A + 0.015), -0.42 - 0.064 * I, w - 0.065, 0.036],
              [M * (A - 0.035), -0.5 - 0.095 * I, w - 0.095, 0.001],
            ],
            v = Ge(e, [6891282, 8465938, 5775379, 7546384][S % 4], b, 32, 10)
          ;(g.push([v, M, S]),
            S < 4 &&
              Ge(
                e,
                10175258,
                b
                  .slice(0, 5)
                  .map(([C, B, O, z], Z) => [
                    C + M * z * 0.33,
                    B,
                    O + z * 0.926,
                    Z === 0 || Z === 4 ? 2e-4 : 0.003,
                  ]),
                22,
              ))
        }
      for (let M of ze)
        Ge(
          e,
          7677966,
          [
            [0.019, 0.18, 0.144, 0.009],
            [M * 0.054, 0.219, 0.166, 0.043],
            [M * 0.136, 0.182, 0.154, 0.051],
            [M * 0.187, 0.093, 0.12, 0.04],
            [M * 0.23, 0.021, 0.096, 0.023],
            [M * 0.212, -0.044, 0.097, 0.001],
          ],
          20,
          12,
        )
    } else {
      for (let M of ze) kt(e, n, M * 0.19, 0.084, -0.012, 0.056, 0.123, 0.12, 1)
      for (let M = 0; M < 9; M++) {
        let S = 0.162 - M * 0.039,
          I = 0.202 - 0.062 * (S / 0.17) ** 2
        Ge(
          e,
          M % 2 ? 4531228 : n,
          [
            [S, 0.148, 0.076, 0.023],
            [S - 0.016, I, 0.125, 0.047],
            [S - 0.03, I + 0.054, 0.077, 0.05],
            [S - 0.013, I + 0.05, -0.068, 0.052],
            [S * 0.8, 0.078, -0.211, 0.002],
          ],
          18,
          10,
        )
      }
    }
    return function (M, S, I, A, w, R, b) {
      T(S, I)
      for (let { s: v, brow: C, iris: B, globe: O, lid: z } of d)
        ((C.rotation.z = v * (A * 0.35 + 0.03 * Et(4 * M))),
          (C.position.y = 0.078 - 0.009 * A + 0.005 * Et(3 * M + v)),
          (z.visible = b > 0.72),
          (O.visible = !z.visible),
          (O.scale.y =
            (1 - 0.975 * b) * (1 - 0.11 * Se(0, A) - 0.09 * Se(0, I))),
          (B.position.x = -v * 0.009 + w * 0.013),
          (B.position.y = -0.004 + R * 0.008 + 0.002 * Et(2 * M)))
      for (let [v, C, B] of g) v.rotation.z = 0.018 * Et(4 * M + B * 0.6 + C)
    }
  }
  function Dg(i, t) {
    oh(
      i,
      t ? Vr : 8618378,
      t
        ? [
            [0.795, 0.01, 0.01],
            [0.805, 0.166, 0.119],
            [0.88, 0.164, 0.124],
            [0.99, 0.135, 0.11],
            [1.135, 0.17, 0.145],
            [1.21, 0.172, 0.135],
            [1.283, 0.18, 0.095],
            [1.32, 0.09, 0.085],
            [1.33, 0.01, 0.01],
          ]
        : [
            [0.785, 0.01, 0.01],
            [0.8, 0.228, 0.158],
            [0.92, 0.261, 0.2],
            [1.09, 0.252, 0.193],
            [1.265, 0.246, 0.16],
            [1.35, 0.236, 0.122],
            [1.383, 0.144, 0.105],
            [1.39, 0.005, 0.01],
          ],
      t ? 80 : 38,
      (r, a, o, l) => [
        r * Et(l) * (t ? 1 + 0.01 * be(l * 40) : 1),
        a,
        o * be(l) + (t ? 0.013 : 0.03) * Et((a - 0.78) * 6),
      ],
    )
    let s = t ? 1.319 : 1.39
    if ((Xe(i, t ? 13332488 : 4802134, 0, s, 0, 0.091, 0.031, 0.1), t)) {
      for (let r = 0; r < 3; r++)
        Us(i, 16759326, 0, s + 0.013 - r * 0.012, 0, 0.09 + 0.004 * r, 0.006)
      for (let r = -3; r <= 3; r++) {
        let a = r * 0.23
        for (let o of ze) {
          let l = []
          for (let c = 0; c < 37; c++) {
            let h = c / 36,
              u = a + o * 0.033 * be(c * 1.5),
              f = h * 4,
              d = Math.floor(f) + 2,
              g = f % 1,
              x = en(l[d]?.[1] || 0, 0, g),
              m = [0.164, 0.135, 0.17, 0.172, 0.18],
              p = [0.126, 0.11, 0.145, 0.135, 0.095],
              T = [0.88, 0.99, 1.135, 1.21, 1.283]
            l.push([
              en(m[d - 2], m[Ln(4, d - 1)], g) * Et(u),
              en(T[d - 2], T[Ln(4, d - 1)], g),
              en(p[d - 2], p[Ln(4, d - 1)], g) * be(u) +
                0.013 * Et((en(T[d - 2], T[Ln(4, d - 1)], g) - 0.78) * 6) +
                0.002,
              0.003,
            ])
          }
          Ge(i, 16760617, l, 39, 5)
        }
      }
    } else {
      kt(i, 7104624, 0, 1.35, -0.125, 0.246, 0.119, 0.089, 1)
      for (let r of ze)
        Ge(i, 12301740, [
          [r * 0.08, 1.41, 0.035, 0.009],
          [r * 0.073, 1.355, 0.135, 0.007],
          [r * 0.066, 1.26, 0.197, 0.006],
          [r * 0.05, 1.18 + 0.018 * r, 0.219, 0.006],
        ])
      for (let r = 0; r < 3; r++)
        nn(
          i,
          [5526376, 15243346, 15848607][r],
          0,
          1.156 - r * 0.025,
          0.225,
          0.161,
          0.015,
          0.006,
          0.003,
        )
    }
  }
  function lh(i) {
    let t = se(fn),
      e = se(t, 0, 0.81, 0),
      n = se(e, 0, -0.81, 0),
      s = i ? 1.573 : 1.691,
      r = se(n, 0, s, 0),
      a = se(r),
      o = Ug(a, i),
      l = i ? ah : 15966573,
      c = i ? Vr : 8618378
    ;(Dg(n, i),
      Xe(n, l, 0, s - 0.22, 0, i ? 0.065 : 0.094, 0.247),
      kt(t, fl, 0, 0.805, 0, i ? 0.177 : 0.222, 0.122, 0.124, 1))
    let h = [],
      u = [],
      f = []
    for (let g of ze) {
      let x = se(t, (i ? 0.089 : 0.106) * g, 0.78, 0)
      ;((x.rotation.z = g * (i ? 0.055 : 0.084)),
        (x.userData.keep = !0),
        u.push(x),
        oh(
          x,
          fl,
          [
            [-0.7, 0.068, 0.071],
            [-0.64, 0.066, 0.073],
            [-0.41, 0.072, 0.081],
            [-0.34, 0.076, 0.078],
            [-0.13, i ? 0.084 : 0.108, 0.102],
            [0.03, i ? 0.084 : 0.107, 0.112],
            [0.09, 0.04, 0.064],
          ],
          16,
        ))
      let m = se(x, 0, -0.71, 0.036)
      ;((m.rotation.y = g * 0.17),
        nn(m, 15976341, 0, -0.039, 0.006, 0.147, 0.054, 0.263, 0.025),
        nn(
          m,
          i ? 9520167 : 5518131,
          0,
          0.008,
          0.003,
          0.154,
          0.115,
          0.256,
          0.05,
        ))
      for (let R = 0; R < 3; R++)
        nn(m, Dn, 0, 0.066, 0.031 * R, 0.079, 0.009, 0.01, 0.004)
      let p = Un((i ? 0.164 : 0.229) * g, i ? 1.233 : 1.294, 0),
        T = kt(n, c, 0, 0, 0, 1, 1, 1, 1),
        M = kt(n, c, 0, 0, 0, 1, 1, 1, 1),
        S = kt(n, i ? c : l, 0, 0, 0, i ? 0.054 : 0.066),
        I = kt(n, l, 0, 0, 0, 1, 1, 1, 1),
        A = se(n)
      ;((A.userData.keep = !0), f.push(A))
      let w = kt(A, l, 0, 0.006, 0, 0.052, 0.064, 0.034, 1)
      for (let R = 0; R < 4; R++) {
        let b = (R - 1.5) * 0.024
        kt(
          A,
          l,
          b,
          0.065 - 0.005 * jn(R - 1.7),
          0.009,
          0.0135,
          0.046 - jn(R - 1.7) * 0.007,
          0.015,
          1,
        ).rotation.z = -b * 3
      }
      ;((kt(A, l, -g * 0.048, 0.018, 0.015, 0.019, 0.044, 0.018, 1).rotation.z =
        g * 0.72),
        i && A.scale.setScalar(0.9),
        h.push((R, b, v = 0) => {
          let C = Un(...R),
            B = C.clone().sub(p),
            O = B.length(),
            z = B.normalize(),
            Z = Un(g * 0.6, -1, -0.43)
          Z.addScaledVector(z, -z.dot(Z)).normalize()
          let V = p
            .clone()
            .lerp(C, 0.5)
            .addScaledVector(
              Z,
              Fr(Se(0.001, (i ? 0.284 : 0.307) ** 2 - O * O * 0.25)),
            )
          ;(S.position.copy(V),
            ul(T, p, V, i ? 0.076 : 0.098),
            ul(
              M,
              V,
              i ? V.clone().lerp(C, 0.48) : p.clone().lerp(V, 0.46),
              i ? 0.06 : 0.077,
            ),
            i || (M.material = S.material),
            ul(I, V, C, i ? 0.043 : 0.061),
            A.position.copy(C),
            A.rotation.set(v, 0, b, 'ZXY'))
        }))
    }
    let d = se(n)
    return (
      nn(d, 2041658, 0, 0, 0, 0.104, 0.19, 0.018, 0.008),
      nn(d, 9427949, 0, 0, -0.01, 0.092, 0.171, 0.004),
      kt(d, 329748, 0.03, 0.068, 0.011, 0.013, 0.013, 0.004),
      {
        p: t,
        body: e,
        chest: n,
        neck: r,
        express: o,
        arms: h,
        phone: d,
        h: s,
        legs: u,
        hands: f,
      }
    )
  }
  var Br = lh(!0),
    Ps = lh(!1),
    Hr = 10834732,
    Ds = 2325376,
    as = 13056548
  function _l(i) {
    let t = se(i),
      e = [as, Dn, Ds, Vr, 2505051]
    for (let n = 0; n < 6; n++) Xe(t, e[n % 5], 0, -0.032 * n, 0, 0.045, 0.033)
    kt(t, as, 0, -0.192, 0, 0.046, 0.05, 0.049, 1)
    for (let n = 0; n < 3; n++)
      Xe(t, e[n + 1], 0, -0.196, 0.04 + 0.032 * n, 0.042, 0.035).rotation.x =
        We / 2
    return (kt(t, as, 0, -0.196, 0.119, 0.042, 0.042, 0.047), t)
  }
  var tn = se(fn, 0, -1.45, -0.73),
    bi = se(tn, 0, 0.76, 0)
  Xe(tn, Hr, 0, 0.73, 0, 0.367, 0.051)
  Us(tn, 15113046, 0, 0.752, 0, 0.36, 0.008)
  Xe(tn, Hr, 0, 0.355, 0, 0.058, 0.72, 0.073)
  Xe(tn, Hr, 0, 0.03, 0, 0.24, 0.06, 0.28)
  Xe(bi, Dn, -0.068, 0.019, 0.03, 0.153, 0.035, 0.119)
  Us(bi, Ds, -0.068, 0.036, 0.03, 0.141, 0.003)
  for (let i = 0; i < 14; i++)
    kt(
      bi,
      i % 2 ? 11558955 : 15242571,
      -0.078 + 0.081 * Et(i * 12),
      0.038,
      0.03 + 0.074 * Et(i * 4),
      0.004 + 0.003 * (i % 3),
      0.006,
      0.009,
    )
  Xe(bi, Ds, 0.147, 0.076, -0.082, 0.064, 0.15, 0.056)
  Xe(bi, gl, 0.147, 0.152, -0.082, 0.058, 0.004)
  Us(bi, Ds, 0.211, 0.084, -0.082, 0.043, 0.01).rotation.x = 0
  var Is = _l(Br.chest),
    dl = se(fn),
    Si = se(Ps.chest),
    Ls = se(Ps.chest)
  Xe(Si, Hr, 0, 0, 0, 0.016, 1.41)
  nn(Si, as, 0, -0.623, 0, 0.34, 0.067, 0.081)
  for (let i = -8; i <= 8; i++)
    nn(Si, 15055735, i * 0.019, -0.696, 0, 0.018, 0.1, 0.072, 0.005)
  kt(Ls, 3289153, 0, -0.233, 0, 0.17, 0.212, 0.148, 1)
  Xe(Ls, 3683398, 0, -0.05, 0, 0.058, 0.15, 0.025)
  Us(Ls, as, 0, -0.038, 0, 0.05, 0.012)
  for (let i = 0; i < 5; i++)
    nn(dl, [Ds, Dn, as, fl, Vr][i], 0, i * 0.045, 0, 0.306, 0.05, 0.22, 0.024)
  var os = se(fn)
  nn(os, 5085856, 0, -0.17, 0, 0.514, 0.355, 0.03, 0.015)
  for (let i of [-0.033, -0.063, -0.298, -0.33])
    nn(os, Dn, 0, i, 0.016, 0.512, 0.012, 0.004, 0.002)
  function Ng() {
    let i = se(fn),
      t = se(i, 0, 0.326, 0.171),
      e = 15365160
    ;(kt(i, e, 0, 0.228, -0.034, 0.15, 0.154, 0.244, 1),
      kt(t, e, 0, 0, 0, 0.169, 0.145, 0.151, 1),
      kt(t, Dn, 0, -0.05, 0.066, 0.137, 0.093, 0.091, 1))
    for (let o of ze) {
      let l = hn(t, new Ts(0.079, 0.17, 12), e, o * 0.113, 0.115, -0.019)
      ;((l.rotation.z = -o * 0.36),
        (hn(
          t,
          new Ts(0.045, 0.107, 12),
          14315598,
          o * 0.114,
          0.131,
          0.009,
        ).rotation.z = -o * 0.36),
        kt(t, 2692133, o * 0.072, 0.013, 0.132, 0.033, 0.043, 0.02, 1),
        kt(t, Dn, o * 0.072 - 0.007, 0.024, 0.151, 0.009),
        kt(t, Dn, o * 0.032, -0.048, 0.144, 0.041, 0.031, 0.03))
      for (let c = 0; c < 3; c++)
        Ge(
          t,
          gl,
          [
            [o * 0.044, -0.056, 0.171, 0.002],
            [o * 0.1, -0.052, 0.179, 0.0015],
            [o * 0.19, -0.072 + 0.026 * c, 0.17, 4e-4],
          ],
          5,
          4,
        )
    }
    kt(t, 8730660, 0, -0.037, 0.175, 0.018, 0.013, 0.008)
    let n = se(i, 0, 0.228, -0.212)
    Ge(
      n,
      e,
      [
        [0, 0, 0, 0.043],
        [0, 0.06, -0.12, 0.041],
        [0, 0.266, -0.14, 0.038],
        [0, 0.367, -0.093, 0.035],
        [0, 0.36, -0.03, 0.022],
      ],
      18,
    )
    let s = []
    for (let o of ze)
      for (let l of ze)
        s.push([
          kt(i, Dn, o * 0.082, 0.089, l * 0.145, 0.058, 0.096, 0.061, 1),
          o,
          l,
        ])
    t.userData.keep = !0
    let r = t.children.filter((o) => o.material?.color.getHex() === 2692133)
    for (let o of r) o.userData.r = o.scale.y
    let a = _l(t)
    return (
      a.position.set(0, -0.086, 0.181),
      a.scale.setScalar(0.78),
      (a.rotation.z = 0.24),
      (o) => {
        let l = 0.378 * o + 0.72 * Et(0.21 * o) + 0.3 * Et(0.62 * o),
          c = We + 1.06 * Et(l),
          h = be(l),
          u = Ig(Se(0, be(2 * l)), 12) * (0.5 + 0.5 * Et(o * 0.4)),
          f = 1 - 0.97 * ml(o % 4.28, 2, 2.22, 0.096)
        for (let d of r) d.scale.y = d.userData.r * f
        ;(i.position.set(
          1.59 * Et(c),
          -1.45 + 0.034 * jn(Et(8 * o)) + 0.19 * u,
          -1.59 * be(c),
        ),
          (i.rotation.y = -c + 1.26 * Math.tanh(5 * h)),
          (t.rotation.y = -0.65 * Math.tanh(4 * h) + 0.25 * Et(2 * o)),
          (t.rotation.z = 0.16 * Et(2.8 * o)),
          (t.rotation.x = 0.32 * u - 0.38 + 0.14 * Et(5 * o)))
        for (let [d, g, x] of s)
          ((d.position.z = x * 0.145 + g * x * 0.072 * Et(o * 8)),
            (d.position.y = 0.089 + 0.051 * Se(0, g * x * be(o * 8))))
        ;((n.rotation.z = Et(5 * o) * 0.6), (n.rotation.x = 0.23 * be(7 * o)))
      }
    )
  }
  var Og = Ng()
  for (let i = 0; i < 5; i++) {
    let t = se(
        fn,
        (i % 2 ? 1 : -1) * (1.17 + 0.05 * i),
        -1.39,
        -0.79 + i * 0.453,
      ),
      e = _l(t)
    ;((t.rotation.y = i * 2.14), (e.rotation.z = We / 2))
  }
  var pl = []
  for (let i = 0; i < 48; i++)
    pl.push(kt(fn, 16769696, 0, 0, 0, 0.0011 + (i % 5) * 31e-5))
  function ml(i, t, e, n = 0.42) {
    return Mi((i - t) / n) * Mi((e - i) / n)
  }
  var Fg = 1.45
  function xl(i) {
    let t = (w, R, b) => ml(i, w, R, b),
      e = t(60.8, 128.2, 2.85),
      n = t(167, 234, 7),
      s = t(38.5, 62.9, 1.5) + t(94.6, 126.9, 1.5) + t(175.4, 225.9, 1.5),
      r = t(161.7, 169, 1.43) + t(223.9, 236, 2.3),
      a = t(142.6, 150.8, 1),
      o = t(150.9, 154.7, 0.55),
      l = t(154.63, 157.36, 0.46),
      c = t(-2, 15.5, 1.53) + t(61.7, 75.5, 1.63),
      h = t(2.34, 10.24, 1),
      u = ((i - 39.67) * We * 2) / 0.658,
      f = Et(u * 0.5),
      d = 0.5 + 0.5 * Et(u),
      g = t(2, 17, 2) + t(62, 74.2, 1.6),
      x = t(14, 38, 2) + t(67, 89, 2) + t(126, 142, 2),
      m =
        t(26, 39.9, 2) +
        t(78, 95, 2) +
        t(126, 142, 2) +
        t(156.7, 162, 1) +
        t(169, 177, 2) +
        r,
      p = t(38.9, 62.6, 1.75) + t(94.9, 126.9, 1.75) + t(176.3, 225.8, 1.6),
      T = t(38.75, 62.2, 0.88) + t(94.6, 126.86, 1.2) + t(150, 234, 1.4)
    ;((tn.position.z = -0.69 + 0.28 * T),
      (tn.position.x = 0.018 + 1.34 * T),
      (bi.visible = i < 39.25 || (i > 62 && i < 95)),
      (dl.visible = i >= 95 && i < 151),
      dl.position.set(tn.position.x, -0.657, tn.position.z))
    let M = 1.46 + 0.41 * p - 0.37 * m + 0.17 * a + 0.38 * (o + l),
      S = 0.438 + 0.108 * p - 0.076 * m - 0.182 * r + 0.06 * a,
      I = cl(i, !0),
      A = cl(i, !1)
    for (let w of [!0, !1]) {
      let R = w ? Br : Ps,
        { p: b, body: v, chest: C, neck: B, express: O, arms: z, h: Z } = R,
        V = w ? 1 : -1,
        K = w ? 0 : 2.4,
        G = Et(3.17 * i + K),
        it = w ? I : A,
        ut = w ? A : I,
        yt = t(w ? 17 : 4, w ? 29 : 17, 1) + t(w ? 74 : 63, w ? 84 : 74, 1),
        Ot = 0.007 * G + s * 0.043 * d,
        Gt = Et(2 * i + K),
        X = Et(i * 3.4 + K),
        j = x * (w ? 0.8 : 1),
        mt =
          (w
            ? t(6.85, 9.38) + t(68.26, 71.17) + t(116, 118) + t(153.7, 155.4)
            : c + t(18.98, 22.65) + t(74.67, 77.47) + o) +
          a * 0.67,
        et =
          Se(0, 1 - mt) * zr(0.53 + 0.37 * Gt + yt * 0.42 + 0.5 * r - 0.22 * s),
        wt = s * 0.04 * f,
        At = w
          ? t(-2, 4.33, 3.89) + t(61.9, 65.9, 1.94)
          : t(11.5, 18, 2.9) * 0.33
      ;(b.position.set(
        -V * (S + At * 0.61) + wt + (w ? -0.045 : 0) * r,
        -Fg,
        M * -1 -
          0.345 * At +
          (w ? 0.046 : -0.046) * r +
          Et(i * 2.18 + K) * 0.019,
      ),
        (b.rotation.y =
          V *
          (0.29 + 0.11 * et + 0.152 * Et(u * 0.5) * s - 0.23 * a - 0.36 * r)),
        (v.rotation.z =
          0.014 * G + 0.067 * s * f + V * (0.04 * et - 0.024 * g + 0.012 * r)),
        (v.rotation.x = 0.033 * G + 0.045 * mt + 0.025 * (1 - yt)),
        (v.position.y = 0.81 + Ot),
        (B.rotation.order = 'YXZ'),
        (B.rotation.y =
          V * (0.022 + 0.345 * et - 0.26 * r) + 0.058 * Et(2.22 * i + K)),
        (B.rotation.x =
          0.061 +
          (w ? -0.075 : 0.117) * et +
          0.252 * mt +
          0.032 * Et(4.87 * i + K) +
          0.033 * s * Et(u) +
          0.068 * j -
          0.09 * ml(i, 170.5, 176.98, 1.35)),
        (B.rotation.z =
          0.044 * Gt + 0.075 * V * et + 0.1 * s * f - V * 0.29 * r))
      let Ft = Se(
          0,
          1 - jn(((i + K) % 3.61) - 1.22) / 0.106,
          1 - jn(((i + K) % 5.11) - 3.16) / 0.113,
          t(166.2, 167.46, 0.24),
          t(230.16, 235, 0.65),
        ),
        jt = Bg(
          0.31 +
            0.49 * s +
            0.55 * r +
            0.35 * t(154, 176, 2) -
            0.92 * g * (w ? 1 : 0.39) -
            0.61 * j +
            0.07 * G,
        ),
        Vt = w
          ? g * 0.84 - 0.77 * j - 0.19 * jt
          : -0.47 * g - 0.81 * j + 0.12 * s
      ;(O(
        i,
        it.pose,
        jt,
        Vt,
        V * et * (1 - 0.58 * r),
        -mt + (w ? 0.41 : -0.39) * et,
        Ft,
      ),
        (R.phone.visible = !w && c > 0.02))
      let Kt = [],
        U = 0.35 * At + 0.12 * s + 0.18 * o,
        Ie = Et(u * 0.5 + K)
      for (let Ct = 0; Ct < 2; Ct++) {
        let dt = ze[Ct],
          pt = R.legs[Ct],
          Xt = U * Se(0, dt * Ie)
        ;((pt.rotation.x = dt * U * be(u * 0.5 + K) * 0.49),
          (pt.position.y = 0.78 + 0.183 * Xt),
          (pt.rotation.z = dt * (w ? 0.055 : 0.084) + 0.099 * s * f),
          (pt.children[1].rotation.x = -pt.rotation.x))
      }
      for (let Ct = 0; Ct < 2; Ct++) {
        let Y = function (ot, bt, Tt, ft, zt, Rt) {
            ;((St = en(St, ot, Rt)),
              (E = en(E, bt, Rt)),
              (_ = en(_, Tt, Rt)),
              (F = en(F, ft, Rt)),
              (J = en(J, zt, Rt)))
          },
          dt = ze[Ct],
          pt = dt === V,
          Xt = Et(u * 0.5 + K + dt * 1.58),
          St = dt * (w ? 0.22 : 0.29),
          E = 0.801 + 0.017 * X,
          _ = 0.112,
          F = -dt * 2.94,
          J = 0.24,
          q = it.sing ? 0.85 : 0.31,
          gt =
            (0.42 + 0.43 * Et(i * 2.3 + Ct * 2.7 + K)) *
            (1 - 0.68 * g) *
            (1 - 0.64 * yt)
        ;(Y(
          dt * (0.29 + 0.076 * Gt),
          1.093 + 0.068 * X,
          0.346,
          -dt * 1.13,
          1.21,
          gt,
        ),
          w
            ? (Y(dt * 0.151, 0.98, 0.153, -dt * 3.42, 0.58, g),
              pt && Y(0.164, 1.277 + 0.068 * Gt, 0.349, -0.14, 0.15, h),
              Y(
                -dt * 0.111,
                1.096 + 0.052 * dt,
                0.224,
                -dt * 4.63,
                0.08,
                t(9.4, 15.45, 0.88) +
                  t(70.11, 74.46, 0.64) +
                  t(126.5, 141.97, 1.1),
              ))
            : (Y(dt * 0.057, 1.047 + 0.04 * X, 0.351, -dt * 0.35, 0.38, c),
              pt &&
                (Y(-0.278 + 0.128 * Et(5 * i), 1.08, 0.28, -0.1, 0.53, o),
                Y(-0.37, 0.834, 0.183, 2.85, 0, l))))
        let st =
          t(26.1, 30.2, 0.88) +
          t(34, 39.7, 0.95) +
          t(83.9, 88.1, 0.68) +
          t(169.3, 177.1, 1.81)
        pt ||
          Y(
            dt * 0.07,
            1.14 + (w ? 0 : 0.068),
            w ? 0.188 : 0.251,
            dt * 1.07,
            -0.15,
            st,
          )
        let ht = t(95, 126, 2) * (0.5 + 0.5 * Gt) + t(197, 221, 2) * 0.95
        ;(Y(
          dt * (0.328 + 0.088 * Xt),
          1.192 + 0.203 * Xt + 0.07 * d + 0.257 * ht,
          0.275 + 0.099 * Gt,
          -dt * (0.8 - 0.57 * Xt - 0.25 * ht),
          0.5 + Xt * 0.49,
          s,
        ),
          pt ||
            Y(
              dt * 0.078,
              1.109 + (w ? 0 : 0.075),
              w ? 0.205 : 0.255,
              dt * 1.04,
              -0.15,
              t(42.1, 44.9, 0.66) +
                t(98, 100.8, 0.68) +
                t(179, 182, 0.67) +
                t(214.5, 219.7, 0.81),
            ),
          pt &&
            Y(dt * 0.231, 1.11 + 0.06 * Et(3.4 * i), 0.373, -dt * 0.8, 0.24, a),
          pt
            ? Y(dt * 0.29, 1.019, w ? -0.142 : 0.26, -dt * 2.67, 0.26, r)
            : Y(dt * 0.098, 1.087, w ? 0.19 : 0.241, dt * 0.92, -0.13, r),
          z[Ct]([St, E, _], F, J))
        let Bt = R.hands[Ct],
          Q = w ? (pt ? Se(h, a) : 0) : Se(c, pt ? Se(o, l, a) : 0)
        for (let ot = 1; ot <= 4; ot++) {
          let bt = Bt.children[ot]
          ;((bt.rotation.x = -1.36 * Q),
            (bt.position.z = 0.009 - 0.032 * Q),
            (bt.position.y = 0.065 - 0.005 * jn(ot - 2.7) - 0.021 * Q))
        }
        ;((Bt.children[5].rotation.x = -0.83 * Q), Kt.push([St, E, _]))
      }
      w
        ? ((Is.visible = h > 0.06),
          Is.position.set(...Kt[1]),
          (Is.position.z -= 0.025),
          (Is.position.y += 0.041),
          Is.rotation.set(0.18, Et(4 * i), 0.28 * Et(5 * i)))
        : (R.phone.position.set(0, Kt[0][1] + 0.055, Kt[0][2] - 0.013),
          (R.phone.rotation.x = 0.302),
          (Si.visible = o > 0.05),
          Si.position.set(...Kt[0]),
          (Si.position.y -= 0.32),
          (Si.rotation.z = 0.38 * Et(i * 5)),
          (Ls.visible = l > 0.05),
          Ls.position.set(...Kt[0]))
    }
    ;((os.visible = a > 0.02),
      os.position.set(0, -0.28 + 0.066 * Et(3.4 * i), -M + 0.348),
      (os.scale.x = 0.49 + 0.51 * (1 - t(146, 151, 0.87))),
      (os.rotation.x = 0.17 * Et(3.3 * i)),
      Og(i))
    for (let w = 0; w < pl.length; w++) {
      let R = w * 1.733 + 0.06 * i,
        b = 1.55 + 0.65 * Et(w * 85)
      pl[w].position.set(
        Et(R) * b,
        0.07 + 0.963 * Et(i * 0.52 + w * 6.76),
        be(R) * b,
      )
    }
    return [
      1 - 0.54 * e,
      1 - 0.465 * e - 0.175 * n,
      1 - 0.18 * e - 0.235 * n,
      Br.p.position.x,
      Br.p.position.z,
      Ps.p.position.x,
      Ps.p.position.z,
      tn.position.x,
      tn.position.z,
      We + 1.06 * Et(0.378 * i + 0.72 * Et(0.21 * i) + 0.3 * Et(0.62 * i)),
    ]
  }
  function Bg(i) {
    return Ln(0.97, Se(-0.84, i))
  }
  function hh(i, t = !1) {
    let e = i[0].index !== null,
      n = new Set(Object.keys(i[0].attributes)),
      s = new Set(Object.keys(i[0].morphAttributes)),
      r = {},
      a = {},
      o = i[0].morphTargetsRelative,
      l = new De(),
      c = 0
    for (let h = 0; h < i.length; ++h) {
      let u = i[h],
        f = 0
      if (e !== (u.index !== null))
        return (
          console.error(
            'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
              h +
              '. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.',
          ),
          null
        )
      for (let d in u.attributes) {
        if (!n.has(d))
          return (
            console.error(
              'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
                h +
                '. All geometries must have compatible attributes; make sure "' +
                d +
                '" attribute exists among all geometries, or in none of them.',
            ),
            null
          )
        ;(r[d] === void 0 && (r[d] = []), r[d].push(u.attributes[d]), f++)
      }
      if (f !== n.size)
        return (
          console.error(
            'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
              h +
              '. Make sure all geometries have the same number of attributes.',
          ),
          null
        )
      if (o !== u.morphTargetsRelative)
        return (
          console.error(
            'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
              h +
              '. .morphTargetsRelative must be consistent throughout all geometries.',
          ),
          null
        )
      for (let d in u.morphAttributes) {
        if (!s.has(d))
          return (
            console.error(
              'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
                h +
                '.  .morphAttributes must be consistent throughout all geometries.',
            ),
            null
          )
        ;(a[d] === void 0 && (a[d] = []), a[d].push(u.morphAttributes[d]))
      }
      if (t) {
        let d
        if (e) d = u.index.count
        else if (u.attributes.position !== void 0)
          d = u.attributes.position.count
        else
          return (
            console.error(
              'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
                h +
                '. The geometry must have either an index or a position attribute',
            ),
            null
          )
        ;(l.addGroup(c, d, h), (c += d))
      }
    }
    if (e) {
      let h = 0,
        u = []
      for (let f = 0; f < i.length; ++f) {
        let d = i[f].index
        for (let g = 0; g < d.count; ++g) u.push(d.getX(g) + h)
        h += i[f].attributes.position.count
      }
      l.setIndex(u)
    }
    for (let h in r) {
      let u = ch(r[h])
      if (!u)
        return (
          console.error(
            'THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the ' +
              h +
              ' attribute.',
          ),
          null
        )
      l.setAttribute(h, u)
    }
    for (let h in a) {
      let u = a[h][0].length
      if (u === 0) break
      ;((l.morphAttributes = l.morphAttributes || {}),
        (l.morphAttributes[h] = []))
      for (let f = 0; f < u; ++f) {
        let d = []
        for (let x = 0; x < a[h].length; ++x) d.push(a[h][x][f])
        let g = ch(d)
        if (!g)
          return (
            console.error(
              'THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the ' +
                h +
                ' morphAttribute.',
            ),
            null
          )
        l.morphAttributes[h].push(g)
      }
    }
    return l
  }
  function ch(i) {
    let t,
      e,
      n,
      s = -1,
      r = 0
    for (let c = 0; c < i.length; ++c) {
      let h = i[c]
      if (
        (t === void 0 && (t = h.array.constructor), t !== h.array.constructor)
      )
        return (
          console.error(
            'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.',
          ),
          null
        )
      if ((e === void 0 && (e = h.itemSize), e !== h.itemSize))
        return (
          console.error(
            'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.',
          ),
          null
        )
      if ((n === void 0 && (n = h.normalized), n !== h.normalized))
        return (
          console.error(
            'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.',
          ),
          null
        )
      if ((s === -1 && (s = h.gpuType), s !== h.gpuType))
        return (
          console.error(
            'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.',
          ),
          null
        )
      r += h.count * e
    }
    let a = new t(r),
      o = new me(a, e, n),
      l = 0
    for (let c = 0; c < i.length; ++c) {
      let h = i[c]
      if (h.isInterleavedBufferAttribute) {
        let u = l / e
        for (let f = 0, d = h.count; f < d; f++)
          for (let g = 0; g < e; g++) {
            let x = h.getComponent(f, g)
            o.setComponent(f + u, g, x)
          }
      } else a.set(h.array, l)
      l += h.count * e
    }
    return (s !== void 0 && (o.gpuType = s), o)
  }
  function uh(i, t) {
    let e = [],
      n = new Set()
    ;(t(0),
      i.updateMatrixWorld(!0),
      i.traverse((r) => {
        ;(r.isGroup && e.push(r),
          (r.userData.orig = r.matrix.clone()),
          (r.userData.show = r.visible))
      }))
    for (let r of [
      2, 4, 6, 10, 12, 16, 20, 23, 32, 42, 48, 63, 69, 98, 110, 117, 138, 145,
      148, 152, 156, 165, 167, 187, 215, 229, 231,
    ])
      (t(r),
        i.updateMatrixWorld(!0),
        i.traverse((a) => {
          ;(!a.matrix.equals(a.userData.orig) ||
            a.visible !== a.userData.show) &&
            n.add(a)
        }))
    ;(t(0), i.updateMatrixWorld(!0))
    let s = new es({ vertexColors: !0, roughness: 0.71, side: Be })
    for (let r of e.reverse()) {
      if (r.userData.keep) continue
      let a = r.children.filter(
        (c) => c.isMesh && !n.has(c) && !c.geometry.dyn && c.visible,
      )
      if (a.length < 2) continue
      let o = a.map((c) => {
          let h = (c.geometry.index, c.geometry.clone())
          if ((h.applyMatrix4(c.matrix), !h.getAttribute('color'))) {
            let u = new Float32Array(h.attributes.position.count * 3),
              f = c.material.color
            for (let d = 0; d < u.length; d += 3) f.toArray(u, d)
            h.setAttribute('color', new me(u, 3))
          }
          return (
            h.index ||
              h.setIndex(
                Array.from(
                  { length: h.attributes.position.count },
                  (u, f) => f,
                ),
              ),
            h.deleteAttribute('uv'),
            h
          )
        }),
        l = hh(o)
      l && (r.remove(...a), r.add(new pe(l, s)))
    }
  }
  let Gr,
    Ml,
    Wr,
    Xr,
    ph = []
  uh(fn, xl)
  let t = new Ae(fh)
  ;((t.colorSpace = Le),
    (t.wrapS = vs),
    (t.needsUpdate = !0),
    (Gr = new pe(new Qn(18, 96, 56).scale(-1, 1, 1), new _i({ map: t }))),
    (Gr.rotation.y = -Math.PI / 2),
    un.add(Gr),
    (Ml = new Lr(16777215, 16763056, 1.87)),
    (Wr = new As(16773599, 2.36)),
    Wr.position.set(-4, 5, 3),
    (Xr = new As(16762003, 2.25)),
    Xr.position.set(-4, 3, -4),
    un.add(Ml, Wr, Xr))
  let e = document.createElement('canvas')
  e.width = e.height = 128
  let n = e.getContext('2d'),
    s = n.createRadialGradient(64, 64, 2, 64, 64, 63)
  ;(s.addColorStop(0, 'rgba(58,19,12,.59)'),
    s.addColorStop(1, 'rgba(61,18,8,0)'),
    (n.fillStyle = s),
    n.fillRect(0, 0, 128, 128))
  let r = new _i({ map: new Cr(e), transparent: !0, depthWrite: !1 })
  for (let a = 0; a < 4; a++) {
    let o = new pe(new ts(a === 3 ? 0.73 : 1.07, a === 3 ? 0.58 : 0.75), r)
    ;((o.rotation.x = -Math.PI / 2), un.add(o), ph.push(o))
  }
  function animate(i) {
    let [t, e, n, s, r, a, o, l, c, h] = xl(i)
    Gr.material.color.setRGB(t ** 2.2, e ** 2.2, n ** 2.2)
    let u = new Pt().setRGB(
      (0.34 + 0.66 * t) ** 2,
      (0.34 + 0.66 * e) ** 2,
      (0.34 + 0.66 * n) ** 2,
    )
    ;(Ml.color.copy(u),
      Wr.color.copy(u).multiply(new Pt(16773342)),
      Xr.color.copy(u).multiply(new Pt(16764567)))
    let f = [s, a, l, 1.59 * Math.sin(h)],
      d = [r, o, c, -1.59 * Math.cos(h)]
    ph.forEach((g, x) => g.position.set(f[x], -1.451, d[x]))
    return h
  }
  return { group: un, animate }
}
