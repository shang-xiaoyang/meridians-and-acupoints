'use strict';
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'data/acu361/skin.glb');
const b = fs.readFileSync(file);
console.log('magic', b.toString('ascii', 0, 4), 'ver', b.readUInt32LE(4), 'len', b.readUInt32LE(8));
let off = 12;
while (off < b.length) {
  const cl = b.readUInt32LE(off);
  const ct = b.toString('ascii', off + 4, off + 8);
  console.log('chunk', ct, cl);
  if (ct === 'JSON') {
    const j = JSON.parse(b.toString('utf8', off + 8, off + 8 + cl));
    console.log('nodes', j.nodes && j.nodes.length, 'meshes', j.meshes && j.meshes.length, 'materials', j.materials && j.materials.length, 'accessors', j.accessors && j.accessors.length, 'bufferViews', j.bufferViews && j.bufferViews.length);
    (j.meshes || []).forEach((m, mi) => m.primitives.forEach((p, pi) => console.log('mesh', mi, m.name, 'prim', pi, 'attrs', Object.keys(p.attributes), 'indices', p.indices, 'material', p.material)));
    (j.nodes || []).forEach((n, i) => console.log('node', i, n.name, 'mesh', n.mesh, 'children', n.children, 't', n.translation, 'r', n.rotation, 's', n.scale));
    fs.writeFileSync(path.join(__dirname, '_skin_gltf.json'), JSON.stringify(j, null, 1));
  }
  off += 8 + cl + ((4 - (cl % 4)) % 4);
}
