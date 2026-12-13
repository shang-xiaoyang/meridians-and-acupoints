"""Clean existing local topology without reshaping the thighs or perineum."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
import bpy,bmesh
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'tools/_qa_models/boundary_smooth.glb'))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bm=bmesh.new();bm.from_mesh(o.data)
print('input',len(bm.verts),len(bm.faces),'zero',sum(f.calc_area()<1e-5 for f in bm.faces),flush=True)
bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.005)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.003)
bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.001)
# One exported collinear face is adjacent to the left nostril; dissolve only its face.
collapsed=[f for f in bm.faces if f.calc_area()<1e-5]
if collapsed:bmesh.ops.dissolve_faces(bm,faces=collapsed,use_verts=True)
bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.001)
# The superior scalp boundary is a small unintended hole, not a facial opening.
head=[e for e in bm.edges if e.is_boundary and all(abs(v.co.x)<16 and v.co.z>1698 and -35<v.co.y<30 for v in e.verts)]
head += [e for e in bm.edges if e.is_boundary and e not in head and all(abs(v.co.x)<13 and v.co.z>1701 and -27<v.co.y<-5 for v in e.verts)]
print('head boundary',len(head),flush=True)
if head:bmesh.ops.holes_fill(bm,edges=head,sides=0)
# A narrow pass only removes collapsed edges; it does not reposition normal skin.
bm.normal_update();bm.to_mesh(o.data);o.data.update()
for f in o.data.polygons:f.use_smooth=True
print('output',len(bm.verts),len(bm.faces),'zero',sum(f.calc_area()<1e-5 for f in bm.faces),flush=True)
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
out=ROOT/'tools/_qa_models/final_skin_candidate.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_materials='NONE')
print('wrote',out,flush=True)
