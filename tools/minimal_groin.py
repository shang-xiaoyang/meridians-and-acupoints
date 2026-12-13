"""Minimal local skin repair, preserving the original coordinate system."""
import bpy,bmesh,sys
from pathlib import Path
ROOT=Path(r'D:\code\xueweibiao')
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'tools/_qa_models/original.glb'))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
# Keep the source basis and use a narrow, direct skin edit.
bm=bmesh.new();bm.from_mesh(o.data)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.025)
remove=[]
for f in bm.faces:
 x,z,y=f.calc_center_median()
 if abs(x)<42 and 700<y<846 and -z>22 and ((abs(x)<31 and y>731 and -z>35) or (y<808 and -z>22)):remove.append(f)
bmesh.ops.delete(bm,geom=remove,context='FACES')
# Fill only the incision. Preserve the rest of the body exactly.
edge=[e for e in bm.edges if e.is_boundary and abs(e.verts[0].co.x)<60 and 680<e.verts[0].co.z<870]
bmesh.ops.holes_fill(bm,edges=edge,sides=0)
# Smooth the local skin after the incision is closed, not before.
vs=[]
for v in bm.verts:
 x,z,y=v.co
 if abs(x)<40 and 715<y<835 and -z>24:vs.append(v)
for _ in range(16):bmesh.ops.smooth_vert(bm,verts=vs,factor=.3)
bm.normal_update();bm.to_mesh(o.data);o.data.update()
for f in o.data.polygons:f.use_smooth=True
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
bpy.ops.export_scene.gltf(filepath=str(ROOT/'tools/_qa_models/minimal.glb'),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_materials='NONE')
print('wrote',len(o.data.vertices),len(o.data.polygons),flush=True)
