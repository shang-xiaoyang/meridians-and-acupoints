"""Repair the skin using original indices, preserving both thigh surfaces."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
import bpy,bmesh

bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'tools/_qa_models/original.glb'))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bm=bmesh.new();bm.from_mesh(o.data)
# Weld only coincident original vertices before deleting the detached shell.
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.025)
components=[];seen=set()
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
 p=[(v.co.x,-v.co.z,v.co.y) for v in group]
 lo=[min(v[k] for v in p) for k in range(3)];hi=[max(v[k] for v in p) for k in range(3)]
 detached=(450<len(group)<750 and abs(lo[0])<40 and abs(hi[0])<40 and 710<lo[1]<740 and 825<hi[1]<850 and lo[2]>20 and hi[2]<125)
 fragment=(len(group)<100 and abs(lo[0])<20 and abs(hi[0])<20 and 720<lo[1] and hi[1]<825 and -85<lo[2] and hi[2]<40)
 if detached or fragment:
  remove.extend(group);print('remove detached pelvic surface',len(group),lo,hi,flush=True)
bmesh.ops.delete(bm,geom=remove,context='VERTS')
bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.001)
bm.normal_update();bm.to_mesh(o.data);o.data.update()
for f in o.data.polygons:f.use_smooth=True
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
out=ROOT/'tools/_qa_models/welded_pelvis.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_materials='NONE')
print('wrote',out,'verts',len(o.data.vertices),'faces',len(o.data.polygons),flush=True)
