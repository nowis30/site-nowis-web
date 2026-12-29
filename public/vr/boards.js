import {colors,compass,pick,mix} from './kit.js'
export function boards(k,id){
  const list=(n,f)=>Array.from({length:n},(_,i)=>f(i))
  let score=0,done=false,end='',sel=-1,t=0
  const is=s=>id===s
  // Horizontal boards use physical keys and tokens, not a texture of the old game.
  function grid(n,rows,A,click,style){
    const p=k.table(),s=.95/Math.max(n,rows)
    A.forEach((v,i)=>{
      const [str,c,ink='#fff',h=.023,kind='box']=style(v,i)
      const x=(i%n-(n-1)/2)*s,z=(Math.floor(i/n)-(rows-1)/2)*s
      const fn=()=>{if(!done)click(i)}
      const tile=k.box(p,c,x,h/2,z,s*.932,h,s*.932,fn)
      if(kind==='orb')k.orb(p,ink,x,h+s*.29,z,s*.31,fn)
      else if(kind==='disc')k.disc(p,ink,x,h+.013,z,s*.39,.026,fn)
      else if(str!==''&&str!=null)k.tag(p,str,x,h+.001,z,s*.83,s*.69,'#11163855',fn,true,ink)

    })
    k.batch(p)
  }
  const finish=m=>{done=true;end=m;k.msg(m)}
  function keys(values,fn,y=.125,width=1.43){
    const s=width/values.length
    values.forEach((v,i)=>k.btn(v,(i-(values.length-1)/2)*s,y,s*.92,()=>{if(!done)fn(v,i)}))
  }
  if(is('tic-tac-toe')||is('connect-four')){
    const gravity=is('connect-four'),n=gravity?7:3,m=gravity?6:3,count=gravity?4:3
    const A=Array(n*m).fill(0)
    function play(i,p){
      if(gravity){i%=n;while(i+n<A.length&&!A[i+n])i+=n}
      if(A[i])return false
      A[i]=p
      for(const [x,y] of [[1,0],[0,1],[1,-1],[1,1]]){
        let total=1
        for(const d of [-1,1])for(let j=1;j<count;j++){
          const a=i%n+x*j*d,b=Math.floor(i/n)+y*j*d
          if(a<0||a>=n||A[b*n+a]!==p)break
          total++
        }
        if(total>=count)finish(p===1?'Bravo !':'Boulon gagne')
      }
      if(!done&&A.every(Boolean))finish('Égalité')
      return true
    }
    k.draw(()=>{
      if(!done)k.msg(gravity?'Aligne quatre jetons turquoise · vise une colonne':'Aligne trois galets turquoise')
      grid(n,m,A,i=>{
        if(!play(i,1))return
        if(!done)play(pick(list(A.length,i=>i).filter(i=>!A[i])),2)
        k.draw()
      },v=>['',0x344064,v===1?colors[0]:colors[1],.021,v?'disc':'box'])
    })
  }else if(is('memory-card')){
    const A=mix(list(16,i=>i%8)),seen=new Set(),open=[]
    k.draw(()=>{
      k.msg(seen.size===16?'Toutes les paires · '+score+' essais':'Retourne deux dalles · '+seen.size/2+' / 8')
      grid(4,4,A,i=>{
        if(open.includes(i)||seen.has(i)||open.length===2)return
        open.push(i)
        if(open.length===2){score++;t=k.time+.88}
        k.draw()
      },(v,i)=>seen.has(i)||open.includes(i)?['ABCDEFGH'[v],colors[v%6],'#10142c',.05]:['?',0x332455])
    })
    k.tick=()=>{if(open.length===2&&k.time>t){if(A[open[0]]===A[open[1]])open.forEach(i=>seen.add(i));open.length=0;k.draw()}}
  }else if(is('minesweeper')){
    const A=Array(64).fill(0),dug=new Set(),flags=new Set()
    let flag=false
    const around=i=>list(9,j=>i+j%3-1+(Math.floor(j/3)-1)*8).filter(v=>v>=0&&v<64&&v!==i&&Math.abs(i%8-v%8)<2)
    function dig(i){
      if(dug.has(i)||flags.has(i))return
      if(!dug.size){
        mix(list(64,x=>x).filter(x=>x!==i&&!around(i).includes(x))).slice(0,10).forEach(x=>A[x]=-1)
        A.forEach((v,j)=>{if(!v)A[j]=around(j).filter(x=>A[x]<0).length})
      }
      dug.add(i)
      if(A[i]<0)finish('Mine déclenchée')
      else if(!A[i])around(i).forEach(dig)
      if(!done&&dug.size===54)finish('Terrain sécurisé !')
    }
    k.draw(()=>{
      if(!done)k.msg('Dix mines · '+flags.size+' drapeaux')
      k.btn(flag?'Drapeau · changer':'Creuser · changer',0,.1,.6,()=>{flag=!flag;k.draw()})
      grid(8,8,A,i=>{
        if(flag&&!dug.has(i)){if(flags.has(i))flags.delete(i);else flags.add(i)}else dig(i)
        k.draw()
      },(v,i)=>dug.has(i)||done&&v<0?[v<0?'!':v||'',v<0?0xde3355:0x13253a,'#fff',.007]:flags.has(i)?['F',0xe29332]:['',0x495c99])
    })
  }else if(is('sliding-puzzle')){
    const A=list(16,i=>(i+1)%16)
    function move(i){
      const z=A.indexOf(0)
      if(Math.abs(z%4-i%4)+Math.abs(Math.floor(z/4)-Math.floor(i/4))===1){A[z]=A[i];A[i]=0;score++}
    }
    for(let j=0;j<210;j++)move(A.indexOf(0)+pick([-1,1,-4,4]))
    score=0
    k.draw(()=>{
      k.msg(A.every((x,i)=>x===(i+1)%16)?'Réussi en '+score+' coups':'Reclasse les blocs de 1 à 15')
      grid(4,4,A,i=>{move(i);k.draw()},v=>[v||'',v?colors[Math.floor((v-1)/4)]:0x191727,'#151431',v?.054:.004])
    })
  }else if(is('sudoku')){
    const order=()=>mix([0,3,6]).flatMap(a=>mix([a,a+1,a+2]))
    const R=order(),C=order(),nums=mix([1,2,3,4,5,6,7,8,9])
    const A=list(81,i=>nums[(C[i%9]+3*R[i/9|0]+Math.floor(R[i/9|0]/3))%9])
    const gaps=new Set()
    // Remove only cells forced by a single legal value, preserving a unique solution.
    for(const i of mix(list(81,i=>i))){
      const used=A.filter((v,j)=>j!==i&&!gaps.has(j)&&(i%9===j%9||(i/9|0)===(j/9|0)||(i/27|0)===(j/27|0)&&(i%9/3|0)===(j%9/3|0)))
      if(new Set(used).size===8&&gaps.size<40)gaps.add(i)
    }
    k.draw(()=>{
      k.msg(!gaps.size?'Grille terminée !':score?'Essaie une autre valeur':'Choisis une case puis un chiffre')
      keys([1,2,3,4,5,6,7,8,9],v=>{if(sel<0)return;score=Number(A[sel]!==v);if(!score){gaps.delete(sel);sel=-1}k.draw()})
      grid(9,9,A,i=>{if(gaps.has(i)){sel=i;score=0;k.draw()}},(v,i)=>[gaps.has(i)?'':v,sel===i?colors[0]:gaps.has(i)?0x635483:((i/27|0)+(i%9/3|0))%2?0x203657:0x172341])
    })
  }else if(is('2048')){
    let A=Array(16).fill(0)
    const spawn=()=>{const i=pick(A.map((v,i)=>v?-1:i).filter(i=>i>=0));if(i!=null)A[i]=Math.random()<.9?2:4}
    spawn();spawn()
    compass(k,d=>{
      if(done)return
      const old=A.join()
      for(let i=0;i<4;i++){
        const ids=list(4,j=>[i+4*j,4*i+3-j,i+12-4*j,4*i+j][d])
        const row=ids.map(n=>A[n]).filter(Boolean)
        for(let j=0;j<row.length-1;j++)if(row[j]===row[j+1]){row[j]*=2;score+=row[j];row.splice(j+1,1)}
        ids.forEach((n,j)=>A[n]=row[j]||0)
      }
      if(old!==A.join())spawn()
      if(A.includes(2048))finish('2048 !')
      if(!A.includes(0)&&!A.some((x,i)=>x===A[i+4]||i%4!==3&&x===A[i+1]))finish('Plus de coups · '+score)
      k.draw()
    })
    k.draw(()=>{
      if(!done)k.msg('Pousse les blocs avec le manche · '+score)
      grid(4,4,A,()=>{},v=>[v||'',v?colors[Math.log2(v)%6]:0x243054,'#100d31',.012+Math.log2(v||1)*.018])
    })
  }else if(is('candy-crush')){
    const A=list(36,()=>Math.random()*5|0)
    function clear(){
      const erase=new Set()
      A.forEach((v,i)=>{for(const step of [1,6])if((step===6||i%6<4)&&A[i+step]===v&&A[i+step*2]===v)[0,1,2].forEach(d=>erase.add(i+d*step))})
      if(!erase.size)return false
      score+=erase.size
      for(let c=0;c<6;c++){
        const col=A.filter((v,i)=>i%6===c&&!erase.has(i))
        while(col.length<6)col.unshift(Math.random()*5|0)
        col.forEach((v,r)=>A[r*6+c]=v)
      }
      return true
    }
    while(clear()){}score=0
    k.draw(()=>{
      k.msg('Accorde trois perles · '+score+' points')
      grid(6,6,A,i=>{
        if(sel>=0&&Math.abs(sel%6-i%6)+Math.abs((sel/6|0)-(i/6|0))===1){
          const swap=()=>{[A[i],A[sel]]=[A[sel],A[i]]}
          swap();if(!clear())swap();else while(clear()){}
          sel=-1
        }else sel=i
        k.draw()
      },(v,i)=>['',sel===i?0xfde89a:0x232347,colors[v],.012,'orb'])
    })
  }else solitaire(k)
}
// Pyramid solitaire. Remove pairs totalling thirteen, or a lone king.
function solitaire(k){
  const cards=mix(Array.from({length:52},(_,i)=>i)),deck=cards.splice(28),waste=[]
  let sel=null
  const rank=c=>c%13+1
  function take(i){
    const a=i===28?waste.at(-1):cards[i]
    if(a==null)return
    function erase(j){if(j===28)waste.pop();else cards[j]=null}
    if(rank(a)===13){erase(i);sel=null}
    else if(sel!=null&&sel!==i&&rank(sel===28?waste.at(-1):cards[sel])+rank(a)===13){erase(i);erase(sel);sel=null}
    else sel=i===sel?null:i
    k.draw()
  }
  k.draw(()=>{
    k.msg(cards.every(x=>x==null)?'Pyramide terminée !':'Pyramide · paires de 13 · roi seul')
    const p=k.table(1.06,1)
    function card(id,x,z,active,i,y){
      if(id==null)return
      const go=()=>{if(active)take(i)}
      k.box(p,sel===i?0x54f2d8:active?0xffecd1:0x9ba4c8,x,y,z,.118,.009,.15,go)
      k.tag(p,['A',2,3,4,5,6,7,8,9,10,'V','D','R'][id%13],x,y+.006,z-.026,.103,.09,'#ffffff11',go,true,id<26?'#c21246':'#111433')
    }
    let i=0
    for(let r=0;r<7;r++)for(let c=0;c<=r;c++,i++)card(cards[i],(c-r/2)*.138,-.403+r*.114,r===6||cards[i+r+1]==null&&cards[i+r+2]==null,i,.012+r*.012)
    card(waste.at(-1),.09,.423,true,28,.015)
    k.box(p,0x423478,-.09,.015,.42,.12,.023,.145,()=>{if(deck.length){waste.push(deck.pop());sel=null;k.draw()}})
    k.tag(p,deck.length,-.09,.03,.422,.1,.08,'#352956',()=>{if(deck.length){waste.push(deck.pop());sel=null;k.draw()}},true)
  })
}
