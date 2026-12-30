import bpy,sys,os
for a in sys.argv[1:]:
    s,n=a.split(':'); bpy.ops.wm.open_mainfile(filepath=s); im=[(i.name,i.filepath,bool(i.packed_file)) for i in bpy.data.images if i.source=='FILE']
    if n=='?': print(im); continue
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath='/home/user/work/pk/'+n+'.blend',compress=True,copy=True); print(n,len(im),os.path.getsize('/home/user/work/pk/'+n+'.blend')>>20,'MB',[i.name for i in bpy.data.images if i.source=='FILE' and not i.packed_file],flush=True)
