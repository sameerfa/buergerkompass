# Builds the app icon: Fraunces 600 "B" whose stem is a compass needle.
# Usage: python3 logo-icon.py path/to/fraunces-latin-600-normal.woff2  (from npm @fontsource/fraunces)
# Needs: pip install fonttools brotli cairosvg pillow
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
import cairosvg
f=TTFont('sys.argv[1]')
gs=f.getGlyphSet(); g=gs[f.getBestCmap()[ord('B')]]
pen=SVGPathPen(gs); g.draw(pen); B=pen.getCommands()
INK,PAP,RED,TAN='#1E1A16','#F6F1E7','#D9483E','#F6F1E7'
cx=330; W=230  # needle axis in font units
def mark(paper=PAP):
    # bowls: glyph clipped right of stem, plus bars reaching the needle
    return f'''<clipPath id="bowl"><path d="M{cx} 1640 L2000 1640 L2000 -400 L{cx} -260 L{cx+W} 650 Z"/></clipPath>
<g fill="{paper}"><path d="{B}" clip-path="url(#bowl)"/></g>
<path d="M{cx} 1640 L{cx+W} 650 L{cx-W} 650 Z" fill="{RED}"/>
<path d="M{cx-W} 650 L{cx+W} 650 L{cx} -260 Z" fill="{paper}" stroke="{paper}" stroke-width="10" stroke-linejoin="miter"/>'''
def icon(rx=True,pad=1.0):
    # content box x 225..1371, y -260..1640 ; center it in 2000 tile
    w=1371-225; h=1900; s=0.74*pad; tx=1000-(225+w/2)*s; ty=1000+(1640-h/2)*s
    bg=f'<rect width="2000" height="2000" rx="{460 if rx else 0}" fill="{INK}"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 2000">{bg}<g transform="translate({tx:.1f} {ty+ -1640*s + 1640*s:.1f}) scale({s} {-s})">{mark()}</g></svg>'
open('icon.svg','w').write(icon())
open('icon-full.svg','w').write(icon(rx=False))
open('icon-mask.svg','w').write(icon(rx=False,pad=0.8))
for name,src,sz in [('apple-icon.png','icon-full.svg',180),('icon-192.png','icon.svg',192),('icon-512.png','icon.svg',512),('icon-maskable-512.png','icon-mask.svg',512),('fav16.png','icon.svg',16),('fav32.png','icon.svg',32),('fav48.png','icon.svg',48),('preview.png','icon.svg',360)]:
    cairosvg.svg2png(url=src,write_to=name,output_width=sz,output_height=sz)
from PIL import Image
Image.open('fav48.png').save('favicon.ico',sizes=[(16,16),(32,32),(48,48)])
