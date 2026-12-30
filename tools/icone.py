"""Refait les images de l’icône à partir de tools/icone.svg. Lancer avec un Python qui a Playwright."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
svg = (root / "tools/icone.svg").read_text()
res = root / "app/src/main/res"
# Tablette : coins arrondis dans l’image. Web : plein carré, le téléphone arrondit lui-même.
images = [(res / f"mipmap-{d}/ic_launcher.png", s, 24) for d, s in
          (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192))]
images.append((root / "web/icon.png", 512, 0))
with sync_playwright() as p:
    page = p.chromium.launch(channel="chrome").new_page()
    for path, size, radius in images:
        page.set_viewport_size({"width": size, "height": size})
        page.set_content(f"<style>body{{margin:0}}svg{{display:block;width:{size}px;height:{size}px;border-radius:{radius}%}}</style>{svg}")
        page.screenshot(path=str(path), omit_background=True)
