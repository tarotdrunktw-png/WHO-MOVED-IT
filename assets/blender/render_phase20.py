"""Run with Blender 4.x/5.x in background mode. Outputs optional art sprites.
No add-ons, external assets or network required. Geometry is independent of game physics.
"""
import bpy, math, sys, os, json
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/web/public/art'
OUT.mkdir(parents=True, exist_ok=True)
GENERATED = OUT / 'blender'
GENERATED.mkdir(exist_ok=True)

def mat(name, color, roughness=.5, metallic=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1);m.use_nodes=True
    n=m.node_tree.nodes.get('Principled BSDF');n.inputs['Base Color'].default_value=(*color,1);n.inputs['Roughness'].default_value=roughness;n.inputs['Metallic'].default_value=metallic
    return m

def clear():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)

def assign(o,m): o.data.materials.append(m);return o

def sphere(name,loc,scale,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;assign(o,m)
    for f in o.data.polygons:f.use_smooth=True
    return o

def cylinder(name,loc,r,depth,m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=depth,location=loc);o=bpy.context.object;o.name=name;assign(o,m)
    mod=o.modifiers.new('Soft edge','BEVEL');mod.width=min(.025,depth*.2);mod.segments=3;o.modifiers.new('Normals','WEIGHTED_NORMAL');return o

def cube(name,loc,scale,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);assign(o,m);return o

def torus(name,r,minor,z,m):
    bpy.ops.mesh.primitive_torus_add(major_segments=128,minor_segments=12,location=(0,0,z),major_radius=r,minor_radius=minor);o=bpy.context.object;o.name=name;assign(o,m)
    for f in o.data.polygons:f.use_smooth=True
    return o

def dish():
    # Lathed ceramic profile, top view with circular extent exactly 1 unit radius.
    m=mat('Aged ivory glaze',(.72,.63,.46),.25);gold=mat('Antique bronze line',(.42,.24,.10),.34,.65)
    profile=[(0.001,-.13),(.60,-.13),(.72,-.11),(.90,-.055),(1,-.01),(.997,.035),(.95,.075),(.85,.069),(.74,.025),(.66,-.015),(.001,-.015)]
    N=128;vs=[(r*math.cos(2*math.pi*j/N),r*math.sin(2*math.pi*j/N),z) for r,z in profile for j in range(N)]
    fs=[(i*N+j,i*N+(j+1)%N,(i+1)*N+(j+1)%N,(i+1)*N+j) for i in range(len(profile)-1) for j in range(N)]
    fs += [tuple(range(N-1,-1,-1)),tuple((len(profile)-1)*N+j for j in range(N))]
    mesh=bpy.data.meshes.new('Lathed dish mesh');mesh.from_pydata(vs,[],fs);mesh.update();o=bpy.data.objects.new('Porcelain saucer',mesh);bpy.context.collection.objects.link(o);assign(o,m)
    # Ensure normals face outward for lighting.
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
    for f in mesh.polygons:f.use_smooth=True
    torus('Fine rim',.91,.008,.074,gold);return o

def area(name,loc,energy,color,size,target=(0,0,0)):
    bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=energy;o.data.color=color;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()

def setup(res,scale,center=(0,0),transparent=True,vertical=None):
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=32;sc.cycles.use_denoising=True;sc.render.resolution_x=res;sc.render.resolution_y=vertical or res;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.film_transparent=transparent
    if not sc.world:sc.world=bpy.data.worlds.new('World')
    sc.world.use_nodes=True;sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.22,.18,.15,1);sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.35
    bpy.ops.object.camera_add(location=(center[0],center[1],8),rotation=(0,0,0));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=scale;sc.camera=cam
    area('Warm key',(-3,3,5),420,(1,.78,.54),4);area('Soft fill',(2,-3,4),160,(.65,.76,1),3)
    return sc

def render(sc,name):
    sc.render.filepath=str(GENERATED/name);bpy.ops.render.render(write_still=True)
    if not (GENERATED/name).is_file():raise RuntimeError('Missing render: '+name)

clear();dish();sc=setup(512,2.02);render(sc,'saucer.png')
# Hand meshes are stylized sculptural proxies, not scanned anatomical hands.
# Canvas destination is 48×64; orthographic scale 64 with 384×512 image.
colors=[(.49,.31,.22),(.68,.44,.31),(.41,.25,.16),(.59,.37,.25),(.46,.28,.20),(.71,.47,.35)]
for i,c in enumerate(colors):
    clear();skin=mat('Skin '+str(i),c,.52);nail=mat('Nail',(.68,.45,.36),.38)
    # Units correspond directly to Canvas pixels / 32. Image top is wrist.
    def part(name,x,y,sx,sy,sz,m=skin,z=.12): return sphere(name,(x/32,-(y+72)/32,z),(sx/32,sy/32,sz),m)
    part('Wrist',0,-94,11,12,.18);part('Palm',0,-78,15,15,.25)
    part('Index',0,-59,5,16,.12);part('Index tip',0,-45,5,5,.10)
    for k in range(3):part('Bent finger '+str(k),6+k*4,-75+k*2,4.5,10-k,.15)
    part('Thumb',-13,-74,6,10,.14);part('Nail',0,-44,2.8,3.4,.035,nail,.25)
    sc=setup(384,2.0,vertical=512);render(sc,f'hand-{i}.png')
# Orthographic hero scene, separate from the live game board. No baked gameplay text.
clear();wood=mat('Dark lacquer wood',(.075,.033,.018),.48);paper=mat('Aged paper',(.52,.35,.18),.76);ink=mat('Red ink',(.22,.025,.016),.65);bronze=mat('Bronze',(.32,.17,.05),.37,.8);wax=mat('Beeswax',(.74,.42,.18),.52)
cube('Wooden ritual table',(0,0,-.35),(7,7,.4),wood);cube('Paper',(0,0,-.11),(4.2,4.2,.04),paper)
for i in range(9):
    v=-1.88+i*.47;cube('Ink rule X',(0,v,-.085),(3.8,.012,.004),ink);cube('Ink rule Y',(v,0,-.085),(.012,3.8,.004),ink)
dish()
# Move dish above paper; retain same centre.
for o in list(bpy.context.scene.objects):
    if o.name.startswith(('Porcelain saucer','Fine rim')):o.location.z+=.26
# Hero arrow only. The live game's arrow is drawn by Canvas.
cube('Arrow stem',(0,-.10,.265),(.13,.70,.012),ink)
mesh=bpy.data.meshes.new('Arrow tip');mesh.from_pydata([(-.23,.17,.265),(.23,.17,.265),(0,.67,.265)],[],[(0,1,2)]);mesh.update();o=bpy.data.objects.new('Arrow tip',mesh);bpy.context.collection.objects.link(o);assign(o,ink)
for x,y in [(-2.45,2.45),(2.45,-2.45)]:
    cylinder('Bronze candle base',(x,y,-.03),.30,.12,bronze);cylinder('Wax candle',(x,y,.20),.13,.44,wax);sphere('Flame',(x,y,.51),(.055,.055,.14),mat('Flame warm',(.95,.48,.08),.3));bpy.ops.object.light_add(type='POINT',location=(x,y,.58));bpy.context.object.data.energy=45;bpy.context.object.data.color=(1,.54,.20)
sc=setup(900,6.2,transparent=False);render(sc,'ritual-hero.png')
# Save editable hero scene outside public assets, and switch only after all renders succeeded.
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/blender/phase20-hero.blend'))
paths={'hero':'blender/ritual-hero.png','saucer':'blender/saucer.png','hands':[f'blender/hand-{i}.png' for i in range(6)]}
for file in [paths['hero'],paths['saucer'],*paths['hands']]:
    if not (OUT/file).is_file():raise RuntimeError('Missing '+file)
module=ROOT/'apps/web/src/art-paths.ts'
module.write_text('// Generated by Blender render_phase20.py\nexport const ART = '+json.dumps(paths)+' as const;\nexport const artPath=(file:string)=>\'./art/\'+file;\n',encoding='utf-8')
print('PHASE 20 BLENDER EXPORT SUCCESS')
