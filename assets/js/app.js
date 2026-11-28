/* Perdão na Bíblia — grafo de forças no estilo da visão de grafo de um app de notas.
 * Script clássico (sem type="module") para abrir por file:// e no GitHub Pages.
 * Depende de d3-force (assets/vendor/d3) e dos dados em dados/.
 */
(function () {
  'use strict';

  var P = window.PERDAO;
  var aviso = document.getElementById('aviso-carregando');
  if (!P || !P.versiculos || !P.curadoria || !P.livros || !window.d3 || !window.d3.forceSimulation) {
    if (aviso) aviso.textContent = 'Não foi possível carregar os dados do grafo.';
    return;
  }
  var C = P.curadoria;
  var LIVROS = P.livros;
  var REGEX_TERMOS = P.regex;

  var mmReduz = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mmCelular = window.matchMedia('(max-width: 899px)');
  var $ = function (id) { return document.getElementById(id); };

  // ---------------------------------------------------------------------------
  // Tipos
  // ---------------------------------------------------------------------------
  var TIPOS = {
    versiculo: { nome: 'Versículo', plural: 'Versículos', cor: '--c-versiculo', forma: 'circulo' },
    historia: { nome: 'História', plural: 'Histórias sem a palavra', cor: '--c-historia', forma: 'anel' },
    livro: { nome: 'Livro', plural: 'Livros', cor: '--c-livro', forma: 'quadrado' },
    tema: { nome: 'Tema', plural: 'Temas', cor: '--c-tema', forma: 'losango' },
    pessoa: { nome: 'Pessoa', plural: 'Pessoas', cor: '--c-pessoa', forma: 'vazado' }
  };
  var ORDEM_TIPOS = ['versiculo', 'historia', 'livro', 'tema', 'pessoa'];
  var PRIMARIOS = { versiculo: true, historia: true };
  var NOME_TESTAMENTO = { AT: 'Antigo Testamento', NT: 'Novo Testamento' };
  var SIMETRICOS = { paralelo: true, episodio: true };
  var GRUPOS_LINK = [
    ['livro', 'Livro'], ['tema', 'Temas'], ['pessoa', 'Pessoas'],
    ['citacao', 'Cita'], ['conclusao', 'Conclui a partir de'], ['paralelo', 'Paralelos'], ['episodio', 'Mesmo episódio']
  ];
  var GRUPOS_BACK = [
    ['citacao', 'Citado por'], ['conclusao', 'Serve de base para'], ['livro', 'Passagens deste livro'],
    ['tema', 'Passagens com este tema'], ['pessoa', 'Passagens com esta pessoa']
  ];

  // ---------------------------------------------------------------------------
  // 1. Montar nós e ligações
  // ---------------------------------------------------------------------------
  var nos = [];
  var porId = Object.create(null);
  var ligacoes = [];

  function normalizar(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }
  function addNo(n) {
    n.saida = [];
    n.entrada = [];
    n.vizinhos = new Set();
    n.temas = new Set();
    nos.push(n);
    porId[n.id] = n;
    return n;
  }
  function idLivro(i) { return 'livro-' + LIVROS[i][0]; }
  function refCurta(l, c, v) { return LIVROS[l][1] + ' ' + c + ':' + v; }

  P.versiculos.forEach(function (v) {
    addNo({
      id: v.id, tipo: 'versiculo', l: v.l, c: v.c, v: v.v,
      testamento: LIVROS[v.l][3],
      rotulo: refCurta(v.l, v.c, v.v),
      titulo: LIVROS[v.l][2] + ' ' + v.c + ':' + v.v,
      texto: v.t,
      ordem: v.l * 1e6 + v.c * 1e3 + v.v
    });
  });
  C.historias.forEach(function (h) {
    var l = LIVROS.findIndex(function (x) { return x[0] === h.livro; });
    addNo({
      id: h.id, tipo: 'historia', l: l, c: h.cap, de: h.de, ate: h.ate,
      testamento: LIVROS[l][3],
      rotulo: h.titulo,
      titulo: h.titulo,
      ref: LIVROS[l][1] + ' ' + h.cap + ':' + h.de + '-' + h.ate,
      refLonga: LIVROS[l][2] + ' ' + h.cap + ':' + h.de + '-' + h.ate,
      resumo: h.resumo, motivo: h.motivo,
      ordem: l * 1e6 + h.cap * 1e3 + h.de
    });
  });
  var livrosUsados = {};
  nos.forEach(function (n) { livrosUsados[n.l] = true; });
  Object.keys(livrosUsados).map(Number).sort(function (a, b) { return a - b; }).forEach(function (l) {
    addNo({
      id: idLivro(l), tipo: 'livro', l: l, testamento: LIVROS[l][3],
      rotulo: LIVROS[l][2], titulo: LIVROS[l][2], ordem: l * 1e6
    });
  });
  C.temas.forEach(function (t, i) {
    addNo({ id: t.id, tipo: 'tema', rotulo: t.nome, titulo: t.nome, resumo: t.descricao, ordem: 1e9 + i });
  });
  C.pessoas.forEach(function (p, i) {
    addNo({ id: p.id, tipo: 'pessoa', rotulo: p.nome, titulo: p.nome, resumo: p.descricao, ordem: 2e9 + i });
  });

  var chaves = Object.create(null);
  function ligar(de, para, tipo, nota) {
    var a = porId[de], b = porId[para];
    if (!a || !b || a === b) return;
    var chave = tipo + '|' + de + '|' + para;
    if (chaves[chave]) return;
    chaves[chave] = true;
    var lig = { source: a, target: b, tipo: tipo, nota: nota || '' };
    ligacoes.push(lig);
    a.saida.push(lig);
    b.entrada.push(lig);
    a.vizinhos.add(b.id);
    b.vizinhos.add(a.id);
  }

  nos.forEach(function (n) {
    if (PRIMARIOS[n.tipo]) ligar(n.id, idLivro(n.l), 'livro');
  });
  Object.keys(C.versiculos).forEach(function (id) {
    C.versiculos[id].forEach(function (x) { ligar(id, x, x.charAt(0) === 't' ? 'tema' : 'pessoa'); });
  });
  C.historias.forEach(function (h) {
    h.ligacoes.forEach(function (x) { ligar(h.id, x, x.charAt(0) === 't' ? 'tema' : 'pessoa'); });
  });
  C.citacoes.forEach(function (c) { ligar(c.de, c.para, 'citacao', c.nota); });
  // Conclusão de citação (Hb 10:18): tipo próprio, para não aparecer como "Cita" / "Citado por".
  (C.conclusoes || []).forEach(function (c) { ligar(c.de, c.para, 'conclusao', c.nota); });
  C.paralelos.forEach(function (p) {
    p.pares.forEach(function (par) { ligar(par[0], par[1], 'paralelo', p.nome); });
  });
  C.episodios.forEach(function (e) {
    for (var i = 0; i + 1 < e.nos.length; i++) ligar(e.nos[i], e.nos[i + 1], 'episodio', e.nome);
  });

  nos.forEach(function (n) {
    n.saida.forEach(function (lig) { if (lig.tipo === 'tema') n.temas.add(lig.target.id); });
    var grau = n.vizinhos.size;
    if (n.tipo === 'versiculo') n.r = 3.2 + Math.sqrt(grau) * 0.8;
    else if (n.tipo === 'historia') n.r = 6.5;
    else if (n.tipo === 'livro') n.r = 5 + Math.sqrt(grau) * 1.5;
    else n.r = 5.5 + Math.sqrt(grau) * 1.05;
    var partes = [n.rotulo, n.titulo, n.ref || '', n.texto || '', n.resumo || '', n.motivo || ''];
    if (n.tipo === 'versiculo') partes.push(LIVROS[n.l][2] + ' ' + n.c + '.' + n.v);
    n.busca = normalizar(partes.join(' '));
  });
  // Temas dos nós de tema (para o filtro): o próprio tema.
  nos.forEach(function (n) { if (n.tipo === 'tema') n.temas.add(n.id); });

  var contagemTipo = {};
  ORDEM_TIPOS.forEach(function (t) { contagemTipo[t] = 0; });
  nos.forEach(function (n) { contagemTipo[n.tipo]++; });

  // Posições iniciais: AT à esquerda, NT à direita, na ordem dos livros.
  // Na tela deitada, AT à esquerda e NT à direita; em pé, AT em cima e NT embaixo.
  var SEPARACAO = 175;
  function telaEmPe() {
    var r = document.getElementById('palco').getBoundingClientRect();
    return r.width < r.height;
  }
  var emPe = telaEmPe();
  function ladoTestamento(n) { return n.testamento === 'AT' ? -SEPARACAO : n.testamento === 'NT' ? SEPARACAO : 0; }
  nos.forEach(function (n, i) {
    var ang = i * 2.39996;
    var raio = 7.2 * Math.sqrt(i + 1);
    var d = ladoTestamento(n) * 0.85;
    n.x = (emPe ? 0 : d) + Math.cos(ang) * raio;
    n.y = (emPe ? d : 0) + Math.sin(ang) * raio;
  });

  // ---------------------------------------------------------------------------
  // 2. Estado
  // ---------------------------------------------------------------------------
  var estado = {
    tipos: new Set(ORDEM_TIPOS),
    testamentos: new Set(['AT', 'NT']),
    tema: '',
    local: null,           // { centro: id, prof: 1..3 }
    selecionado: null,     // nó com o painel aberto
    hover: null,           // nó sob o mouse
    toque: null,           // nó destacado pelo primeiro toque
    seguir: null,          // nó aberto que a câmera acompanha enquanto o layout assenta
    cameraDoUsuario: false, // o usuário mexeu na câmera desde que abriu o ponto
    usuarioMexeu: false
  };
  var visiveis = nos.slice();
  var ligVisiveis = ligacoes.slice();
  var visivel = new Set(nos.map(function (n) { return n.id; }));

  // ---------------------------------------------------------------------------
  // 3. Canvas, cores e câmera
  // ---------------------------------------------------------------------------
  var palco = $('palco');
  var canvas = $('grafo');
  var ctx = canvas.getContext('2d');
  var dpr = 1, largura = 0, altura = 0;
  var cam = { k: 1, x: 0, y: 0 };
  var cores = {};
  var FONTE_UI = '"Atkinson Hyperlegible Next", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  function lerCores() {
    var cs = getComputedStyle(document.documentElement);
    var v = function (n) { return cs.getPropertyValue(n).trim(); };
    cores = {
      fundo: v('--fundo'), tinta: v('--tinta'), tinta2: v('--tinta-2'),
      aresta: v('--aresta'), arestaPassagem: v('--aresta-passagem'), arestaForte: v('--aresta-forte'),
      tipo: {}
    };
    ORDEM_TIPOS.forEach(function (t) { cores.tipo[t] = v(TIPOS[t].cor); });
  }

  var eraCelular = mmCelular.matches;
  function redimensionar() {
    var r = palco.getBoundingClientRect();
    largura = Math.max(1, Math.round(r.width));
    altura = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(largura * dpr);
    canvas.height = Math.round(altura * dpr);
    var cruzou = mmCelular.matches !== eraCelular;
    eraCelular = mmCelular.matches;
    var aberto = estado.selecionado && painel && !painel.hidden ? estado.selecionado : null;
    var virou = false;
    var agoraEmPe = largura < altura;
    if (agoraEmPe !== emPe && typeof orientarForcas === 'function') {
      emPe = agoraEmPe;
      virou = true;
      orientarForcas();
      if (!aberto) estado.usuarioMexeu = false;
      aquecer(0.6);
    }
    if (aberto && (cruzou || virou)) {
      // Breakpoint ou giro com um ponto aberto: o painel ou o layout mudou de lugar.
      // Se o usuário não mexeu na câmera desde que abriu o ponto, ela o reenquadra na nova área
      // e o acompanha até o layout assentar; se mexeu, a câmera fica onde ele a deixou.
      if (animCam) { cancelAnimationFrame(animCam); animCam = null; }
      estado.seguir = estado.cameraDoUsuario ? null : aberto;
      if (estado.seguir) moverCamera(alvoSeguir(aberto), false);
    } else if (!estado.usuarioMexeu) ajustarTela(false);
    pedirDesenho();
  }

  // Borda do painel no canvas: o topo da folha (celular) ou o lado esquerdo do painel (desktop).
  // Vale o mais restritivo entre a posição real (com o arrasto da alça) e a final (sem a animação
  // de entrada). O enquadramento (areaUtil) e os rótulos (areaRotulos) usam este mesmo limite.
  function bordaPainel() {
    var p = $('painel');
    if (p.hidden) return null;
    var c = canvas.getBoundingClientRect(), r = p.getBoundingClientRect();
    var t = getComputedStyle(p).transform;
    var m = t && t !== 'none' ? new DOMMatrixReadOnly(t) : null;
    if (mmCelular.matches) { var y = r.top - c.top; return { y: Math.min(y, y - (m ? m.m42 : 0)) }; }
    var x = r.left - c.left;
    return { x: Math.min(x, x - (m ? m.m41 : 0)) };
  }

  // Área do palco que não fica coberta pelo painel.
  function areaUtil() {
    var a = { x0: 0, y0: 0, x1: largura, y1: altura };
    var b = bordaPainel();
    if (b && b.y !== undefined) a.y1 = Math.min(a.y1, b.y);
    else if (b) a.x1 = Math.min(a.x1, b.x);
    return a;
  }

  var K_MIN = 0.12, K_MAX = 6;
  function limitarK(k) { return Math.max(K_MIN, Math.min(K_MAX, k)); }

  function alvoAjuste(lista, kMax) {
    lista = lista && lista.length ? lista : visiveis;
    if (!lista.length) return { k: 1, x: largura / 2, y: altura / 2 };
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    lista.forEach(function (n) {
      x0 = Math.min(x0, n.x - n.r); y0 = Math.min(y0, n.y - n.r);
      x1 = Math.max(x1, n.x + n.r); y1 = Math.max(y1, n.y + n.r);
    });
    var a = areaUtil();
    var margem = mmCelular.matches ? 24 : 56;
    if (mmCelular.matches && painel.hidden) {
      // No celular, a legenda ocupa o pé do palco: o grafo fica acima dela.
      var leg = document.querySelector('.legenda').getBoundingClientRect();
      a.y1 = Math.max(a.y0 + 120, leg.top - palco.getBoundingClientRect().top - 4);
    }
    var w = Math.max(40, a.x1 - a.x0 - margem * 2);
    var h = Math.max(40, a.y1 - a.y0 - margem * 2);
    var k = limitarK(Math.min(w / Math.max(1, x1 - x0), h / Math.max(1, y1 - y0), kMax || 2.4));
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return { k: k, x: (a.x0 + a.x1) / 2 - cx * k, y: (a.y0 + a.y1) / 2 - cy * k };
  }

  // O nó e os vizinhos diretos visíveis, enquadrados juntos (celular, com a folha aberta).
  function alvoSelecao(n) {
    var grupo = [n];
    n.vizinhos.forEach(function (id) { if (visivel.has(id)) grupo.push(porId[id]); });
    return alvoAjuste(grupo, n.tipo === 'versiculo' ? 1.8 : 1.1);
  }

  // Alvo do acompanhamento: no celular, o ponto e os vizinhos acima da folha; no desktop,
  // o ponto no centro da área livre, com o zoom atual.
  function alvoSeguir(n) {
    if (mmCelular.matches) return alvoSelecao(n);
    var a = areaUtil();
    return { k: cam.k, x: (a.x0 + a.x1) / 2 - n.x * cam.k, y: (a.y0 + a.y1) / 2 - n.y * cam.k };
  }

  var animCam = null;
  // O usuário assumiu a câmera (toque, pinça, arrasto, roda, botões, setas ou teclas):
  // a animação em curso e o acompanhamento param na hora, e a câmera fica com ele.
  function assumirCamera() {
    if (animCam) { cancelAnimationFrame(animCam); animCam = null; }
    estado.seguir = null;
    estado.cameraDoUsuario = true;
    estado.usuarioMexeu = true;
  }
  function moverCamera(alvo, animar) {
    if (animCam) { cancelAnimationFrame(animCam); animCam = null; }
    if (!animar || mmReduz.matches) {
      cam.k = alvo.k; cam.x = alvo.x; cam.y = alvo.y;
      pedirDesenho();
      return;
    }
    var de = { k: cam.k, cx: (largura / 2 - cam.x) / cam.k, cy: (altura / 2 - cam.y) / cam.k };
    var para = { k: alvo.k, cx: (largura / 2 - alvo.x) / alvo.k, cy: (altura / 2 - alvo.y) / alvo.k };
    var t0 = performance.now(), dur = 420;
    (function passo(agora) {
      var t = Math.min(1, (agora - t0) / dur);
      var e = 1 - Math.pow(1 - t, 3);
      var k = Math.exp(Math.log(de.k) + (Math.log(para.k) - Math.log(de.k)) * e);
      var cx = de.cx + (para.cx - de.cx) * e;
      var cy = de.cy + (para.cy - de.cy) * e;
      cam.k = k; cam.x = largura / 2 - cx * k; cam.y = altura / 2 - cy * k;
      desenhar();
      animCam = t < 1 ? requestAnimationFrame(passo) : null;
    })(t0);
  }

  function ajustarTela(animar, lista) { moverCamera(alvoAjuste(lista), animar); }

  function centralizar(n, kMin, animar) {
    var a = areaUtil();
    var k = Math.max(cam.k, kMin || 0);
    k = limitarK(k);
    moverCamera({ k: k, x: (a.x0 + a.x1) / 2 - n.x * k, y: (a.y0 + a.y1) / 2 - n.y * k }, animar);
  }

  function zoomEm(sx, sy, k) {
    k = limitarK(k);
    var wx = (sx - cam.x) / cam.k, wy = (sy - cam.y) / cam.k;
    cam.k = k;
    cam.x = sx - wx * k;
    cam.y = sy - wy * k;
    pedirDesenho();
  }

  // ---------------------------------------------------------------------------
  // 4. Desenho
  // ---------------------------------------------------------------------------
  var desenhoPendente = false;
  function pedirDesenho() {
    if (desenhoPendente) return;
    desenhoPendente = true;
    requestAnimationFrame(desenhar);
  }

  function noFoco() { return estado.hover || estado.toque || estado.selecionado; }

  function caminhoForma(n, r) {
    var f = TIPOS[n.tipo].forma;
    ctx.beginPath();
    if (f === 'quadrado') {
      var s = r * 0.9;
      ctx.rect(n.x - s, n.y - s, s * 2, s * 2);
    } else if (f === 'losango') {
      var d = r * 1.22;
      ctx.moveTo(n.x, n.y - d); ctx.lineTo(n.x + d, n.y); ctx.lineTo(n.x, n.y + d); ctx.lineTo(n.x - d, n.y); ctx.closePath();
    } else {
      ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    }
  }

  // Rótulos. Cada um é desenhado inteiro e com opacidade cheia, ou não é desenhado:
  // assim o contraste com o fundo é sempre o da cor do texto (sem meia transparência).
  // Prioridade: o ponto aberto; com destaque, o ponto destacado e os vizinhos dele (e só eles);
  // sem destaque, temas, pessoas e livros, dos que têm mais ligações para os que têm menos,
  // depois histórias e versículos quando o zoom os deixa grandes o bastante.
  // Um rótulo só entra se couber inteiro na área livre do grafo (fora do painel ou da folha,
  // da legenda, do zoom, das gavetas, da faixa e da dica) sem cobrir um rótulo já posto.
  var FONTES_ROTULO = { versiculo: [600, 12], historia: [700, 12.5], livro: [700, 13], tema: [700, 13], pessoa: [700, 13] };
  var ORDEM_TIPO_ROTULO = { tema: 0, pessoa: 0, livro: 0, historia: 1, versiculo: 2 };
  var ordemRotulos = nos.slice().sort(function (a, b) {
    return ORDEM_TIPO_ROTULO[a.tipo] - ORDEM_TIPO_ROTULO[b.tipo] || b.vizinhos.size - a.vizinhos.size || a.ordem - b.ordem;
  });
  var largurasRotulo = new Map();
  function fonteRotulo(n) { var f = FONTES_ROTULO[n.tipo]; return f[0] + ' ' + f[1] + 'px ' + FONTE_UI; }
  function larguraRotulo(n) {
    if (!largurasRotulo.has(n.id)) { ctx.font = fonteRotulo(n); largurasRotulo.set(n.id, ctx.measureText(n.rotulo).width); }
    return largurasRotulo.get(n.id);
  }
  // Histórias e versículos só ganham rótulo quando o ponto fica grande o bastante na tela.
  function rotuloPeloZoom(n) {
    if (n.tipo === 'historia') return n.r * cam.k >= 7;
    if (n.tipo === 'versiculo') return n.r * cam.k >= 7.6;
    return true;
  }
  function cruzaCaixa(a, b) { return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1; }
  // Área do canvas livre para rótulos e o que a cobre, em coordenadas do canvas.
  function areaRotulos() {
    var c = canvas.getBoundingClientRect();
    var livre = { x0: 3, y0: 3, x1: c.width - 3, y1: c.height - 3 };
    var borda = bordaPainel();
    if (borda && borda.y !== undefined) livre.y1 = Math.min(livre.y1, borda.y - 3);
    else if (borda) livre.x1 = Math.min(livre.x1, borda.x - 3);
    var cobre = [];
    var add = function (el) {
      if (!el || el.hidden || el.closest('[hidden]')) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      cobre.push({ x0: r.left - c.left - 2, y0: r.top - c.top - 2, x1: r.right - c.left + 2, y1: r.bottom - c.top + 2 });
    };
    document.querySelectorAll('#legenda button, .zoom .botao').forEach(add);
    ['faixa-local', 'dica', 'vazio', 'filtros', 'lista', 'resultados'].forEach(function (id) { add($(id)); });
    return { livre: livre, cobre: cobre };
  }
  // Raio do ponto na tela, com o anel das histórias, ou o anel de seleção do ponto aberto ou destacado.
  function raioNaTela(n, foco) {
    var anel = TIPOS[n.tipo].forma === 'anel';
    if (n === estado.selecionado || n === foco) return (n.r + (anel ? 6 : 4)) * cam.k + 2;
    return (n.r + (anel ? 3 : 0)) * cam.k;
  }
  // Posições tentadas, em ordem: abaixo, acima, à direita, à esquerda e as quatro diagonais,
  // coladas no ponto; depois as quatro primeiras um pouco mais afastadas (+14 px).
  var POSICOES_ROTULO = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
    [0, 1, 14], [0, -1, 14], [1, 0, 14], [-1, 0, 14]];
  function cobreCirculo(caixa, c) {
    var x = Math.max(caixa.x0, Math.min(c.x, caixa.x1)), y = Math.max(caixa.y0, Math.min(c.y, caixa.y1));
    return (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y) < c.r * c.r;
  }
  function porRotulos(foco) {
    var k = cam.k;
    var area = areaRotulos();
    var l = area.livre;
    var ocupado = area.cobre;
    var postos = [];
    var vistos = new Set();
    // Pontos acesos (opacidade cheia) também são obstáculos: todos, sem destaque; com destaque,
    // o ponto, os vizinhos e o ponto aberto. Ficam numa grade de 48 px para a consulta ser rápida.
    var CEL = 48, grade = new Map();
    visiveis.forEach(function (n) {
      if (foco && n !== foco && n !== estado.selecionado && !foco.vizinhos.has(n.id)) return;
      var x = n.x * k + cam.x, y = n.y * k + cam.y, r = raioNaTela(n, foco) + 1.5;
      if (x + r < l.x0 || x - r > l.x1 || y + r < l.y0 || y - r > l.y1) return;
      var c = { n: n, x: x, y: y, r: r };
      for (var gx = Math.floor((x - r) / CEL); gx <= Math.floor((x + r) / CEL); gx++) {
        for (var gy = Math.floor((y - r) / CEL); gy <= Math.floor((y + r) / CEL); gy++) {
          var ch = gx * 100003 + gy, lista = grade.get(ch);
          if (!lista) grade.set(ch, lista = []);
          lista.push(c);
        }
      }
    });
    function cobrePonto(caixa, proprio) {
      for (var gx = Math.floor(caixa.x0 / CEL); gx <= Math.floor(caixa.x1 / CEL); gx++) {
        for (var gy = Math.floor(caixa.y0 / CEL); gy <= Math.floor(caixa.y1 / CEL); gy++) {
          var lista = grade.get(gx * 100003 + gy);
          if (!lista) continue;
          for (var i = 0; i < lista.length; i++) if (lista[i].n !== proprio && cobreCirculo(caixa, lista[i])) return true;
        }
      }
      return false;
    }
    // Tenta as posições em ordem e fica com a primeira que cabe inteira na área livre, sem cobrir
    // controles, rótulos já postos nem pontos acesos. Se nenhuma couber, o rótulo é omitido.
    function por(n, destaque) {
      if (!n || vistos.has(n.id) || !visivel.has(n.id)) return;
      vistos.add(n.id);
      var w = larguraRotulo(n), alto = FONTES_ROTULO[n.tipo][1];
      var cx = n.x * k + cam.x, cy = n.y * k + cam.y, r = raioNaTela(n, foco), g = 4;
      for (var p = 0; p < POSICOES_ROTULO.length; p++) {
        var dx = POSICOES_ROTULO[p][0], dy = POSICOES_ROTULO[p][1];
        var d = (dx !== 0 && dy !== 0 ? r * 0.72 : r) + POSICOES_ROTULO[p][2];
        var x = dx === 0 ? cx - w / 2 : dx > 0 ? cx + d + g : cx - d - g - w;   // canto superior esquerdo do texto
        var y = dy === 0 ? cy - alto / 2 : dy > 0 ? cy + d + g : cy - d - g - alto;
        var caixa = { x0: x - 2, y0: y - 1, x1: x + w + 2, y1: y + alto + 2 };
        if (caixa.x0 < l.x0 || caixa.x1 > l.x1 || caixa.y0 < l.y0 || caixa.y1 > l.y1) continue;
        var livre = true;
        for (var i = 0; i < ocupado.length && livre; i++) if (cruzaCaixa(caixa, ocupado[i])) livre = false;
        if (!livre || cobrePonto(caixa, n)) continue;
        ocupado.push(caixa);
        postos.push({ n: n, x: x, y: y, destaque: destaque });
        return;
      }
    }
    por(estado.selecionado, true);
    if (foco) {
      por(foco, true);
      // Vizinhos do ponto aberto ou destacado: os rótulos mais longos primeiro (têm menos posições
      // que cabem); os curtos se encaixam ao redor deles.
      ordemRotulos.filter(function (n) { return foco.vizinhos.has(n.id); })
        .sort(function (a, b) { return larguraRotulo(b) - larguraRotulo(a); })
        .forEach(function (n) { por(n, true); });
    } else {
      var todos = estado.local && visiveis.length <= 60;
      ordemRotulos.forEach(function (n) { if (todos || rotuloPeloZoom(n)) por(n, false); });
    }
    return postos;
  }

  function desenhar() {
    desenhoPendente = false;
    var k = cam.k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = cores.fundo;
    ctx.fillRect(0, 0, largura, altura);
    if (!visiveis.length) return;

    var foco = noFoco();
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * cam.x, dpr * cam.y);

    // Ligações: estruturais, de passagem e destacadas.
    var lw = 1 / k;
    ctx.lineWidth = lw;
    ctx.globalAlpha = foco ? 0.35 : 1;
    ctx.strokeStyle = cores.aresta;
    ctx.beginPath();
    ligVisiveis.forEach(function (l) {
      if (SIMETRICOS[l.tipo] || l.tipo === 'citacao' || l.tipo === 'conclusao') return;
      if (foco && (l.source === foco || l.target === foco)) return;
      ctx.moveTo(l.source.x, l.source.y); ctx.lineTo(l.target.x, l.target.y);
    });
    ctx.stroke();
    ctx.strokeStyle = cores.arestaPassagem;
    ctx.lineWidth = 1.4 / k;
    ctx.beginPath();
    ligVisiveis.forEach(function (l) {
      if (!(SIMETRICOS[l.tipo] || l.tipo === 'citacao' || l.tipo === 'conclusao')) return;
      if (foco && (l.source === foco || l.target === foco)) return;
      ctx.moveTo(l.source.x, l.source.y); ctx.lineTo(l.target.x, l.target.y);
    });
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (foco && visivel.has(foco.id)) {
      ctx.strokeStyle = cores.arestaForte;
      ctx.lineWidth = 1.6 / k;
      ctx.beginPath();
      ligVisiveis.forEach(function (l) {
        if (l.source !== foco && l.target !== foco) return;
        ctx.moveTo(l.source.x, l.source.y); ctx.lineTo(l.target.x, l.target.y);
      });
      ctx.stroke();
    }

    // Nós.
    visiveis.forEach(function (n) {
      var cor = cores.tipo[n.tipo];
      var aceso = !foco || n === foco || foco.vizinhos.has(n.id);
      ctx.globalAlpha = aceso ? 1 : 0.16;
      var f = TIPOS[n.tipo].forma;
      if (f === 'vazado') {
        caminhoForma(n, n.r);
        ctx.fillStyle = cores.fundo; ctx.fill();
        ctx.lineWidth = Math.max(2, n.r * 0.42);
        ctx.strokeStyle = cor;
        caminhoForma(n, n.r - ctx.lineWidth / 2);
        ctx.stroke();
      } else {
        caminhoForma(n, n.r);
        ctx.fillStyle = cor; ctx.fill();
        if (f === 'anel') {
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = cor;
          ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 3, 0, Math.PI * 2); ctx.stroke();
        }
      }
    });
    ctx.globalAlpha = 1;
    [estado.selecionado, foco].forEach(function (n, i) {
      if (!n || !visivel.has(n.id) || (i === 1 && n === estado.selecionado)) return;
      ctx.lineWidth = 2 / k;
      ctx.strokeStyle = cores.tinta;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r + (TIPOS[n.tipo].forma === 'anel' ? 6 : 4) + 2 / k, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Rótulos, em pixels de tela, com opacidade cheia (veja porRotulos); x e y são o canto do texto.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 1;
    porRotulos(foco).forEach(function (r) {
      ctx.font = fonteRotulo(r.n);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = cores.fundo;
      ctx.strokeText(r.n.rotulo, r.x, r.y);
      ctx.fillStyle = r.n.tipo === 'versiculo' && !r.destaque ? cores.tinta2 : cores.tinta;
      ctx.fillText(r.n.rotulo, r.x, r.y);
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Simulação de forças
  // ---------------------------------------------------------------------------
  var DIST = { livro: 26, episodio: 18, paralelo: 42, citacao: 48, conclusao: 48, tema: 80, pessoa: 80 };
  var FORCA = { livro: 0.55, episodio: 0.7, paralelo: 0.22, citacao: 0.18, conclusao: 0.18, tema: 0.045, pessoa: 0.05 };
  var sim = window.d3.forceSimulation(visiveis)
    .force('link', window.d3.forceLink(ligVisiveis)
      .distance(function (l) { return DIST[l.tipo]; })
      .strength(function (l) { return FORCA[l.tipo]; }))
    .force('carga', window.d3.forceManyBody()
      .strength(function (n) { return PRIMARIOS[n.tipo] ? -38 : -150 - n.r * 6; })
      .distanceMax(520).theta(0.9))
    .force('x', window.d3.forceX())
    .force('y', window.d3.forceY())
    .force('colisao', window.d3.forceCollide(function (n) { return n.r + 2.5; }).iterations(1))
    .alphaDecay(0.028)
    .velocityDecay(0.38)
    .stop();

  function orientarForcas() {
    var lado = function (n) { return ladoTestamento(n); };
    var forte = function (n) { return n.testamento ? 0.035 : 0.012; };
    if (emPe) {
      sim.force('x').x(0).strength(0.06);
      sim.force('y').y(lado).strength(forte);
    } else {
      sim.force('x').x(lado).strength(forte);
      sim.force('y').y(0).strength(0.045);
    }
  }
  orientarForcas();

  var simRodando = false;
  var ticksDesdeReinicio = 0;
  function laco() {
    if (!simRodando) return;
    sim.tick();
    ticksDesdeReinicio++;
    var podeAjustar = !estado.usuarioMexeu && (!estado.selecionado || estado.local);
    var seguindo = estado.seguir && estado.seguir === estado.selecionado;
    if ((podeAjustar || seguindo) && !animCam && ticksDesdeReinicio % 12 === 0 && sim.alpha() > 0.02) {
      var alvo = seguindo ? alvoSeguir(estado.seguir) : alvoAjuste();
      cam.k += (alvo.k - cam.k) * 0.25; cam.x += (alvo.x - cam.x) * 0.25; cam.y += (alvo.y - cam.y) * 0.25;
    }
    desenhar();
    if (sim.alpha() < sim.alphaMin() && !arrasteNo) {
      simRodando = false;
      if (seguindo) moverCamera(alvoSeguir(estado.seguir), true);
      else if (!estado.usuarioMexeu && (!estado.selecionado || estado.local)) ajustarTela(true);
      return;
    }
    requestAnimationFrame(laco);
  }
  function aquecer(alfa) {
    sim.alpha(alfa);
    ticksDesdeReinicio = 0;
    if (mmReduz.matches) {
      // Sem animação: assenta tudo de uma vez.
      while (sim.alpha() > sim.alphaMin()) sim.tick();
      pedirDesenho();
      return;
    }
    if (!simRodando) { simRodando = true; requestAnimationFrame(laco); }
  }

  // ---------------------------------------------------------------------------
  // 6. Visibilidade: filtros e grafo local
  // ---------------------------------------------------------------------------
  function distancias(centro, prof) {
    var dist = new Map([[centro, 0]]);
    var fila = [centro];
    while (fila.length) {
      var id = fila.shift();
      var d = dist.get(id);
      if (d >= prof) continue;
      porId[id].vizinhos.forEach(function (v) {
        if (!dist.has(v)) { dist.set(v, d + 1); fila.push(v); }
      });
    }
    return dist;
  }

  function passaFiltro(n) {
    if (!estado.tipos.has(n.tipo)) return false;
    if (n.testamento && !estado.testamentos.has(n.testamento)) return false;
    if (estado.tema) {
      if (PRIMARIOS[n.tipo]) return n.temas.has(estado.tema);
      if (n.tipo === 'tema') return n.id === estado.tema;
    }
    return true;
  }

  function recalcular(opcoes) {
    opcoes = opcoes || {};
    var dist = estado.local ? distancias(estado.local.centro, estado.local.prof) : null;
    var passa = new Set();
    nos.forEach(function (n) {
      if (dist && !dist.has(n.id)) return;
      if (passaFiltro(n) || (dist && n.id === estado.local.centro)) passa.add(n.id);
    });
    // Livros, temas e pessoas sem nenhuma passagem visível somem (se algum tipo de passagem estiver ligado).
    var temPrimario = estado.tipos.has('versiculo') || estado.tipos.has('historia');
    if (temPrimario) {
      nos.forEach(function (n) {
        if (PRIMARIOS[n.tipo] || !passa.has(n.id)) return;
        if (dist && n.id === estado.local.centro) return;
        var algum = false;
        n.vizinhos.forEach(function (v) { if (!algum && passa.has(v) && PRIMARIOS[porId[v].tipo]) algum = true; });
        if (!algum) passa.delete(n.id);
      });
    }
    visivel = passa;
    visiveis = nos.filter(function (n) { return passa.has(n.id); });
    ligVisiveis = ligacoes.filter(function (l) { return passa.has(l.source.id) && passa.has(l.target.id); });
    sim.nodes(visiveis);
    sim.force('link').links(ligVisiveis);
    if (estado.hover && !passa.has(estado.hover.id)) estado.hover = null;
    if (estado.toque && !passa.has(estado.toque.id)) estado.toque = null;
    atualizarContagens();
    if (opcoes.ajustar !== false) estado.usuarioMexeu = false;
    aquecer(opcoes.alfa || 0.7);
    if (mmReduz.matches && opcoes.ajustar !== false) ajustarTela(false);
    pedirDesenho();
  }

  function filtrosAtivos() {
    var n = 0;
    if (estado.testamentos.size < 2) n++;
    if (estado.tipos.size < ORDEM_TIPOS.length) n++;
    if (estado.tema) n++;
    return n;
  }

  function atualizarContagens() {
    var txt = 'Mostrando ' + visiveis.length + ' de ' + nos.length + ' pontos.';
    $('contagem').textContent = txt;
    var selo = $('selo-filtros');
    var f = filtrosAtivos();
    selo.hidden = f === 0;
    selo.textContent = String(f);
    $('bt-filtros').setAttribute('aria-label', f ? 'Filtros, ' + f + ' ativo' + (f > 1 ? 's' : '') : 'Filtros');
    $('vazio').hidden = visiveis.length > 0;
    document.querySelectorAll('#legenda button').forEach(function (b) {
      b.setAttribute('aria-pressed', estado.tipos.has(b.dataset.tipo) ? 'true' : 'false');
    });
    document.querySelectorAll('#filtro-tipos input').forEach(function (i) { i.checked = estado.tipos.has(i.value); });
    document.querySelectorAll('input[name="testamento"]').forEach(function (i) { i.checked = estado.testamentos.has(i.value); });
    $('filtro-tema').value = estado.tema;
  }

  function anunciar(txt) {
    var a = $('anuncio');
    a.textContent = '';
    setTimeout(function () { a.textContent = txt; }, 30);
  }

  // ---------------------------------------------------------------------------
  // 7. Interação no canvas: mouse, toque, pinça e roda
  // ---------------------------------------------------------------------------
  var ponteiros = new Map();
  var gesto = null;
  var arrasteNo = null;

  function pontoLocal(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function acharNo(sx, sy, tipoPonteiro) {
    var wx = (sx - cam.x) / cam.k, wy = (sy - cam.y) / cam.k;
    var folga = (tipoPonteiro === 'touch' ? 16 : 6) / cam.k;
    var melhor = null, melhorD = Infinity;
    for (var i = visiveis.length - 1; i >= 0; i--) {
      var n = visiveis[i];
      var d = Math.hypot(n.x - wx, n.y - wy);
      if (d <= n.r + folga && d < melhorD) { melhor = n; melhorD = d; }
    }
    return melhor;
  }

  function esconderDica() {
    var d = $('dica');
    if (!d.hidden) {
      d.hidden = true;
      pedirDesenho();
      try { localStorage.setItem('perdao-dica', '1'); } catch (e) { /* sem armazenamento */ }
    }
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button > 0) return;
    var p = pontoLocal(e);
    try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ignora */ }
    ponteiros.set(e.pointerId, p);
    if (ponteiros.size === 2) {
      if (arrasteNo) { arrasteNo.fx = arrasteNo.fy = null; arrasteNo = null; sim.alphaTarget(0); }
      var pts = Array.from(ponteiros.values());
      gesto = {
        tipo: 'pinca', moveu: true,
        d0: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
        m0: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 },
        k0: cam.k, x0: cam.x, y0: cam.y
      };
      return;
    }
    if (ponteiros.size > 2) return;
    var n = acharNo(p.x, p.y, e.pointerType);
    gesto = { tipo: n ? 'no' : 'pan', no: n, px: p.x, py: p.y, x0: cam.x, y0: cam.y, moveu: false, ponteiro: e.pointerType };
  });

  canvas.addEventListener('pointermove', function (e) {
    var p = pontoLocal(e);
    if (ponteiros.has(e.pointerId)) ponteiros.set(e.pointerId, p);
    if (!gesto) {
      if (e.pointerType === 'mouse') {
        var n = acharNo(p.x, p.y, 'mouse');
        if (n !== estado.hover) {
          estado.hover = n;
          canvas.classList.toggle('sobre-no', !!n);
          pedirDesenho();
        }
      }
      return;
    }
    if (gesto.tipo === 'pinca') {
      if (ponteiros.size < 2) return;
      var pts = Array.from(ponteiros.values());
      var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      var m = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      var k = limitarK(gesto.k0 * d / gesto.d0);
      var wx = (gesto.m0.x - gesto.x0) / gesto.k0, wy = (gesto.m0.y - gesto.y0) / gesto.k0;
      cam.k = k; cam.x = m.x - wx * k; cam.y = m.y - wy * k;
      estado.usuarioMexeu = true;
      esconderDica();
      pedirDesenho();
      return;
    }
    var dx = p.x - gesto.px, dy = p.y - gesto.py;
    if (!gesto.moveu) {
      if (Math.hypot(dx, dy) < (gesto.ponteiro === 'touch' ? 9 : 4)) return;
      gesto.moveu = true;
      canvas.classList.add('arrastando');
      esconderDica();
    }
    if (gesto.tipo === 'pan') {
      cam.x = gesto.x0 + dx; cam.y = gesto.y0 + dy;
      estado.usuarioMexeu = true;
      pedirDesenho();
    } else if (gesto.no) {
      var no = gesto.no;
      if (!arrasteNo) { arrasteNo = no; sim.alphaTarget(0.25); aquecer(Math.max(sim.alpha(), 0.25)); }
      no.fx = (p.x - cam.x) / cam.k; no.fy = (p.y - cam.y) / cam.k;
      estado.usuarioMexeu = true;
      if (mmReduz.matches) { no.x = no.fx; no.y = no.fy; pedirDesenho(); }
    }
  });

  function fimPonteiro(e, cancelado) {
    ponteiros.delete(e.pointerId);
    if (!gesto) return;
    if (gesto.tipo === 'pinca') {
      if (ponteiros.size === 1) {
        var resto = Array.from(ponteiros.values())[0];
        gesto = { tipo: 'pan', px: resto.x, py: resto.y, x0: cam.x, y0: cam.y, moveu: true, ponteiro: 'touch' };
      } else if (ponteiros.size === 0) gesto = null;
      return;
    }
    if (ponteiros.size > 0) return;
    var g = gesto;
    gesto = null;
    canvas.classList.remove('arrastando');
    if (arrasteNo) {
      arrasteNo.fx = arrasteNo.fy = null;
      arrasteNo = null;
      sim.alphaTarget(0);
      if (!simRodando && !mmReduz.matches) aquecer(sim.alpha());
    }
    if (!g.moveu && !cancelado) tocar(g.no, g.ponteiro);
  }
  canvas.addEventListener('pointerup', function (e) { fimPonteiro(e, false); });
  canvas.addEventListener('pointercancel', function (e) { fimPonteiro(e, true); });
  canvas.addEventListener('pointerleave', function (e) {
    if (e.pointerType === 'mouse' && !gesto && estado.hover) {
      estado.hover = null;
      canvas.classList.remove('sobre-no');
      pedirDesenho();
    }
  });

  function tocar(n, ponteiro) {
    esconderDica();
    if (ponteiro === 'touch') {
      if (!n) {
        if (estado.toque) { estado.toque = null; pedirDesenho(); }
        return;
      }
      if (estado.toque === n || estado.selecionado === n) {
        estado.toque = null;
        irPara(n, { centralizar: false });
      } else {
        estado.toque = n;
        anunciar(n.titulo + ' destacado. Toque de novo para abrir.');
        pedirDesenho();
      }
      return;
    }
    if (n) irPara(n, { centralizar: false });
  }

  // Qualquer gesto no grafo devolve a câmera ao usuário (para de acompanhar o nó aberto).
  canvas.addEventListener('pointerdown', assumirCamera);
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    assumirCamera();
    var p = pontoLocal(e);
    var escala = e.deltaMode === 1 ? 0.05 : e.deltaMode === 2 ? 1 : 0.0016;
    var fator = Math.exp(-e.deltaY * escala * (e.ctrlKey ? 3 : 1));
    zoomEm(p.x, p.y, cam.k * fator);
    estado.usuarioMexeu = true;
    esconderDica();
  }, { passive: false });

  // Botões de zoom (caminho sem gesto).
  function zoomCentro(f) {
    assumirCamera();
    var a = areaUtil();
    estado.usuarioMexeu = true;
    var cx = (a.x0 + a.x1) / 2, cy = (a.y0 + a.y1) / 2;
    var k = limitarK(cam.k * f);
    var wx = (cx - cam.x) / cam.k, wy = (cy - cam.y) / cam.k;
    moverCamera({ k: k, x: cx - wx * k, y: cy - wy * k }, true);
  }
  $('bt-aproximar').addEventListener('click', function () { zoomCentro(1.5); });
  $('bt-afastar').addEventListener('click', function () { zoomCentro(1 / 1.5); });
  $('bt-ajustar').addEventListener('click', function () { assumirCamera(); estado.usuarioMexeu = false; ajustarTela(true); });

  // ---------------------------------------------------------------------------
  // 8. Painel do nó
  // ---------------------------------------------------------------------------
  var painel = $('painel');
  var gatilhoPainel = null;

  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'texto') e.textContent = attrs[k];
      else if (k === 'classe') e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    (filhos || []).forEach(function (f) { if (f) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  function ponto(tipo) {
    var s = el('span', { classe: 'ponto', 'aria-hidden': 'true' });
    s.style.setProperty('--cor', 'var(' + TIPOS[tipo].cor + ')');
    return s;
  }
  function svgForma(tipo, tam) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    tam = tam || 14;
    s.setAttribute('width', tam); s.setAttribute('height', tam);
    s.setAttribute('viewBox', '-8 -8 16 16');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', 'forma');
    var cor = 'var(' + TIPOS[tipo].cor + ')';
    var f = TIPOS[tipo].forma;
    var add = function (nome, at) {
      var x = document.createElementNS(ns, nome);
      Object.keys(at).forEach(function (k) { x.setAttribute(k, at[k]); });
      x.style.fill = at.fill === 'none' ? 'none' : cor;
      if (at.stroke) x.style.stroke = cor;
      s.appendChild(x);
    };
    if (f === 'quadrado') add('rect', { x: -5, y: -5, width: 10, height: 10 });
    else if (f === 'losango') add('path', { d: 'M0 -6.5 L6.5 0 L0 6.5 L-6.5 0 Z' });
    else if (f === 'vazado') add('circle', { r: 4.6, fill: 'none', stroke: '1', 'stroke-width': 2.6 });
    else if (f === 'anel') { add('circle', { r: 3.6 }); add('circle', { r: 6.4, fill: 'none', stroke: '1', 'stroke-width': 1.4 }); }
    else add('circle', { r: 4.6 });
    return s;
  }

  function trecho(n, max) {
    max = max || 110;
    var t = n.tipo === 'versiculo' ? n.texto : n.tipo === 'historia' ? n.ref + ' · ' + n.resumo : (n.resumo || '');
    if (n.tipo === 'livro') {
      var nv = n.entrada.filter(function (l) { return l.source.tipo === 'versiculo'; }).length;
      t = NOME_TESTAMENTO[n.testamento] + ' · ' + nv + (nv === 1 ? ' versículo' : ' versículos');
    }
    t = t.replace(/\s+/g, ' ').trim();
    return t.length > max ? t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : t;
  }

  function itemLigacao(outro, nota) {
    var a = el('a', { href: '#' + outro.id, 'data-id': outro.id }, [
      ponto(outro.tipo),
      el('span', { classe: 'l-nome', texto: outro.tipo === 'versiculo' ? outro.rotulo : outro.titulo }),
      el('span', { classe: 'l-trecho', texto: nota || trecho(outro) })
    ]);
    return el('li', null, [a]);
  }

  function secaoLigacoes(titulo, explicacao, grupos) {
    var total = grupos.reduce(function (s, g) { return s + g.itens.length; }, 0);
    var sec = el('section', { classe: 'secao-ligacoes', 'aria-label': titulo + ', ' + total });
    sec.appendChild(el('h3', null, [titulo, el('span', { classe: 'num', texto: String(total) })]));
    sec.appendChild(el('p', { classe: 'explica', texto: explicacao }));
    if (!total) {
      sec.appendChild(el('p', { classe: 'sem-ligacao', texto: 'Nenhum.' }));
      return sec;
    }
    grupos.forEach(function (g) {
      if (!g.itens.length) return;
      var ul = el('ul', { classe: 'lista-lig' });
      g.itens.forEach(function (it) { ul.appendChild(itemLigacao(it.no, it.nota)); });
      sec.appendChild(el('div', { classe: 'grupo-lig' }, [el('h4', { texto: g.nome }), ul]));
    });
    return sec;
  }

  function ordenar(a, b) { return a.no.ordem - b.no.ordem; }

  function gruposDoNo(n) {
    var links = [], backs = [];
    GRUPOS_LINK.forEach(function (g) {
      var itens = [];
      n.saida.forEach(function (l) { if (l.tipo === g[0]) itens.push({ no: l.target, nota: l.tipo === 'citacao' || l.tipo === 'conclusao' ? l.nota : '' }); });
      if (SIMETRICOS[g[0]]) n.entrada.forEach(function (l) { if (l.tipo === g[0]) itens.push({ no: l.source }); });
      if (g[0] === 'episodio' || g[0] === 'paralelo') {
        // Agrupa por nome do episódio ou do paralelo.
        var porNome = {};
        n.saida.concat(n.entrada).forEach(function (l) {
          if (l.tipo !== g[0]) return;
          var outro = l.source === n ? l.target : l.source;
          (porNome[l.nota] = porNome[l.nota] || []).push({ no: outro });
        });
        Object.keys(porNome).forEach(function (nome) {
          var vistos = {};
          links.push({ nome: g[1] + ': ' + nome, itens: porNome[nome].filter(function (i) { if (vistos[i.no.id]) return false; vistos[i.no.id] = 1; return true; }).sort(ordenar) });
        });
        return;
      }
      links.push({ nome: g[1], itens: itens.sort(ordenar) });
    });
    GRUPOS_BACK.forEach(function (g) {
      var itens = [];
      n.entrada.forEach(function (l) { if (l.tipo === g[0]) itens.push({ no: l.source, nota: l.tipo === 'citacao' || l.tipo === 'conclusao' ? l.nota : '' }); });
      backs.push({ nome: g[1], itens: itens.sort(ordenar) });
    });
    return { links: links, backs: backs };
  }

  function textoComDestaque(texto) {
    var frag = document.createDocumentFragment();
    var re = new RegExp(REGEX_TERMOS, 'giu');
    var ultimo = 0, m;
    while ((m = re.exec(texto))) {
      if (m.index > ultimo) frag.appendChild(document.createTextNode(texto.slice(ultimo, m.index)));
      frag.appendChild(el('mark', { texto: m[0] }));
      ultimo = m.index + m[0].length;
    }
    if (ultimo < texto.length) frag.appendChild(document.createTextNode(texto.slice(ultimo)));
    return frag;
  }

  function preencherPainel(n) {
    var tipo = $('painel-tipo');
    tipo.textContent = '';
    tipo.appendChild(svgForma(n.tipo, 14));
    tipo.appendChild(document.createTextNode(TIPOS[n.tipo].nome + (n.testamento ? ' · ' + NOME_TESTAMENTO[n.testamento] : '')));
    $('painel-titulo').textContent = n.titulo;
    var c = $('painel-conteudo');
    c.textContent = '';
    if (n.tipo === 'versiculo') {
      var q = el('blockquote', { classe: 'texto-biblico' });
      q.appendChild(textoComDestaque(n.texto));
      q.appendChild(document.createTextNode(' '));
      q.appendChild(el('span', { classe: 'sigla', texto: '(NVI)' }));
      c.appendChild(q);
    } else if (n.tipo === 'historia') {
      c.appendChild(el('p', { classe: 'ref', texto: n.refLonga + ' · a palavra perdão não aparece neste trecho' }));
      c.appendChild(el('p', { classe: 'resumo', texto: n.resumo }));
      c.appendChild(el('div', { classe: 'motivo' }, [el('strong', { texto: 'Por que está aqui' }), n.motivo]));
    } else if (n.tipo === 'livro') {
      c.appendChild(el('p', { classe: 'ref', texto: trecho(n) + ' neste grafo' }));
    } else {
      c.appendChild(el('p', { classe: 'resumo', texto: n.resumo }));
    }

    var acoes = el('div', { classe: 'acoes-no' });
    var ehCentroLocal = estado.local && estado.local.centro === n.id;
    var btLocal = el('button', { type: 'button', classe: 'botao botao-principal' }, [ehCentroLocal ? 'Ver o grafo todo' : 'Ver grafo local']);
    btLocal.addEventListener('click', function () {
      if (estado.local && estado.local.centro === n.id) sairLocal();
      else entrarLocal(n, estado.local ? estado.local.prof : 1);
    });
    var btMostrar = el('button', { type: 'button', classe: 'botao' }, ['Mostrar no grafo']);
    btMostrar.addEventListener('click', function () {
      assumirCamera();
      if (mmCelular.matches) painel.classList.remove('expandido');
      centralizar(n, 1.7, true);
    });
    acoes.appendChild(btLocal);
    acoes.appendChild(btMostrar);
    c.appendChild(acoes);

    var g = gruposDoNo(n);
    c.appendChild(secaoLigacoes('Links', 'Ligações que saem deste ponto. Paralelos e episódios valem para os dois lados.', g.links));
    c.appendChild(secaoLigacoes('Backlinks', 'Pontos que ligam a este.', g.backs));
    c.appendChild(el('p', { classe: 'aviso-painel', texto: $('aviso-nvi').textContent }));
    $('painel-corpo').scrollTop = 0;
  }

  function abrirPainel(n, focar) {
    var estavaFechado = painel.hidden;
    if (estavaFechado) {
      var ativo = document.activeElement;
      gatilhoPainel = ativo && ativo !== document.body && !painel.contains(ativo) ? ativo : null;
    }
    preencherPainel(n);
    painel.hidden = false;
    palco.classList.add('com-painel');
    painel.style.transform = '';
    if (focar) $('painel-titulo').focus({ preventScroll: true });
  }

  function fecharPainel(restaurarFoco) {
    estado.seguir = null;
    if (painel.hidden) return;
    painel.hidden = true;
    palco.classList.remove('com-painel');
    painel.classList.remove('expandido');
    $('bt-alca').setAttribute('aria-expanded', 'false');
    estado.selecionado = null;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    pedirDesenho();
    if (restaurarFoco !== false && gatilhoPainel && document.contains(gatilhoPainel)) gatilhoPainel.focus();
    gatilhoPainel = null;
  }

  // Selecionar um nó: atualiza o endereço (#id) e abre o painel.
  function irPara(n, opcoes) {
    opcoes = opcoes || {};
    if ('#' + n.id !== location.hash) {
      pendenteOpcoes = opcoes;
      location.hash = n.id; // dispara hashchange → selecionar
    } else {
      selecionar(n, opcoes);
    }
  }
  var pendenteOpcoes = null;

  function selecionar(n, opcoes) {
    opcoes = opcoes || {};
    if (!visivel.has(n.id)) {
      // Mostra o nó mesmo que um filtro o esconda: limpa os filtros que o escondem.
      if (estado.local) estado.local = null;
      estado.tipos = new Set(ORDEM_TIPOS);
      estado.testamentos = new Set(['AT', 'NT']);
      estado.tema = '';
      $('faixa-local').hidden = true;
      recalcular({ ajustar: false, alfa: 0.3 });
    }
    estado.selecionado = n;
    estado.toque = null;
    estado.cameraDoUsuario = false;
    if (mmCelular.matches) { fecharGaveta('filtros', false); fecharGaveta('lista', false); }
    abrirPainel(n, opcoes.focar !== false);
    requestAnimationFrame(function () {
      // Se o usuário mexeu na câmera entre a seleção e este quadro, a câmera fica com ele.
      if (estado.cameraDoUsuario || estado.selecionado !== n) return;
      if (mmCelular.matches) {
        // Celular: a folha cobre o pé do grafo. Enquadra o ponto e os vizinhos diretos
        // na área acima dela, por qualquer caminho de abertura (#, busca, lista ou toque).
        // Enquanto o layout assenta, a câmera continua acompanhando (laco), até o usuário mexer.
        estado.usuarioMexeu = true;
        estado.seguir = n;
        moverCamera(alvoSelecao(n), true);
        return;
      }
      if (opcoes.centralizar !== false) {
        estado.usuarioMexeu = true;
        centralizar(n, n.tipo === 'versiculo' ? 1.8 : 1.1, true);
        return;
      }
      // Clique no grafo: só move a câmera se o nó ficou atrás do painel.
      var a = areaUtil(), sx = n.x * cam.k + cam.x, sy = n.y * cam.k + cam.y;
      if (sx < a.x0 + 24 || sx > a.x1 - 24 || sy < a.y0 + 24 || sy > a.y1 - 24) {
        estado.usuarioMexeu = true;
        centralizar(n, 0, true);
      }
    });
    pedirDesenho();
  }

  // Um # malformado (ex.: "#%" ou "#%E0%A4%A") faz decodeURIComponent lançar URIError.
  // Ele é ignorado, na carga e na troca de #, para a página terminar de iniciar.
  function idDoHash() {
    try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return null; }
  }

  function aoMudarHash() {
    var id = idDoHash();
    var opcoes = pendenteOpcoes || {};
    pendenteOpcoes = null;
    if (id === null) return;
    if (!id) { fecharPainel(false); return; }
    if (id === 'lista') { abrirGaveta('lista'); return; }
    var n = porId[id];
    if (n) selecionar(n, opcoes);
  }
  window.addEventListener('hashchange', aoMudarHash);

  $('bt-fechar').addEventListener('click', function () { fecharPainel(); });

  // Folha de baixo no celular: arrastar a alça sobe, desce ou fecha.
  (function folha() {
    var alca = $('painel-alca');
    var bt = $('bt-alca');
    var ini = null;
    alca.addEventListener('pointerdown', function (e) {
      if (!mmCelular.matches) return;
      ini = { y: e.clientY, t: performance.now(), moveu: false, id: e.pointerId };
      try { alca.setPointerCapture(e.pointerId); } catch (er) { /* ignora */ }
      painel.classList.remove('solto');
    });
    alca.addEventListener('pointermove', function (e) {
      if (!ini || e.pointerId !== ini.id) return;
      var dy = e.clientY - ini.y;
      if (!ini.moveu && Math.abs(dy) < 8) return;
      ini.moveu = true;
      painel.style.transform = 'translateY(' + Math.max(dy, -40) + 'px)';
      pedirDesenho();
    });
    function soltar(e) {
      if (!ini || e.pointerId !== ini.id) return;
      var dy = e.clientY - ini.y;
      var vel = dy / Math.max(1, performance.now() - ini.t);
      var moveu = ini.moveu;
      ini = null;
      painel.classList.add('solto');
      painel.style.transform = '';
      if (!moveu) return; // o clique no botão trata
      if (dy > 90 || vel > 0.6) {
        if (painel.classList.contains('expandido')) { painel.classList.remove('expandido'); bt.setAttribute('aria-expanded', 'false'); }
        else fecharPainel();
      } else if (dy < -40) {
        painel.classList.add('expandido');
        bt.setAttribute('aria-expanded', 'true');
      }
      bt.dataset.ignorarClique = '1';
      setTimeout(function () { delete bt.dataset.ignorarClique; }, 50);
      pedirDesenho();
    }
    alca.addEventListener('pointerup', soltar);
    alca.addEventListener('pointercancel', soltar);
    bt.addEventListener('click', function () {
      if (bt.dataset.ignorarClique) return;
      var exp = !painel.classList.contains('expandido');
      painel.classList.toggle('expandido', exp);
      bt.setAttribute('aria-expanded', exp ? 'true' : 'false');
      bt.setAttribute('aria-label', exp ? 'Reduzir o painel' : 'Expandir o painel');
      pedirDesenho();
    });
    // Ao fim da volta da folha (transição) ou da entrada (animação), os rótulos são refeitos.
    painel.addEventListener('transitionend', pedirDesenho);
    painel.addEventListener('animationend', pedirDesenho);
  })();

  // ---------------------------------------------------------------------------
  // 9. Grafo local
  // ---------------------------------------------------------------------------
  function entrarLocal(n, prof) {
    estado.local = { centro: n.id, prof: prof || 1 };
    $('local-nome').textContent = n.tipo === 'versiculo' ? n.rotulo : n.titulo;
    $('faixa-local').hidden = false;
    document.querySelectorAll('.botao-seg').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.prof) === estado.local.prof));
    });
    recalcular({ alfa: 0.8 });
    if (estado.selecionado) preencherPainel(estado.selecionado);
    anunciar('Grafo local de ' + n.titulo + ', profundidade ' + estado.local.prof + ': ' + visiveis.length + ' pontos.');
  }
  function sairLocal() {
    if (!estado.local) return;
    estado.local = null;
    $('faixa-local').hidden = true;
    recalcular({ alfa: 0.5 });
    if (estado.selecionado) preencherPainel(estado.selecionado);
    anunciar('Grafo todo: ' + visiveis.length + ' pontos.');
  }
  document.querySelectorAll('.botao-seg').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!estado.local) return;
      entrarLocal(porId[estado.local.centro], Number(b.dataset.prof));
    });
  });
  $('bt-sair-local').addEventListener('click', sairLocal);

  // ---------------------------------------------------------------------------
  // 10. Filtros e legenda
  // ---------------------------------------------------------------------------
  (function montarFiltros() {
    var caixa = $('filtro-tipos');
    var leg = $('legenda');
    ORDEM_TIPOS.forEach(function (t) {
      var input = el('input', { type: 'checkbox', name: 'tipo', value: t });
      input.checked = true;
      var rot = el('label', { classe: 'opcao' }, [input, svgForma(t, 16), TIPOS[t].plural + ' (' + contagemTipo[t] + ')']);
      caixa.appendChild(rot);
      input.addEventListener('change', function () { alternarTipo(t, input.checked); });

      var b = el('button', { type: 'button', 'data-tipo': t, 'aria-pressed': 'true' }, [
        svgForma(t, 14),
        el('span', { classe: 'leg-nome', texto: TIPOS[t].nome }),
        el('span', { classe: 'leg-num', texto: String(contagemTipo[t]) })
      ]);
      b.addEventListener('click', function () { alternarTipo(t, !estado.tipos.has(t)); });
      leg.appendChild(el('li', null, [b]));
    });
    var sel = $('filtro-tema');
    C.temas.forEach(function (t) {
      var qtd = porId[t.id].entrada.length;
      sel.appendChild(el('option', { value: t.id, texto: t.nome + ' (' + qtd + ')' }));
    });
    sel.addEventListener('change', function () { estado.tema = sel.value; mudouFiltro(); });
    document.querySelectorAll('input[name="testamento"]').forEach(function (i) {
      i.addEventListener('change', function () {
        if (i.checked) estado.testamentos.add(i.value); else estado.testamentos.delete(i.value);
        mudouFiltro();
      });
    });
    $('bt-limpar').addEventListener('click', limparFiltros);
    $('bt-limpar-vazio').addEventListener('click', limparFiltros);
  })();

  function alternarTipo(t, ligado) {
    if (ligado) estado.tipos.add(t); else estado.tipos.delete(t);
    mudouFiltro();
  }
  function mudouFiltro() {
    recalcular();
    anunciar($('contagem').textContent);
  }
  function limparFiltros() {
    estado.tipos = new Set(ORDEM_TIPOS);
    estado.testamentos = new Set(['AT', 'NT']);
    estado.tema = '';
    mudouFiltro();
  }

  // ---------------------------------------------------------------------------
  // 11. Gavetas (filtros e lista)
  // ---------------------------------------------------------------------------
  var botaoGaveta = { filtros: 'bt-filtros', lista: 'bt-lista' };
  function abrirGaveta(nome) {
    Object.keys(botaoGaveta).forEach(function (o) { if (o !== nome) fecharGaveta(o, false); });
    if (mmCelular.matches && !painel.hidden) fecharPainel(false);
    var g = $(nome);
    g.hidden = false;
    pedirDesenho();
    $(botaoGaveta[nome]).setAttribute('aria-expanded', 'true');
    var alvo = nome === 'lista' ? $('titulo-lista') : g.querySelector('input, select');
    if (nome === 'lista') { $('titulo-lista').setAttribute('tabindex', '-1'); }
    if (alvo) alvo.focus({ preventScroll: true });
  }
  function fecharGaveta(nome, restaurar) {
    var g = $(nome);
    if (g.hidden) return;
    g.hidden = true;
    pedirDesenho();
    var b = $(botaoGaveta[nome]);
    b.setAttribute('aria-expanded', 'false');
    if (restaurar !== false) b.focus();
  }
  Object.keys(botaoGaveta).forEach(function (nome) {
    $(botaoGaveta[nome]).addEventListener('click', function () {
      if ($(nome).hidden) abrirGaveta(nome); else fecharGaveta(nome);
    });
  });
  document.querySelectorAll('[data-fechar]').forEach(function (b) {
    b.addEventListener('click', function () { fecharGaveta(b.dataset.fechar); });
  });
  document.querySelector('.pular').addEventListener('click', function (e) {
    e.preventDefault();
    abrirGaveta('lista');
  });

  (function montarLista() {
    var caixa = $('lista-conteudo');
    ORDEM_TIPOS.forEach(function (t) {
      var doTipo = nos.filter(function (n) { return n.tipo === t; }).sort(function (a, b) { return a.ordem - b.ordem; });
      var sec = el('section', { classe: 'lista-tipo', 'aria-labelledby': 'lista-h-' + t });
      sec.appendChild(el('h3', { id: 'lista-h-' + t }, [svgForma(t, 14), TIPOS[t].plural, el('span', { classe: 'num', texto: String(doTipo.length) })]));
      var ul = el('ul');
      doTipo.forEach(function (n) {
        var a = el('a', { href: '#' + n.id }, [
          el('span', { classe: 'l-nome', texto: n.titulo }),
          el('span', { classe: 'l-trecho', texto: trecho(n, 90) })
        ]);
        ul.appendChild(el('li', { 'data-tipo': t, 'data-id': n.id }, [a]));
      });
      sec.appendChild(ul);
      caixa.appendChild(sec);
    });
  })();

  // ---------------------------------------------------------------------------
  // 12. Busca (combobox)
  // ---------------------------------------------------------------------------
  var busca = $('busca');
  var resultados = $('resultados');
  var achados = [];
  var ativo = -1;

  var mapaLivros = Object.create(null);
  LIVROS.forEach(function (l, i) {
    [l[0], normalizar(l[1]), normalizar(l[2]).replace(/\s+/g, '')].forEach(function (c) {
      if (!(c in mapaLivros)) mapaLivros[c] = i;
    });
  });
  var iJoao = LIVROS.findIndex(function (l) { return l[0] === 'jo'; });
  var iJo = LIVROS.findIndex(function (l) { return l[0] === 'job'; });
  mapaLivros.jo = iJoao;

  function acharLivro(token) {
    var cru = token.toLowerCase().replace(/\s+/g, '');
    if (cru === 'jó' || cru === 'job') return iJo;
    var n = normalizar(cru);
    if (n in mapaLivros) return mapaLivros[n];
    if (n.length >= 3) {
      for (var i = 0; i < LIVROS.length; i++) {
        if (normalizar(LIVROS[i][2]).replace(/\s+/g, '').indexOf(n) === 0) return i;
      }
    }
    return -1;
  }

  // Livro sem capítulo ("1 jo", "2 sm", "lucas", "jó"): só o nome exato, por extenso ou abreviado,
  // sem completar prefixo, para "jos" ou "ma" continuarem na busca por palavra.
  function livroExato(token) {
    var cru = token.toLowerCase().replace(/\s+/g, '');
    if (cru === 'jó' || cru === 'job') return iJo;
    var n = normalizar(cru);
    return n in mapaLivros ? mapaLivros[n] : -1;
  }

  function buscar(q) {
    q = q.trim();
    if (!q) return { itens: [], nota: '' };
    var m = q.match(/^([1-3]?\s*[a-zA-ZÀ-ÿ]+)\.?\s*(\d+)?(?:\s*[:.,\s]\s*(\d+))?\s*$/);
    if (m && !m[2]) {
      var lv = livroExato(m[1]);
      if (lv >= 0) {
        // O livro e as passagens dele vêm primeiro. Um ponto com o mesmo nome (ex.: a pessoa
        // Oseias) entra logo depois.
        var doLivro = nos.filter(function (n) { return n.l === lv; }).sort(function (a, b) { return a.ordem - b.ordem; });
        var mesmoNome = nos.filter(function (n) { return n.l !== lv && normalizar(n.rotulo) === normalizar(q); });
        var lista = doLivro.concat(mesmoNome);
        // Número na frente ("1 jo", "2 sm") ou nome por extenso ("lucas", "jó"): é uma referência
        // clara, então vem só o livro. Abreviação solta ("na", "os", "mt") também pode ser palavra:
        // depois do livro vêm os resultados por palavra, sem repetir.
        var cru = m[1].toLowerCase().replace(/\s+/g, '');
        var explicita = /^[1-3]/.test(cru) || cru === 'jó' || cru === 'job' ||
          normalizar(cru) === normalizar(LIVROS[lv][2]).replace(/\s+/g, '');
        if (explicita) {
          return { itens: lista.slice(0, 30), nota: lista.length ? '' : LIVROS[lv][2] + ' não tem passagens sobre perdão neste grafo.' };
        }
        // Na abreviação, o "mesmo nome" fica com a busca por palavra (ex.: "jo" também acha Jó).
        var ja = new Set(doLivro.map(function (n) { return n.id; }));
        var juntos = doLivro.concat(buscarPalavra(q).filter(function (n) { return !ja.has(n.id); }));
        return { itens: juntos.slice(0, 30), nota: juntos.length > 30 ? 'Mostrando 30 de ' + juntos.length + '. Refine a busca.' : '' };
      }
    }
    if (m && m[2]) {
      var l = acharLivro(m[1]);
      if (l >= 0) {
        var cap = Number(m[2]), ver = m[3] ? Number(m[3]) : 0;
        var itens = nos.filter(function (n) {
          if (n.l !== l || !PRIMARIOS[n.tipo] || n.c !== cap) return false;
          if (!ver) return true;
          return n.tipo === 'versiculo' ? n.v === ver : ver >= n.de && ver <= n.ate;
        }).sort(function (a, b) { return a.ordem - b.ordem; });
        var nota = '';
        if (!itens.length) {
          var doCap = nos.filter(function (n) { return n.l === l && n.c === cap && PRIMARIOS[n.tipo]; });
          nota = LIVROS[l][1] + ' ' + cap + (ver ? ':' + ver : '') + ' não fala de perdão.' + (doCap.length ? '' : ' Veja os outros pontos de ' + LIVROS[l][2] + '.');
          itens = doCap.length ? doCap : nos.filter(function (n) { return n.l === l; });
          itens.sort(function (a, b) { return a.ordem - b.ordem; });
        }
        return { itens: itens.slice(0, 30), nota: nota };
      }
    }
    var res = buscarPalavra(q);
    return { itens: res.slice(0, 30), nota: res.length > 30 ? 'Mostrando 30 de ' + res.length + '. Refine a busca.' : '' };
  }

  // Busca por palavra: todos os pontos que têm todos os termos, os de rótulo mais parecido primeiro.
  function buscarPalavra(q) {
    var termos = normalizar(q).split(/\s+/).filter(Boolean);
    var res = [];
    nos.forEach(function (n) {
      if (!termos.every(function (t) { return n.busca.indexOf(t) >= 0; })) return;
      var rot = normalizar(n.rotulo + ' ' + n.titulo);
      var peso = rot.indexOf(termos[0]) === 0 ? 0 : termos.every(function (t) { return rot.indexOf(t) >= 0; }) ? 1 : 2;
      if (!PRIMARIOS[n.tipo] && peso > 0) peso -= 0.5;
      res.push({ n: n, peso: peso });
    });
    res.sort(function (a, b) { return a.peso - b.peso || a.n.ordem - b.n.ordem; });
    return res.map(function (r) { return r.n; });
  }

  function mostrarResultados() {
    var r = buscar(busca.value);
    achados = r.itens;
    ativo = achados.length ? 0 : -1;
    resultados.textContent = '';
    if (!busca.value.trim()) { fecharResultados(); return; }
    if (r.nota) resultados.appendChild(el('li', { classe: 'r-vazio', role: 'presentation', texto: r.nota }));
    if (!achados.length && !r.nota) {
      resultados.appendChild(el('li', { classe: 'r-vazio', role: 'presentation', texto: 'Nada encontrado para “' + busca.value.trim() + '”. Tente uma referência, como Mt 6:14, ou outra palavra.' }));
    }
    achados.forEach(function (n, i) {
      var li = el('li', { id: 'res-' + i, role: 'option', 'aria-selected': i === ativo ? 'true' : 'false', 'data-i': String(i) }, [
        ponto(n.tipo),
        el('span', { classe: 'r-titulo', texto: n.titulo + (n.tipo !== 'versiculo' ? ' · ' + TIPOS[n.tipo].nome : '') }),
        el('span', { classe: 'r-trecho', texto: trecho(n, 120) })
      ]);
      li.addEventListener('mousedown', function (e) { e.preventDefault(); });
      li.addEventListener('click', function () { escolher(i); });
      resultados.appendChild(li);
    });
    resultados.hidden = false;
    pedirDesenho();
    busca.setAttribute('aria-expanded', 'true');
    busca.setAttribute('aria-activedescendant', ativo >= 0 ? 'res-' + ativo : '');
    anunciar(achados.length ? achados.length + (achados.length === 1 ? ' resultado.' : ' resultados.') : 'Nenhum resultado.');
  }
  function fecharResultados() {
    resultados.hidden = true;
    pedirDesenho();
    busca.setAttribute('aria-expanded', 'false');
    busca.removeAttribute('aria-activedescendant');
  }
  function marcarAtivo(i) {
    if (!achados.length) return;
    ativo = (i + achados.length) % achados.length;
    resultados.querySelectorAll('[role="option"]').forEach(function (li) {
      li.setAttribute('aria-selected', String(Number(li.dataset.i) === ativo));
    });
    busca.setAttribute('aria-activedescendant', 'res-' + ativo);
    var li = $('res-' + ativo);
    if (li) {
      var topo = li.offsetTop, base = topo + li.offsetHeight;
      if (topo < resultados.scrollTop) resultados.scrollTop = topo;
      else if (base > resultados.scrollTop + resultados.clientHeight) resultados.scrollTop = base - resultados.clientHeight;
    }
  }
  function escolher(i) {
    var n = achados[i];
    if (!n) return;
    fecharResultados();
    irPara(n, { centralizar: true, focar: true });
  }
  var timerBlur = null;
  function cancelarBlur() { if (timerBlur) { clearTimeout(timerBlur); timerBlur = null; } }
  busca.addEventListener('input', function () { cancelarBlur(); mostrarResultados(); });
  busca.addEventListener('focus', function () { cancelarBlur(); if (busca.value.trim()) mostrarResultados(); });
  busca.addEventListener('blur', function () { cancelarBlur(); timerBlur = setTimeout(fecharResultados, 150); });
  busca.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (resultados.hidden) mostrarResultados(); else marcarAtivo(ativo + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); marcarAtivo(ativo - 1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (resultados.hidden) mostrarResultados();
      if (achados.length) escolher(ativo >= 0 ? ativo : 0);
    }
    else if (e.key === 'Escape') {
      e.stopPropagation();
      if (!resultados.hidden) fecharResultados(); else busca.value = '';
    }
  });

  // ---------------------------------------------------------------------------
  // 13. Tema claro e escuro
  // ---------------------------------------------------------------------------
  function aplicarTema(t, salvar) {
    var raiz = document.documentElement;
    raiz.classList.add('trocando-tema');
    raiz.setAttribute('data-tema', t);
    void raiz.offsetHeight; // aplica o tema antes de religar as transições
    requestAnimationFrame(function () { raiz.classList.remove('trocando-tema'); });
    $('bt-tema').setAttribute('aria-pressed', t === 'claro' ? 'true' : 'false');
    var meta = document.querySelector('meta[name="theme-color"]');
    lerCores();
    if (meta) meta.setAttribute('content', cores.fundo);
    if (salvar) { try { localStorage.setItem('perdao-tema', t); } catch (e) { /* sem armazenamento */ } }
    pedirDesenho();
  }
  $('bt-tema').addEventListener('click', function () {
    aplicarTema(document.documentElement.getAttribute('data-tema') === 'claro' ? 'escuro' : 'claro', true);
  });

  // ---------------------------------------------------------------------------
  // 14. Sobre, teclado e dica
  // ---------------------------------------------------------------------------
  var sobre = $('sobre');
  $('sobre-total').textContent = String(contagemTipo.versiculo);
  $('sobre-historias').textContent = String(contagemTipo.historia);
  $('bt-sobre').addEventListener('click', function () {
    if (typeof sobre.showModal === 'function') sobre.showModal(); else sobre.setAttribute('open', '');
  });
  $('bt-fechar-sobre').addEventListener('click', function () { sobre.close(); });
  sobre.addEventListener('click', function (e) { if (e.target === sobre) sobre.close(); });
  sobre.querySelectorAll('a[href^="#"]').forEach(function (a) { a.addEventListener('click', function () { sobre.close(); }); });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented) return;
    var alvo = e.target;
    var digitando = alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'SELECT' || alvo.tagName === 'TEXTAREA');
    if (e.key === 'Escape') {
      if (sobre.open) return;
      if (!$('filtros').hidden) { fecharGaveta('filtros'); return; }
      if (!$('lista').hidden) { fecharGaveta('lista'); return; }
      if (!painel.hidden) { fecharPainel(); return; }
      if (estado.toque) { estado.toque = null; pedirDesenho(); }
      return;
    }
    if (digitando || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); busca.focus(); return; }
    // Teclado no grafo (sem gesto): setas movem, + e - aproximam, 0 mostra tudo.
    // Só quando o foco não está numa lista, no painel ou num diálogo.
    var ativoEl = document.activeElement;
    var livre = !ativoEl || ativoEl === document.body || (ativoEl.closest && ativoEl.closest('.zoom, .legenda, .barra .acoes'));
    if (!livre || sobre.open) return;
    var passo = 80;
    var mov = { ArrowLeft: [passo, 0], ArrowRight: [-passo, 0], ArrowUp: [0, passo], ArrowDown: [0, -passo] }[e.key];
    if (mov) {
      e.preventDefault();
      assumirCamera();
      moverCamera({ k: cam.k, x: cam.x + mov[0], y: cam.y + mov[1] }, true);
    } else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomCentro(1.5); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomCentro(1 / 1.5); }
    else if (e.key === '0') { e.preventDefault(); assumirCamera(); estado.usuarioMexeu = false; ajustarTela(true); }
  });

  $('bt-dica').addEventListener('click', esconderDica);
  try { if (!localStorage.getItem('perdao-dica')) $('dica').hidden = false; } catch (e) { $('dica').hidden = false; }

  // ---------------------------------------------------------------------------
  // 15. Início
  // ---------------------------------------------------------------------------
  $('subtitulo').textContent = contagemTipo.versiculo + ' versículos da NVI e ' + contagemTipo.historia +
    ' histórias de perdão, ligados por livro, tema, pessoa e passagem.';
  aplicarTema(document.documentElement.getAttribute('data-tema') || 'escuro', false);
  if (aviso) aviso.remove();

  // Pré-assenta parte do layout antes do primeiro quadro.
  sim.alpha(1);
  for (var i = 0; i < 40; i++) sim.tick();
  redimensionar();
  ajustarTela(false);
  atualizarContagens();
  aquecer(sim.alpha());
  if (window.ResizeObserver) new ResizeObserver(function () { redimensionar(); }).observe(palco);
  else window.addEventListener('resize', redimensionar);
  // As larguras dos rótulos são medidas de novo quando a fonte termina de carregar.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { largurasRotulo.clear(); pedirDesenho(); });
  mmReduz.addEventListener && mmReduz.addEventListener('change', function () { aquecer(Math.max(sim.alpha(), 0.1)); });
  if (location.hash.length > 1) { pendenteOpcoes = { focar: false }; aoMudarHash(); }

  desenhar();
  document.body.setAttribute('data-pronto', '1');

  // Ganchos para os testes automáticos (não usados pela página).
  window.__perdao = {
    prontoEm: performance.now(),
    nos: function () { return nos.length; },
    ids: function () { return visiveis.map(function (n) { return n.id; }); },
    contarTipo: function (t) { return nos.filter(function (n) { return n.tipo === t; }).length; },
    visiveis: function () { return visiveis.length; },
    camera: function () { return { k: cam.k, x: cam.x, y: cam.y }; },
    selecionado: function () { return estado.selecionado ? estado.selecionado.id : null; },
    destacado: function () { var f = noFoco(); return f ? f.id : null; },
    naTela: function (id) { var n = porId[id]; return n ? { x: n.x * cam.k + cam.x, y: n.y * cam.k + cam.y, r: n.r * cam.k } : null; },
    simulando: function () { return simRodando; }
  };
})();
