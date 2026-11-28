#!/usr/bin/env node
'use strict';
// Lista todos os versículos da NVI que têm perdão, perdoar (e derivados) ou remissão,
// e grava dados/versiculos.js para o site.
//
// Uso:  node scripts/extrair-versiculos.js <caminho da NVI completa (nvi.json)> [--saida <arquivo>] [--listar]
//
// O texto completo da NVI NUNCA entra no repositório: o caminho vem de fora.
// O arquivo gerado leva só os versículos encontrados, idênticos à fonte.

const fs = require('fs');
const path = require('path');
const { TERMOS, REGEX_FONTE, novaRegex, LIVROS, lerFonte, idVersiculo } = require('./termos');

function extrair(caminhoFonte) {
  const { livros, sha256, bytes } = lerFonte(caminhoFonte);
  const achados = [];
  const formas = {};
  livros.forEach((livro, li) => {
    livro.chapters.forEach((capitulo, ci) => {
      capitulo.forEach((texto, vi) => {
        if (typeof texto !== 'string') return;
        const casou = texto.match(novaRegex());
        if (!casou) return;
        const termos = casou.map((t) => t.toLowerCase());
        termos.forEach((t) => { formas[t] = (formas[t] || 0) + 1; });
        achados.push({ id: idVersiculo(li, ci + 1, vi + 1), l: li, c: ci + 1, v: vi + 1, t: texto, termos: [...new Set(termos)] });
      });
    });
  });
  return { achados, formas, sha256, bytes };
}

function main() {
  const args = process.argv.slice(2);
  const fonte = args.find((a) => !a.startsWith('--'));
  if (!fonte) {
    console.error('Uso: node scripts/extrair-versiculos.js <caminho da NVI completa> [--saida <arquivo>] [--listar]');
    process.exit(2);
  }
  const iSaida = args.indexOf('--saida');
  const saida = iSaida >= 0 ? args[iSaida + 1] : path.join(__dirname, '..', 'dados', 'versiculos.js');
  const { achados, formas, sha256, bytes } = extrair(fonte);

  const at = achados.filter((a) => LIVROS[a.l][3] === 'AT').length;
  const cabecalho = [
    '// GERADO por scripts/extrair-versiculos.js. Não edite à mão: rode o script de novo.',
    `// Fonte: NVI completa, SHA-256 ${sha256} (${bytes} bytes).`,
    `// Regex: /${REGEX_FONTE}/giu`,
    `// ${achados.length} versículos (${at} no AT, ${achados.length - at} no NT).`,
    '// Texto bíblico: Nova Versão Internacional (NVI), © Biblica, Inc. Veja o README.',
  ].join('\n');
  const corpo = 'window.PERDAO = window.PERDAO || {};\nwindow.PERDAO.versiculos = [\n' +
    achados.map((a) => '  ' + JSON.stringify(a)).join(',\n') + '\n];\n' +
    `window.PERDAO.fonteSha256 = ${JSON.stringify(sha256)};\n` +
    `window.PERDAO.regex = ${JSON.stringify(REGEX_FONTE)};\n` +
    '// [slug, abreviação, nome, testamento], na ordem da fonte (o campo "l" de cada versículo).\n' +
    'window.PERDAO.livros = [\n' + LIVROS.map((l) => '  ' + JSON.stringify(l)).join(',\n') + '\n];\n';
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, cabecalho + '\n' + corpo, 'utf8');

  console.log(`Termos: ${TERMOS.join(' | ')}`);
  console.log(`Regex:  /${REGEX_FONTE}/giu`);
  console.log(`Fonte:  ${bytes} bytes, SHA-256 ${sha256}`);
  console.log(`Versículos encontrados: ${achados.length} (AT ${at}, NT ${achados.length - at})`);
  console.log('Formas encontradas: ' + Object.entries(formas).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(', '));
  console.log(`Gravado: ${path.relative(process.cwd(), saida)}`);
  if (args.includes('--listar')) {
    achados.forEach((a) => console.log(`${LIVROS[a.l][1]} ${a.c}:${a.v}\t${a.termos.join(',')}\t${a.t}`));
  }
}

if (require.main === module) main();
module.exports = { extrair };
