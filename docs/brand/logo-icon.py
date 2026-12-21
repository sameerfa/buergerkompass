# Builds the app icon: the compass from the home screen (one ring, the orange needle) on asphalt.
# Usage: python3 docs/brand/logo-icon.py   (writes into apps/web/app and apps/web/public)
# Needs: pip install cairosvg pillow
from io import BytesIO
from pathlib import Path

import cairosvg
from PIL import Image

ASPHALT, WHITE, ORANGE = "#22282C", "#FFFFFF", "#FF6B1A"
WEB = Path(__file__).resolve().parents[2] / "apps" / "web"


def icon(size=1.0, ring=True):
    """`size`: scale of the mark (maskable icons need a safe zone). Tiny favicons drop the ring."""
    k = size * (1.0 if ring else 1.45)
    r = f'<circle cx="0" cy="0" r="176" fill="none" stroke="{WHITE}" stroke-width="20"/>' if ring else ""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="{ASPHALT}"/><g transform="translate(256 256) scale({k})">{r}<g transform="rotate(38)"><path d="M0 -142 L44 0 L-44 0 Z" fill="{ORANGE}"/><path d="M0 142 L44 0 L-44 0 Z" fill="{WHITE}"/></g></g></svg>"""


def png(svg, px):
    return Image.open(BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=px, output_height=px))).convert("RGBA")


(WEB / "app/icon.svg").write_text(icon())
png(icon(), 180).save(WEB / "app/apple-icon.png")
png(icon(), 192).save(WEB / "public/icon-192.png")
png(icon(), 512).save(WEB / "public/icon-512.png")
png(icon(0.8), 512).save(WEB / "public/icon-maskable-512.png")
png(icon(ring=False), 48).save(WEB / "app/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
