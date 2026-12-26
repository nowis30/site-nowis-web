import {terrain} from './world.js'
import {starter,loadPlot,pack,unpack,cell,layout} from './circuit.js'
export function sources(){
 const land=terrain()
 const choices=[{label:'Monde · '+land.label,rows:Array.from(land.items.values(),pack)},
  {label:'Monde · Circuit du garage',rows:starter()},{label:'Monde · Terrain vide',rows:[]}]
 try{
  const rows=JSON.parse(localStorage.getItem('mf-coop'))
  if(rows){loadPlot(rows);choices.push({label:'Monde · Dernière partie partagée',rows})}
 }catch{}
 return choices
}
export function sharedPlot(send,notify){
 const land=terrain()
 let map,rev=0,undo=false,redo=false,message='',saved=true
 const edit=action=>send({type:'edit',action,rev})
 Object.defineProperties(land,{
  items:{get:()=>map.items},label:{get:()=>'En ligne'},slot:{get:()=>0},
  canUndo:{get:()=>undo},canRedo:{get:()=>redo},
  warning:{get:()=>message||(!saved?'Sauvegarde locale indisponible':'')}
 })
 Object.assign(land,{
  edit(p){if(p&&land.mode!=='move')send({type:'edit',action:land.mode,piece:pack(p),rev});return false},
  undo(){edit('undo');return false},redo(){edit('redo');return false}
 })
 const api={land,get rev(){return rev},get map(){return map},change:null,
  note(text){message=text;api.change?.()},
  receive(m){
   let items
   if(m.type==='plot')items=loadPlot(m.rows)
   else{
    if(m.rev!==rev+1)return false
    const p=unpack(m.piece)
    items=map.items
    if(m.remove)items.delete(cell(p));else items.set(cell(p),p)
   }
   map=layout(items,m.air??map.air)
   rev=m.rev;undo=m.undo;redo=m.redo;message=''
   try{localStorage.setItem('mf-coop',JSON.stringify(Array.from(items.values(),pack)));saved=true}catch{saved=false}
   api.change?.(m);notify(m)
   return true
  }
 }
 return api
}
