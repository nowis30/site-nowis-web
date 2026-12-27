// Sheet spacing in MécaFab units. The fold and the bolt centers are shared with make().
const pitch=.69,layer=.182,fold=.411,Q=Math.PI/2
const blue=0x1862e4,red=0xe23d2b,navy=0x20324b,steel=0xbac8dc,gold=0xffb617,ivory=0xf2f6ff,teal=0x079c91
export function structure(P,kind){
 const bridge=kind==='bridge',gable=kind==='chalet',W=gable?5:4
 const rail=gable?'rail11':'rail9',sides=[1,-1],ps=[],stages=[]
 const base=.345,H=base+(bridge?3:6)*pitch,Z=3*pitch
 const stage=label=>stages.push([ps.length,label])
 const add=(...a)=>ps.push(P(...a))
 // Two sheets, one through screw, one matching nut. The fastener is normal to both sheets.
 function lock(x,y,z,angle=0,face=1,roof=false){
  const dx=roof?-Math.sin(angle):0,dy=roof?Math.cos(angle):0,dz=roof?0:face
  const bolt=(t,d,s)=>add(t,x+dx*d,y+dy*d,z+dz*d,steel,angle,roof?0:s*face<0?Math.PI:0,roof?-s*Q:0)
  bolt('screw',.105,1);bolt('locknut',-.407,-1)
 }
 const front=(i,x,y,outer=Z+layer)=>lock(x*pitch,y,i*outer,0,i)
 const beam=(i,y,color)=>add(rail,0,y,i*Z,color,0,i<0?Math.PI:0)
 const strips=gable?[[0,3],[-2.5,2],[2.5,2],[-4.5,2],[4.5,2]]:[[0,3],[-3,3],[3,3]]
 function decking(y,top){
  const h=y+fold+layer
  for(const [x,w] of strips){
   add('p'+w+'6',x*pitch,h,0,top?(x?gold:blue):x?steel:ivory,0,0,Q)
   const seat=(i,k)=>lock(k*pitch,h,i*(Z-pitch/2),0,1,true)
   // Build the second rail off the first whole sheet. No floating row of floor tiles.
   if(!x&&!top){
    seat(1,-1);beam(-1,y,navy);seat(-1,1)
    if(!bridge){seat(1,1);seat(-1,-1)}
   }else{
    for(const i of sides){
     if(bridge)seat(i,x)
     else {
      // Leave the corner hole free for the transverse post screw.
      for(const k of [x-(w-1)/2,x+(w-1)/2])if(Math.abs(k)!==W)seat(i,k)
      if(!gable)seat(i,x)
     }
    }
   }
  }
 }
 stage(bridge?'Tablier perforé':'Plancher et traverses')
 beam(1,base,navy);decking(base,false)
 for(const j of sides){
  stage(j>0?'Façade avant':'Façade arrière')
  const upright=bridge?'bar4':'bar7'
  for(const i of sides){
   add(upright,W*i*pitch,(base+H)/2,j*(Z+layer),bridge?red:gable?teal:blue,Q)
   front(j,W*i,base)
  }
  if(bridge){
   add('bar9',0,H,j*Z,blue)
   for(const i of sides)front(j,W*i,H)
   add('bar6',0,(base+H)/2,j*(Z+layer),gold,j*Math.atan2(3,4))
   front(j,-2*j,base);front(j,2*j,H)
  }else{
   if(!gable){
    beam(j,H,blue)
    for(const i of sides)front(j,W*i,H)
   }else{
    // Six holes define five intervals. Run 4, rise 3, length 5.
    const angle=Math.atan2(3,4)
    for(const i of sides){
     add('rail6',3*i*pitch,H+1.5*pitch,j*Z,red,-i*angle,j<0?Math.PI:0)
     front(j,W*i,H)
    }
    add('bar3',0,H+3*pitch,j*(Z+layer),navy)
    for(const i of sides)front(j,i,H+3*pitch)
   }
   stage(j>0?'Encadrement de l’entrée':'Panneaux de fond')
   if(j<0){
    for(const k of [2,4]){
     const y=base+k*pitch
     add(gable?'bar11':'bar9',0,y,j*Z,navy)
     for(const s of sides)front(j,s*W,y)
    }
    for(const x of [-2,0,2]){
     add('p23',x*pitch+.345,base+3*pitch,j*(Z+layer),x?ivory:gold)
     front(j,x,base+2*pitch);front(j,x+1,base+4*pitch)
    }
   }else for(const i of sides){
    add('p23',i*(W-.5)*pitch,base+3*pitch,j*(Z+2*layer),gable?ivory:gold)
    for(const k of [2,4])front(j,i*W,base+k*pitch,Z+2*layer)
   }
  }
 }
 if(gable){
  for(const i of sides){
   stage(i>0?'Versant droit':'Versant gauche')
   const a=-i*Math.atan2(3,4),c=Math.cos(a),s=Math.sin(a),h=fold+layer
   const x=3*i*pitch-s*h,y=H+1.5*pitch+c*h
   for(const k of [-1,1]){
    add('p36',x+k*1.5*pitch*c,y+k*1.5*pitch*s,0,red,a,0,Q)
    for(const j of sides)lock(x+k*1.5*pitch*c,y+k*1.5*pitch*s,j*(Z-pitch/2),a,1,true)
   }
  }
 }else if(!bridge){stage('Couverture du hangar');decking(H,true)}
 return [ps,stages]
}

// Old saves use completed-step counts. Resume at a finished joint on the revised plan.
export function migrateFrames(db,plans){
 if(db.sheetEdition)return
 for(const [k,length] of [49,53,162,144].entries()){
  const i=30+k,old=db.counts[i]||0,ps=plans[i][3]
  if(!old)continue
  let count=old>=length?ps.length:Math.floor(old*ps.length/length)
  while(count>0&&count<ps.length&&ps[count-1].t!=='locknut')count--
  db.counts[i]=count
 }
 db.sheetEdition=1
}
