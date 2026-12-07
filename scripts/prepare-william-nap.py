import xml.etree.ElementTree as E
import re
from copy import deepcopy
from math import radians,cos,sin
from pathlib import Path
ns='http://www.w3.org/2000/svg';E.register_namespace('',ns);E.register_namespace('xlink','http://www.w3.org/1999/xlink')
def node(r,id):return next(n for n in r.iter()if n.attrib.get('id')==id)
def group(**attrs):return E.Element('{'+ns+'}g',attrs)
def prefix_ids(root,prefix):
 ids={n.get('id'):prefix+n.get('id')for n in root.iter()if n.get('id')}
 for n in root.iter():
  for key,value in list(n.attrib.items()):
   if key=='id':n.set(key,ids[value]);continue
   for old,new in ids.items():
    value=value.replace('url(#'+old+')','url(#'+new+')')
    if value=='#'+old:value='#'+new
   n.set(key,value)
root=E.Element('{'+ns+'}svg',{'width':'104','height':'190','viewBox':'0 0 104 190','fill':'none','xmlns':ns})
for pose,file,who,offset in [('standing','src/assets/chibi/desktop-standing.svg','william','-223 -46'),('sitting','public/chibi/william-sitting2.svg','william-sitting_2','-48 -4')]:
 source=E.parse(file).getroot();outer=group(**{'data-pose':pose});art=group(transform='translate('+offset+')');art.append(deepcopy(node(source,who)));outer.append(art)
 for d in source:
  if d.tag.endswith('}defs'):art.append(deepcopy(d))
 if pose=='standing':
  for side in ['left','right']:
   node(art,'william-arm-'+side).set('data-standing-arm',side)
  # Clip copies of the actual corrected contour instead of redrawing an old
  # shoulder. The active side can disappear when the bent poke arm replaces it.
  shoulders=node(art,'william-exposed-shoulders')
  shoulder_art=[deepcopy(child)for child in shoulders]
  coordinates=re.findall(r'[-+]?(?:\d*\.\d+|\d+\.?\d*)',shoulder_art[0].get('d'))
  shoulder_left,shoulder_right=float(coordinates[0]),float(coordinates[2])
  clips=E.SubElement(art,'{'+ns+'}defs')
  for child in list(shoulders):shoulders.remove(child)
  for side,x,width in [
   ('left',0,shoulder_left),
   ('center',shoulder_left,shoulder_right-shoulder_left),
   ('right',shoulder_right,375-shoulder_right),
  ]:
   clip_id='william-shoulder-clip-'+side
   clip=E.SubElement(clips,'{'+ns+'}clipPath',{'id':clip_id,'clipPathUnits':'userSpaceOnUse'})
   E.SubElement(clip,'{'+ns+'}rect',{'x':str(x),'y':'0','width':str(width),'height':'240'})
   piece=E.SubElement(shoulders,'{'+ns+'}g',{'data-standing-shoulder':side,'clip-path':'url(#'+clip_id+')'})
   for child in shoulder_art:
    drawing=deepcopy(child)
    for n in drawing.iter():
     if 'id' in n.attrib:n.set('id',side+'-'+n.attrib['id'])
    piece.append(drawing)
  body=node(art,'william-body')
  poke_source=E.parse('src/assets/chibi/william-poke-arm.svg').getroot()[0]
  for side in ['left','right']:
   pose_arm=group(**{'data-poke-arm':side})
   if side=='right':pose_arm.set('transform',f'translate({shoulder_left+shoulder_right} 0) scale(-1 1)')
   drawing=deepcopy(poke_source)
   for n in drawing.iter():
    if 'id' in n.attrib:n.set('id',side+'-'+n.attrib['id'])
   pose_arm.append(drawing)
   body.insert(list(body).index(node(body,'william-torso')),pose_arm)
  soft=deepcopy(node(art,'william-face-kiss'))
  soft.remove(node(soft,'william-mouth-kiss'))
  soft.set('data-soft-eyes','true')
  for n in soft.iter():
   if 'id' in n.attrib:n.set('id','soft-'+n.attrib['id'])
  node(art,'william-head-rig').append(soft)
  # Reflect only the expression when partners swap sides; keep hair, earrings,
  # beauty mark and the original inverse face transform in their own places.
  head=node(art,'william-head-rig');face=node(head,'william-face-kiss')
  direction=group(**{'data-kiss-direction':'true'})
  head.insert(list(head).index(face),direction);head.remove(face);direction.append(face)
 if pose!='standing':
  # Ordinary sitting/solo sleep uses the corrected seated export unchanged.
  # Couple sleep gets its own corrected body, preserving the rotated shoulder
  # and the arm-before-halter layer order from Figma. Both share one head rig.
  body=node(art,'william-body-seated');body.set('data-seated-body','solo')
  sleeping=E.parse('public/chibi/william-sleeping2.svg').getroot()
  cuddle=deepcopy(node(sleeping,'william-body-seated'))
  prefix_ids(cuddle,'cuddle-')
  cuddle.set('data-seated-body','couple')
  # This export is cropped one unit farther right. Align by the ground shadow,
  # so entering/leaving the cuddle doesn't shift William's feet or centre.
  solo_shadow=node(source,'william-ground-shadow')
  couple_shadow=node(sleeping,'william-ground-shadow')
  dx=float(solo_shadow.get('cx'))-float(couple_shadow.get('cx'))
  dy=float(solo_shadow.get('cy'))-float(couple_shadow.get('cy'))
  cuddle.set('transform',f'translate({dx:g} {dy:g})')
  node(art,who).insert(1,cuddle)
  ex=node(art,'william-expressions');ex[0].set('data-face','awake'if pose=='sitting'else'asleep')
  state='sleepy'if pose=='sitting'else'waking';f=E.parse('public/chibi/william-face-'+state+'.svg').getroot()
  # Expression exports reuse generic Vector IDs from the body export.
  face_ids={n.attrib['id']:state+'-'+n.attrib['id']for n in f.iter()if'id'in n.attrib}
  for n in f.iter():
   for k,v in list(n.attrib.items()):
    if k=='id':n.set(k,face_ids[v]);continue
    for old,new in face_ids.items():
     v=v.replace('url(#'+old+')','url(#'+new+')')
     if v=='#'+old:v='#'+new
    n.set(k,v)
  if pose=='sitting':
   transform='translate(48 12)'
   # Normalize the closed face back into the seated head's coordinate space.
   # One head then tilts continuously instead of switching between baked poses.
   closed=deepcopy(node(sleeping,'william-expressions')[0]);closed.set('data-face','asleep')
   face=node(sleeping,'william-head');cx=float(face.attrib['cx']);cy=float(face.attrib['cy'])
   a=radians(-8);c=cos(a);s=sin(a)
   tx=cx-(c*52-s*68.4);ty=cy-(s*52+c*68.4)
   closed.set('transform',f'matrix({c} {-s} {s} {c} {48-c*tx-s*ty} {12+s*tx-c*ty})')
   for n in closed.iter():
    if'id'in n.attrib:n.set('id','closed-'+n.attrib['id'])
   ex.append(closed)
   waking=E.parse('public/chibi/william-face-waking.svg').getroot()
   wake=group(transform='translate(48 12)',**{'data-face':'waking'})
   wake_ids={n.attrib['id']:'waking-'+n.attrib['id']for n in waking.iter()if'id'in n.attrib}
   for n in waking.iter():
    for k,v in list(n.attrib.items()):
     if k=='id':n.set(k,wake_ids[v]);continue
     for old,new in wake_ids.items():v=v.replace('url(#'+old+')','url(#'+new+')')
     n.set(k,v)
   for ch in waking:wake.append(deepcopy(ch))
   ex.append(wake)
  else:
   face=node(art,'william-head');cx=float(face.attrib['cx']);cy=float(face.attrib['cy']);a=radians(-8);c=cos(a);s=sin(a)
   tx=cx-(c*52-s*68.4);ty=cy-(s*52+c*68.4)
   transform=f'matrix({c} {s} {-s} {c} {tx} {ty})'
  overlay=group(transform=transform,**{'data-face':state})
  for ch in f:overlay.append(deepcopy(ch))
  ex.append(overlay)
 # Eye-only transforms leave brows and mouth still during slow blinks.
 for n in outer.iter():
  if n.attrib.get('id')in['william-eyes-open','sleepy-eyes','waking-eyes']:
   n.set('data-nap-eyes','true')
 # Every inline pose gets unique IDs, including mask and clip references.
 ids={n.attrib['id']:'nap-'+pose+'-'+n.attrib['id']for n in outer.iter()if'id'in n.attrib}
 for n in outer.iter():
  for k,v in list(n.attrib.items()):
   if k=='id':n.set(k,ids[v]);continue
   for old,new in ids.items():
    v=v.replace('url(#'+old+')','url(#'+new+')')
    if v=='#'+old:v='#'+new
   n.set(k,v)
 root.append(outer)
E.indent(root)
# ElementTree already emits the SVG namespace.
root.attrib.pop('xmlns',None)
E.ElementTree(root).write('src/assets/chibi/william-nap.svg',encoding='unicode')
print('Created layered William nap sprite from existing artwork')
