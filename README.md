# Perdão na Bíblia

Um grafo interativo, no estilo da visão de grafo dos apps de notas, com **todos os versículos da NVI que falam de perdão** e **13 histórias de perdão em que a palavra não aparece**. Cada ponto é um versículo, uma história, um livro, um tema ou uma pessoa; cada linha tem um motivo (livro, tema, pessoa, paralelo, citação, conclusão de citação ou mesmo episódio), que aparece no painel do ponto.

O site é só front-end: HTML, CSS e JavaScript, sem build e sem serviço externo. Abre com dois cliques no `index.html` e também no GitHub Pages, num subcaminho.

## O que tem

- 139 versículos (76 do Antigo Testamento e 63 do Novo), 13 histórias, 38 livros, 14 temas e 10 pessoas, ligados por 3 citações, 1 conclusão de citação, 27 paralelos e 46 ligações de mesmo episódio.
- Zoom com roda e pinça, arrastar o fundo e os pontos; passar o mouse (ou o primeiro toque) destaca o ponto e os vizinhos; clicar (ou o segundo toque) abre o painel com o texto, os links e os backlinks. No celular, o painel é uma folha que sobe de baixo.
- Busca por referência (`Mt 6:14`, `mateus 6 14`, `lc 7`) ou palavra; filtros por testamento, tipo e tema; grafo local com profundidade 1, 2 ou 3.
- Link direto para cada ponto pelo `#` do endereço, como `index.html#mt-6-14`.
- Tema claro e escuro, lista de todos os pontos em texto (para teclado e leitor de tela) e respeito a `prefers-reduced-motion`.

## O texto bíblico

**Fonte usada.** NVI completa em JSON do repositório público [`thiagobodruk/biblia`](https://github.com/thiagobodruk/biblia), arquivo [`json/nvi.json`](https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/nvi.json) (último commit do arquivo: `aeee30f`, 2018-01-11; SHA-256 `2697b53112e5249015f35a0a204f816cb0552c3b57faed0707286abd3498f195`). O repositório não declara licença.

**Edição.** O texto da fonte é o da **NVI de 1993 e 2000** (é o mesmo da NVI-PT na BibleGateway, que traz "Copyright © 1993, 2000 by Biblica"). **Não é a edição atual**: a atual é a de 2023 (YouVersion: "© 1993, 2000, 2011, 2023 por Biblica, Inc."). Exemplo de diferença: em Mt 6:14, esta fonte diz "as ofensas uns dos outros", e a edição atual, "as transgressões uns dos outros".

**O texto completo não está neste repositório.** O site leva só os 139 versículos encontrados, em `dados/versiculos.js`, gerado por script a partir de uma cópia local da NVI.

## Aviso de direitos e permissão (ler antes de publicar)

Aviso exibido no rodapé de todas as telas e no fim do painel:

> Texto bíblico: Bíblia Sagrada, Nova Versão Internacional®, NVI®. Copyright © 1993, 2000 por Biblica, Inc.® Usado com permissão. Todos os direitos reservados mundialmente.

A regra da Biblica para citar sem pedir permissão ([biblica.com/permissions](https://www.biblica.com/permissions/), lida na cópia do [Wayback Machine de 16/09/2026](https://web.archive.org/web/20260916222035/https://www.biblica.com/permissions/)) exige **todas** estas condições:

| Condição da Biblica | Este site |
|---|---|
| 500 versículos ou menos no total | 139: cumpre |
| Nenhum livro completo | Maior fração de um livro: 3,2%: cumpre |
| Menos de 25% do texto do produto | **Cerca de 63,5%, medido por `scripts/conferir.js`: não cumpre** (o site é quase só versículos) |
| Aviso de copyright em cada uso | No rodapé e no painel: cumpre |

A mesma página diz que uso em site ou app pede **permissão por escrito** (ou a "Express License" pela api.bible ou pela YouVersion, para uso não comercial e sem recursos de IA) e que a Biblica só autoriza **a edição mais recente** dos textos.

**Portanto, este site não deve ir ao ar como está.** Antes de publicar é preciso pedir permissão à Biblica pelo formulário da página acima e, provavelmente, trocar o texto pela edição atual (2023), obtida por um canal licenciado. A troca é simples: os scripts leem qualquer arquivo no mesmo formato JSON, e o aviso do rodapé passa a citar os anos da nova edição.

O script `scripts/conferir.js` mede essas condições a cada rodada e imprime a fração do texto.

## Como os versículos foram achados

Termos buscados: *perdão* e *perdões*; *perdoar* e todas as formas (*perdoa*, *perdoou*, *perdoado*, *perdoá-lo*, *perdôo*, *perdoador*, *perdoável*…); *imperdoável*; *remissão*. As formas de *perder* (*perda*, *perdido*, *perdeu*, *perdição*) ficam de fora, porque nenhuma começa com *perdo*/*perdô* nem é *perdão*/*perdões*.

Expressão regular (JavaScript, com as flags `giu`):

```
(?<!\p{L})(?:(?:im)?perd(?:ão|ões|[oô]\p{L}*)|remiss(?:ão|ões))
```

Nesta edição, *imperdoável* e *remissão* não aparecem; as 23 formas encontradas estão na saída do script.

As **histórias sem a palavra** foram escolhidas à mão, cada uma com o motivo no painel, e o script confere que nenhum versículo do trecho tem os termos. Os **temas** descrevem o que o texto diz, sem leitura doutrinária. Toda ligação entre passagens tem motivo no texto: **paralelo** (o mesmo dito ou episódio em outro livro, ou frase quase igual), **citação** (um texto que cita outro), **conclusão de citação** (um versículo que tira a conclusão de uma citação feita logo antes, como Hb 10:18 depois de Hb 10:16-17 citarem Jr 31:33-34) ou **mesmo episódio** (a mesma cena, discurso ou oração).

## Scripts

Precisam de Node 18 ou mais novo e de uma cópia local da NVI completa, no formato do `nvi.json` acima. O caminho vem por argumento; a cópia fica fora do repositório.

```bash
# Gera dados/versiculos.js e lista os termos encontrados
node scripts/extrair-versiculos.js /caminho/para/nvi.json --listar

# Confere o site contra a fonte: mesmo conjunto, texto idêntico, curadoria, histórias e limites da Biblica
node scripts/conferir.js /caminho/para/nvi.json
```

## Rodar localmente

- **Com npm:** na raiz do projeto, rode `npm run dev` e abra `http://127.0.0.1:8000/`. O comando usa Python 3 e dispensa `npm install`.
- **Sem servidor:** dê dois cliques no `index.html`. Tudo funciona por `file://`.
- **Como no GitHub Pages (subcaminho):** na pasta **acima** do repositório, rode `python -m http.server 8000` e abra `http://localhost:8000/Perdao-na-Biblia/`.

## Publicar no GitHub Pages (depois do merge e da permissão)

1. Faça o merge na `main`.
2. No GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Escolha a branch **`main`** e a pasta **`/ (root)`** e salve.
4. O endereço fica `https://<usuário>.github.io/Perdao-na-Biblia/`.

O arquivo `.nojekyll` faz o Pages servir os arquivos como estão, sem passar pelo Jekyll.

## Estrutura

```
index.html                 página única
assets/css/estilo.css      estilos (tema claro e escuro)
assets/js/app.js           grafo, painel, busca, filtros, lista e gestos
assets/icone.svg           ícone da aba
assets/vendor/d3/          d3-force 3.0.1 e dependências, com licenças (ISC)
assets/fontes/             Literata e Atkinson Hyperlegible Next, com licenças (OFL)
dados/versiculos.js        GERADO: os 139 versículos, a regex e a tabela de livros
dados/curadoria.js         temas, pessoas, histórias e ligações (feitos à mão)
scripts/                   extração e conferência (Node)
```

## Licenças de terceiros

- [d3-force](https://github.com/d3/d3-force), [d3-quadtree](https://github.com/d3/d3-quadtree), [d3-dispatch](https://github.com/d3/d3-dispatch) e [d3-timer](https://github.com/d3/d3-timer): ISC, © Mike Bostock. Licenças em `assets/vendor/d3/`.
- [Literata](https://github.com/googlefonts/literata) e [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next): SIL Open Font License 1.1. Licenças em `assets/fontes/`.
- Texto bíblico: NVI, © Biblica, Inc. Veja a seção de aviso e permissão acima.
