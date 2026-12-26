#!/usr/bin/env python3
"""Junta fonte/ nos arquivos que o celular baixa, na pasta de cima.
Uso: python3 fonte/monta.py                 (português; só precisa do Python 3)
     python3 fonte/monta.py --en PASTA      (inglês, com os textos de fonte/en/; é o que fica em /en/ferias/)"""
import hashlib, pathlib, runpy, shutil, sys
F = pathlib.Path(__file__).resolve().parent
le = lambda n: (F / n).read_text(encoding='utf-8')
ASSETS = ('gabarito.woff2', 'atkinson.woff2', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'icone-mascara-512.png')


def monta(P, html, codigo, manifesto, prefixo):
    estilo = ''.join(le(n) for n in ('app.css', 'casca.css'))
    assert '</style' not in estilo.lower() and not any('</script' in c.lower() or '<!--' in c for c in codigo)
    html = html.replace('<!--ESTILO-->', '<style>\n' + estilo + '</style>', 1)
    html = html.replace('<!--CODIGO-->', '\n'.join('<script>\n' + c + '</script>' for c in codigo), 1)
    assert '<!--ESTILO-->' not in html and '<!--CODIGO-->' not in html
    (P / 'index.html').write_text(html, encoding='utf-8')
    (P / 'manifest.webmanifest').write_text(manifesto, encoding='utf-8')
    h = hashlib.sha256()
    for n in ('index.html', 'manifest.webmanifest') + ASSETS:
        h.update((P / n).read_bytes())
    versao = prefixo + h.hexdigest()[:10]
    # as duas línguas moram no mesmo endereço: cada uma só apaga os próprios arquivos guardados
    (P / 'sw.js').write_text(le('sw.js').replace('__VERSAO__', versao).replace("startsWith('ferias-')", f"startsWith('{prefixo}')"), encoding='utf-8')
    print('pronto:', versao, len(html.encode()) // 1024, 'KB')


if len(sys.argv) > 2 and sys.argv[1] == '--en':
    T = runpy.run_path(str(F / 'en/trocas.py')); P = pathlib.Path(sys.argv[2]); P.mkdir(parents=True, exist_ok=True)

    def troca(nome, pares):
        c = le(nome)
        for a, b in pares:
            assert a in c, (nome, a[:90])
            c = c.replace(a, b)
        return c
    for n in ASSETS:
        shutil.copyfile(F.parent / n, P / n)
    shutil.copyfile(F / 'en/capa.jpg', P / 'capa.jpg')      # imagem de compartilhar
    monta(P, le('en/index.html'), [le('figuras.js'), le('en/brincadeiras.js'), troca('casca.js', T['CASCA']), troca('app.js', T['APP'])], le('en/manifest.webmanifest'), 'en-ferias-')
else:
    monta(F.parent, le('index.html'), [le(n) for n in ('figuras.js', 'brincadeiras.js', 'casca.js', 'app.js')], le('manifest.webmanifest'), 'ferias-')
