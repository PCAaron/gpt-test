"""Prepare the static site. No deployment, DNS or account access."""
from pathlib import Path
from urllib.parse import urlsplit
import re
import shutil
import sys

root = Path(__file__).resolve().parent
origin = sys.argv[1].rstrip('/') if len(sys.argv) == 2 else ''
url = urlsplit(origin)
if (url.scheme != 'https' or not re.fullmatch(r'[A-Za-z0-9.-]+',url.netloc)
        or '.' not in url.netloc or url.path or url.query or url.fragment or origin != 'https://'+url.netloc):
    raise SystemExit('Pass a single HTTPS origin with no path, query or fragment.')
home = origin + '/'
source = root/'web'
dest = root/'dist'
dest.mkdir(exist_ok=True)
for asset in ['pack.js','ui.js','example.csv']:
    shutil.copyfile(source/asset,dest/asset)
html = (source/'index.html').read_text(encoding='utf-8')
html = html.replace('</head>', f'<link rel="canonical" href="{home}">\n</head>')
(dest/'index.html').write_text(html,encoding='utf-8')
(dest/'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {home}sitemap.xml\n',encoding='utf-8')
(dest/'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{home}</loc></url></urlset>\n',encoding='utf-8')
