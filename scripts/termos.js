'use strict';
// Termos buscados e livros da Bíblia. Usado pelos scripts de extração e conferência.
// Roda em Node (CommonJS). O site não carrega este arquivo.

// Perdão e derivados: perdão, perdões, perdoar e todas as formas (perdoa, perdoou,
// perdoado, perdoá-lo, perdôo, perdoador...), perdoável e imperdoável.
// As formas de "perder" (perda, perde, perdido, perdeu, perdição) ficam de fora:
// nenhuma delas começa com "perdo"/"perdô" nem é "perdão"/"perdões".
// "Remissão" (de pecados) também é buscada.
// O (?<!\p{L}) impede casar no meio de outra palavra.
const TERMOS = [
  'perdão, perdões',
  'perdoar e todas as formas (perdo…, perdô…), inclusive perdoador e perdoável',
  'imperdoável',
  'remissão, remissões',
];
const REGEX_FONTE = String.raw`(?<!\p{L})(?:(?:im)?perd(?:ão|ões|[oô]\p{L}*)|remiss(?:ão|ões))`;
const novaRegex = () => new RegExp(REGEX_FONTE, 'giu');

// Ordem canônica protestante (66 livros), igual à da fonte.
// [slug usado no id do nó, abreviação, nome, testamento]
const LIVROS = [
  ['gn', 'Gn', 'Gênesis', 'AT'], ['ex', 'Êx', 'Êxodo', 'AT'], ['lv', 'Lv', 'Levítico', 'AT'],
  ['nm', 'Nm', 'Números', 'AT'], ['dt', 'Dt', 'Deuteronômio', 'AT'], ['js', 'Js', 'Josué', 'AT'],
  ['jz', 'Jz', 'Juízes', 'AT'], ['rt', 'Rt', 'Rute', 'AT'], ['1sm', '1Sm', '1 Samuel', 'AT'],
  ['2sm', '2Sm', '2 Samuel', 'AT'], ['1rs', '1Rs', '1 Reis', 'AT'], ['2rs', '2Rs', '2 Reis', 'AT'],
  ['1cr', '1Cr', '1 Crônicas', 'AT'], ['2cr', '2Cr', '2 Crônicas', 'AT'], ['ed', 'Ed', 'Esdras', 'AT'],
  ['ne', 'Ne', 'Neemias', 'AT'], ['et', 'Et', 'Ester', 'AT'], ['job', 'Jó', 'Jó', 'AT'],
  ['sl', 'Sl', 'Salmos', 'AT'], ['pv', 'Pv', 'Provérbios', 'AT'], ['ec', 'Ec', 'Eclesiastes', 'AT'],
  ['ct', 'Ct', 'Cântico dos Cânticos', 'AT'], ['is', 'Is', 'Isaías', 'AT'], ['jr', 'Jr', 'Jeremias', 'AT'],
  ['lm', 'Lm', 'Lamentações', 'AT'], ['ez', 'Ez', 'Ezequiel', 'AT'], ['dn', 'Dn', 'Daniel', 'AT'],
  ['os', 'Os', 'Oseias', 'AT'], ['jl', 'Jl', 'Joel', 'AT'], ['am', 'Am', 'Amós', 'AT'],
  ['ob', 'Ob', 'Obadias', 'AT'], ['jn', 'Jn', 'Jonas', 'AT'], ['mq', 'Mq', 'Miqueias', 'AT'],
  ['na', 'Na', 'Naum', 'AT'], ['hc', 'Hc', 'Habacuque', 'AT'], ['sf', 'Sf', 'Sofonias', 'AT'],
  ['ag', 'Ag', 'Ageu', 'AT'], ['zc', 'Zc', 'Zacarias', 'AT'], ['ml', 'Ml', 'Malaquias', 'AT'],
  ['mt', 'Mt', 'Mateus', 'NT'], ['mc', 'Mc', 'Marcos', 'NT'], ['lc', 'Lc', 'Lucas', 'NT'],
  ['jo', 'Jo', 'João', 'NT'], ['at', 'At', 'Atos', 'NT'], ['rm', 'Rm', 'Romanos', 'NT'],
  ['1co', '1Co', '1 Coríntios', 'NT'], ['2co', '2Co', '2 Coríntios', 'NT'], ['gl', 'Gl', 'Gálatas', 'NT'],
  ['ef', 'Ef', 'Efésios', 'NT'], ['fp', 'Fp', 'Filipenses', 'NT'], ['cl', 'Cl', 'Colossenses', 'NT'],
  ['1ts', '1Ts', '1 Tessalonicenses', 'NT'], ['2ts', '2Ts', '2 Tessalonicenses', 'NT'],
  ['1tm', '1Tm', '1 Timóteo', 'NT'], ['2tm', '2Tm', '2 Timóteo', 'NT'], ['tt', 'Tt', 'Tito', 'NT'],
  ['fm', 'Fm', 'Filemom', 'NT'], ['hb', 'Hb', 'Hebreus', 'NT'], ['tg', 'Tg', 'Tiago', 'NT'],
  ['1pe', '1Pe', '1 Pedro', 'NT'], ['2pe', '2Pe', '2 Pedro', 'NT'], ['1jo', '1Jo', '1 João', 'NT'],
  ['2jo', '2Jo', '2 João', 'NT'], ['3jo', '3Jo', '3 João', 'NT'], ['jd', 'Jd', 'Judas', 'NT'],
  ['ap', 'Ap', 'Apocalipse', 'NT'],
];

// Lê a NVI completa no formato do repositório thiagobodruk/biblia (json/nvi.json):
// [{ abbrev, name, chapters: [[versículo 1, versículo 2, ...], ...] }, ...]
function lerFonte(caminho) {
  const fs = require('fs');
  const crypto = require('crypto');
  const bruto = fs.readFileSync(caminho);
  const sha256 = crypto.createHash('sha256').update(bruto).digest('hex');
  const livros = JSON.parse(bruto.toString('utf8').replace(/^﻿/, ''));
  if (!Array.isArray(livros) || livros.length !== 66) {
    throw new Error(`Fonte inesperada: esperava 66 livros, achei ${Array.isArray(livros) ? livros.length : typeof livros}.`);
  }
  livros.forEach((l, i) => {
    if (!Array.isArray(l.chapters)) throw new Error(`Livro ${i} sem "chapters".`);
  });
  return { livros, sha256, bytes: bruto.length };
}

const idVersiculo = (livro, cap, vers) => `${LIVROS[livro][0]}-${cap}-${vers}`;

module.exports = { TERMOS, REGEX_FONTE, novaRegex, LIVROS, lerFonte, idVersiculo };
