import {pick,mix,colors} from './kit.js'
import {QUESTIONS} from './questions.js'

const words='PIANO SCENE ROUGE SABLE RADIO CORDE NEIGE TERRE BRISE PLUME RONDE FLEUR ASTRE SAPIN PLAGE LIVRE TABLE DANSE LAMPE LOUPE DISCO CHANT'.split(' ')
function keyboard(k,digits,press) {
  const rows=digits?['12345','67890']:['ABCDEFGHI','JKLMNOPQR','STUVWXYZ']
  rows.forEach((row,r)=>[...row].forEach((ch,j)=>{
    const x=(j-(row.length-1)/2)*.145
    const obj=k.group(k.props,Math.sin(x/1.2)*1.2,-.102-r*.134,-Math.cos(x/1.2)*1.2)
    obj.rotation.y=-x/1.2
    k.box(obj,0x433579,0,0,0,.13,.113,.058,()=>press(ch))
    k.tag(obj,ch,0,0,.031,.126,.108,'#2c245e',()=>press(ch))
  }))
}
export function wordsGame(k,id){
  const number=id.includes('number-guessing'),hang=id==='hangman',wordle=id==='wordle',speed=id==='speed-typing',sequence=id==='typing-challenge'
  const S=window.SpeechRecognition||window.webkitSpeechRecognition
  let target=number?String(1+Math.floor(Math.random()*100)):pick(words),input='',strikes=0,score=0,history=[],feedback='',over=false,deadline=0,mic
  const duration=speed?30:sequence?12:0
  function validate(){
    if(over||!input)return
    if(number){
      if(+input===+target){over=true;feedback='Trouvé en '+(strikes+1)+' essais !'}
      else{strikes++;feedback=input+(+input<+target?' · plus haut':' · plus bas')}
    }else if(wordle){
      if(input.length!==5)return
      history.push(input)
      if(target===input||history.length===6){over=true;feedback=(target===input?'Bravo · ':'Solution · ')+target}
    }else if(input===target){
      score++;target=pick(words.filter(w=>w!==target))
      if(sequence)deadline=k.time+Math.max(3,12-score)
      feedback='Bravo !'
    }else feedback='Recommence'
    input='';k.draw()
  }
  const touch=ch=>{
    if(over)return
    if(hang){
      if(!input.includes(ch)){input+=ch;if(!target.includes(ch))strikes++}
      if([...target].every(s=>input.includes(s))||strikes>=6){over=true;feedback=(strikes>=6?'Solution · ':'Bravo · ')+target}
    }else{
      if(!deadline&&duration)deadline=k.time+duration
      if(input.length<(number?3:5))input+=ch
      if(!number&&!wordle&&input.length===5){validate();return}
    }
    k.draw()
  }
  k.tick=()=>{
    if(over||!duration||!deadline)return
    const left=Math.ceil(deadline-k.time)
    if(left<=0){over=true;k.msg('Temps écoulé · '+score+' mots')}
    else k.msg(left+' s · '+score+' mots · '+target)
  }
  k.dispose=()=>mic?.abort()
  k.draw(()=>{
    k.msg(over?feedback:number?'Nombre de 1 à 100 · '+feedback:hang?'Sauve le ballon · '+(6-strikes)+' chances':wordle?'Mot de 5 lettres · vert exact, or mal placé':target+' · '+score+' mots · '+feedback)
    k.tag(k.props,hang?[...target].map(c=>input.includes(c)?c:'_').join(' '):input||'…',0,.142,-1.24,.69,.118,'#162749')
    if(hang){
      k.orb(k.props,colors[1],-.72,.19-strikes*.105,-1.08,.083)
      k.tag(k.props,input||'Lettres',0,.026,-1.31,1.14,.076,'#171334')
    }
    if(wordle)history.forEach((word,r)=>{
      const left=[...target]
      const exact=[...word].map((c,i)=>{if(c===target[i]){left[i]='';return true}})
      ;[...word].forEach((c,i)=>{
        const second=left.indexOf(c)
        if(!exact[i]&&second>=0)left[second]=''
        k.tag(k.props,c,-.96+i*.097,.18-r*.108,-1.45,.09,.09,exact[i]?'#027851':second>=0?'#ad7200':'#363652')
      })
    })
    if(!over){
      keyboard(k,number,touch)
      if(!hang){
        k.btn('Effacer',-.61,.139,.29,()=>{input=input.slice(0,-1);k.draw()})
        k.btn('Valider',.61,.139,.29,validate,'#037667')
      }
      if(id==='speak-number-guessing'){
        if(S)k.btn(mic?'Écoute…':'Dire un nombre',0,-.4,.6,()=>{
          if(mic)return
          mic=new S();mic.lang='fr-CA'
          mic.onresult=e=>{input=e.results[0][0].transcript.replace(/\D/g,'').slice(0,3);if(input)validate();else feedback='Utilise les chiffres'}
          mic.onend=()=>{mic=null;k.draw()}
          mic.onerror=()=>{feedback='Utilise les chiffres'}
          try{mic.start()}catch{mic=null}k.draw()
        })
        else k.btn('Micro absent · clavier actif',0,-.4,.8)
      }
    }
  })
}
export function trivia(k,id){
  const quiz=mix(QUESTIONS),yes=id==='combien-de-oui',money=id==='heritier'
  let round=0,score=0,note='',cash=180000,rent=0,question,guesses
  const questions=['As-tu déjà chanté devant une foule ?','Aimes-tu la neige ?','As-tu un animal ?','Sais-tu jouer de la guitare ?','Aimes-tu les films de science-fiction ?','As-tu déjà dormi sous les étoiles ?']
  let people=3,votes=[],guess=null
  k.draw(()=>{
    const p=k.table(1,.8)
    if(money){
      k.msg('Défi immobilier · Mois '+(round+1)+' · '+cash+' $')
      for(let i=0;i<rent;i++){
        const x=i%4*.223-.33,z=(i/4|0)*.22-.24
        k.box(p,colors[i%6],x,.088,z,.165,.16,.15);k.body(p,'cone',0xffa539,x,.206,z,.14,.107,.14)
        k.box(p,0x10293f,x,.042,z+.077,.05,.08,.009)
      }
      k.tag(k.props,note||'Objectif · un million en 18 mois',0,.03,-1.35,1.28,.105)
      const value=cash+rent*130000
      if(round===18||value>=1e6){k.msg((value>=1e6?'Millionnaire ! ':'Bilan · ')+value+' $');return}
      ;['Acheter · 130 k','Vendre · 120 k','Percevoir'].forEach((s,i)=>k.btn(s,(i-1)*.46,-.114,.42,()=>{
        if(i===0){if(cash<130000||rent===8)return;cash-=130000;rent++}
        if(i===1){if(!rent)return;rent--;cash+=120000}
        const gain=12000+rent*pick([4000,13000,19000,22000]);cash+=gain;note='Revenu du mois · '+gain+' $';round++;k.draw()
      }))
      return
    }
    if(yes){
      if(round>=questions.length){k.msg('Fin · '+score+' bonnes prévisions');return}
      k.msg(questions[round])
      if(guess===null){
        k.tag(k.props,note||'Passe le casque · 3 joueurs',0,.13,-1.29,1.17,.115)
        k.tag(k.props,'Combien de oui ?',0,-.04,-1.29,.88,.107)
        for(let i=0;i<=people;i++)k.btn(String(i),(i-1.5)*.23,-.24,.21,()=>{guess=i;k.draw()})
      }else{
        k.tag(k.props,'Joueur '+(votes.length+1)+' · Réponds puis passe le casque',0,.106,-1.32,1.25,.1)
        ;['Non','Oui'].forEach((v,i)=>k.btn(v,i-.5,-.1,.48,()=>{
          votes.push(i)
          if(votes.length===people){
            const count=votes.reduce((a,b)=>a+b)
            score+=Number(count===guess);note=count+' oui · prévision '+guess;votes=[];guess=null;round++
          }
          k.draw()
        }))
      }
      return
    }
    if(round===12){k.msg('Quiz terminé · '+score+' / 12');return}
    const q=quiz[round]
    k.msg(q.text)
    const order=mix(q.answers.map((s,i)=>[s,i]))
    order.forEach(([s,i],j)=>{
      const x=(j%2-.5)*.62,y=.1-(j/2|0)*.22,z=-1.4+Math.abs(x)*.18
      const fn=()=>{if(note)return;score+=Number(i===q.correct);note=(i===q.correct?'Bravo ! ':'Réponse · ')+q.answers[q.correct];k.draw()}
      k.box(p,colors[j],x,y,z,.59,.17,.085,fn)
      k.tag(p,s,x,y,z+.045,.56,.15,'#192239',fn)
    })
    if(note)k.btn(note+' · Suite',0,-.7,1.2,()=>{note='';round++;k.draw()})
    else k.btn('Question '+(round+1)+' / 12 · '+score+' points',0,-.7,.9)
  })
}
// Five-card solo bluff duel. The opponent decides before seeing the exchanged cards.
export function bluff(k){
  const hands=['Hauteur','Paire','Deux paires','Brelan','Suite','Couleur','Full','Carré','Quinte flush']
  let cards=[],shoe=[],swaps=[],claim=0,life=3,rival=3,phase='challenge',last=''
  function rank(){
    const v=cards.map(c=>c%13).sort((a,b)=>a-b)
    const c=v.map(n=>v.filter(a=>n===a).length)
    const flush=cards.every(n=>(n/13|0)===(cards[0]/13|0)),run=new Set(v).size===5&&(v[4]-v[0]===4||v.join()==='0,1,2,3,12')
    return flush&&run?8:c.includes(4)?7:c.includes(3)&&c.includes(2)?6:flush?5:run?4:c.includes(3)?3:c.filter(x=>x===2).length===4?2:c.includes(2)?1:0
  }
  function deal(){shoe=mix(Array.from({length:52},(_,i)=>i));cards=shoe.splice(0,5);swaps=[];claim=Math.max(1,rank()+pick([0,0,1]));claim=Math.min(8,claim);phase='challenge'}
  function reveal(win){if(win)rival--;else life--;last=(win?'Tu marques · ':'Vie perdue · ')+hands[rank()];phase='reveal';k.draw()}
  deal()
  k.draw(()=>{
    const p=k.table(1,.76),hidden=phase==='challenge'
    k.msg(!life?'Le robot gagne':!rival?'Tu gagnes !':'Duel · '+life+' vies contre '+rival+' · '+(hidden?'Annonce · '+hands[claim]:phase==='reveal'?last:'Main · '+hands[rank()]))
    cards.forEach((c,i)=>{
      const x=(i-2)*.184,y=swaps.includes(i)?.116:.016
      const act=()=>{if(phase!=='exchange')return;swaps=swaps.includes(i)?swaps.filter(x=>x!==i):[...swaps,i];k.draw()}
      k.box(p,hidden?0x41235d:0xffeacb,x,y,0,.165,.012,.255,act)
      k.tag(p,hidden?'?':['2','3','4','5','6','7','8','9','10','V','D','R','A'][c%13]+'\n'+['Cœur','Pique','Carreau','Trèfle'][c/13|0],x,y+.008,0,.15,.22,hidden?'#32236a':'#ffefde',act,true,hidden?'white':(c/13|0)%2?'black':'#b42339')
    })
    if(!life||!rival)return
    if(hidden){
      k.btn('Menteur !',-.34,.096,.5,()=>reveal(rank()<claim))
      if(claim<8)k.btn('Accepter',.34,.096,.5,()=>{phase='exchange';k.draw()})
    }else if(phase==='exchange')k.btn('Sélectionne les cartes à échanger puis confirme',0,.12,1.35,()=>{swaps.forEach(i=>cards[i]=shoe.pop());swaps=[];phase='raise';k.draw()})
    else if(phase==='raise'){
      hands.forEach((s,i)=>{if(i>claim)k.btn(s,((i-1)%4-1.5)*.37,.15-((i-1)/4|0)*.145,.35,()=>{
        const challenge=Math.random()<.26+i*.088
        if(challenge||i===8)reveal(rank()>=i)
        else{claim=i+1;phase='challenge';k.draw()}
      })})
    }else k.btn('Nouvelle main',0,.14,.6,()=>{deal();k.draw()})
  })
}
