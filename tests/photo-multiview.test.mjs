import assert from 'node:assert/strict';
import { PHOTO_VIEWS, validatePhotoSet, validateReferenceDimension, MAX_PHOTOS } from '../scan/photo-multiview.js';

const file=(name='x.jpg',size=100,type='image/jpeg')=>({name,size,type});
const four=PHOTO_VIEWS.map(v=>({view:v.id,file:file()}));
assert.equal(validatePhotoSet(four).ok,true,'four required views pass');
assert.equal(validatePhotoSet(four.slice(0,3)).ok,false,'three views rejected');
assert.ok(validatePhotoSet(four.slice(0,3)).errors.some(x=>x.includes('perspective')),'missing perspective reported');
assert.equal(validatePhotoSet([...four,{view:'back',file:file()}]).ok,true,'optional fifth view accepted');
assert.equal(validatePhotoSet([...four,...Array.from({length:5},(_,i)=>({view:'detail'+i,file:file()}))]).ok,false,'more than eight rejected');
assert.equal(validatePhotoSet(four.map((p,i)=>i===0?{...p,file:file('large.jpg',13*1024*1024)}:p)).ok,false,'oversized image rejected');
assert.equal(validateReferenceDimension('diameter','95').ok,true,'valid reference dimension');
assert.equal(validateReferenceDimension('x','0').ok,false,'zero dimension rejected');
assert.equal(validateReferenceDimension('unknown','20').ok,false,'unknown axis rejected');
assert.equal(validateReferenceDimension('y','42.5').mm,42.5,'decimal comma/dot dimension accepted');
console.log('photo-multiview: all tests passed');
