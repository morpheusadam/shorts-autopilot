# Draws the extension icon (gradient tile, play triangle, "next" chevron) at 1024 px and scales it down.
from PIL import Image, ImageDraw
N = 1024
def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
c1, c2 = (255, 0, 92), (255, 140, 0)          # magenta -> orange
grad = Image.new("RGB", (N, N))
px = grad.load()
for y in range(N):
    for x in range(N):
        px[x, y] = lerp(c1, c2, (x * 0.35 + y * 0.65) / N)
mask = Image.new("L", (N, N), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, N - 1, N - 1], radius=230, fill=255)
img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
img.paste(grad, (0, 0), mask)
d = ImageDraw.Draw(img)
# play triangle (rounded via thick outline)
tri = [(400, 250), (400, 610), (690, 430)]
d.polygon(tri, fill="white")
d.line(tri + [tri[0]], fill="white", width=70, joint="curve")
for p in tri: d.ellipse([p[0] - 35, p[1] - 35, p[0] + 35, p[1] + 35], fill="white")
# down chevron = "next"
w = 64
d.line([(372, 735), (512, 850), (652, 735)], fill="white", width=w, joint="curve")
for p in [(372, 735), (512, 850), (652, 735)]:
    d.ellipse([p[0] - w // 2, p[1] - w // 2, p[0] + w // 2, p[1] + w // 2], fill="white")
for s in (16, 32, 48, 128):
    img.resize((s, s), Image.LANCZOS).save(f"icons/icon{s}.png")
img.resize((512, 512), Image.LANCZOS).save("icons/icon512.png")
# grey "off" variant for the toolbar
g = img.convert("LA").convert("RGBA")
for s in (16, 32):
    g.resize((s, s), Image.LANCZOS).save(f"icons/off{s}.png")
print("ok")
