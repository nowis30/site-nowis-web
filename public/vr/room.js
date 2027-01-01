import {studio,display,supports} from './studio.js?v=30'
export {supports}
import {mains} from './mains.js'
import {salle as coin,pourNous} from './salle.js?v=27'
import {genre} from './duo.js?v=27'
import {SEUL} from './lien.js'
// Les textures et objets des pages précédentes sont libérés à chaque changement.
export async function enterRoom(session,state,data) {
  let stage, gants, renderer, scene, rig, panels, controllers=[], lastPage, leaving=false, ended=false
  let delayed, recenter=true, pending=false, resetStick=true, ensemble
  const lien=data.lien||SEUL,debrancher=[]
  const closed=new Promise(resolve=>session.addEventListener('end',()=>{
    ended=true
    for(const release of [...debrancher,()=>renderer?.setAnimationLoop(null),()=>stage?.dispose(),
        ()=>gants?.fermer(),()=>scene&&free(scene),()=>renderer?.dispose()]){
      try{release()}catch(error){console.warn('Fermeture VR',error)}
    }
    resolve()
  },{once:true}))

  function free(group) {
    group.traverse(obj=>{
      obj.geometry?.dispose()
      obj.material?.map?.dispose()
      obj.material?.dispose()
    })
    group.clear()
  }
  async function leave() {
    if(leaving)return
    leaving=true
    try {await session.end()} catch {leaving=false;update()}
  }
  try {
    const T=await import('/jeux/mecafab/three.js')
    if(ended)return closed
    renderer=new T.WebGLRenderer({alpha:false,antialias:true,powerPreference:'high-performance'})
    renderer.xr.enabled=true
    renderer.xr.setReferenceSpaceType('local')
    renderer.xr.setFramebufferScaleFactor(.95)
    scene=new T.Scene()
    scene.background=new T.Color(0x08071e)
    const camera=new T.PerspectiveCamera(75,1,.04,65)
    rig=new T.Group()
    scene.add(rig)
    panels=new T.Group()
    rig.add(panels)
    const baseColor=0x12102b
    const mint='#75f9e1', coral='#ff649a', violet='#c6a0ff'
    const accent=()=>state.room==='tarot'?violet:state.room==='clips'?coral:mint
    const places=data.meta?['jeux']:['accueil','jeux','clips','tarot']
    const add=(parent,shape,options)=>{
      const object=new T.Mesh(shape,new T.MeshBasicMaterial(options))
      parent.add(object)
      return object
    }
    const salle=new T.Group()
    rig.add(salle)
    const floor=add(salle,new T.CircleGeometry(8,64),{color:baseColor,depthWrite:false})
    floor.renderOrder=-2
    floor.rotation.x=-Math.PI/2
    floor.position.y=-1.65
    for(const [i,r] of [1.65,2.7,4.9,6.7].entries()){
      const ring=add(salle,new T.RingGeometry(r,r+.018,100),{color:[0x374286,0xdb367e,0x7444ad,0x65e2e4][i]})
      ring.position.y=-1.646;ring.rotation.x=-Math.PI/2
    }
    for(const [i,color] of [0x5b36aa,0x41b4d3,0xf15193].entries()){
      const loop=add(salle,new T.TorusGeometry(3.35+i*.12,.023,6,92),{color})
      loop.position.set(0,-1.1,-3.6-i*.22)
    }
    const stars=new T.BufferGeometry()
    const points=[]
    for(let i=0;i<1700;i++){
      const t=Math.random()*Math.PI*2,r=10+Math.random()*17
      points.push(Math.cos(t)*r,Math.random()*22-2,Math.sin(t)*r)
    }
    stars.setAttribute('position',new T.Float32BufferAttribute(points,3))
    salle.add(new T.Points(stars,new T.PointsMaterial({color:0xc2cffc,size:.036})))
    const panorama=new T.TextureLoader().load('/vr/scene.webp')
    panorama.colorSpace=T.SRGBColorSpace
    const screen=add(rig,new T.PlaneGeometry(26,10.4),{map:panorama,color:0x8b85ab})
    screen.position.set(-3.7,.4,-5.92)

    function text(ctx,title,x,y,width,size,color='#fff',lines=1) {
      ctx.fillStyle=color
      ctx.font='bold '+size+'px system-ui,sans-serif'
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      const words=title.split(' ')
      const output=[]
      let line=''
      for(const word of words) {
        if(line&&ctx.measureText(line+' '+word).width>width){output.push(line);line=''}
        line+=(line?' ':'')+word
      }
      if(line)output.push(line)
      if(output.length>lines)output.splice(lines-1,output.length,output.slice(lines-1).join(' '))
      output.forEach((row,i)=>ctx.fillText(row,x,y+(i-(output.length-1)/2)*size*1.2,width))
    }
    function panel(x,y,w,h,action,paint,image) {
      const canvas=document.createElement('canvas')
      canvas.width=Math.ceil(w*620);canvas.height=Math.ceil(h*620)
      const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height
      const tex=new T.CanvasTexture(canvas)
      tex.colorSpace=T.SRGBColorSpace
      tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
      const object=add(panels,new T.PlaneGeometry(w,h),{map:tex,transparent:true,alphaTest:.05,depthTest:false,depthWrite:false})
      object.renderOrder=2
      const angle=x/2.42
      object.position.set(Math.sin(angle)*2.42,y,-Math.cos(angle)*2.42)
      object.rotation.y=-angle
      object.userData.action=action
      function draw(img) {
        if(ended||!object.parent)return
        ctx.clearRect(0,0,W,H)
        ctx.save()
        ctx.beginPath()
        ctx.roundRect(4,4,W-8,H-8,Math.min(26,H/4))
        ctx.clip()
        ctx.fillStyle='#10132c';ctx.fillRect(0,0,W,H)
        paint(ctx,W,H,img)
        ctx.restore()
        ctx.strokeStyle=action?accent():'#48456d';ctx.lineWidth=4;ctx.stroke()
        tex.needsUpdate=true
      }
      draw()
      if(image){
        const img=new Image()
        img.crossOrigin='anonymous'
        img.onload=()=>draw(img)
        img.onerror=()=>{img.onerror=null;if(image.includes('poster'))img.src=data.icons('musique')}
        img.src=image
      }
      return object
    }
    const button=(x,y,w,label,action,selected=false)=>panel(x,y,w,.19,action,(c,W,H)=>{
      if(selected){c.fillStyle=accent();c.fillRect(0,0,W,H)}
      text(c,label,W/2,H/2,W-35,47,selected?'#0f1127':'#fff')
    })
    const label=(title,y,width=2.65)=>panel(0,y,width,.17,null,(c,W,H)=>text(c,title,W/2,H/2,W-35,39,accent()))
    const poster=(x,y,w,h,title,image,action,cover=.70)=>panel(x,y,w,h,action,(ctx,W,H,img)=>{
      const height=H*cover
      if (img) {
        const zoom=Math.max(W/img.width,height/img.height)
        ctx.drawImage(img,(img.width-W/zoom)/2,(img.height-height/zoom)/2,W/zoom,height/zoom,0,0,W,height)
      } else {
        const fill=ctx.createLinearGradient(0,0,W,height)
        fill.addColorStop(0,'#483178');fill.addColorStop(1,'#166379')
        ctx.fillStyle=fill;ctx.fillRect(0,0,W,height)
        text(ctx,'NOWIS',W/2,height/2,W-30,52)
      }
      text(ctx,title,W/2,(height+H)/2,W-26,w>.85?48:35,'white',2)
    },image)
    const pages={jeux:0,clips:0}
    let confirmExit=false, loading=false, failed=false, sorted=false, notice=''
    let directRelief=data.initial==='party-3d'?'nowisVR0051':data.initial==='relief'?data.directClip:''
    async function refresh(){
      if(loading||!data.loadVideos)return
      loading=true
      if(state.room==='clips'&&!stage.busy)update()
      try{
        const all=await data.loadVideos()
        if(ended)return
        data.videos.splice(0,data.videos.length,...all)
        failed=false
      }catch{failed=true}
      finally{
        loading=false
        if(!ended&&state.room==='clips'){
          state.items=library()
          if(!stage.busy)update()
          if(directRelief&&!failed&&!stage.busy){
            const film=data.videos.find(v=>v.id===directRelief&&(v.depth||v.stereo))
            directRelief=''
            if(film)enter(()=>stage.web(film))
          }
        }
      }
    }
    // Cette scène WebXR ne doit jamais être envoyée aux lecteurs MP4 des jeux.
    const lutins={id:'lutins-3d',scene:'lutins',title:'Les petits lutins tannants',duration:'2:42'}
    const ramasse={id:'ramasse-3d',scene:'ramasse',title:'Ramasse un peu, on s’aime à deux',duration:'3:53'}
    const library=()=>{
      const films=[ramasse,lutins,...data.videos]
      return sorted?films.sort((a,b)=>a.title.localeCompare(b.title,'fr-CA')):films
    }
    function go(room) {
      ensemble?.fermerFiche()
      if(data.meta)room='jeux'
      if(Object.hasOwn(pages,state.room))pages[state.room]=state.page
      confirmExit=false;notice=''

      state.room=room;state.page=pages[room]||0
      state.items=room==='clips'?library():lien.ensemble?pourNous(data.games):data.games
      state.reset=true
      update()
    }
    function move(offset) {
      if(stage?.busy||confirmExit)return
      if (!['jeux','clips'].includes(state.room))return
      const p=T.MathUtils.clamp(state.page+offset,0,lastPage)
      if (state.page!==p) {state.page=p;update()}
    }
    function reset(){free(panels);for(const c of controllers)c.userData.focus=null}
    function enter(fn){reset();fn()}
    function update() {
      if(ended||leaving)return
      if(stage?.busy){stage.close();recenter=true}
      if(stage)stage.parcourt=state.room!=='accueil'
      if(state.room==='accueil'||state.room==='ensemble')stage?.oublierAvec()
      if(state.room==='clips')state.items=library()
      if(state.room==='accueil'&&state.items.length===0)state.items=data.games
      free(panels)
      for(const c of controllers)c.userData.focus=null
      if(confirmExit){
        label('Quitter la réalité virtuelle ?',.28)
        button(-.6,-.04,1.13,'Rester ici',()=>{confirmExit=false;update()},true)
        button(.6,-.04,1.13,'Quitter la VR',leave)
        return
      }
      if(lien.etat!=='seul'&&ensemble.appel())return
      places.forEach((key,i)=>button((i-(places.length-1)/2)*.78,.89,.73,data.names[key],()=>go(key),key===state.room))
      button(1.84,.89,.52,'Quitter',()=>{confirmExit=true;update()})
      button(-1.84,.89,.52,'Centrer',()=>{recenter=true})
      if(state.room==='accueil'&&data.lien&&!ensemble.seul){
        ensemble.hall()
      } else if(state.room==='accueil'){
        label(notice||'NOWIS    /    Choisis ta salle',.60)
        const home=[['jeux','Arcade','mecafab'],['clips','Vidéothèque','musique'],['tarot','Tirage de tarot','tarot']]
        home.forEach(([key,name,img],i)=>poster((i-1)*1.02,-.11,.93,1.07,name,data.icons(img),()=>go(key),.79))
        if(data.lien)ensemble.portes();else button(-1.13,-.825,.86,'Cinéma 3D',()=>go('clips'))
        button(1.13,-.825,.86,'Boulon · IA',()=>enter(()=>stage.talk()))
        if(!data.lien)label('Gâchette · choisir    /    Y · recentrer    /    B maintenu · salon',-1.13,3.15)
      } else if(state.room==='ensemble'){
        ensemble.dessiner()
      } else if(state.room==='tarot'){
        data.cards().forEach(({step,title,text:meaning,index},i)=>{
          panel((i-1)*1.04,-.02,.96,1.38,()=>{data.turn(index);update()},(c,W,H,img)=>{
            if (!meaning&&img)c.drawImage(img,0,140,W,W-30)
            else {c.fillStyle='#311955';c.fillRect(0,0,W,H);text(c,['☾','✧','☀'][i],W/2,210,W,100,'#ffdb82')}
            text(c,step,W/2,72,W-44,41,'#f9cdff')
            text(c,title,W/2,meaning?338:H-78,W-46,48,'#ffde9e')
            if(meaning)text(c,meaning,W/2,585,W-62,38,'white',7)
          },meaning?null:data.icons('tarot'))
        })
        button(-.64,-.93,1.16,'Nouveau tirage',()=>{data.shuffle();update()})
        button(.64,-.93,1.16,'Tout révéler',()=>{for(let i=0;i<3;i++)data.turn(i);update()})
      } else {
        const clips=state.room==='clips'
        lastPage=Math.max(0,Math.ceil(state.items.length/8)-1)
        state.page=T.MathUtils.clamp(state.page,0,lastPage)
        state.items.slice(state.page*8,state.page*8+8).forEach((item,i)=>{
          const w=clips?.85:.62
          poster((i%4-1.5)*(w+.065),.34-Math.floor(i/4)*.755,w,.70,clips?(item.scene==='lutins'||item.scene==='ramasse'?'3D 360° · ':item.depth?'Relief + parallaxe · ':item.stereo?'3D relief · ':item.vr360?(item.video?'360° / 2D · ':'360° · '):'')+item.title:(lien.ensemble&&genre(item.id)!=='course'?'👥 ':'')+display(item),data.thumbnail(item),()=>enter(()=>clips?stage.web(item):stage.launch(item)),clips?.65:.73)
        })
        if (!state.items.length)label('Aucun résultat. Sélectionne la salle pour tout voir.',0,3.1)
        button(-1.12,-.965,.76,'← Avant',()=>move(-1))
        label((clips?'Cinéma · '+state.items.length:'Arcade · '+state.items.length)+'   '+(state.page+1)+' / '+(lastPage+1),-.965,1.24)
        button(1.12,-.965,.76,'Après →',()=>move(1))
        if(!clips&&data.lien)button(0,-1.23,2.2,stage?.avec.length?'Choisis un jeu : l’invitation part toute seule':ensemble.seul?'← Retour à mon salon':'← Hall · '+(stage.hall.gens.length+1)+' personnes · 👥 : l’un contre l’autre',()=>go('accueil'))
        if(clips){
          button(-.68,-1.23,1.29,loading?'Chargement…':failed?'Réessayer':'Actualiser',refresh)
          button(.68,-1.23,1.29,sorted?'Ordre initial':'Titres A à Z',()=>{sorted=!sorted;state.page=0;update()})
        }
      }
    }

    const select=target=>{
      if(!target?.parent||pending||leaving)return
      pending=true
      setTimeout(()=>{pending=false},200)
      target.userData.action?.()
    }
    const ray=new T.Raycaster()
    const aim=(matrix)=>{
      ray.ray.origin.setFromMatrixPosition(matrix)
      ray.ray.direction.set(0,0,-1).transformDirection(matrix)
      const v=stage.hit(ray)
      if(stage.busy)return v
      return v||ray.intersectObjects(panels.children,false).find(hit=>hit.object.userData.action)
    }
    for(let i=0;i<2;i++){
      const controller=renderer.xr.getController(i)
      const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:i?0xfca965:0x78fff5}))
      controller.visible=false
      controller.add(line)
      const dot=add(controller,new T.SphereGeometry(.013,10,8),{color:i?0xffb76c:0x55ffee,depthTest:false,transparent:true})
      dot.renderOrder=4
      controller.userData.aim={line,dot}
      const grip=renderer.xr.getControllerGrip(i)
      grip.visible=false
      scene.add(grip)
      controller.userData.grip=grip
      controller.addEventListener('connected',e=>{controller.userData.side=e.data.handedness;controller.userData.source=e.data})
      const press=start=>{
        if(stage.external||leaving||ended)return
        const hit=aim(controller.matrixWorld)
        controller.userData.focus=hit?.object
        if(stage.busy||hit?.physical){
          if(!stage.busy&&start){reset();controller.userData.focus=hit.object}
          stage.press(controller,start,ray.ray,grip.visible?new T.Vector3().setFromMatrixPosition(grip.matrixWorld):null)
          if(!stage.busy&&!panels.children.length&&!leaving)update()
        }else if(start)select(controller.userData.focus)
      }
      const send=start=>{try{press(start)}catch(error){recover(error)}}
      controller.addEventListener('selectstart',()=>send(true))
      controller.addEventListener('selectend',()=>send(false))
      controller.addEventListener('squeezestart',()=>send(true))
      controller.addEventListener('squeezeend',()=>send(false))
      controller.addEventListener('disconnected',()=>{controller.userData.focus=null;controller.userData.source=null})
      controllers.push(controller)
      scene.add(controller)
    }
    gants=mains(T,rig)
    function recover(error){
      console.warn('Activité VR',error)
      if(ended||leaving)return
      go('accueil');notice='Chargement interrompu · choisis une salle pour réessayer';update()
    }
    data.host={session,renderer,controllers,recover}
    // Le hall change souvent : on redessine au plus quelques fois par seconde, et jamais sous une activité.
    let dessin=0
    data.surHall=()=>{if(dessin||ended)return;dessin=setTimeout(()=>{dessin=0;if(!ended&&stage)redessiner()},250)}
    data.surMot=m=>{ensemble.message=m;if(!stage.busy)update()}
    stage=studio(T,rig,data,update,()=>go('accueil'),()=>{recenter=true},screen,gants,salle,reset)
    ensemble=coin({lien,scene:stage,panel,button,label,text,accent,update,go,voir:id=>enter(()=>stage.observer(id))})
    const redessiner=()=>{if(!stage.busy&&!leaving&&(['ensemble','accueil','jeux'].includes(state.room)||stage.hall?.appel||lien.demandes.length))update()}
    debrancher.push(lien.sur('membres',()=>{
      if(state.room==='jeux')state.items=lien.ensemble?pourNous(data.games):data.games
      data.surHall()
    }),lien.sur('fini',m=>{if(m)ensemble.message=m;redessiner()}),lien.sur('panne',m=>{ensemble.message=m;redessiner()}))
    await renderer.xr.setSession(session)
    if(ended)return closed
    renderer.xr.setFoveation?.(.35)
    const space=renderer.xr.getReferenceSpace()
    space.addEventListener('reset',()=>{recenter=true})
    session.addEventListener('visibilitychange',()=>{recenter=true;if(session.visibilityState!=='visible')stage.suspend()})
    update()
    refresh()
    const initial=data.games.find(x=>x.id===data.initial&&supports(x.id))
    if(data.initial==='ramasse')enter(()=>stage.web(ramasse))
    else if(data.initial==='lutins')enter(()=>stage.web(lutins))
    else if(initial)enter(()=>stage.launch(initial))
    else if(data.initial==='cinema')go('clips')
    else if(data.initial==='boulon')enter(()=>stage.talk())
    else if(data.initial==='ensemble')go('ensemble')
    const direction=new T.Vector3()
    const gaze=add(scene,new T.SphereGeometry(.012,12,8),{color:0x83ffef,depthTest:false,transparent:true})
    gaze.renderOrder=4
    let advance=0,previous=0,backSince=null
    function frame(t,fr) {
      if(!fr||ended||leaving||session.visibilityState==='hidden')return
      const back=Array.from(session.inputSources).some(s=>s.handedness==='right'&&s.gamepad?.buttons[5]?.pressed)
      if(!back)backSince=null
      else if(backSince===null)backSince=t
      else if(t-backSince>=1000){backSince=Infinity;recenter=true;go('accueil')}
      if(stage.external){stage.external(t,fr);return}
      const pose=fr.getViewerPose(space)
      if(!pose)return
      const origin=pose.transform
      let turn=0,walk=0
      for(const s of session.inputSources){
        if(s.gamepad?.buttons[5]?.pressed&&s.handedness==='left')recenter=true
        if(!stage.busy&&s.handedness==='right')walk=s.gamepad?.axes.at(-1)||0
        const dx=s.gamepad?.axes.at(-2)||0
        if(Math.abs(dx)>Math.abs(turn))turn=dx
      }
      if(Math.abs(turn)<.3)resetStick=true
      if(Math.abs(turn)>.7&&resetStick){resetStick=false;move(Math.sign(turn))}
      if(recenter){
        advance=0;rig.position.copy(origin.position)
        rig.rotation.y=Math.atan2(origin.matrix[8],origin.matrix[10])
        recenter=false
      }
      if(Math.abs(walk)>.2){
        const next=T.MathUtils.clamp(advance-walk*Math.min(.035,(t-previous)/1000)*.63,-.65,.66)
        rig.translateZ(next-advance);advance=next
      }
      stage.mains(fr,space,session.inputSources,Math.min(.05,Math.max(0,(t-previous)/1000)))
      previous=t
      stage.tick(t,session.inputSources)
      if(data.lien)ensemble.veiller(t,state.room==='ensemble'&&!stage.busy)
      stage.porte(lien.demandes[0])
      scene.updateMatrixWorld(true)
      for(const o of panels.children)o.scale.setScalar(1)
      let tracked=false
      for(const c of controllers){
        if(!c.visible)continue
        tracked=true
        const {line,dot}=c.userData.aim
        const hit=aim(c.matrixWorld)
        const grip=c.userData.grip
        stage.point(c,ray.ray,grip.visible?new T.Vector3().setFromMatrixPosition(grip.matrixWorld):null)
        c.userData.focus=hit?.object
        // Le rayon s'efface dès que la main s'occupe d'un objet, ou quand rien n'est à viser.
        const h=gants.cotes[c.userData.side==='left'?0:1],libre=!gants.occupee(h.cote)
        line.scale.z=hit?.distance||2.8
        line.visible=libre&&(!stage.busy||!!hit)
        dot.visible=!!hit&&libre
        if(hit){dot.position.z=-hit.distance+.012;if(!hit.physical)hit.object.scale.setScalar(1.035)}
      }
      gaze.visible=!tracked
      if(!tracked){
        const hit=aim(new T.Matrix4().fromArray(origin.matrix))
        if(hit){
          gaze.position.copy(hit.point)
          if(!hit.physical)hit.object.scale.setScalar(1.035)
          if(delayed?.object!==hit.object)delayed={object:hit.object,since:t}
          if(t-delayed.since>1750){delayed.since=Infinity
            if(hit.physical){
              if(!stage.busy)reset()
              hit.object.userData.action(ray.ray)
              if(!stage.busy&&!panels.children.length)update()
            }else select(hit.object)}
        } else {delayed=null;direction.set(0,0,-1).transformDirection(camera.matrixWorld);gaze.position.copy(camera.position).addScaledVector(direction,2)}
      }else delayed=null
      renderer.render(scene,camera)
    }
    renderer.setAnimationLoop((t,fr)=>{
      try{frame(t,fr)}catch(error){if(stage.busy)recover(error);else throw error}
    })
    return closed
  } catch(e) {
    await session.end().catch(()=>{})
    throw e
  }
}

