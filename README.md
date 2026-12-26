# Férias aos 2 anos e meio

App de celular para quem cuida de uma criança de 2 anos e meio nas férias: duas brincadeiras por dia, plano de seis semanas, guia (chupeta, desfralde, birra, segurança) e diário. Funciona sem internet e não envia nada para fora do aparelho.

## Instalar no iPhone

1. Abra o endereço do site no Safari.
2. Toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.
3. Deixe **Abrir como App da Web** ligado e toque em **Adicionar**.
4. Abra pelo ícone, na primeira vez com internet.

O app instalado e o Safari guardam os dados em lugares separados. Instale antes de começar a marcar.

## Onde ficam os dados

No próprio celular: `localStorage`, com uma segunda cópia no IndexedDB. Apagar o ícone apaga os dados.

Em Ajustes, **Guardar cópia** gera um arquivo `.json`, e **Trazer cópia** junta esse arquivo com o que já estiver no app. Vale a marcação mais recente de cada item, então dá para juntar os diários de dois celulares.

## Em inglês

A versão em inglês fica em https://th4r1k.github.io/en/ferias/ e usa os textos de `fonte/en/`. Ela divide o diário com a versão em português, no mesmo aparelho. Para refazer, com o repositório do site ao lado deste:

```
python3 fonte/monta.py --en ../th4r1k.github.io/en/ferias
```

| Arquivo em `fonte/en/` | O que tem |
|---|---|
| `brincadeiras.js`, `index.html` | Os mesmos textos, em inglês |
| `trocas.py` | As frases que mudam no `app.js` e no `casca.js` |

Mudou um texto em português? Mude também o par dele em `fonte/en/`. O programa avisa quando uma frase do `trocas.py` não existe mais.

## Hospedar

São arquivos estáticos. Qualquer hospedagem com HTTPS serve, inclusive numa subpasta. No GitHub Pages: Settings, Pages, branch `main`, pasta `/ (root)`.

## Mudar alguma coisa

Os arquivos da raiz são gerados. Edite em `fonte/` e rode:

```
python3 fonte/monta.py
```

| Arquivo em `fonte/` | O que tem |
|---|---|
| `brincadeiras.js` | As 84 brincadeiras, o plano, as dicas e as histórias |
| `index.html` | Telas e textos do guia |
| `figuras.js` | Os desenhos, em SVG |
| `app.js`, `app.css` | Funcionamento e aparência |
| `casca.js`, `casca.css`, `sw.js` | Instalação, uso sem internet, cópia de segurança e o barco que volta para a ilha na página principal |

Os ícones são desenhados no repositório do site, em [`inicio/fonte/arte/icones/`](https://github.com/th4r1k/th4r1k.github.io/tree/main/inicio/fonte/arte/icones).

A versão do `sw.js` muda sozinha. Quem já instalou recebe o aviso "Chegou uma versão nova" na próxima vez que abrir, e os dados continuam.

O guia é orientação geral e não substitui o pediatra. As fontes estão no último capítulo. As letras Gabarito e Atkinson Hyperlegible Next usam a licença SIL OFL, em `fonte/licenca-*.txt`.
