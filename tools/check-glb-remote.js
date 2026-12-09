/* 检查（可能是部分下载的）GLB 头部 JSON：是否有 skins / animations / 骨骼节点 */
const fs = require('fs');
const file = process.argv[2];
const b = fs.readFileSync(file);
if (b.toString('ascii', 0, 4) !== 'glTF') { console.log('not glb'); process.exit(1); }
const jsonLen = b.readUInt32LE(12);
const jsonText = b.slice(20, 20 + Math.min(jsonLen, b.length - 20)).toString('utf8');
console.log('file', file, 'bytes', b.length, 'jsonLen', jsonLen);
['"skins"', '"animations"', 'Armature', 'armature', 'Bone', 'Hips', 'mixamorig'].forEach(k =>
  console.log('  contains', k, jsonText.includes(k)));
try {
  const j = JSON.parse(jsonText);
  console.log('  nodes', (j.nodes || []).length, 'meshes', (j.meshes || []).length, 'skins', (j.skins || []).length, 'animations', (j.animations || []).length);
  const names = (j.nodes || []).map(n => n.name).filter(Boolean);
  console.log('  node names sample:', names.slice(0, 25).join(' | '));
} catch (e) {
  console.log('  JSON incomplete (truncated), string scan only');
}