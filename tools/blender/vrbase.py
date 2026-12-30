"""python3 vrbase.py <ship.blend> <out .npz>   the triangles that come from the web game's own model (the _base and _soft meshes): vrparts.py keeps those longest"""
import bpy,sys,numpy as np
f,out=sys.argv[1:]; bpy.ops.wm.open_mainfile(filepath=f); root=bpy.path.basename(f)[:-6]; T=[];M=[]
r=next(o for o in bpy.data.objects if o.type=='EMPTY' and not o.parent and o.children)
for o in r.children:
    if o.type!='MESH' or o.name.startswith('Crew') or not (o.name.split('.0')[0].endswith('_base') or '_base' in o.name or '_soft' in o.name): continue
    me=o.data; me.calc_loop_triangles(); v=np.zeros(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); t=np.zeros(len(me.loop_triangles)*3,'i4'); me.loop_triangles.foreach_get('vertices',t)
    t=v[t.reshape(-1,3)]; T.append(t[...,[1,2,0]]); M+=[me.materials[0].name]*len(t)
np.savez(out,T=np.concatenate(T),M=np.array(M)); print(root,len(M))
