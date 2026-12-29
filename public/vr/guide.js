import {kit} from './kit.js'
export function robot(T,rig,open){
  const k=kit(T,rig),g=k.group(k.props,1.06,-.13,-1.15)
  g.rotation.y=-.65;g.userData.action=open
  const pink=0xff429a,blue=0x29205b,mint=0x5bffef
  k.orb(g,blue,0,0,0,.115)
  k.box(g,0xffbd47,0,.018,.102,.066,.045,.02)
  k.orb(g,0xd9efff,0,.191,0,.136).scale.y=.116
  k.orb(g,0x110f2a,0,.19,.082,.119).scale.set(.125,.085,.065)
  const mouth=k.box(g,pink,0,.153,.144,.047,.012,.009)
  for(const i of [-1,1]){
    k.orb(g,mint,i*.047,.204,.143,.019)
    k.disc(g,pink,i*.135,.186,0,.061,.025).rotation.z=Math.PI/2
    k.orb(g,blue,i*.136,.04,0,.042)
    k.orb(g,mint,i*.142,-.018,.028,.035)
  }
  for(let i=-2;i<=2;i++)k.body(g,'cone',pink,0,.312,i*.036,.034,.125-Math.abs(i)*.021,.034).rotation.x=.17*i
  k.body(g,'ring',mint,0,-.123,0,.084,.084,.084).rotation.x=Math.PI/2
  k.tag(g,'BOULON · IA',0,-.212,0,.39,.086,'#37295f',open)
  return {k,g,animate:t=>{g.position.y=-.13+Math.sin(t*2)*.02;mouth.scale.y=window.speechSynthesis?.speaking?.025+.014*Math.sin(t*22):.012}}
}
export function guide(k,context,back){
  let message='Salut, moi c’est Boulon ! Choisis une question, dicte-la ou écris-la.',typing=false,input='',page=0,mode='Guide NOWIS',waiting=false,recognition
  const synth=window.speechSynthesis
  function speak(){
    if(!synth||!window.SpeechSynthesisUtterance)return
    synth.cancel()
    const line=new SpeechSynthesisUtterance(message);line.lang='fr-CA';line.rate=1
    synth.speak(line)
  }
  const words=()=>{
    const lines=['']
    for(const w of message.split(/\s+/)){
      if(lines.at(-1).length+w.length>46)lines.push('')
      lines[lines.length-1]+=w+' '
    }
    return lines
  }
  const help=()=>{
    if(context.includes('Échecs'))return 'Serre la poignée près d’une pièce ou vise-la avec la gâchette. Relâche sur une case turquoise. Tu peux aussi sélectionner la case en deux temps.'
    if(context.includes('Parchési'))return 'Touche un dé pour lancer. Un cinq fait sortir un pion. Prends le pion et dépose-le sur le halo rose, ou touche la valeur du déplacement.'
    if(context.includes('Orbite'))return 'Pointe les cristaux turquoise voisins ou utilise le manche. Les bleus indiquent un chemin déjà parcouru. Évite le cristal rouge.'
    if(context.startsWith('jeu'))return 'Approche la main d’un objet : il grossit un peu. Ferme la main pour le prendre, ouvre-la pour le lâcher ou le lancer. Presse les boutons du bout du doigt. De loin, vise et presse la gâchette. Y recentre la vue.'
    return 'Pointe et presse la gâchette. Y recentre la vue. Dans la galerie, le manche change de page. Dans les jeux, utilise aussi les flèches et le manche. Galerie te ramène aux jeux.'
  }
  async function ask(q){
    if(waiting||!q.trim())return
    recognition?.abort();recognition=null;typing=false;waiting=true;page=0
    message='Je consulte le relais privé de NOWIS…';k.draw()
    try{
      const r=await fetch('/api/site-assistant/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pathname:'/vr',messages:[{role:'user',content:('Dans le salon VR de NOWIS, '+context+'. '+q).slice(0,1100)}]}),signal:AbortSignal.timeout(118000)})
      const res=await r.json()
      if(!k.alive)return
      mode=res.mode==='ai'?'Boulon · Qwen local':'Guide de secours'
      message=res.mode==='ai'?res.reply:(res.error||'Qwen est indisponible.')+' '+help()
    }catch{mode='Hors ligne';message='Le relais est indisponible. La gâchette sélectionne un objet et Y recentre la vue.'}
    if(k.alive){waiting=false;page=0;k.draw();speak()}
  }
  function mic(){
    const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
    if(!Speech||recognition)return
    const r=recognition=new Speech();r.lang='fr-CA';r.continuous=false
    r.onresult=e=>{input=e.results[0][0].transcript.slice(0,260);typing=true;k.draw()}
    r.onerror=()=>{message='Micro indisponible. Choisis le clavier.';k.draw()}
    r.onend=()=>{recognition=null;k.draw()}
    try{r.start();k.draw()}catch{recognition=null}
  }
  k.dispose=()=>{recognition?.abort();synth?.cancel()}
  k.draw(()=>{
    const {btn,props,tag}=k
    k.msg(typing?'Pas de renseignements personnels · vérifie avant l’envoi':mode)
    if(typing){
      tag(props,input||'Ta question',0,.155,-1.49,1.46,.102,'#302453')
      ;[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ ?'].forEach((c,i)=>btn(c===' '?'␣':c,(i%10-4.5)*.14,-.015-Math.floor(i/10)*.125,.128,()=>{if(input.length<260)input+=c;k.draw()}))
      btn('Effacer',-.5,-.415,.32,()=>{input=input.slice(0,-1);k.draw()})
      btn('Envoyer',0,-.415,.45,()=>ask(input),'#075f56')
      btn('Retour',.5,-.415,.3,()=>{typing=false;k.draw()})
      return
    }
    const lines=words()
    lines.slice(page*4,page*4+4).forEach((s,i)=>tag(props,s,0,.18-i*.083,-1.48,1.57,.081,'#101427'))
    if(!waiting)btn('Conseils sans IA',-.52,-.49,.5,()=>{mode='Conseils';message=help();page=0;k.draw();speak()})
    btn('Retour',-.58,-.205,.32,back)
    btn('Réécouter',-.17,-.205,.42,speak)
    if(lines.length>4)btn('Suite',.24,-.205,.28,()=>{page=(page+1)%Math.ceil(lines.length/4);k.draw()})
    if(waiting)return
    btn('Écrire',.58,-.205,.3,()=>{typing=true;k.draw()})
    if(window.SpeechRecognition||window.webkitSpeechRecognition)btn(recognition?'J’écoute…':'Dicter',0,-.49,.3,mic)
    ;['Comment jouer ?','Voir un clip ?','Où est le tarot ?'].forEach((q,i)=>btn(q,(i-1)*.51,-.35,.49,()=>ask(q)))
  })
}
