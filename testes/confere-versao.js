// Roda nos pull requests para a main. Se algum arquivo de site/ mudou, a VERSAO do sw.js tem de mudar junto:
// é ela que faz o celular de quem já instalou o app baixar os arquivos novos e mostrar "Nova versão disponível".
// Uso: node testes/confere-versao.js origin/main
'use strict';
const {execFileSync} = require('node:child_process'), fs = require('node:fs'), path = require('node:path');
const base = process.argv[2] || 'origin/main';
const git = (...a) => execFileSync('git', a, {cwd: path.join(__dirname, '..'), encoding: 'utf8'});
const versao = txt => (txt.match(/const VERSAO = '([^']+)'/) || [])[1];

const mudou = git('diff', '--name-only', base + '...HEAD', '--', 'site').split('\n').filter(Boolean);
if (!mudou.length) { console.log('Nenhum arquivo de site/ mudou: a versão pode ficar como está.'); process.exit(0); }
const nova = versao(fs.readFileSync(path.join(__dirname, '..', 'site', 'sw.js'), 'utf8'));
let antiga = null; try { antiga = versao(git('show', base + ':site/sw.js')); } catch (e) { /* a base ainda não tem sw.js */ }
if (!nova) { console.error('Não achei a linha const VERSAO no site/sw.js.'); process.exit(1); }
if (nova === antiga) {
  console.error('Mudaram ' + mudou.length + ' arquivo(s) de site/ e a VERSAO do site/sw.js continua ' + nova + '.');
  console.error('Troque a VERSAO (por exemplo shape-AAAAMMDDHHMM) antes de juntar na main, senão quem já tem o app instalado fica com arquivos antigos.');
  process.exit(1);
}
// Só lembra, não barra: correção pequena não precisa de novidade.
const novidades = (fs.readFileSync(path.join(__dirname, '..', 'site', 'js', 'novidades.js'), 'utf8').match(/em: '(\d{12})'/) || [])[1];
if (!antiga || novidades <= antiga.replace(/\D/g, '')) console.log('Lembrete: site/js/novidades.js não tem bloco novo desde a ' + antiga + '. Se mudou algo para quem usa, conte lá.');
console.log('Versão trocada de ' + antiga + ' para ' + nova + '. ' + mudou.length + ' arquivo(s) de site/ mudaram.');
