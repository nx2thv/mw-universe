"""Prepare Marcus's moving seated rig from the untouched Figma exports."""
import xml.etree.ElementTree as E
from copy import deepcopy
from math import radians, cos, sin

NS = 'http://www.w3.org/2000/svg'
E.register_namespace('', NS)
E.register_namespace('xlink', 'http://www.w3.org/1999/xlink')
def node(root, name):
    return next(n for n in root.iter() if n.get('id') == name)
def group(**attrs):
    return E.Element(f'{{{NS}}}g', attrs)
def namespace(root, prefix):
    ids = {n.get('id'): prefix+n.get('id') for n in root.iter() if n.get('id')}
    for n in root.iter():
        for key, value in list(n.attrib.items()):
            if key == 'id':
                n.set(key, ids[value])
                continue
            for old, new in ids.items():
                value = value.replace(f'url(#{old})', f'url(#{new})')
                if value == '#'+old:
                    value = '#'+new
            n.set(key, value)

result = E.Element(f'{{{NS}}}svg', width='104', height='190', viewBox='0 0 104 190', fill='none')
for pose, filename, who, offset in [
    ('standing', 'src/assets/chibi/desktop-standing.svg', 'marcus', '-83 -46'),
    ('sitting', 'public/chibi/marcus-sitting.svg', 'marcus-sitting_2', '-48 -4'),
]:
    source = E.parse(filename).getroot()
    outer = group(**{'data-pose': pose})
    art = group(transform=f'translate({offset})')
    art.append(deepcopy(node(source, who)))
    outer.append(art)
    # The standing export nests its defs in a crop group, not under the SVG root.
    for child in source.iter():
        if child.tag.endswith('}defs'):
            art.append(deepcopy(child))
    if pose == 'standing':
        body = node(art, 'marcus-body')
        for side in ['left', 'right']:
            arm = node(body, 'marcus-arm-'+side)
            rig = group(**{'data-standing-arm': side})
            body.insert(list(body).index(arm), rig)
            body.remove(arm)
            rig.append(arm)
            if side == 'right':
                ink = node(body, 'marcus-sleeve-ink')
                body.remove(ink)
                rig.append(ink)
        # Reuse the kiss eyes independently of its puckered mouth.
        soft = deepcopy(node(art, 'marcus-face-kiss'))
        soft.remove(node(soft, 'marcus-mouth-kiss'))
        soft.set('data-soft-eyes', 'true')
        namespace(soft, 'soft-')
        node(art, 'marcus-head-rig').append(soft)
        head = node(art, 'marcus-head-rig')
        face = node(head, 'marcus-face-kiss')
        direction = group(**{'data-kiss-direction': 'true'})
        head.insert(list(head).index(face), direction)
        head.remove(face)
        direction.append(face)
    if pose == 'sitting':
        # Keep the tattoo attached when the arm reaches behind William.
        body = node(art, 'marcus-body-seated')
        for side in ['left', 'right']:
            arm = node(body, 'marcus-forearm-'+side)
            rig = group(**{'data-embrace-arm': side})
            # SVG paints in document order: sleeves cover both arm roots.
            body.insert(list(body).index(node(body, 'marcus-shirt')), rig)
            body.remove(arm)
            rig.append(arm)
            if side == 'left':
                tattoo = node(body, 'marcus-left-arm-tattoo')
                body.remove(tattoo)
                rig.append(tattoo)
        expressions = node(art, 'marcus-expressions')
        expressions[0].set('data-face', 'awake')
        for state in ['sleepy', 'waking']:
            face = E.parse(f'public/chibi/marcus-face-{state}.svg').getroot()
            for n in face.iter():
                if n.get('id') == 'eyes': n.set('data-nap-eyes', 'true')
            namespace(face, state+'-')
            overlay = group(transform='translate(48 12)', **{'data-face': state})
            for child in face: overlay.append(deepcopy(child))
            expressions.append(overlay)
        sleeping = E.parse('public/chibi/marcus-sleeping.svg').getroot()
        closed = deepcopy(node(sleeping, 'marcus-expressions')[0])
        namespace(closed, 'closed-')
        closed.set('data-face', 'asleep')
        anchor = node(sleeping, 'marcus-head')
        a = radians(7); c = cos(a); s = sin(a)
        tx = float(anchor.get('x')) - (c*16-s*31.2)
        ty = float(anchor.get('y')) - (s*16+c*31.2)
        closed.set('transform', f'matrix({c} {-s} {s} {c} {48-c*tx-s*ty} {12+s*tx-c*ty})')
        expressions.append(closed)
    for n in outer.iter():
        if n.get('id') == 'marcus-eyes-open': n.set('data-nap-eyes', 'true')
    namespace(outer, 'marcus-nap-'+pose+'-')
    result.append(outer)
E.indent(result)
E.ElementTree(result).write('src/assets/chibi/marcus-nap.svg', encoding='unicode')
print('Prepared Marcus standing + shared seated rig with four expressions')
