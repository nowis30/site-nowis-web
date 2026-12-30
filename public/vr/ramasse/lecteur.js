import {
  WebGLRenderer as Tr,
  PerspectiveCamera as Te,
  Scene,
  Vector3 as N,
  MathUtils as $c,
} from '../../jeux/mecafab/three.js'
import { createScene } from './scene.js'
let un = new Scene(),
  animate
var Re = (i) => document.getElementById(i),
  ti = Re('view'),
  _e = Re('song'),
  fh = Re('plate'),
  wi = Re('go'),
  yl = Re('time'),
  Jr = Re('tip'),
  Nn = Re('chapter'),
  $r = $c.clamp,
  dn,
  pn,
  Gr,
  Ml,
  Wr,
  Xr,
  Ti = 0,
  On = 0.01,
  qr = 1,
  Ei,
  Sl,
  Os = !1,
  Yr = !1
var Fn = !0,
  vl = -1,
  ph = [],
  Zr = null,
  mn = !1,
  zg = (i) =>
    Math.floor(i / 60) + ':' + String(Math.floor(i % 60)).padStart(2, '0')
function sn() {
  ;(clearTimeout(Sl),
    document.body.classList.remove('clean'),
    _e.paused ||
      (Sl = setTimeout(() => {
        _e.paused || document.body.classList.add('clean')
      }, 3250)))
}
function Ns() {
  if (mn) return
  let i = innerWidth,
    t = innerHeight
  ;((pn.aspect = i / t),
    (pn.fov =
      $r(
        (2 * Math.atan(Math.tan(0.65) / Math.min(pn.aspect, 1.2)) * 180) /
          Math.PI,
        55,
        102,
      ) / qr),
    pn.updateProjectionMatrix(),
    dn.setPixelRatio(
      Math.min(devicePixelRatio, 1.9, Math.sqrt(26e5 / (i * t))),
    ),
    dn.setSize(i, t, !1),
    (Fn = !0))
}
function kg(i) {
  let h = animate(i)
  if (Os && !mn) {
    Ti = -h
    On = -0.55
  }
  if (!mn) {
    ;((yl.value = i), (Re('now').textContent = zg(i)))
    let g = 0
    for (let x = 0; x < Nn.options.length; x++)
      +Nn.options[x].value <= i + 0.02 && (g = x)
    g !== Nn.selectedIndex && (Nn.selectedIndex = g)
  }
}
function dh(i, t) {
  let e = _e.currentTime
  if (!(!Fn && !mn && e === vl)) {
    if (mn && t && Zr === null) {
      let n = t.getViewerPose(dn.xr.getReferenceSpace())
      if (n) {
        let s = n.transform.position
        un.position.set(s.x, s.y, s.z)
        let r = new N(0, 0, -1).applyQuaternion(n.transform.orientation)
        ;((un.rotation.y = Math.atan2(-r.x, -r.z)), (Zr = !0))
      }
    }
    ;(mn ||
      (pn.position.set(0, 0, 0), un.position.set(0, 0, 0), (un.rotation.y = 0)),
      (vl !== e || Fn) && (kg(e), (vl = e)),
      mn || pn.rotation.set(On, Ti, 0, 'YXZ'),
      dn.render(un, pn),
      (Fn = !1))
  }
}
async function Vg() {
  await fh.decode()
  const film = createScene(fh)
  animate = film.animate
  un.add(film.group)
  let i = ti.getContext('webgl2', {
    alpha: !1,
    antialias: !0,
    xrCompatible: !0,
  })
  if (!i)
    throw Error(
      'WebGL 2 indisponible. Ouvre ce fichier dans Chrome avec l\u2019acc\xE9l\xE9ration graphique ou essaie un autre appareil.',
    )
  ;((dn = new Tr({ canvas: ti, context: i, antialias: !0 })),
    (pn = new Te(63, 1, 0.025, 65)),
    (dn.xr.enabled = !0),
    dn.xr.setReferenceSpaceType('local'),
    dn.xr.setFramebufferScaleFactor(0.92))
  ;(navigator.xr
    ?.isSessionSupported('immersive-vr')
    .then((a) => (Re('vr').hidden = !a))
    .catch(() => {}),
    document.fullscreenEnabled && (Re('full').hidden = !1),
    Ns(),
    (window.onresize = Ns),
    dh(0, null),
    dn.setAnimationLoop(dh),
    (wi.disabled = !1),
    (wi.textContent = '\u25B6  D\xE9marrer'))
}
async function mh() {
  try {
    ;(_e.ended && (_e.currentTime = 0), await _e.play())
  } catch {
    Jr.textContent =
      'Lecture bloqu\xE9e. Appuie sur D\xE9marrer pour reprendre.'
  }
}
function bl() {
  _e.paused ? mh() : _e.pause()
}
wi.onclick = bl
_e.onplay = () => {
  ;((wi.textContent = '\u2161  Pause'),
    document.body.classList.add('hasplayed'),
    (Jr.textContent = 'Glisse pour regarder autour de toi.'),
    sn())
}
_e.onpause = () => {
  ;((wi.textContent = '\u25B6  Reprendre'), sn())
}
_e.onended = () => {
  ;((wi.textContent = '\u21BB  Rejouer'), sn())
}
_e.onseeked = () => {
  Fn = !0
}
function Kr() {
  ;((Os = !1), (Ti = 0), (On = 0), (qr = 1), Ns(), sn())
}
Re('home').onclick = Kr
Re('back').onclick = () => {
  ;((Os = !0), (Fn = !0), sn())
}
yl.oninput = () => {
  ;((_e.currentTime = +yl.value), (Fn = !0), sn())
}
Nn.onchange = () => {
  ;((_e.currentTime = +Nn.value), Kr(), Nn.blur())
}
Nn.onfocus = () => {
  ;(sn(), clearTimeout(Sl))
}
Nn.onblur = sn
Re('full').onclick = () => {
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen().catch(() => {})
}
document.onfullscreenchange = () => {
  ;((Re('full').textContent = document.fullscreenElement
    ? 'R\xE9duire'
    : 'Plein \xE9cran'),
    Ns())
}
Re('vr').onclick = async () => {
  try {
    let i = await navigator.xr.requestSession('immersive-vr')
    ;((Zr = null),
      (mn = !0),
      i.addEventListener(
        'end',
        () => {
          ;((mn = !1), _e.pause(), requestAnimationFrame(Kr))
        },
        { once: !0 },
      ),
      i.addEventListener('select', bl),
      i.addEventListener('squeeze', () => {
        Zr = null
      }),
      await dn.xr.setSession(i),
      _e.paused && mh())
  } catch {
    ;((mn = !1),
      (Jr.textContent =
        'Mode VR indisponible. V\xE9rifie que le navigateur du casque autorise WebXR.'),
      sn())
  }
}
ti.onpointerdown = (i) => {
  ;(ti.setPointerCapture(i.pointerId),
    (Ei = [i.clientX, i.clientY, Ti, On]),
    (Yr = !1))
}
ti.onpointermove = (i) => {
  if (!Ei) return
  let t = i.clientX - Ei[0],
    e = i.clientY - Ei[1]
  ;(!Yr && Math.hypot(t, e) < 4) ||
    ((Yr = !0),
    (Os = !1),
    (Ti = Ei[2] + (t * pn.fov * 0.01745) / innerHeight),
    (On = $r(Ei[3] + (e * pn.fov * 0.01745) / innerHeight, -1.55, 1.55)),
    document.body.classList.add('clean'),
    (Fn = !0))
}
ti.onpointerup = ti.onpointercancel = () => {
  ;((Ei = null), (!Yr || _e.paused) && sn())
}
ti.onwheel = (i) => {
  ;((qr = $r(qr * Math.exp(-i.deltaY * 0.001), 0.86, 2.3)), Ns())
}
window.onkeydown = (i) => {
  i.target.matches('select,input,button') ||
    (i.key === ' ' && (i.preventDefault(), bl()),
    i.key === 'ArrowLeft' && (Ti += 0.18),
    i.key === 'ArrowRight' && (Ti -= 0.18),
    i.key === 'ArrowDown' && (On -= 0.13),
    i.key === 'ArrowUp' && (On += 0.13),
    i.key === 'Home' && Kr(),
    (Os = !1),
    (On = $r(On, -1.55, 1.55)),
    (Fn = !0),
    sn())
}
Vg().catch((i) => {
  ;((Jr.textContent = i.message),
    (wi.textContent = 'Mode 3D indisponible'),
    console.error(i))
})
