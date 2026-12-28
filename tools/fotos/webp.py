# Wandelt neue Aufnahmen in public/img von JPG in WebP um (rund ein Drittel der Größe). Braucht: pip install pillow
import glob,os
from PIL import Image
for f in glob.glob('public/img/*.jpg'): Image.open(f).convert('RGB').save(f[:-4]+'.webp','WEBP',quality=82,method=6); os.remove(f); print(f)
