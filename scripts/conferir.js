#!/usr/bin/env node
'use strict';
// Confere os dados do site contra a NVI completa.
//
// Uso:  node scripts/conferir.js <caminho da NVI completa (nvi.json)>
//
// Confere:
//  1. os versículos do site são exatamente os que a regex acha na fonte (nem mais, nem menos);
//  2. o texto de cada versículo é idêntico ao da fonte (comparação exata de strings);
//  3. a curadoria só cita nós que existem, e todo versículo tem pelo menos um tema;
//  4. nenhum termo buscado aparece nos trechos das histórias "sem a palavra";
//  5. o limite da Biblica: até 500 versículos, nenhum livro completo, e a fração do texto.
// Sai com código 1 se alguma conferência falhar.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { novaRegex, LIVROS, lerFonte, idVersiculo } = require('./termos');
const { extrair } = require('./extrair-versiculos');

const RAIZ = path.join(__dirname, '..');

function carregarDados() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const arq of ['dados/versiculos.js', 'dados/curadoria.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, arq), 'utf8'), ctx, { filename: arq });
  }
  return ctx.window.PERDAO;
}

// Texto visível do index.html (sem tags, scripts e estilos), para estimar a fração da NVI.
function textoDoIndex() {
  const arq = path.join(RAIZ, 'index.html');
  if (!fs.existsSync(arq)) return '';
  return fs.readFileSync(arq, 'utf8')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function main() {
  const fonte = process.argv[2];
  if (!fonte) {
    console.error('Uso: node scripts/conferir.js <caminho da NVI completa>');
    process.exit(2);
  }
  const { livros, sha256 } = lerFonte(fonte);
  const { achados } = extrair(fonte);
  const P = carregarDados();
  const V = P.versiculos;
  const C = P.curadoria;
  const falhas = [];
  const ok = (cond, msg) => { if (!cond) falhas.push(msg); };

  // 1 e 2. Conjunto e texto.
  ok(P.fonteSha256 === sha256, `SHA-256 da fonte difere do usado na extração (${P.fonteSha256} x ${sha256}).`);
  const idsScript = achados.map((a) => a.id);
  const idsSite = V.map((v) => v.id);
  const faltam = idsScript.filter((id) => !idsSite.includes(id));
  const sobram = idsSite.filter((id) => !idsScript.includes(id));
  ok(faltam.length === 0, `Faltam no site: ${faltam.join(', ')}`);
  ok(sobram.length === 0, `Sobram no site: ${sobram.join(', ')}`);
  ok(new Set(idsSite).size === idsSite.length, 'Há ids repetidos em dados/versiculos.js.');
  let diferencas = 0;
  for (const v of V) {
    const t = livros[v.l] && livros[v.l].chapters[v.c - 1] && livros[v.l].chapters[v.c - 1][v.v - 1];
    if (t !== v.t) { diferencas++; falhas.push(`Texto diferente da fonte em ${v.id}.`); }
    if (idVersiculo(v.l, v.c, v.v) !== v.id) falhas.push(`Id não bate com a referência: ${v.id}.`);
    if (!novaRegex().test(v.t)) falhas.push(`Versículo sem termo buscado: ${v.id}.`);
  }

  // 3. Curadoria.
  const temas = new Set(C.temas.map((t) => t.id));
  const pessoas = new Set(C.pessoas.map((p) => p.id));
  const historias = new Set(C.historias.map((h) => h.id));
  const versos = new Set(idsSite);
  const existe = (id) => versos.has(id) || historias.has(id) || temas.has(id) || pessoas.has(id);
  for (const id of idsSite) {
    const lig = C.versiculos[id];
    ok(Array.isArray(lig), `Versículo sem anotação na curadoria: ${id}.`);
    if (lig) ok(lig.some((x) => temas.has(x)), `Versículo sem tema: ${id}.`);
  }
  for (const [id, lig] of Object.entries(C.versiculos)) {
    ok(versos.has(id), `Curadoria anota versículo que não existe: ${id}.`);
    for (const x of lig) ok(temas.has(x) || pessoas.has(x), `Tema ou pessoa inexistente em ${id}: ${x}.`);
  }
  for (const h of C.historias) {
    for (const x of h.ligacoes) ok(temas.has(x) || pessoas.has(x), `Tema ou pessoa inexistente em ${h.id}: ${x}.`);
    ok(LIVROS.some((l) => l[0] === h.livro), `Livro inexistente em ${h.id}: ${h.livro}.`);
  }
  for (const e of C.episodios) for (const id of e.nos) ok(existe(id), `Episódio "${e.nome}" cita nó inexistente: ${id}.`);
  for (const p of C.paralelos) for (const [a, b] of p.pares) ok(versos.has(a) && versos.has(b), `Paralelo "${p.nome}" cita nó inexistente: ${a} / ${b}.`);
  for (const c of C.citacoes) ok(versos.has(c.de) && versos.has(c.para), `Citação cita nó inexistente: ${c.de} → ${c.para}.`);
  for (const c of C.conclusoes || []) ok(versos.has(c.de) && versos.has(c.para), `Conclusão de citação cita nó inexistente: ${c.de} → ${c.para}.`);
  const usados = new Set([...Object.values(C.versiculos).flat(), ...C.historias.flatMap((h) => h.ligacoes)]);
  for (const t of temas) ok(usados.has(t), `Tema sem nenhum nó: ${t}.`);
  for (const p of pessoas) ok(usados.has(p), `Pessoa sem nenhum nó: ${p}.`);

  // 4. Histórias sem a palavra.
  const linhasHistorias = [];
  for (const h of C.historias) {
    const li = LIVROS.findIndex((l) => l[0] === h.livro);
    const cap = livros[li] && livros[li].chapters[h.cap - 1];
    ok(!!cap && h.ate <= cap.length && h.de >= 1 && h.de <= h.ate, `Trecho inválido em ${h.id}.`);
    if (!cap) continue;
    let comTermo = 0;
    for (let v = h.de; v <= h.ate; v++) if (novaRegex().test(cap[v - 1] || '')) comTermo++;
    ok(comTermo === 0, `A história ${h.id} tem ${comTermo} versículo(s) com termo buscado.`);
    linhasHistorias.push(`${LIVROS[li][1]} ${h.cap}:${h.de}-${h.ate}  ${h.titulo}  (versículos com termo: ${comTermo})`);
  }

  // 5. Limite da Biblica.
  const porLivro = {};
  V.forEach((v) => { porLivro[v.l] = (porLivro[v.l] || 0) + 1; });
  for (const [l, n] of Object.entries(porLivro)) {
    const total = livros[l].chapters.reduce((s, c) => s + c.length, 0);
    ok(n < total, `Livro completo citado: ${LIVROS[l][2]} (${n} de ${total}).`);
  }
  ok(V.length <= 500, `Mais de 500 versículos citados: ${V.length}.`);
  const charsNvi = V.reduce((s, v) => s + v.t.length, 0);
  const textosCuradoria = [
    ...C.temas.flatMap((t) => [t.nome, t.descricao]),
    ...C.pessoas.flatMap((p) => [p.nome, p.descricao]),
    ...C.historias.flatMap((h) => [h.titulo, h.resumo, h.motivo]),
    ...C.episodios.map((e) => e.nome),
    ...C.paralelos.map((p) => p.nome),
    ...C.citacoes.map((c) => c.nota),
    ...(C.conclusoes || []).map((c) => c.nota),
    ...LIVROS.map((l) => l[2]),
  ];
  const charsCuradoria = textosCuradoria.join(' ').length;
  const charsIndex = textoDoIndex().length;
  const fracao = charsNvi / (charsNvi + charsCuradoria + charsIndex);

  // Relatório.
  console.log(`Fonte: SHA-256 ${sha256}`);
  console.log(`Versículos achados pelo script: ${idsScript.length}`);
  console.log(`Versículos no site (dados/versiculos.js): ${idsSite.length}`);
  console.log(`Diferenças de texto contra a fonte: ${diferencas}`);
  console.log(`Temas: ${temas.size} | Pessoas: ${pessoas.size} | Histórias: ${historias.size} | Livros com nós: ${new Set([...V.map((v) => v.l), ...C.historias.map((h) => LIVROS.findIndex((l) => l[0] === h.livro))]).size}`);
  console.log(`Ligações: ${C.episodios.reduce((s, e) => s + e.nos.length - 1, 0)} de mesmo episódio, ${C.paralelos.reduce((s, p) => s + p.pares.length, 0)} de paralelo, ${C.citacoes.length} de citação, ${(C.conclusoes || []).length} de conclusão de citação`);
  console.log('Histórias sem a palavra:');
  linhasHistorias.forEach((l) => console.log('  ' + l));
  console.log(`Limite da Biblica: ${V.length} versículos citados (limite 500); maior fração de um livro: ${Math.max(...Object.entries(porLivro).map(([l, n]) => n / livros[l].chapters.reduce((s, c) => s + c.length, 0))).toFixed(3)}`);
  console.log(`Fração do texto da NVI no texto do site: ${(fracao * 100).toFixed(1)}% (NVI ${charsNvi} caracteres; curadoria ${charsCuradoria}; index.html ${charsIndex}). Limite da regra geral: menos de 25%.`);
  if (fracao >= 0.25) console.log('AVISO: a fração passa de 25%; publicar exige permissão por escrito da Biblica (veja o README).');
  if (falhas.length) {
    console.log(`\nFALHAS (${falhas.length}):`);
    falhas.forEach((f) => console.log('  - ' + f));
    process.exit(1);
  }
  console.log('\nResultado: 0 falhas.');
}

main();
