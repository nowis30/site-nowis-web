import {tracks} from './rhythm.mjs'
import plays from './suno-plays.json' with {type:'json'}
// Index by permanent game ID. Never reorder scores, matchmaking or deep links.
// Snapshot 2026-12-22, Spotify 2zH00JaaHdcg4eII8dZUts (Popular),
// followed by playable titles from the Nowis YouTube top 10 (2026-09-28).
const spotify=[116,126,102,107,115]
const youtube=[150,null,85,129,97,169,86,null,128,145]
// Album versions of radio titles. Show the second copy after unique songs.
const albumRadio=[66,53,85,41,86,77,43,84,68,63,54,62,60,91,89,45,67,65,38,52,47,87,50,37,51,72,36,35,49,39,92,97]
const primary=i=>albumRadio.includes(i)?albumRadio.indexOf(i)+3:i
const radio=i=>albumRadio[i-3]??i
const featured=[...new Set([...spotify,...youtube.filter(Boolean)].map(primary))]
const rest=tracks.map((_,i)=>i).filter(i=>i>=3&&!featured.includes(i))
function popularity(i){return plays[radio(i)-35]??-1}
rest.sort((i,j)=>Number(primary(i)!==i)-Number(primary(j)!==j)||popularity(j)-popularity(i)||i-j)
export const program=[...featured,...rest,0,1,2]
// A radio-only view must keep the rank of a title even if its first
// appearance in the full catalogue is the album edition.
export const radioProgram=[...new Set(program.filter(i=>i>=3).map(radio))]
export const clipProgram=[...radioProgram,0,1,2]
export function neighbor(song,direction){return program[(program.indexOf(song)+direction+program.length)%program.length]}
export function source(i){
 if(i<3)return ''
 if(spotify.includes(i))return 'Spotify · '+(spotify.indexOf(i)+1)
 if(youtube.includes(radio(i)))return 'YouTube · '+(youtube.indexOf(radio(i))+1)
 return popularity(i)>=0?popularity(i)+' écoutes Suno':''
}
export const singers={leadM:'Chanteur',leadF:'Chanteuse',duo:'Duo',none:'Instrumental'}
// Offsets verified against each recording at the start, middle and end.
const movies=new Map([[83,0],[84,0],[118,.047]])
export function performanceInfo(i){
 const id=radio(i)
 const singer=i<3?'none':[36,38,42,116,167].includes(id)?'duo':[50,111,155,157,159].includes(id)?'leadF':'leadM'
 const style=[39,45,58,63,64,70,77,83,84,106,107,113,115,147,158,162,167,171].includes(id)?'calm':
  [40,42,43,48,53,55,57,61,66,73,75,82,118,127,145,173].includes(id)?'party':''
 const clip=movies.has(id)?'/vr/film/'+id+'.mp4':null
 return {singer,style,id,clip,offset:movies.get(id)||0}
}
