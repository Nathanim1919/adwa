"""Pack raw CC0 textures into small web-ready files.  usage: build-textures.py <raw-dir> <public/assets>"""
import sys, os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance
raw, out = sys.argv[1:3]
T = {"dry_ground_01":"ground","red_laterite_soil_stones":"soil","withered_grass":"grass","rocky_trail":"path","rock_face_03":"rock","stacked_stone_wall":"drystone","rustic_stone_wall":"masonry","clay_plaster":"plaster","thatch_roof_angled":"thatch","bark_brown_02":"bark","rough_linen":"linen","brown_leather":"leather","weathered_planks":"planks"}
def save(im, name, q): im.save(f"{out}/textures/{name}.webp", quality=q, method=4)
def tex(kv):
    s, d = kv; a = Image.open(f"{raw}/ph/{s}_diff.jpg").convert("RGB"); n = Image.open(f"{raw}/ph/{s}_nor.jpg").convert("RGB")
    if d == "linen":
        a = ImageEnhance.Brightness(a.convert("L")).enhance(1.35).convert("RGB")
    save(a.resize((1024,1024)), d, 80); save(n.resize((1024,1024)), d + "_n", 84)
def alpha(kv):
    s, d = kv; save(Image.open(f"{raw}/mhsys/{s}.png").convert("RGBA").resize((512, 512) if d == "lashes" else (512, 256)), d, 88)
def sky(_):
    im = Image.open(f"{raw}/ph/kloofendal_48d_partly_cloudy_puresky.jpg").convert("RGB").crop((0, 0, 8192, 2304)).resize((4096, 1152), Image.LANCZOS)
    im.save(f"{out}/sky/sky.webp", quality=86, method=4)
with ThreadPoolExecutor(6) as ex:
    list(ex.map(tex, T.items()))
    list(ex.map(alpha, {"eyebrow010":"brows","eyelashes01":"lashes"}.items())); list(ex.map(sky, [0]))
