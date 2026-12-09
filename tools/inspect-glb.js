/* 检查 GLB 是否带骨骼/动画，以及节点里有没有可单独旋转的手臂 */
const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', 'data', 'acu361', 'skin.glb');
const buf = fs.readFileSync(file);

const magic = buf.readUInt32LE(0);
if (magic !== 0x46546c67) throw new Error('not a GLB');
const version = buf.readUInt32LE(4);
const total = buf.readUInt32LE(8);

let off = 12;
let json = null;
while (off < buf.length) {
  const len = buf.readUInt32LE(off);
  const type = buf.readUInt32LE(off + 4);
  const data = buf.slice(off + 8, off + 8 + len);
  if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
  off += 8 + len + ((4 - (len % 4)) % 4);
}

const g = json;
const out = {
  file,
  version,
  totalBytes: total,
  nodes: (g.nodes || []).length,
  meshes: (g.meshes || []).length,
  skins: (g.skins || []).length,
  animations: (g.animations || []).length,
  sceneNodes: (g.scenes && g.scenes[0] && g.scenes[0].nodes) || [],
  nodeNames: (g.nodes || []).map(n => n.name).filter(Boolean).slice(0, 80),
  meshNames: (g.meshes || []).map(m => m.name).filter(Boolean).slice(0, 80),
  hasJoints: !!(g.skins && g.skins.length)
};

console.log(JSON.stringify(out, null, 2));

if (!out.hasJoints) {
  console.log('\n=> 无 skin/joints：模型是静态网格，无法直接做“抬手”骨骼动作。');
}