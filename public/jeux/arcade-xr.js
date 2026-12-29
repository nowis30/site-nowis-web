// NOWIS • écran de jeu WebXR. Le navigateur reste le moteur du jeu et des scores.
(() => {
  'use strict'
  const script = document.currentScript
  const id = script.dataset.game
  if (!navigator.xr || !id || !window.XRWebGLLayer) return
  // Indication, boutons A/B/X et comportement du manche gauche.
  const profiles = {
    'candy-crush': ['Choisis deux voisins ou glisse un bonbon'],
    'pac-man': ['Manche gauche · changer de direction', '', '', '', 'step'],
    chess: ['Pointe une pièce, puis sa destination'],
    'doodle-jump': ['Manche gauche · guider le saut', '', 'p', '', 'hold'],
    solitaire: ['Maintiens la gâchette pour déplacer les cartes'],
    sudoku: ['Choisis une case et un chiffre · A notes · B effacer', 'n', 'Backspace', '', 'step'],
    'crossy-road': ['Manche gauche · sauter · A avancer', 'ArrowUp', 'p', '', 'step'],
    'rock-paper-scissors': ['A pierre · B papier · X ciseaux', '1', '2', '3'],
    'flappy-bird': ['A battre des ailes · B pause', ' ', 'p'],
    '2048': ['Manche gauche · fusionner dans une direction', '', '', '', 'step'],
    wordle: ['Clavier à l’écran · A valider · B effacer', 'Enter', 'Backspace'],
    hangman: ['Pointe une lettre et presse la gâchette'],
    'tower-blocks': ['A poser le bloc · B pause', ' ', 'p'],
    archery: ['Maintiens, vise, relâche · B pause', ' ', 'p', '', 'repeat'],
    'tic-tac-toe': ['Manche gauche · choisir · A jouer', 'Enter', 'p', '', 'step'],
    minesweeper: ['Manche gauche · A ouvrir · B drapeau', 'Enter', 'f', 'p', 'step'],
    'speed-typing': ['Clavier VR · B effacer', 'Enter', 'Backspace'],
    breakout: ['Manche gauche · raquette · A lancer · B pause', ' ', 'p', '', 'hold'],
    'ping-pong': ['Manche gauche · raquette · A servir · B pause', ' ', 'p', '', 'hold'],
    tetris: ['Manche gauche · A chute · B rotation · X réserve', ' ', 'ArrowUp', 'c', 'repeat'],
    'tilting-maze': ['Manche gauche · incliner le plateau', '', 'p', '', 'hold'],
    'memory-card': ['Manche gauche · A retourner une carte', 'Enter', 'p', '', 'step'],
    'type-number-guessing': ['Pavé numérique · A valider · B effacer', 'Enter', 'Backspace'],
    snake: ['Manche gauche · diriger · B pause', '', 'p', '', 'step'],
    'connect-four': ['Manche gauche · choisir · A déposer', 'Enter', 'p', '', 'step'],
    'insect-catch': ['Pointe les insectes · B pause', '', 'p'],
    typing: ['Clavier VR · A valider · B effacer', 'Enter', 'Backspace'],
    'dice-roll-simulator': ['A lancer · gâchette pour garder un dé', ' ', 'p'],
    'shape-clicker': ['Vise la forme demandée · B pause', '', 'p'],
    'typing-challenge': ['Clavier VR · B effacer', 'Enter', 'Backspace'],
    'speak-number-guessing': ['Micro ou pavé numérique · A valider', 'Enter', 'Backspace'],
    'fruit-slicer': ['Maintiens la gâchette et tranche les fruits', '', 'p'],
    quiz: ['Pointe une réponse · B pause', '', 'p'],
    'emoji-catcher': ['Manche gauche · déplacer le panier', '', 'p', '', 'hold'],
    'whack-a-mole': ['Pointe une taupe et presse la gâchette', '', 'p'],
    'simon-says': ['Gâchette ou A, B, X et poignée droite', '1', '2', '3'],
    'sliding-puzzle': ['Manche gauche · déplacer une tuile', '', 'p', '', 'step'],
    snatcher: ['Manche gauche · bouger · A action · B pause', ' ', 'Escape', '', 'hold'],
    parchesi: ['Vise un pion · maintiens pour pivoter'],
    'combien-de-oui': ['Choisis ta réponse · manche droit pour défiler'],
    poker: ['Pointe tes cartes · manche droit pour défiler'],
    heritier: ['Choisis une action · manche droit pour défiler']
  }
  if (!Object.hasOwn(profiles, id)) return
  const [hint, a, b, x, stick] = profiles[id]
  const full = id === 'snatcher' || id === 'parchesi'
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.textContent = 'Entrer en VR'
  btn.dataset.arcadeXr = id
  btn.style.cssText = 'position:fixed;inset:10px auto auto 50%;transform:translateX(-50%);z-index:2147483646;display:block;width:auto;height:auto;min-height:44px;padding:10px 18px;border-radius:30px;border:1px solid #82f1ff;background:#071931;color:#d7fcff;font:bold 15px system-ui;box-shadow:0 4px 20px #0007;cursor:pointer;touch-action:manipulation'
  let active, disposed = false
  const mount = () => {
    if (disposed || (script.dataset.transient && !script.isConnected)) return
    document.body.append(btn)
    // Keep the full legacy mode and all scores available alongside the spatial edition.
    if (typeof location !== 'undefined' && location.hostname === 'nowis.store' && !btn.nextElementSibling) {
      const link = document.createElement('a')
      link.href = '/vr?jeu=' + encodeURIComponent(id) + '#jeux'
      link.target = '_top'
      link.textContent = 'Jouer en 3D'
      link.dataset.arcadeXr = id
      link.style.cssText = btn.style.cssText + ';left:calc(50% - 74px);background:#99ffe6;color:#10152a;white-space:nowrap;display:flex;align-items:center'
      btn.style.left = 'calc(50% + 74px)'
      btn.style.whiteSpace = 'nowrap'
      btn.textContent = 'Écran VR'
      document.body.append(link)
      const monitor = new MutationObserver(() => {
        if (!btn.isConnected) { link.remove(); monitor.disconnect() }
        else link.style.display = btn.style.display === 'none' ? 'none' : 'flex'
      })
      monitor.observe(document.body, {childList:true})
      monitor.observe(btn, {attributes:true,attributeFilter:['style']})
    }
    if (script.dataset.transient) new MutationObserver((_, observer) => {
      if (script.isConnected) return
      disposed = true
      btn.remove()
      active?.end().catch(() => {})
      observer.disconnect()
    }).observe(document.documentElement, { childList:true, subtree:true })
  }
  navigator.xr.isSessionSupported('immersive-vr').then(ok => {
    if (!ok) { restoreClock(); return }
    if (window.frameElement && document.URL === 'about:srcdoc') {
      document.addEventListener('nowis:ready',mount,{once:true})
      if (document.body?.children.length) mount()
    } else if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount, {once:true})
    else mount()
  }).catch(() => restoreClock())

  // L'animation de la fenêtre peut être suspendue par le casque. Pour les jeux
  // autonomes uniquement, transférer les rappels en attente à l'horloge XR.
  let tick = () => {}, clock = () => {}, restoreClock = () => {}
  if (!['poker','heritier','combien-de-oui'].includes(id)) {
    const raf = window.requestAnimationFrame.bind(window)
    const cancel = window.cancelAnimationFrame.bind(window)
    // Le navigateur de bureau peut exposer XR sans casque.
    // Laisser les rappels déjà planifiés se terminer avec leur identifiant.
    restoreClock = () => {
      window.requestAnimationFrame = raf
      window.cancelAnimationFrame = cancel
    }
    const tasks = new Map()
    let serial = 0, immersive = false
    function schedule(key, fn) {
      const handle = immersive ? 0 : raf(t => { if (tasks.delete(key)) fn(t) })
      tasks.set(key, {handle,fn})
    }
    window.requestAnimationFrame = fn => { schedule(++serial,fn); return serial }
    window.cancelAnimationFrame = key => { cancel(tasks.get(key)?.handle); tasks.delete(key) }
    clock = on => {
      immersive = on
      for (const [key,{handle,fn}] of tasks) { cancel(handle); schedule(key,fn) }
    }
    tick = t => {
      for (const [key,{fn}] of [...tasks]) if (tasks.delete(key)) fn(t)
    }
  }

  // Copie locale du décor HTML. Les surfaces animées restent des canvas
  // séparés pour éviter de les encoder et de décoder une image à chaque trame.
  function surface() {
    const w = innerWidth, h = innerHeight
    const scale = Math.min(2, 1536 / Math.max(w,h), Math.sqrt(1550000/(w*h)))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w*scale)
    canvas.height = Math.round(h*scale)
    const ctx = canvas.getContext('2d',{alpha:false})
    ctx.scale(canvas.width/w,canvas.height/h)
    const xml = new XMLSerializer()
    const layers = [...document.querySelectorAll('canvas')]
    const styles = Array.from(document.styleSheets, sheet => {
      try { return Array.from(sheet.cssRules, rule => rule.cssText).join('\n') }
      catch { return '' }
    }).join('\n').replace(/@font-face\s*\{[^}]*\}/gi,'')
    // La forêt de Snatcher est une grande image fixe. La décoder une fois
    // plutôt que l'inclure dans chaque mise à jour du score.
    const forest = document.getElementById('forest')
    const source = forest && getComputedStyle(forest).backgroundImage.match(/url\("([^"]+)"\)/)?.[1]
    const backdrop = new Image()
    if (source) backdrop.src = source
    const css = document.createElement('style')
    css.textContent = (source ? styles.replaceAll(source,'') : styles) + '\n*{animation:none!important;transition:none!important;backdrop-filter:none!important} [data-arcade-xr],#forest{display:none!important} canvas{visibility:hidden!important}' +
      (full ? 'html,body{background:transparent!important}' : '')
    const header = xml.serializeToString(css)
    let dirty = true, pending = false, stopped = false, last = -Infinity, overlay, updated = false
    let failed = false
    const invalidate = () => { dirty = true }
    const observer = new MutationObserver(invalidate)
    observer.observe(document.body, {attributes:true,childList:true,subtree:true,characterData:true})
    document.addEventListener('input', invalidate, true)
    document.addEventListener('focusin', invalidate, true)
    document.addEventListener('load', invalidate, true)
    document.addEventListener('scroll', invalidate, true)
    const images = new WeakMap()
    const scrollers = new Set()
    const remember = e => { if (e.target.nodeType === 1) scrollers.add(e.target) }
    document.addEventListener('scroll', remember,true)
    const targets = 'input,textarea,select,img'
    function capture() {
      const body = document.body.cloneNode(true)
      body.querySelectorAll('script,style,link,iframe,video,audio,noscript,[data-arcade-xr]').forEach(n => n.remove())
      const originals = document.body.querySelectorAll(targets)
      body.querySelectorAll(targets).forEach((n,i) => {
        const src = originals[i]
        if (!src) return
        if (n.tagName === 'TEXTAREA') n.textContent = src.value
        if (n.tagName === 'INPUT') {
          n.setAttribute('value', src.type === 'password' ? '' : src.value)
          n.toggleAttribute('checked',src.checked)
        }
        if (n.tagName === 'SELECT') Array.from(n.options,(opt,k) => opt.toggleAttribute('selected',k===src.selectedIndex))
        if (n.tagName === 'IMG' && !n.src.startsWith('data:')) {
          n.removeAttribute('srcset')
          n.removeAttribute('src')
          const saved = images.get(src)
          if (saved && saved.url === src.src) { n.src = saved.data; return }
          if (src.complete && src.naturalWidth && new URL(src.src,location.href).origin === location.origin) {
            const image = document.createElement('canvas')
            image.width = Math.min(512,src.naturalWidth)
            image.height = Math.round(image.width*src.naturalHeight/src.naturalWidth)
            try { image.getContext('2d').drawImage(src,0,0,image.width,image.height); n.src = image.toDataURL(); images.set(src,{url:src.src,data:n.src}) } catch {}
          }
        }
      })
      for (const node of scrollers) {
        if (!node.isConnected) { scrollers.delete(node); continue }
        const path = []
        for (let cur=node; cur && cur!==document.body; cur=cur.parentElement) path.unshift(Array.prototype.indexOf.call(cur.parentElement.children,cur))
        const copy = path.reduce((cur,n) => cur?.children[n],body)
        if (copy) for (const child of copy.children) child.style.translate = -node.scrollLeft+'px '+(-node.scrollTop)+'px'
      }
      const focused = document.activeElement
      if (focused && focused !== document.body && focused.id) {
        const copy = body.querySelector('#'+CSS.escape(focused.id))
        if (copy) copy.style.outline = '3px solid #64edff'
      }
      const root = document.documentElement.cloneNode(false)
      root.append(body)
      // Les commentaires HTML (dont les séparateurs de licences) ne sont
      // pas nécessairement valides en XML. Le document du jeu reste intact.
      const comments = document.createTreeWalker(root,NodeFilter.SHOW_COMMENT)
      const omit = []
      while (comments.nextNode()) omit.push(comments.currentNode)
      for (const node of omit) node.remove()
      const markup = xml.serializeToString(root).replace(/<body\b/, '<head>'+header+'</head><body')
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><foreignObject width="100%" height="100%" y="'+(-scrollY)+'">'+markup+'</foreignObject></svg>'
      const im = new Image()
      pending = true
      im.onload = () => { pending = false; if (!stopped) { overlay = im; updated = true } }
      im.onerror = () => { pending = false; failed = true }
      im.src = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
    }
    return {
      canvas,w,h,invalidate,
      paint(t) {
        if (failed) throw Error('Décor indisponible')
        if (dirty && !pending && t-last > (full ? 90 : 40)) { dirty=false; last=t; capture() }
        if (!overlay || (!updated && !layers.length)) return false
        updated = false
        ctx.fillStyle = full ? '#142b48' : '#061126'
        ctx.fillRect(0,0,w,h)
        if (backdrop.naturalWidth) ctx.drawImage(backdrop,0,0,w,h)
        if (!full) ctx.drawImage(overlay,0,0,w,h)
        for (const c of layers) {
          const r = c.getBoundingClientRect()
          if (!r.width || !r.height || !c.width || !c.height) continue
          // Ne jamais recouvrir un menu ou un dialogue par le terrain.
          if (!full && !document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2).slice(0,1)
            .some(n=>n===c || n.contains(c) || c.parentElement===n.parentElement)) continue
          ctx.drawImage(c,r.x,r.y,r.width,r.height)
        }
        if (full) ctx.drawImage(overlay,0,0,w,h)
        return true
      },
      stop() {
        stopped=true; observer.disconnect()
        document.removeEventListener('input',invalidate,true)
        document.removeEventListener('focusin',invalidate,true)
        document.removeEventListener('load',invalidate,true)
        document.removeEventListener('scroll',invalidate,true)
        document.removeEventListener('scroll',remember,true)
      }
    }
  }

  // Un seul triangle par œil. La même intersection rayon/plan sert à la
  // projection stéréo et au pointage, même après recentrage.
  function display(gl, layer) {
    const program = gl.createProgram()
    function attach(type, source) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    attach(gl.VERTEX_SHADER,`#version 300 es
      uniform mat4 eye, projection;
      out vec3 ray;
      void main(){
        vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
        gl_Position=vec4(q,0.,1.);
        ray=mat3(eye)*vec3((q+projection[2].xy)/vec2(projection[0].x,projection[1].y),-1.);
      }`)
    attach(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      in vec3 ray;
      out vec4 color;
      uniform mat4 eye;
      uniform sampler2D game,bar,keys;
      uniform vec2 halfSize,leftDot,rightDot;
      uniform float keyboard,depth;
      uniform vec3 accent;
      vec3 pointer(vec3 c, vec2 p, vec3 tint) {
        float r=length(p);
        c=mix(c,vec3(.01,.03,.09),1.-smoothstep(.018,.021,r));
        c=mix(c,tint,1.-smoothstep(.014,.017,r));
        return mix(c,vec3(1.),1.-smoothstep(.006,.009,r));
      }
      void main(){
        vec3 d=normalize(ray),o=eye[3].xyz;
        vec3 c=mix(vec3(.015,.028,.084),accent*.32,exp(-5.*abs(d.y+.08)));
        if(d.y<-.16){
          vec2 g=(o.xz-d.xz*(1.4+o.y)/d.y)*1.45;
          vec2 edge=abs(fract(g)-.5)/max(fwidth(g),vec2(.0001));
          c+=accent*.18*(1.-smoothstep(0.,1.,min(edge.x,edge.y)))*smoothstep(.16,.65,-d.y);
        }
        if(d.z<-.01){
          vec2 p=o.xy-d.xy*(depth+o.z)/d.z;
          vec2 g=abs(p)-halfSize;
          float r=length(max(g,0.));
          c+=accent*.44*exp(-16.*r);
          if(r<.009)c=mix(accent,vec3(1.),.25);
          if(max(g.x,g.y)<0.)c=texture(game,.5+p*vec2(.5,-.5)/halfSize).rgb;
          vec2 h=(p-vec2(0.,halfSize.y+.125))/vec2(2.16,-.19)+.5;
          if(all(lessThan(abs(h-.5),vec2(.5))))c=texture(bar,h).rgb;
          vec2 k=(p+vec2(0.,halfSize.y+.35))/vec2(2.16,-.62)+.5;
          if(keyboard>.5 && all(lessThan(abs(k-.5),vec2(.5))))c=texture(keys,k).rgb;
          c=pointer(c,p-leftDot,vec3(.15,.9,1.));
          c=pointer(c,p-rightDot,vec3(1.,.48,.12));
        }
        color=vec4(c,1.);
      }`)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const loc = name => gl.getUniformLocation(program,name)
    // La couleur de la salle reprend la famille du jeu.
    const tint = ['poker','parchesi','solitaire','chess','dice-roll-simulator','heritier'].includes(id) ? [1,.67,.26]
      : ['snake','breakout','snatcher','archery','insect-catch','fruit-slicer','tilting-maze'].includes(id) ? [.18,.96,.64]
      : ['candy-crush','emoji-catcher','simon-says','shape-clicker','memory-card','quiz'].includes(id) ? [.88,.42,1]
      : [.18,.87,1]
    gl.uniform3fv(loc('accent'),tint)
    const eye=loc('eye'),proj=loc('projection'),left=loc('leftDot'),right=loc('rightDot')
    for (const [i,name] of ['game','bar','keys'].entries()) {
      gl.activeTexture(gl.TEXTURE0+i)
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      for (const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
      gl.uniform1i(loc(name),i)
    }
    const allocated=new Set()
    return {
      upload(i,source) {
        gl.activeTexture(gl.TEXTURE0+i)
        if (allocated.has(i)) gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source)
        else {
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
          allocated.add(i)
        }
      },
      size(w,h,z,k) {
        gl.uniform2f(loc('halfSize'),w,h)
        gl.uniform1f(loc('depth'),z)
        gl.uniform1f(loc('keyboard'),k?1:0)
      },
      render(pose,dots) {
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
        gl.uniform2fv(left,dots.left || [100,100])
        gl.uniform2fv(right,dots.right || [100,100])
        for (const view of pose.views) {
          const vp = layer.getViewport(view)
          gl.viewport(vp.x,vp.y,vp.width,vp.height)
          gl.uniformMatrix4fv(eye,false,view.transform.matrix)
          gl.uniformMatrix4fv(proj,false,view.projectionMatrix)
          gl.drawArrays(gl.TRIANGLES,0,3)
        }
      }
    }
  }

  function strip(height) {
    const c=document.createElement('canvas')
    c.width=1404; c.height=height
    const g=c.getContext('2d')
    g.fillStyle='#081529';g.fillRect(0,0,c.width,c.height)
    g.textBaseline='middle';g.textAlign='center'
    return g
  }
  function label(g,text,x,y,w,h,accent) {
    g.fillStyle=accent?'#125468':'#1a3051'
    g.beginPath();g.roundRect(x+4,y+4,w-8,h-8,13);g.fill()
    g.font='bold '+(h>74?36:26)+'px system-ui'
    g.fillStyle='#f4fbff'
    g.fillText(text,x+w/2,y+h/2,w-18)
  }
  function toolbar() {
    const g=strip(124)
    g.fillStyle='#88eef9';g.font='bold 30px system-ui'
    g.fillText(hint,416,39,810)
    g.font='24px system-ui';g.fillStyle='#e1edff'
    g.fillText('Gâchette : sélectionner    •    Y : recentrer    •    Manche droit : défiler',416,87,810)
    ;['Clavier','Taille','Quitter'].forEach((s,i)=>label(g,s,834+i*190,19,190,86,i===0))
    return g.canvas
  }
  function keyGrid(upper) {
    const g=strip(469), hit=[]
    const rows=['1234567890','qwertyuiop','asdfghjkl\'','zxcvbnm,.-','éèàçêôîùâ?',':;!%°«»—ûëïœ',['Maj','Espace','Effacer','Entrée','Fermer']]
    rows.forEach((row,j)=>{
      const w=1404/row.length
      Array.from(row).forEach((key,k)=>{
        const s=upper&&key.length===1?key.toUpperCase():key
        label(g,s,k*w,j*67,w,67,j===6)
        hit.push([k*w,j*67,w,s])
      })
    })
    return {canvas:g.canvas,at:(u,v)=>hit.find(([x,y,w])=>u*1404>=x&&u*1404<x+w&&v*469>=y&&v*469<y+67)?.[3]}
  }

  const editable = el => el?.matches('input:not([type=checkbox],[type=radio],[type=submit],[type=button],[type=range],[type=hidden],[type=password]),textarea') && !el.disabled && !el.readOnly
  function sendKey(key,down,repeat=false) {
    if (!key) return
    const el=document.activeElement || document.body
    const code=key===' '?'Space':/^[0-9]$/.test(key)?'Digit'+key:/^[a-z]$/i.test(key)?'Key'+key.toUpperCase():key
    const ev=new KeyboardEvent(down?'keydown':'keyup',{key,code,repeat,bubbles:true,cancelable:true})
    // Les raccourcis P/Espace de certains jeux interceptent le texte saisi.
    if (!(editable(el) && key.length===1) && !el.dispatchEvent(ev)) return
    if (!down || !editable(el)) return
    if (key==='Enter') {
      if (el.form) { el.form.requestSubmit(); return }
      if (el.tagName!=='TEXTAREA') return
      key='\n'
    }
    if (key.length!==1 && key!=='Backspace') return
    const end=el.selectionEnd??el.value.length, start=el.selectionStart??end
    const from=key==='Backspace'&&start===end?Math.max(0,start-1):start
    const data=key==='Backspace'?'':key
    const value=el.value.slice(0,from)+data+el.value.slice(end)
    if (el.maxLength>=0 && value.length>el.maxLength) return
    const proto=el.tagName==='INPUT'?HTMLInputElement.prototype:HTMLTextAreaElement.prototype
    Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value)
    try { el.setSelectionRange(from+data.length,from+data.length) } catch {}
    el.dispatchEvent(new InputEvent('input',{data,bubbles:true,inputType:data?'insertText':'deleteContentBackward'}))
  }
  function pointer(el,type,p,pressed) {
    // Un pointeur WebXR synthétique n'a pas de capture native. Le glisser
    // reste envoyé à la cible initiale jusqu'au relâchement de la gâchette.
    const path=[]
    for (let n=el;n && n.nodeType===1;n=n.parentElement) {
      if (type==='pointerdown' && !Object.hasOwn(n,'setPointerCapture')) {
        Object.defineProperty(n,'setPointerCapture',{value:()=>{},configurable:true})
        path.push(n)
      }
    }
    try {
      const init={bubbles:true,cancelable:true,view:window,clientX:p.x,clientY:p.y,pointerType:'mouse',pointerId:p.id,isPrimary:true,button:0,buttons:pressed?1:0}
      if (el.dispatchEvent(new PointerEvent(type,init)) && type.startsWith('pointer') && type!=='pointercancel') {
        el.dispatchEvent(new MouseEvent(type.replace('pointer','mouse'),init))
      }
    } finally { for (const n of path) delete n.setPointerCapture }
  }

  btn.onclick = async () => {
    if (active || btn.disabled) return
    btn.disabled=true
    let gl,screen,ended=false,reset=()=>{},session
    function finish() {
      if (ended) return
      ended=true
      reset()
      clock(false)
      screen?.stop()
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      active=null
      btn.disabled=false
      btn.style.display='block'
      document.documentElement.removeAttribute('data-nowis-vr')
      dispatchEvent(new Event('nowis-vr-end'))
    }
    function fail(error) {
      console.warn('Arcade VR',error)
      session?.end().catch(()=>{})
      finish()
      btn.textContent='Réessayer la VR'
    }
    try {
      session=active=await navigator.xr.requestSession('immersive-vr')
      session.addEventListener('end',finish,{once:true})
      btn.style.display='none'
      document.documentElement.dataset.nowisVr=id
      dispatchEvent(new Event('nowis-vr-start'))
      gl=document.createElement('canvas').getContext('webgl2',{xrCompatible:true,alpha:false,antialias:false,depth:false})
      if (!gl) throw Error('WebGL 2 indisponible')
      const base=await session.requestReferenceSpace('local')
      if (ended) return
      const layer=new XRWebGLLayer(session,gl,{antialias:false,depth:false,stencil:false})
      session.updateRenderState({baseLayer:layer})
      if ('fixedFoveation' in layer) layer.fixedFoveation=.3
      const gpu=display(gl,layer)
      screen=surface()
      const halfW=Math.min(1.34,.82*screen.w/screen.h),halfH=halfW*screen.h/screen.w
      let keyboard=['typing','speed-typing','typing-challenge'].includes(id), upper=false, grid=keyGrid(false), size=0, space, recenter=false, last=0, uploaded=0
      const depths=[1.76,1.5,2.05]
      const hands=new Map()
      gpu.upload(0,screen.canvas)
      gpu.upload(1,toolbar())
      gpu.upload(2,grid.canvas)
      const resize=()=>gpu.size(halfW,halfH,depths[size],keyboard)
      resize()
      function toggle(value) { keyboard=value; resize() }
      function type(s) {
        if (s==='Fermer') return toggle(false)
        if (s==='Maj') { upper=!upper; grid=keyGrid(upper);gpu.upload(2,grid.canvas);return }
        const key=({Espace:' ',Entrée:'Enter',Effacer:'Backspace'})[s]||s
        sendKey(key,true);sendKey(key,false)
        screen.invalidate()
      }
      function release(hand,cancel=false) {
        const down=hand.down
        hand.down=null
        if (!down) return
        const p=hand.p||down
        pointer(down.el,cancel?'pointercancel':'pointerup',p,false)
        if (cancel || !down.el.isConnected) return
        const target=document.elementFromPoint(p.x,p.y)
        const closest=node=>node?.closest('button,a,label,[role="button"],input,select,textarea')||node
        if (target && closest(target)===closest(down.el) && Math.hypot(p.x-down.x,p.y-down.y)<36) {
          pointer(down.el,'click',p,false)
        }
      }
      function press(hand) {
        const p=hand.p
        if (!p) return
        const {u,v}=p
        if (v>halfH+.03 && v<halfH+.22 && u>=.203 && u<=1.08) {
          const i=Math.floor(((u+1.08)*650-834)/190)
          if (i===0) toggle(!keyboard)
          if (i===1) { size=(size+1)%3; resize() }
          if (i===2) session.end().catch(()=>{})
          return
        }
        if (keyboard && v < -halfH-.04) {
          const s=grid.at(.5+u/2.16,(-v-halfH-.04)/.62)
          if (s) type(s)
          return
        }
        if (!p.el) return
        hand.down=p
        if (p.el.matches('input[type=password]')) {
          hand.down=null
          session.end().catch(()=>{})
          return
        }
        if (editable(p.el)) { p.el.focus({preventScroll:true}); toggle(true) }
        else if (p.el.tagName==='SELECT' && p.el.length) {
          p.el.selectedIndex=(p.el.selectedIndex+1)%p.el.length
          p.el.dispatchEvent(new Event('change',{bubbles:true}))
          hand.down=null;screen.invalidate();return
        }
        pointer(p.el,'pointerdown',p,true)
      }
      function cleanup(hand) {
        release(hand,true)
        for (const key of hand.held) sendKey(key,false)
        hand.held.clear()
      }
      reset=()=>{ for (const hand of hands.values()) cleanup(hand); hands.clear() }
      session.addEventListener('visibilitychange',reset)
      session.addEventListener('selectstart',e=>{ const h=hands.get(e.inputSource);if(h && !e.inputSource.gamepad)press(h) })
      session.addEventListener('selectend',e=>{ const h=hands.get(e.inputSource);if(h && !e.inputSource.gamepad)release(h) })
      function poll(frame,t,dt) {
        const dots={}, sources=new Set(session.inputSources)
        for (const [s,h] of hands) if (!sources.has(s)) {cleanup(h);hands.delete(s)}
        for (const src of sources) {
          const l=src.handedness==='left',side=l?'left':'right'
          if (!hands.has(src)) hands.set(src,{held:new Set(),next:0})
          const hand=hands.get(src)
          const m=frame.getPose(src.targetRaySpace,space)?.transform.matrix
          if (!m || m[10]<.05) {cleanup(hand);hand.p=null;continue}
          const distance=(m[14]+depths[size])/m[10]
          const u=m[12]-distance*m[8],v=m[13]-distance*m[9]
          dots[side]=[u,v]
          const px=(.5+u/(2*halfW))*screen.w,py=(.5-v/(2*halfH))*screen.h
          const el=document.elementFromPoint(px,py)
          const p={u,v,x:px,y:py,el,id:l?901:902}
          if (hand.down) pointer(hand.down.el,'pointermove',p,true)
          hand.p=p
          const pad=src.gamepad
          if (!pad) continue
          const on=i=>pad.buttons[i]?.pressed||false
          if (on(0)&&!hand.trigger) press(hand)
          if (!on(0)&&hand.trigger) release(hand)
          hand.trigger=on(0)
          if (l && on(5) && !hand.y) recenter=true
          hand.y=on(5)
          const dx=pad.axes.at(-2)||0,dy=pad.axes.at(-1)||0
          const keys=new Set()
          if (on(4)) keys.add(l?x:a)
          if (!l && on(5)) keys.add(b)
          if (id==='simon-says'&&!l&&on(1)) keys.add('4')
          if (hand.p?.el && !hand.down && id==='connect-four' && hand.hover!==hand.p.el) {
            hand.hover=hand.p.el
            hand.hover.dispatchEvent(new PointerEvent('pointerenter',{clientX:px,clientY:py}))
          }
          if (l && stick) {
            if (Math.abs(dx)>.45 && (stick==='hold'||Math.abs(dx)>=Math.abs(dy))) keys.add(dx<0?'ArrowLeft':'ArrowRight')
            if (Math.abs(dy)>.45 && (stick==='hold'||Math.abs(dy)>Math.abs(dx))) keys.add(dy<0?'ArrowUp':'ArrowDown')
          } else if (!l && Math.abs(dy)>.25) {
            let node=el
            while (node && (node.scrollHeight<=node.clientHeight+1 || !/auto|scroll/.test(getComputedStyle(node).overflowY))) node=node.parentElement
            ;(node||document.scrollingElement)?.scrollBy(0,dt*dy*.86)
          }
          keys.delete(undefined);keys.delete('')
          for (const key of hand.held) if (!keys.has(key)) sendKey(key,false)
          for (const key of keys) {
            if (!hand.held.has(key)) {sendKey(key,true);hand.next=t+280}
            else if (stick==='repeat' && key.startsWith('Arrow') && key!=='ArrowUp' && t>=hand.next) {
              sendKey(key,true,true);hand.next=t+90
            }
          }
          hand.held=keys
        }
        return dots
      }
      clock(true)
      function draw(t,frame) {
        if (ended) return
        try {
          session.requestAnimationFrame(draw)
          if (session.visibilityState && session.visibilityState!=='visible') return
          if (!space || recenter) {
            recenter=false
            const viewer=frame.getViewerPose(base)?.transform
            if (!viewer) return
            const yaw=Math.atan2(viewer.matrix[8],viewer.matrix[10])/2
            space=base.getOffsetReferenceSpace(new XRRigidTransform(viewer.position,{x:0,y:Math.sin(yaw),z:0,w:Math.cos(yaw)}))
          }
          const pose=frame.getViewerPose(space)
          if (!pose) return
          const dots=poll(frame,t,clamp(t-last,0,40))
          last=t
          tick(t)
          if (t-uploaded>=(full?24:10) && screen.paint(t)) {
            gpu.upload(0,screen.canvas)
            uploaded=t
          }
          gpu.render(pose,dots)
        } catch (error) { fail(error) }
      }
      session.requestAnimationFrame(draw)
    } catch (error) { fail(error) }
  }
})()
