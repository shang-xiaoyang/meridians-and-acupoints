"""Close the remaining six-vertex superior-anterior scalp boundary."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
import bpy,bmesh
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'tools/_qa_models/final_skin_indexed.glb'))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bm=bmesh.new();bm.from_mesh(o.data)
head=[e for e in bm.edges if e.is_boundary and all(abs(v.co.x)<13 and v.co.z>1701 and -27<v.co.y<-5 for v in e.verts)]
print('scalp boundary edges',len(head),flush=True)
if head:bmesh.ops.holes_fill(bm,edges=head,sides=0)
bm.normal_update();bm.to_mesh(o.data);o.data.update()
for f in o.data.polygons:f.use_smooth=True
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
out=ROOT/'tools/_qa_models/skin_verified.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_materials='NONE')
print('wrote',out,flush=True)
