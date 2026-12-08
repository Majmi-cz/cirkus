#!/usr/bin/env python3
"""Vyrobí z public/index.html samostatné stránky (hry.html, sachy.html, …).
Všechny stránky mají stejné HTML, liší se jen atributem body[data-page], podle kterého CSS ukáže jen sekce dané stránky.
Po každé úpravě index.html spusť: python3 tools/pages.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'public'
src = (root / 'index.html').read_text()
PAGES = {'hry': 'Hry', 'sachy': 'Šachy', 'mozkovna': 'Mozkovna', 'buildy': 'Buildy'}
for k, title in PAGES.items():
    out = re.sub(r'<body data-page="[a-z]+">', f'<body data-page="{k}">', src, count=1)
    out = re.sub(r'<title>(.*?)</title>', lambda m: f'<title>{title} · {m.group(1)}</title>', out, count=1)
    (root / f'{k}.html').write_text(out)
    print('ok', k)
