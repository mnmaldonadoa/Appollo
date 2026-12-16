"""Reemplaza íconos y splash de Android por los de Appollo (usa src/icons, que genera tools/gen_iconos.py; el color sale de src/tema.css)."""
from pathlib import Path
import sys
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from build import color_tema, rgb_tema
RES = Path(__file__).parent / "android/app/src/main/res"
ICONS = Path(__file__).parent / "src/icons"
BG = rgb_tema("rc-ambar") + (255,)   # el fondo del ícono: el splash se funde con él
full, mask = Image.open(ICONS/"icon-512.png").convert("RGBA"), Image.open(ICONS/"maskable-512.png").convert("RGBA")
for d, s in {"mdpi":48,"hdpi":72,"xhdpi":96,"xxhdpi":144,"xxxhdpi":192}.items():
    for n in ("ic_launcher.png","ic_launcher_round.png"):
        full.resize((s,s), Image.LANCZOS).save(RES/f"mipmap-{d}"/n)
    f = s*108//48
    mask.resize((f,f), Image.LANCZOS).save(RES/f"mipmap-{d}"/"ic_launcher_foreground.png")
(RES/"values/ic_launcher_background.xml").write_text(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{color_tema("rc-ambar")}</color>\n</resources>\n')
for p in RES.glob("drawable*/splash.png"):
    w,h = Image.open(p).size
    img = Image.new("RGBA",(w,h),BG); t = int(min(w,h)*0.32)
    img.paste(full.resize((t,t),Image.LANCZOS),((w-t)//2,(h-t)//2)); img.save(p)
print("ok")
