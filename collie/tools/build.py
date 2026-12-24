"""Build the single-file artifact: python3 collie/tools/build.py <out_dir> collie
Joins css/ and js/ (in index.html order) into one page and inlines every art/*.webp."""
import base64, re, sys

out, root = sys.argv[1], sys.argv[2]
read = lambda p: open(f'{root}/{p}', encoding='utf-8').read()
page = read('index.html')
css = read('css/game.css').replace('../art/', 'art/')
names = re.findall(r'<script src="(js/[\w-]+\.js)"></script>', page)
js = '\n'.join(re.sub(r"^'use strict';\n", '', read(n)) for n in names)
assert '</script' not in js
body = re.search(r'<body[^>]*>(.*)</body>', page, re.S).group(1)
body = re.sub(r'<script src="js/[\w-]+\.js"></script>\n?', '', body)
title = re.search(r'<title>.*?</title>', page, re.S).group(0)
html = (f'{title}\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>\n{css}</style>\n{body}'
        f"<script>\n(() => {{\n'use strict';\n{js}\n}})();\n</script>\n")
inline = lambda m: 'data:image/webp;base64,' + base64.b64encode(open(f'{root}/{m.group(1)}', 'rb').read()).decode()
html = re.sub(r'(art/[a-z0-9-]+\.webp)', inline, html)
open(out + '/collie-tycoon.html', 'w', encoding='utf-8').write(html)
print(f'{len(names)} scripts, {len(html) // 1024} KB')
