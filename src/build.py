import pathlib
import shutil

src = pathlib.Path(__file__).resolve().parent
css = (src / "style.css").read_text()
body = (src / "body.html").read_text()
data = (src / "data.js").read_text()
game = (src / "game.js").read_text()
parts = [
    "<!doctype html>\n",
    '<html lang="en-AU">\n',
    "<head>\n",
    '<meta charset="utf-8">\n',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n',
    '<meta name="theme-color" content="#d9622b">\n',
    '<meta name="description" content="BUNYIP: the daily trek. Name something Aussie. The rarer your answer, the further you drive.">\n',
    '<meta name="apple-mobile-web-app-capable" content="yes">\n',
    '<meta name="mobile-web-app-capable" content="yes">\n',
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n',
    '<meta name="apple-mobile-web-app-title" content="Bunyip">\n',
    '<link rel="manifest" href="manifest.webmanifest">\n',
    '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n',
    "<title>BUNYIP · the daily trek</title>\n",
    """<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23d9622b'/%3E%3Ctext x='16' y='23' font-size='20' font-family='sans-serif' font-weight='900' text-anchor='middle' fill='white'%3EB%3C/text%3E%3C/svg%3E">\n""",
    "<style>\n",
    css,
    "</style>\n",
    "</head>\n",
    "<body>\n",
    body,
    "\n",
    '<script src="config.js"></script>\n',
    "<script>\n",
    data,
    "\n",
    game,
    "\n",
    "</script>\n",
    "</body>\n",
    "</html>\n",
]
html = "".join(parts)
outs = []
dev = src.parent / "bunyip" / "index.html"
if dev.parent.is_dir():
    outs.append(dev)
if src.name == "src":
    outs.append(src.parent / "index.html")
if not outs:
    outs.append(src / "index.html")

assets = [
    "manifest.webmanifest",
    "sw.js",
    "apple-touch-icon.png",
]
icon_files = ["icon-192.png", "icon-512.png", "icon-512-maskable.png"]
cfg = (src / "config.js").read_text()

for out in outs:
    dest = out.parent
    out.write_text(html)
    (dest / "config.js").write_text(cfg)
    for name in assets:
        shutil.copy2(src / name, dest / name)
    icon_dest = dest / "icons"
    icon_dest.mkdir(exist_ok=True)
    for name in icon_files:
        shutil.copy2(src / "icons" / name, icon_dest / name)
    print(out, len(html))
