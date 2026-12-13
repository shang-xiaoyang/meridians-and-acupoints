"""Write the visually validated local groin transition into the skin model."""
import bpy,sys
from pathlib import Path
ROOT=Path(r'D:\code\xueweibiao');sys.path.insert(0,str(ROOT/'.tools/blender-py311'))
import numpy as np
SRC=ROOT/'tools/_qa_models/smooth_native.glb'
OUT=ROOT/'tools/_qa_models/final_verified.glb'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(SRC))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
# Native coordinates x,-z,y. Only the small central anterior transition moves.
flank=[]
for v in o.data.vertices:
 x,z,y=v.co
 if 28<abs(x)<75 and 710<y<845 and 20<-z<95:flank.append((x,y,-z))
flank=np.array(flank)
for v in o.data.vertices:
 x,z,y=v.co
 if abs(x)>30 or y<730 or y>812 or -z<15:continue
 q=flank[np.abs(flank[:,1]-y)<18]
 if len(q)<10:continue
 d=(q[:,0]-x)**2+(q[:,1]-y)**2
 ii=np.argsort(d)[:30]
 w=1/np.maximum(d[ii],100)
 target=float(np.sum(q[ii,2]*w)/sum(w))-4
 depth=-z
 if depth>=target:continue
 wx=np.exp(-(x/26)**4)
 wy=np.exp(-((y-770)/46)**6)
 v.co.y-=min(target-depth,24)*wx*wy*.55
for f in o.data.polygons:f.use_smooth=True
o.data.update()
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_materials='NONE')
print('wrote',OUT,len(o.data.vertices),len(o.data.polygons),flush=True)
