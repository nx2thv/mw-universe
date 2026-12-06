"""Apply William's corrected Figma shoulder and arm without replacing his rig.

Standing variants receive the exact exported paths, translated into each frame.
Seated variants fit the shoulder to their body and retain the seated hand bend.
Re-running is safe: the original seated arm is retained as its deformation base.
"""
from pathlib import Path
import re
import xml.etree.ElementTree as E

source = E.parse('src/assets/chibi/william-standing-export.svg').getroot()

def exported(name):
    group = next(n for n in source.iter() if n.get('id') == name)
    return next(n.get('d') for n in group.iter() if n.get('d'))

shoulder = exported('william-exposed-shoulders')
arm = exported('william-arm-right')

def transform_path(path, sx=1, sy=1, tx=0, ty=0):
    tokens = re.findall(r'[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?', path)
    result = []
    command = None
    index = 0
    for token in tokens:
        if token.isalpha():
            assert token in 'MLCHVZ', f'Unsupported path command: {token}'
            command, index = token, 0
            result.append(token)
        else:
            x_axis = command == 'H' or (command != 'V' and index % 2 == 0)
            value = float(token) * (sx if x_axis else sy) + (tx if x_axis else ty)
            result.append(f'{value:.8g}')
            index += 1
    return ' '.join(result)

def replace_path(svg, name, new_path=None, deform=None):
    pattern = r'<g\s+id="' + re.escape(name) + r'"[^>]*>.*?</g>'
    def change(match):
        block = match.group(0)
        group = E.fromstring(block)
        path = next(n for n in group.iter() if n.get('d'))
        base = path.get('data-seated-arm-base', path.get('d'))
        d = new_path if new_path is not None else deform(base)
        block = re.sub(r'(\s)d="[^"]*"', lambda m: m.group(1) + f'd="{d}"', block, count=1)
        if deform and not path.get('data-seated-arm-base'):
            block = block.replace('<path ', f'<path data-seated-arm-base="{base}" ', 1)
        return block
    svg, count = re.subn(pattern, change, svg, flags=re.S)
    assert count == 1, f'Missing or duplicate group: {name}'
    return svg

for filename, dx, dy in [
    ('src/assets/chibi/desktop-standing.svg', 210, 54.5),
    ('src/assets/chibi/mobile-standing.svg', 200, 49.5),
    ('public/chibi/desktop-standing.svg', 210, 54.5),
    ('public/chibi/desktop-kiss.svg', 159, 74),
    ('public/chibi/mobile-standing.svg', 200, 49.5),
    ('public/chibi/mobile-kiss.svg', 157, 66),
]:
    path = Path(filename)
    svg = replace_path(path.read_text(), 'william-exposed-shoulders', transform_path(shoulder, tx=dx, ty=dy))
    svg = replace_path(svg, 'william-arm-right', transform_path(arm, tx=dx, ty=dy))
    path.write_text(svg)
    print('Updated standing vectors:', filename)

for filename, shoulder_y, center_x, arm_top in [
    ('public/chibi/william-sitting.svg', 122, 100, 133),
    ('public/chibi/william-sleeping.svg', 121, 100, 132),
    ('public/chibi/couple-sleeping.svg', 142, 221, 153),
]:
    path = Path(filename)
    # Fit the exported shoulder to the existing 36 x 15 seated shoulder frame.
    sx, sy = 36 / 35, 15 / 16
    dx, dy = center_x - 18 - 48 * sx, shoulder_y - 112.5 * sy
    svg = replace_path(path.read_text(), 'william-bare-shoulders', transform_path(shoulder, sx, sy, dx, dy))
    # Standing exports label screen-right "arm-right"; seated exports label
    # that same side "arm-left". Preserve its bent hand and apply the fit edit.
    arm_left = center_x + 10.333
    svg = replace_path(svg, 'william-arm-left', deform=lambda d: transform_path(
        d, .96078, 1.0204, arm_left * (1 - .96078), arm_top * (1 - 1.0204) - 1,
    ))
    path.write_text(svg)
    print('Updated seated vectors:', filename)
