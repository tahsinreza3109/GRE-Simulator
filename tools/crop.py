"""Crop a region of a rendered GRE page image.

Usage:
  python -I crop.py <page.jpg> <x0> <y0> <x1> <y1> <out.png>

Coordinates are fractions of the page width/height (0.0 to 1.0), top-left origin.
Example: python -I crop.py s01/p21.jpg 0.05 0.22 0.62 0.80 out.png
The output is trimmed of pure-white borders and saved as PNG (max width 900 px).
"""
import sys
import pymupdf

src, x0, y0, x1, y1, out = sys.argv[1], *map(float, sys.argv[2:6]), sys.argv[6]
pix = pymupdf.Pixmap(src)
W, H = pix.width, pix.height
r = pymupdf.IRect(int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H))
doc = pymupdf.open()
page = doc.new_page(width=W, height=H)
page.insert_image(page.rect, filename=src)
clip = pymupdf.Rect(r)
scale = 1.0
if clip.width > 900:
    scale = 900 / clip.width
img = page.get_pixmap(clip=clip, matrix=pymupdf.Matrix(scale, scale))
img.save(out)
print(f"saved {out} {img.width}x{img.height}")
