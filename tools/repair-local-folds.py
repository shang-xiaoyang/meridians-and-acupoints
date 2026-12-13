"""Repair measured local folds while leaving normal skin coordinates untouched."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
import bpy,bmesh
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'tools/_qa_models/current_clean.glb'))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bm=bmesh.new();bm.from_mesh(o.data);bm.verts.ensure_lookup_table();bm.faces.ensure_lookup_table()
# Imported coordinates are (x,-z,y). Limit every operation to measured skin folds.
regions=[(-37.3,799.3,54.4,14),(31.0,708.4,41.0,9)]
verts=[]
for v in bm.verts:
 x,y,z=v.co.x,v.co.z,-v.co.y
 if any((x-a)**2+(y-b)**2+(z-c)**2<r*r for a,b,c,r in regions):verts.append(v)
print('measured local vertices',len(verts),flush=True)
bmesh.ops.remove_doubles(bm,verts=verts,dist=.05)
bmesh.ops.dissolve_degenerate(bm,edges=[e for e in bm.edges if e.is_valid and e.verts[0] in verts and e.verts[1] in verts],dist=.08)
bm.normal_update()
# Recalculate connected normals consistently, then retain the outward direction.
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
bm.normal_update();bm.to_mesh(o.data);o.data.update()
for f in o.data.polygons:f.use_smooth=True
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
out=ROOT/'tools/_qa_models/local_folds.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_materials='NONE')
print('wrote',len(o.data.vertices),len(o.data.polygons),flush=True)
