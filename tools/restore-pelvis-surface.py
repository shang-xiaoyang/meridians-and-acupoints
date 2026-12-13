"""Rebuild the perineum from the original skin, without the old added patch."""
import bpy,bmesh,sys
from pathlib import Path
ROOT=Path(r'D:\code\xueweibiao')
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'tools/_qa_models/original.glb'))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bm=bmesh.new();bm.from_mesh(o.data)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.025)
# In imported Blender coordinates anatomical (x,y,z) is (x,-z,y).
seen=set();components=[]
for v in bm.verts:
 if v in seen:continue
 stack=[v];seen.add(v);group=[]
 while stack:
  w=stack.pop();group.append(w)
  for e in w.link_edges:
   q=e.other_vert(w)
   if q not in seen:seen.add(q);stack.append(q)
 components.append(group)
remove=[]
for group in components:
 if not (450<len(group)<650):continue
 coords=[(v.co.x,v.co.z,-v.co.y) for v in group]
 lo=[min(p[k] for p in coords) for k in range(3)];hi=[max(p[k] for p in coords) for k in range(3)]
 if abs(lo[0])<40 and abs(hi[0])<40 and 710<lo[1]<740 and 825<hi[1]<850 and lo[2]>20 and hi[2]<125:
  print('remove detached genital surface',len(group),lo,hi,flush=True)
  remove.extend(group)
bmesh.ops.delete(bm,geom=remove,context='VERTS')
print('pelvis boundary edges after removal',sum(e.is_boundary and abs(e.verts[0].co.x)<100 and 680<e.verts[0].co.z<880 for e in bm.edges),flush=True)
bm.normal_update();bm.to_mesh(o.data);o.data.update()
for f in o.data.polygons:f.use_smooth=True
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
out=ROOT/'tools/_qa_models/original_clean_pelvis.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_materials='NONE')
print('wrote',out,len(o.data.vertices),len(o.data.polygons),flush=True)
