"""Baut aus index.html, js/, img/ und lib/ eine einzige HTML-Datei, die per Doppelklick ohne Internet läuft.
Aufruf im Hauptordner:  python3 tools/build.py  ->  download/Snowboard-v2.html"""
import base64, glob, re, sys
OUT = sys.argv[1] if len(sys.argv) > 1 else 'download/Snowboard-v2.html'
data = lambda p, m: 'data:%s;base64,%s' % (m, base64.b64encode(open(p, 'rb').read()).decode())
page = open('index.html', encoding='utf-8').read()
images = "Game.IMG={trees:'%s',branch:'%s',house:'%s',pano:'%s'};" % (
    data('img/trees.webp', 'image/webp'), data('img/branch.webp', 'image/webp'),
    data('img/house.jpg', 'image/jpeg'), data('img/pano.jpg', 'image/jpeg'))
order = re.findall(r'src="(js/[^"]+)"', page)          # Reihenfolge wie in index.html
parts = ['<script>' + open('lib/three.min.js', encoding='utf-8').read() + '</script>']
for i, f in enumerate(order):
    parts.append('<script>\n' + open(f, encoding='utf-8').read() + (images if i == 0 else '') + '\n</script>')
start = page.index('<script src="lib/three.min.js">'); end = page.index('<!--/JS-->')
open(OUT, 'w', encoding='utf-8').write(page[:start] + '\n'.join(parts) + page[end:])
print(OUT, len(order), 'Skripte')
