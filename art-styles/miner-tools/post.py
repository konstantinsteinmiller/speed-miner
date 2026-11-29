"""painted/<sheet>.jpg -> web/<style>-<sheet>.webp (magenta ground keyed out for keyed sheets of gouache/clay; neon keeps its dark ground)."""
import sys, os, numpy as np
from PIL import Image
root = os.path.join(os.path.dirname(__file__), '..')
KEYED = {'brand','ground','ores','relics','ui'}
os.makedirs(os.path.join(root, 'web'), exist_ok=True)
for style in ('gouache','clay','neon'):
    for sheet in ('brand','surface','ground','ores','relics','ui','cover'):
        src = None
        for e in ('jpg','png','webp'):
            p = os.path.join(root, style, 'painted', f'{sheet}.{e}')
            if os.path.exists(p): src = p; break
        if not src: continue
        im = Image.open(src).convert('RGB')
        out = os.path.join(root, 'web', f'{style}-{sheet}.webp')
        if sheet in KEYED and style != 'neon':
            a = np.asarray(im).astype(np.float32)
            r,g,b = a[...,0],a[...,1],a[...,2]
            m = np.minimum(r,b) - g
            alpha = 1 - np.clip((m-70)/110, 0, 1)
            spill = np.clip(m-20, 0, None)*0.5*(alpha>0)
            a[...,0] = np.clip(r - spill*0.5, 0, 255); a[...,2] = np.clip(b - spill*0.5, 0, 255)
            rgba = np.dstack([a, alpha*255]).astype(np.uint8)
            Image.fromarray(rgba,'RGBA').save(out, 'WEBP', quality=82, method=6)
        else:
            im.save(out, 'WEBP', quality=84, method=6)
        print(style, sheet, os.path.getsize(out)//1024, 'kB')
