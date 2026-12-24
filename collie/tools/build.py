"""Build the single-file artifact: python3 collie/tools/build.py <out_dir> collie
Joins css/ and js/ (in index.html order) into one page and inlines every art/*.webp."""
import base64, re, sys

ABOUT = ('Ukrainian idle clicker game about a border collie who builds an empire: tap to herd sheep, buy businesses, hire dog managers, '
         'open new worlds and restart for medals. Clay 3D look, five tabs, light and dark. Also known as Колі Тайкун, collie tycoon, incremental game.')
out, root = sys.argv[1], sys.argv[2]
read = lambda p: open(f'{root}/{p}', encoding='utf-8').read()
page = read('index.html')
sheets = re.findall(r'<link rel="stylesheet" href="(css/[\w-]+\.css)">', page)
css = '\n'.join(read(c) for c in sheets).replace('../art/', 'art/')
assert len(sheets) == page.count('rel="stylesheet"') and len(sheets) > 1, sheets
names = re.findall(r'<script src="(js/[\w-]+\.js)"></script>', page)
js = '\n'.join(re.sub(r"^'use strict';\n", '', read(n)) for n in names)
assert '</script' not in js
body = re.search(r'<body[^>]*>(.*)</body>', page, re.S).group(1)
body = re.sub(r'<script src="js/[\w-]+\.js"></script>\n?', '', body)
title = re.search(r'<title>.*?</title>', page, re.S).group(0)
html = (f'<!DOCTYPE html>\n<html lang="uk">\n<head>\n<meta charset="utf-8">\n{title}\n<meta name="claude:search" content="{ABOUT}">\n'
        f'<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>\n{css}</style>\n</head>\n<body>\n{body}'
        f"<script>\n(() => {{\n'use strict';\n{js}\n}})();\n</script>\n</body>\n</html>\n")
inline = lambda m: 'data:image/webp;base64,' + base64.b64encode(open(f'{root}/{m.group(1)}', 'rb').read()).decode()
html = re.sub(r'(art/[a-z0-9-]+\.webp)', inline, html)
open(out + '/collie-tycoon.html', 'w', encoding='utf-8').write(html)
print(f'{len(sheets)} stylesheets, {len(names)} scripts, {len(html) // 1024} KB')
