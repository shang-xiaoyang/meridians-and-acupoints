"""Finish only validated local topology defects in the direct-index candidate."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
import bpy,bmesh
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'tools/_qa_models/clean_direct.glb'))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
print('input',len(o.data.vertices),len(o.data.polygons),flush=True)
print('coordinate samples',[(tuple(v.co)) for v in o.data.vertices if abs(v.co.x)<35 and 680<v.co.z<860 and -125<v.co.y<-25][:3],flush=True)
bm=bmesh.new();bm.from_mesh(o.data)
remove=[]
for v in bm.verts:
 x,y,z=v.co
 if abs(x)<20 and -85<y<40 and 720<z<825:remove.append(v)
print('remove remaining perineal fragments',len(remove),flush=True)
bmesh.ops.delete(bm,geom=remove,context='VERTS')
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.025)
bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.001)
head=[e for e in bm.edges if e.is_boundary and all(abs(v.co.x)<16 and v.co.z>1698 and -35<v.co.y<30 for v in e.verts)]
print('head boundary edges',len(head),flush=True)
if head:bmesh.ops.holes_fill(bm,edges=head,sides=0)
bm.normal_update();bm.to_mesh(o.data);o.data.update()
for f in o.data.polygons:f.use_smooth=True
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
out=ROOT/'tools/_qa_models/local_clean.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_materials='NONE')
print('wrote',len(o.data.vertices),len(o.data.polygons),flush=True)
