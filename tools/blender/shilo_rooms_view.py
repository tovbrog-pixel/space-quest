import bpy,sys,math,json
from mathutils import Vector
# view.py out.png WxH spp eye tgt fov glb...
out,wh,spp,eye,tgt,fov=sys.argv[1:7]; bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
import glob
lib={}
sys.path.insert(0,'/home/user/space-quest/tools/blender')
import shilo_command as SC
for k,p in SC.PAINT.items():
    m=bpy.data.materials.new(k); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=p['pbrMetallicRoughness']['baseColorFactor']; b.inputs['Emission Color'].default_value=(*p['emissiveFactor'],1); b.inputs['Emission Strength'].default_value=1; lib[k]=m
for f in [x for a in sys.argv[7:] for x in sorted(glob.glob(a))]:
    old=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new=[o for o in bpy.data.objects if o not in old and o.type=='MESH']
    if 'VR_Materials' in f:
        for o in new:
            for m in o.data.materials: lib[m.name]=m
            o.hide_render=True
    elif lib and '/tmp/' not in f:
        for o in new:
            for i,m in enumerate(o.data.materials):
                n=m.name if m.name in lib and m is lib[m.name] else m.name.rsplit('.',1)[0]; o.data.materials[i]=lib[n]
g=lambda s:(lambda x,y,z:Vector((x,-z,y)))(*[float(v) for v in s.split(',')])
l=bpy.data.lights.new('s','SUN'); l.energy=float(__import__('os').environ.get('SUN','4.2')); l.color=eval(__import__('os').environ['COL']); q=bpy.data.objects.new('s',l); q.rotation_euler=(.95,.15,.75); sc.collection.objects.link(q)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; N=w.node_tree.nodes;L=w.node_tree.links
im=bpy.data.images.load('/home/user/shofar-unreal/Shofar/SourceAssets/Sky/T_Space_Env.hdr'); t=N.new('ShaderNodeTexEnvironment'); t.image=im; lp=N.new('ShaderNodeLightPath'); mx=N.new('ShaderNodeMixRGB'); L.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); L.new(t.outputs[0],mx.inputs[1]); mx.inputs[2].default_value=(.004,.005,.008,1); L.new(mx.outputs[0],N['Background'].inputs[0]); N['Background'].inputs[1].default_value=1
c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o; o.location=g(eye); o.rotation_euler=(g(tgt)-g(eye)).to_track_quat('-Z','Y').to_euler(); c.angle=math.radians(float(fov)); c.clip_end=30000; c.clip_start=.2
import csv
for r in csv.DictReader(open('/work/sc/Bay/Shilo_Lamps.csv')):
    l=bpy.data.lights.new('p','POINT'); l.energy=float(__import__('os').environ.get('CD','60'))*12.57; l.color=(1,.93,.84); l.shadow_soft_size=.4; q=bpy.data.objects.new('p',l); q.location=(float(r['X'])/100,-float(r['Y'])/100,float(r['Z'])/100); sc.collection.objects.link(q)
for m in bpy.data.materials: m.use_backface_culling=False
sc.render.engine='CYCLES'; sc.cycles.samples=int(spp); sc.cycles.use_denoising=True; sc.cycles.max_bounces=2; sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.view_settings.view_transform='Standard'
sc.render.resolution_x,sc.render.resolution_y=[int(v) for v in wh.split('x')]; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
