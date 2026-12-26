// Shared by the clients and the authoritative simulation. Grid +z points south.
export const maxPieces=1000
export const cell=p=>[p.x,p.y,p.z].join()
export const pack=p=>[p.x,p.y,p.z,p.t,p.c,p.r]
export function unpack(row){
 if(!Array.isArray(row)||row.length!==6||!row.every(Number.isInteger))throw Error('Pièce invalide.')
 const [x,y,z,t,c,r]=row
 if(Math.abs(x)>14||Math.abs(z)>14||y<0||y>=20||t<0||t>11||c<0||c>=8||r<0||r>3)throw Error('Pièce hors du terrain.')
 return {x,y,z,t,c,r}
}
export function loadPlot(rows){
 if(!Array.isArray(rows)||rows.length>maxPieces)throw Error('Maximum de '+maxPieces+' pièces par monde partagé.')
 const map=new Map()
 for(const row of rows){
  const p=unpack(row),key=cell(p)
  if(map.has(key))throw Error('Deux pièces au même endroit.')
  map.set(key,p)
 }
 return map
}
export function starter(){
 let rows=[]
 for(let x=-6;x<=6;x++)for(let z=-5;z<=5;z++){
  if(Math.abs(x)===6||Math.abs(z)===5)rows.push([x,0,z,7,2,Math.abs(x)===6?0:1])
  else if(Math.abs(x)===4&&Math.abs(z)===3)rows.push([x,0,z,10,3,0])
 }
 for(let x=-2;x<=2;x++)for(let z=-1;z<=1;z++){
  rows.push([x,0,z,z===1&&x===0?9:0,4,0],[x,1,z,3,0,0],[x,2,z,z===0?0:4,1,z===1?2:0])
 }
 return rows
}
export const directions=[[0,-1],[1,0],[0,1],[-1,0]]
export const ground=(x,z)=>x+',0,'+z
export function layout(items,air){
 const size=air?100:22,roads=[...items.values()].filter(p=>p.y===0&&p.t===7)
 const street=(x,z)=>items.get(ground(x,z))?.t===7
 const adjacent=p=>directions.map(([dx,dz])=>items.get(ground(p.x+dx,p.z+dz))).filter(q=>q?.t===7)
 let error='',loop=false,path=[]
 if(roads.length<4)error='Pose au moins 4 routes côte à côte au sol.'
 else if(roads.some(p=>adjacent(p).length>2))error='Enlève les embranchements pour former une seule piste.'
 else{
  const ends=roads.filter(p=>adjacent(p).length===1)
  loop=!ends.length
  const order=(a,b)=>a.x-b.x||b.z-a.z
  const pool=loop?roads:ends
  const straight=p=>{const [a,b]=adjacent(p);return b&&(a.x===b.x||a.z===b.z)}
  let cur=pool.sort(order).find(straight)||pool[0],seen=new Set()
  while(cur&&!seen.has(cur)){
   path.push(cur);seen.add(cur);cur=adjacent(cur).find(n=>!seen.has(n))
  }
  if(path.length!==roads.length||!loop&&ends.length!==2)error='Relie toutes les routes par leurs côtés, sans trou.'
  if(loop&&roads.length<8)error='Agrandis la boucle à 8 routes ou plus.'
  if(roads.length>180)error='Limite le circuit à 180 routes.'
 }
 const point=p=>[p.x*size,-p.z*size]
 const route=error?[]:path.map((p,i)=>{
  let q=path[i+1]||(loop?path[0]:p),a=path[i-1]||(loop?path.at(-1):p)
  return [...point(p),Math.atan2(q.x-a.x,a.z-q.z),air?32:0]
 })
 const gates=route.slice(1)
 if(loop&&route.length)gates.push(route[0])
 let spawn=route[0]
 if(!spawn){
  let start=roads[0]
  if(!start){
   for(let i=0;i<841;i++){
    const x=(i%29+14)%29-14,z=(Math.floor(i/29)+14)%29-14
    if(!items.has(ground(x,z))){start={x,z};break}
   }
  }
  if(start)spawn=[...point(start),0,air?32:0]
 }
 const label=error||(loop?'Boucle':'Sprint')+' · '+roads.length+' routes · '+(gates.length*size)+' m'
 return {size,items,street,route,gates,spawn,error,label,loop,air}
}
export function place(s,map,offset=0,index=0){
 const [x,z,a,y]=map.route[index]||map.spawn
 Object.assign(s,{x:x+Math.cos(a)*offset,z:z-Math.sin(a)*offset,y,heading:a,bank:0,yaw:0,slip:0,pitch:0,roll:0,vy:0,stall:false,speed:map.air?32:0,ended:''})
}
export function constrain(s,map,oldX,oldZ){
 const {size,air,items}=map
 const edge=14.5*size-2
 const x=Math.round(s.x/size),z=Math.round(-s.z/size)
 if(Math.abs(s.x)>edge||Math.abs(s.z)>edge){
  if(air)s.ended='Hors du monde'
  else {s.x=oldX;s.z=oldZ;s.speed=0;s.slip=0}
 }else if(!air){
  let p=items.get(ground(x,z))
  if(p&&p.t!==7){
   const margin=p.t===10?.32:p.t===2||p.t===6?.41:.5
   if(Math.max(Math.abs(s.x-x*size),Math.abs(s.z+z*size))<size*margin){
    s.x=oldX;s.z=oldZ;s.speed=0;s.slip=0
   }
  }
 }
}
