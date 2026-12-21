import assert from 'node:assert/strict';
import {parseMesh} from '../scan/mesh-import.js';
const text='ply\nformat ascii 1.0\ncomment cizim-atolyesi rtabmap-ortam/1 mm y-up dogrulanmadi\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n0 0 0\n1000 0 0\n0 1000 0\n3 0 1 2\n';
const r=parseMesh(new TextEncoder().encode(text),'ortam-mm.ply');
assert.deepEqual([...r.tris],[0,0,0,1000,0,0,0,1000,0]);
assert.match(r.note,/RTAB-Map ortam ağı.*doğrulanmadı/);
assert.equal(r.unit,null); // metadata is not authentication or auto-scaling
console.log('ok RTAB-Map PLY: mm koordinatlar, kaynak etiketi, ölçü uyarısı');
