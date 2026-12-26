import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'
export const V=T.Vector3, pi=Math.PI, half=pi/2
const geo=new Map()
function cache(key,f){if(!geo.has(key)) geo.set(key,f());return geo.get(key)}
export function group(p,x=0,y=0,z=0,rz=0,ry=0,rx=0){
 const g=new T.Group();g.position.set(x,y,z);g.rotation.set(rx,ry,rz,'ZYX');p?.add(g);return g
}
function mesh(p,shape,c,x,y,z){
 const m=new T.Mesh(shape);m.c=c;m.position.set(x,y,z);p.add(m);return m
}
export function box(p,w,h,d,c,x=0,y=0,z=0,r=.055){
 return mesh(p,cache(['b',w,h,d,r].join(),()=>r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)),c,x,y,z)
}
export function cyl(p,r,l,c,x=0,y=0,z=0,n=28){
 let m=mesh(p,cache(['c',r,l,n].join(),()=>new T.CylinderGeometry(r,r,l,n)),c,x,y,z);m.rotation.x=half;return m
}
export function ring(p,r,t,c,x=0,y=0,z=0){
 return mesh(p,cache(['t',r,t].join(),()=>new T.TorusGeometry(r,t,8,32)),c,x,y,z)
}
export function plate(p,w,h,d,c,holes=[],r=.14){
 let shape=cache(JSON.stringify([w,h,d,r,holes]),()=>{
 let a=w/2,b=h/2,s=new T.Shape()
 s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
 for(let [x,y,rad=.135] of holes){let hole=new T.Path();hole.absarc(x,y,rad+.018,0,2*pi,true);s.holes.push(hole)}
 return new T.ExtrudeGeometry(s,{depth:d-.054,bevelThickness:.027,bevelSize:.027,bevelSegments:2,curveSegments:7}).center()
 });return mesh(p,shape,c,0,0,0)
}
export function bounds(g){g.updateMatrixWorld(true);return new T.Box3().setFromObject(g,true)}
export function center(g){return bounds(g).getCenter(new V())}
export function camera(yaw=-.64,pitch=.38,target=new V(),scale=1,x=0,y=0){
 let sy=Math.sin(yaw),cy=Math.cos(yaw),st=Math.sin(pitch),ct=Math.cos(pitch)
 let u=new V(cy,0,-sy),v=new V(-sy*st,ct,-cy*st),n=new V(sy*ct,st,cy*ct)
 return {u,v,n,scale,x,y,target,project(t){let d=t.clone().sub(target);return [x+d.dot(u)*scale,y-d.dot(v)*scale,d.dot(n)]},
 point(a,b,depth){return target.clone().addScaledVector(u,(a-x)/scale).addScaledVector(v,(y-b)/scale).addScaledVector(n,depth)}}
}
const light=new V(-.45,.82,.35).normalize(),rim=new V(.55,.55,-.62).normalize()
let buf,dep,idx,pixels,ctx,tmp,sx,sy,sz,rr,gg,bb
const clamp=a=>Math.min(255,Math.max(0,a))|0
function render(g,cam,W,H,ids) {
 if(!buf||buf.width!==W||buf.height!==H){
   buf=document.createElement('canvas');buf.width=W;buf.height=H;ctx=buf.getContext('2d')
   dep=new Float32Array(W*H);idx=new Int32Array(W*H);pixels=ctx.createImageData(W,H);tmp=new Uint32Array(pixels.data.buffer)
 }
 tmp.fill(0);dep.fill(-1e6);idx.fill(-1)
 let {u,v,n,scale,target}=cam,spec=light.clone().add(n).normalize()
 let a=new V(),norm=new V(),mat=new T.Matrix3()
 g.updateMatrixWorld(true)
 g.traverseVisible(m=>{
  if(!m.isMesh)return
  let geom=m.geometry, pos=geom.attributes.position, normals=geom.attributes.normal,N=pos.count,ix=geom.index?.array
  if(!sx||sx.length<N){let l=Math.max(4096,N);[sx,sy,sz,rr,gg,bb]=Array.from({length:6},()=>new Float32Array(l))}
  let c=m.c, id=m.pid??-1
  let R=c>>16,G=c>>8&255,B=c&255,shine=R+G+B<230?24:58
  mat.getNormalMatrix(m.matrixWorld)
  for(let i=0;i<N;i++){
    a.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).sub(target)
    sx[i]=cam.x+scale*a.dot(u);sy[i]=cam.y-scale*a.dot(v);sz[i]=a.dot(n)
    norm.fromBufferAttribute(normals,i).applyMatrix3(mat).normalize()
    let d=norm.dot(light),e=norm.dot(n)
    let f=.69+.36*Math.max(0,d)+.085*norm.y+.2*Math.max(0,norm.dot(rim))+.09*Math.max(0,e)
    let gl=Math.pow(Math.max(0,norm.dot(spec)),34)*shine+Math.pow(1-Math.abs(e),4)*16
    rr[i]=R*f+gl;gg[i]=G*f+gl+1;bb[i]=B*f+gl+4
  }
  let L=ix?ix.length:N
  for(let i=0;i<L;i+=3){
    let A=ix?ix[i]:i,D=ix?ix[i+1]:i+1,E=ix?ix[i+2]:i+2
    let x=sx[A],y=sy[A],dx=sx[D]-x,dy=sy[D]-y,ex=sx[E]-x,ey=sy[E]-y
    let det=dx*ey-ex*dy;if(det>=-.00001)continue
    let x0=Math.max(0,Math.ceil(Math.min(x,sx[D],sx[E]))),x1=Math.min(W-1,Math.floor(Math.max(x,sx[D],sx[E])))
    let y0=Math.max(0,Math.ceil(Math.min(y,sy[D],sy[E]))),y1=Math.min(H-1,Math.floor(Math.max(y,sy[D],sy[E])))
    let du=ey/det,dv=-dy/det,fu=-ex/det,fv=dx/det
    for(let j=y0;j<=y1;j++){
     let t=(x0-x)*du+(j-y)*fu,q=(x0-x)*dv+(j-y)*fv,k=j*W+x0
     for(let b=x0;b<=x1;b++,k++,t+=du,q+=dv){
      let s=1-t-q;if(t<-.00001||q<-.00001||s<-.00001)continue
      let z=s*sz[A]+t*sz[D]+q*sz[E];if(z<=dep[k])continue
      dep[k]=z;idx[k]=id
      let r=rr[A]*s+rr[D]*t+rr[E]*q,gr=gg[A]*s+gg[D]*t+gg[E]*q,bl=bb[A]*s+bb[D]*t+bb[E]*q
      tmp[k]=clamp(r)|(clamp(gr)<<8)|(clamp(bl)<<16)|0xff000000
     }
    }
  }
 })
 ctx.putImageData(pixels,0,0)
 if(ids){ids.i=idx.slice();ids.z=dep.slice();ids.w=W;ids.h=H}
 return buf
}
export function draw(ctx,g,cam,width,height,res=1,ids=null,ghost=false){
 let box=bounds(g)
 if(box.isEmpty())return
 let cc=camera(0,0,cam.target,cam.scale*res,cam.x*res,cam.y*res)
 Object.assign(cc,{u:cam.u,v:cam.v,n:cam.n})
 let img=render(g,cc,Math.round(width*res),Math.round(height*res),ids)
 if(ids)ids.res=res
 ctx.save()
 if(ghost){let t=img.getContext('2d');t.globalCompositeOperation='source-in';t.fillStyle='#2483ff';t.fillRect(0,0,img.width,img.height);t.globalCompositeOperation='source-over';ctx.globalAlpha=.36}
 ctx.imageSmoothingQuality="high";ctx.drawImage(img,0,0,width,height);ctx.restore()
}
export function shadow(ctx,cam,pt,w,h,opacity=.25,tilt=0){
 let [x,y]=cam.project(pt)
 ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(cam.scale*w,cam.scale*h)
 let grad=ctx.createRadialGradient(0,0,0,0,0,1)
 grad.addColorStop(0,'rgba(16,37,72,'+opacity+')');grad.addColorStop(.55,'rgba(16,37,72,'+opacity*.49+')');grad.addColorStop(1,'rgba(16,37,72,0)')
 ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore()
}
export function frame(g,cam){
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity,pt=new V()
 g.updateMatrixWorld(true);g.traverseVisible(m=>{
 if(!m.isMesh)return;let a=m.geometry.attributes.position
 for(let i=0;i<a.count;i++){
  pt.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld)
  let x=pt.dot(cam.u),y=-pt.dot(cam.v)
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }})
 return {w:r-l,h:b-t,c:cam.u.clone().multiplyScalar((r+l)/2).addScaledVector(cam.v,-(t+b)/2)}
}
export function thumb(g,w=210,h=132,yaw=-.58,pitch=.43){
 let cv=document.createElement('canvas');cv.width=w;cv.height=h
 let ctx=cv.getContext('2d'),cam=camera(yaw,pitch),f=frame(g,cam)
 cam.target=f.c;cam.x=w/2;cam.y=h/2;cam.scale=.89*Math.min(w/f.w,h/f.h)
 draw(ctx,g,cam,w,h,1.4);return cv.toDataURL()
}
