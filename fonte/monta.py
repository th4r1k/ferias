#!/usr/bin/env python3
"""Junta fonte/ nos arquivos que o celular baixa, na pasta de cima.
Uso: python3 fonte/monta.py   (só precisa do Python 3)"""
import hashlib, pathlib, re
F = pathlib.Path(__file__).resolve().parent
P = F.parent
le = lambda n: (F / n).read_text(encoding='utf-8')

html = le('index.html')
estilo = ''.join(le(n) for n in ('app.css', 'casca.css'))
codigo = {n: le(n) for n in ('figuras.js', 'brincadeiras.js', 'casca.js', 'app.js')}
assert '</style' not in estilo.lower() and not any('</script' in c.lower() or '<!--' in c for c in codigo.values())
html = html.replace('<!--ESTILO-->', '<style>\n' + estilo + '</style>', 1)
html = html.replace('<!--CODIGO-->', '\n'.join('<script>\n' + c + '</script>' for c in codigo.values()), 1)
assert '<!--ESTILO-->' not in html and '<!--CODIGO-->' not in html
(P / 'index.html').write_text(html, encoding='utf-8')
(P / 'manifest.webmanifest').write_text(le('manifest.webmanifest'), encoding='utf-8')

h = hashlib.sha256()
for n in ('index.html', 'manifest.webmanifest', 'gabarito.woff2', 'atkinson.woff2', 'icone-180.png', 'icone-192.png', 'icone-512.png'):
    h.update((P / n).read_bytes())
versao = 'ferias-' + h.hexdigest()[:10]
(P / 'sw.js').write_text(le('sw.js').replace('__VERSAO__', versao), encoding='utf-8')
print('pronto:', versao, len(html.encode()) // 1024, 'KB')
