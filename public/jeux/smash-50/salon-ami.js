// Use the already connected studio peers rather than opening a second salon.
export function salonAmi(duo,{surChange,surDuel,surFrappe,surPoint,surPose,surDepart},onExit){
  let active=true,local=false,remote=false,tour=0,next=0,started=false,wasPresent=false,readyAt=0;
  const other=()=>active&&duo?.joue&&duo.n===2&&duo.present(1-duo.moi)?1-duo.moi:null;
  const name=()=>other()===null?null:duo.nom(other());
  const send=(type,data)=>{if(other()!==null)duo.envoyer('smash-'+type,data)};
  const start=n=>{if(!active||!Number.isInteger(n)||n<=tour||other()===null)return;tour=n;local=remote=false;started=true;surDuel({nom:name(),premier:duo.arbitre===!!(n%2)?0:1})};
  const tryStart=()=>{if(local&&remote&&duo?.arbitre){send('start',tour+1);start(tour+1)}else surChange()};
  const listen=(type,fn)=>duo?.sur('smash-'+type,(d,i)=>{if(active&&i===other())fn(d)});
  listen('ready',()=>{remote=true;if(local)send('ack',1);tryStart()});
  listen('ack',()=>{remote=true;tryStart()});
  listen('start',n=>{if(!duo.arbitre&&local)start(n)});
  listen('leave',()=>{local=remote=started=false;surDepart()});
  const vector=v=>v&&['x','y','z'].every(k=>Number.isFinite(v[k]));
  const score=s=>Array.isArray(s)&&s.length===2&&s.every(x=>Number.isInteger(x)&&x>=0&&x<1000);
  listen('frappe',d=>{if(started&&d?.tour===tour&&vector(d.p)&&vector(d.v)&&vector(d.w)&&score(d.score))surFrappe(d)});
  listen('point',d=>{if(started&&d?.tour===tour&&[0,1].includes(d.gagne)&&score(d.score))surPoint(d)});
  listen('pose',d=>{if(started&&d?.tour===tour&&Array.isArray(d.p)&&[4,7].includes(d.p.length)&&d.p.every(Number.isFinite))surPose(d.p)});
  return {reprendre:()=>false,ensemble:()=>other()!==null,autre:name,attend:()=>local,pretLui:()=>remote,
    pret(){if(other()===null)return;local=true;send('ready',1);tryStart()},
    dire(t,d){if(started)send(t,{...d,tour})},
    pose(fn){const t=performance.now();if(t<next||!started||other()===null)return;next=t+40;send('pose',{tour,p:fn().map(v=>Math.round(v*1000)/1000)})},
    tick(){const present=other()!==null;if(wasPresent&&!present){local=remote=started=false;surDepart()}else if(!wasPresent&&present){surChange()}if(local&&present&&performance.now()>readyAt){readyAt=performance.now()+1500;send('ready',1)}wasPresent=present},
    retour(){send('leave',1);onExit()},fermer(){if(active)send('leave',1);active=false;local=remote=started=false}
  };
}
