import test from 'node:test';
import assert from 'node:assert/strict';
import {cinemaIndex, publicationFolder, newClips, readPoster} from '../src/lib/cinema-publications';
import {randomUUID} from 'node:crypto';
const id='auto-'+'e'.repeat(64);
const root=publicationFolder(id,'Une vidéo à moi',randomUUID());
const other=publicationFolder(id,'Autre titre',randomUUID());
const clip='/2026/12/1798583941850-'+randomUUID()+'-film.mp4';
const image='/2026/12/1798583941840-'+randomUUID()+'-poster.jpg';
const legacy='nowisVR0047';
const known=new Set([legacy]);
test('Only complete pairs are visible; never mix attempts or expose private objects',()=>{
  const unpaired=[root+clip, other+image,'crm-files/private'+clip,'nowis-cinema/public-v1/unlisted123'+clip];
  assert.equal(cinemaIndex(unpaired,known).size,0);
  const rows=cinemaIndex([...unpaired,root+image,'nowis-cinema/public-v1/'+legacy+clip],known);
  assert.equal(rows.size,2);
  assert.equal(rows.get(id)?.poster,root+image);
  assert.deepEqual(newClips(rows),[{id,title:'Une vidéo à moi'}]);
});
test('A duplicate hash produces only one entry and retains the earlier upload',()=>{
  const rows=cinemaIndex([other+clip.replace('1850','1851'),other+image,root+image,root+clip],known);
  assert.equal(rows.size,1);
  assert.equal(rows.get(id)?.key,root+clip);
});
test('Reject invalid thumbnails and title paths',()=>{
  assert.equal(readPoster(Buffer.from('not an image').toString('base64')),null);
  assert.throws(()=>publicationFolder(id,'secret/folder',randomUUID()));
  assert.throws(()=>publicationFolder('unknown','Test',randomUUID()));
});
