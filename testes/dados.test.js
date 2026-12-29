// Exportar em planilha e importar do Strong, do Hevy e do próprio app (js/dados.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, carregar, contaNova, sessao} = require('./apoio');

carregar();
vm.runInThisContext(ler('js/dados.js'), {filename: 'site/js/dados.js'});
const DD = globalThis.DD;

const HEVY = `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
"Treino A","6 Sep 2026, 18:00","6 Sep 2026, 19:05","Bom, com ""aspas""
e duas linhas","Bench Press (Barbell)",,"pausa embaixo",0,"warmup",40,10,,,
"Treino A","6 Sep 2026, 18:00","6 Sep 2026, 19:05","Bom, com ""aspas""
e duas linhas","Bench Press (Barbell)",,"pausa embaixo",1,"normal",80,8,,,8.5
"Treino A","6 Sep 2026, 18:00","6 Sep 2026, 19:05","","Lat Pulldown (Cable)",0,"",0,"failure",60,12,,,10
"Treino A","6 Sep 2026, 18:00","6 Sep 2026, 19:05","","Bicep Curl (Dumbbell)",0,"",0,"dropset",12.5,9,,,
"Treino A","6 Sep 2026, 18:00","6 Sep 2026, 19:05","","Plank",,"",0,"normal",,,,90,
"Treino B","8 Sep 2026, 07:10","8 Sep 2026, 07:40","","Running",,"",0,"normal",,,5.25,1800,
"Treino B","8 Sep 2026, 07:10","8 Sep 2026, 07:40","","Pull Up",,"",0,"normal",,7,,,
`;
// Nomes que a biblioteca não tem, para exercitar a criação de exercício.
const SO_NOVOS = HEVY.replace(/"(Bench Press|Lat Pulldown|Bicep Curl|Plank|Running|Pull Up)/g, '"Zercher $1');
const STRONG_ANTIGO = `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
2026-03-02 07:05:00,"Peito",1h 5m,"Bench Press (Barbell)",1,135,8,0,0,"","",
2026-03-02 07:05:00,"Peito",1h 5m,"Bench Press (Barbell)",2,135,7,0,0,"","",9
`;
const STRONG_NOVO = `"Workout #";"Date";"Workout Name";"Duration (sec)";"Exercise Name";"Set Order";"Weight (kg)";"Reps";"RPE";"Distance (meters)";"Seconds";"Notes";"Workout Notes"
"1";"2026-03-02 07:05:00";"Peito";"3900";"Bench Press (Barbell)";"W";"40.0";"10";"";"";"";"";"dormi mal"
"1";"2026-03-02 07:05:00";"Peito";"3900";"Bench Press (Barbell)";"Rest Timer";"";"";"";"";"90.0";"";""
"1";"2026-03-02 07:05:00";"Peito";"3900";"Bench Press (Barbell)";"1";"80.0";"8";"8";"";"";"";""
"1";"2026-03-02 07:05:00";"Peito";"3900";"Bench Press (Barbell)";"D";"60.0";"12";"";"";"";"";""
"1";"2026-03-02 07:05:00";"Peito";"3900";"Bench Press (Barbell)";"F";"60.0";"9";"";"";"";"";""
`;
const importa = (texto, opc) => { const p = DD.previa(DD.le(texto), opc || {}); return Object.assign(p, {id: DD.grava(p)}); };
const {N} = globalThis, T = globalThis.T, U = N.U;
const sessoes = () => N.linhas('tb_sessao').slice().sort((a, b) => a.iniciada_em < b.iniciada_em ? -1 : 1);
// O que importa de um treino, sem os ids: é o que tem de sobreviver a uma ida e volta.
const retrato = () => sessoes().map(s => ({nome: s.nome || (N.por('tb_treino', s.treino_id) || {}).nome, ini: new Date(s.iniciada_em).toISOString(), fim: new Date(s.concluida_em).toISOString(), pausa: s.pausa_segundos || 0, obs: s.observacao || null, deload: !!s.eh_deload,
  exs: T.exDaSessao(s.sessao_id).map(e => ({nome: N.por('tb_exercicio', e.exercicio_id).nome, obs: e.observacao || null, sup: e.grupo_superserie || null,
    series: T.seriesDe(e.sessao_exercicio_id).filter(x => x.concluida_em).map(x => [x.tipo_serie_id, x.carga_kg == null ? null : +x.carga_kg, x.repeticoes == null ? null : x.repeticoes, x.rir == null ? null : x.rir, x.tempo_segundos || null, x.distancia_m == null ? null : +x.distancia_m])}))}));

// ---------- leitura de CSV ----------
test('CSV: separador, aspas, quebra de linha dentro do campo e marca de início do arquivo', () => {
  assert.deepEqual(DD.csv.ler('\ufeffa;b\r\n"x;1";"diz ""oi""\nfim"\r\n\r\n'), {cab: ['a', 'b'], linhas: [['x;1', 'diz "oi"\nfim']]});
  assert.deepEqual(DD.csv.ler('a,b\n1,\n'), {cab: ['a', 'b'], linhas: [['1', '']]});
  assert.deepEqual(DD.csv.ler('a\tb\n1\t2'), {cab: ['a', 'b'], linhas: [['1', '2']]});
});
test('CSV: o que sai volta igual, e texto que parece fórmula não vira fórmula no Excel', () => {
  const linhas = [['=1+1', 'a;b', 'c"d', '', '-5 kg']], txt = DD.csv.escreve(['1', '2', '3', '4', '5'], linhas);
  assert.equal(txt.charCodeAt(0), 0xfeff, 'sem a marca o Excel troca os acentos');
  assert.match(txt, /'=1\+1;/);
  assert.deepEqual(DD.csv.ler(txt).linhas[0].map(DD.csv.texto), linhas[0]);
});

// ---------- Hevy e Strong ----------
test('Hevy: datas, tipos de série, supersérie, sobra, tempo e distância', () => {
  const l = DD.le(HEVY); assert.equal(l.origem, 'hevy'); assert.equal(l.semUnidade, false); assert.equal(l.treinos.length, 2);
  const [a, b] = l.treinos;
  assert.deepEqual([a.titulo, a.inicio, a.fim], ['Treino A', '2026-09-06T18:00:00', '2026-09-06T19:05:00']);
  assert.equal(a.obs, 'Bom, com "aspas"\ne duas linhas');
  assert.deepEqual(a.exs.map(e => e.nome), ['Bench Press (Barbell)', 'Lat Pulldown (Cable)', 'Bicep Curl (Dumbbell)', 'Plank']);
  assert.deepEqual(a.exs.map(e => e.sup), [null, 1, 1, null]); assert.equal(a.exs[0].obs, 'pausa embaixo');
  assert.deepEqual(a.exs[0].series.map(s => [s.tipo, s.carga, s.reps, s.rir]), [['aquecimento', 40, 10, null], ['trabalho', 80, 8, 1]]);
  assert.deepEqual([a.exs[1].series[0].tipo, a.exs[2].series[0].tipo], ['falha', 'drop']);
  assert.deepEqual([a.exs[3].series[0].reps, a.exs[3].series[0].tempo], [null, 90]);
  assert.deepEqual([b.exs[0].series[0].dist, b.exs[0].series[0].tempo], [5250, 1800]);
});
test('Hevy em libras e milhas, com o mês em português', () => {
  const l = DD.le('title,start_time,end_time,exercise_title,set_type,weight_lbs,reps,distance_miles\nA,"6 de set. de 2026, 18:00","6 set 2026, 19:00",Squat (Barbell),normal,135,5,\nA,"6 set 2026, 18:00","6 set 2026, 19:00",Running,normal,,,1\n');
  const p = DD.previa(l, {}), xs = p.linhas.tb_serie;
  assert.equal(l.treinos.length, 1); assert.equal(xs[0].carga_kg, 61.23); assert.equal(xs[1].distancia_m, 1609.3);
});
test('Strong antigo não diz a unidade: o app pergunta e converte', () => {
  contaNova(); const l = DD.le(STRONG_ANTIGO); assert.equal(l.origem, 'strong'); assert.equal(l.semUnidade, true);
  assert.equal(l.treinos[0].fim, '2026-03-02T08:10:00');
  assert.equal(DD.previa(l, {unidade: 'kg'}).linhas.tb_serie[0].carga_kg, 135);
  assert.equal(DD.previa(l, {unidade: 'lb'}).linhas.tb_serie[0].carga_kg, 61.23);
});
test('Strong novo: ponto e vírgula, aquecimento, drop, falha e linhas de descanso puladas', () => {
  const l = DD.le(STRONG_NOVO), e = l.treinos[0].exs[0]; assert.equal(l.semUnidade, false);
  assert.deepEqual(e.series.map(s => [s.tipo, s.carga, s.reps]), [['aquecimento', 40, 10], ['trabalho', 80, 8], ['drop', 60, 12], ['falha', 60, 9]]);
  assert.equal(l.treinos[0].obs, 'dormi mal'); assert.equal(l.treinos[0].fim, '2026-03-02T08:10:00'); assert.equal(l.ignoradas, 0);
});
test('Strong com a unidade em cada linha', () => {
  const l = DD.le('Date;Workout Name;Exercise Name;Set Order;Weight;Weight Unit;Reps;RPE;Distance;Distance Unit;Seconds;Notes;Workout Notes;Workout Duration\n2026-03-02 07:05:00;A;Squat (Barbell);1;100;lbs;5;;;;0;;;58m\n2026-03-02 07:05:00;A;Squat (Barbell);2;50;kg;5;;;;0;;;58m\n');
  assert.equal(l.semUnidade, false); assert.deepEqual(DD.previa(l, {}).linhas.tb_serie.map(x => x.carga_kg), [45.36, 50]);
});
test('arquivo que não é de nenhum dos apps é recusado com explicação', () => {
  assert.throws(() => DD.le('nome,idade\nx,3\n'), /Não reconheci/);
  assert.throws(() => DD.le(''), /vazio/);
  assert.throws(() => DD.le(HEVY.split('\n')[0]), /Nenhum treino/);
});

// ---------- prévia ----------
test('a prévia conta tudo e não grava nada', () => {
  contaNova(); const antes = N.linhas('tb_exercicio').length, p = DD.previa(DD.le(HEVY), {});
  assert.deepEqual([p.treinos, p.series, p.repetidos, p.de, p.ate], [2, 7, 0, '2026-09-06', '2026-09-08']);
  assert.equal(N.linhas('tb_sessao').length, 0); assert.equal(N.linhas('tb_exercicio').length, antes);
  assert.ok(p.tamanho > 7 * 250, 'o tamanho estimado conta as linhas de verdade');
});
test('exercício com o mesmo nome é reaproveitado; a pessoa pode trocar a ligação', () => {
  contaNova(); const ex = N.linhas('tb_exercicio')[0], csv = 'title,start_time,end_time,exercise_title,set_type,weight_kg,reps\nA,"6 Sep 2026, 18:00","6 Sep 2026, 19:00",' + '"' + ex.nome.toUpperCase() + '",normal,10,10\n', l = DD.le(csv);
  assert.equal(DD.previa(l, {}).exercicios[0].destino, ex.exercicio_id);
  const novo = DD.previa(l, {mapa: {[ex.nome.toUpperCase()]: 'novo'}}).exercicios[0];
  assert.notEqual(novo.destino, 'novo', 'com o nome já usado na conta não dá para criar outro igual'); 
  const outro = N.linhas('tb_exercicio')[1].exercicio_id;
  assert.equal(DD.previa(l, {mapa: {[ex.nome.toUpperCase()]: outro}}).linhas.tb_sessao_exercicio[0].exercicio_id, outro);
});
test('exercício novo entra com equipamento, músculo e forma de registro deduzidos do arquivo', () => {
  contaNova(); importa(SO_NOVOS); const por = n => N.linhas('tb_exercicio').find(e => e.nome === n), grupo = n => (T.musculos(por(n).exercicio_id).find(m => +m.fator_volume === 1) || {}).grupo_muscular_id;
  assert.deepEqual([por('Zercher Bench Press (Barbell)').tipo_equipamento_id, por('Zercher Bench Press (Barbell)').tipo_registro_id, grupo('Zercher Bench Press (Barbell)')], ['barra', 'carga_reps', 'peito']);
  assert.deepEqual([por('Zercher Lat Pulldown (Cable)').tipo_equipamento_id, grupo('Zercher Lat Pulldown (Cable)')], ['polia', 'costas']);
  assert.deepEqual([por('Zercher Plank').tipo_registro_id, por('Zercher Running').tipo_registro_id, por('Zercher Pull Up').tipo_registro_id], ['tempo', 'distancia_tempo', 'corpo_reps']);
  assert.equal(T.musculos(por('Zercher Running').exercicio_id).length, 0, 'corrida não conta série para músculo nenhum');
});
test('o mesmo exercício repetido no treino vira um só, com as séries na ordem', () => {
  contaNova(); const cab = 'title,start_time,end_time,exercise_title,set_type,weight_kg,reps\n', li = (e, kg) => 'A,"6 Sep 2026, 18:00","6 Sep 2026, 19:00",' + e + ',normal,' + kg + ',10\n';
  importa(cab + li('Squat', 10) + li('Plank Row', 20) + li('Squat', 30));
  const s = sessoes()[0], exs = T.exDaSessao(s.sessao_id); assert.equal(exs.length, 2); assert.deepEqual(exs.map(e => e.ordem), [1, 2]);
  assert.deepEqual(T.seriesDe(exs[0].sessao_exercicio_id).map(x => [x.ordem, x.carga_kg]), [[1, 10], [2, 30]]);
});
test('valores fora do que o banco aceita não entram e são contados', () => {
  contaNova(); const cab = 'title,start_time,end_time,exercise_title,set_type,weight_kg,reps\n', li = (kg, r) => 'A,"6 Sep 2026, 18:00","6 Sep 2026, 19:00",Squat,normal,' + kg + ',' + r + '\n';
  const p = DD.previa(DD.le(cab + li(50000, 5) + li(50, 0) + li(50, '') + li(50, 5) + 'A,ontem,,Squat,normal,1,1\n'), {});
  assert.equal(p.series, 1); assert.equal(p.ignoradas, 4);
});
test('período: importar só do ano passado para cá', () => {
  contaNova(); const p = DD.previa(DD.le(HEVY), {desde: '2026-09-07'}); assert.deepEqual([p.treinos, p.series, p.exercicios.length], [1, 2, 2]);
});

// ---------- gravar, repetir e desfazer ----------
test('importar grava treinos sem rotina, ligados à importação', () => {
  contaNova(); const p = importa(HEVY), s = sessoes()[0], imp = N.por('tb_importacao', p.id);
  assert.equal(imp.origem, 'hevy'); assert.deepEqual([s.nome, s.treino_id, s.importacao_id, s.data_sessao], ['Treino A', null, p.id, '2026-09-06']);
  assert.equal(new Date(s.concluida_em) - new Date(s.iniciada_em), 65 * 60000);
  assert.equal(T.historico(globalThis.CAT.naConta('supino-reto-com-barra').exercicio_id).length, 1, 'entra no histórico do exercício');
});
test('importar duas vezes não duplica, nem o mesmo treino vindo de outro app', () => {
  contaNova(); importa(HEVY); const antes = JSON.stringify(retrato()), p = DD.previa(DD.le(HEVY), {});
  assert.deepEqual([p.treinos, p.repetidos], [0, 2]); assert.throws(() => DD.grava(p), /Nada novo/); assert.equal(JSON.stringify(retrato()), antes);
  const strong = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps\n2026-09-06 18:00:41,Treino A,1h 5m,Bench Press (Barbell),1,80,8\n';
  assert.equal(DD.previa(DD.le(strong), {unidade: 'kg'}).repetidos, 1);
});
test('desfazer tira tudo que veio na importação e só isso', () => {
  const g = contaNova(), te = T.prescricao(T.treinos()[0].treino_id)[0]; sessao(g, '2026-09-01', te, [[20, 10, 2]]);
  const foto = () => ['tb_sessao', 'tb_sessao_exercicio', 'tb_serie', 'tb_exercicio', 'tb_exercicio_musculo', 'tb_medicao', 'tb_importacao'].map(t => [t, N.linhas(t).length]), antes = foto();
  const p = importa(HEVY); assert.notDeepEqual(foto(), antes); DD.desfaz(p.id); assert.deepEqual(foto(), antes);
});
test('desfazer mantém o exercício importado que a pessoa já usou em outro treino', () => {
  const g = contaNova(), p = importa(SO_NOVOS), ex = N.linhas('tb_exercicio').find(e => e.nome === 'Zercher Pull Up'), te = T.prescricao(T.treinos()[0].treino_id)[0];
  sessao(g, '2026-09-20', {treino_id: te.treino_id, exercicio_id: ex.exercicio_id, treino_exercicio_id: null}, [[0, 8]]);
  DD.desfaz(p.id); assert.ok(N.por('tb_exercicio', ex.exercicio_id)); assert.equal(N.linhas('tb_exercicio').some(e => e.nome === 'Zercher Plank'), false); assert.equal(sessoes().length, 1);
});

// ---------- exportar ----------
test('planilha de treinos: uma linha por série feita, número com vírgula', () => {
  const g = contaNova(), te = T.prescricao(T.treinos()[0].treino_id)[0], sid = sessao(g, '2026-09-01', te, [[22.5, 10, 2], [22.5, 9, null]]);
  N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: T.exDaSessao(sid)[0].sessao_exercicio_id, ordem: 3, tipo_serie_id: 'trabalho', carga_kg: 22.5, repeticoes: null, rir: null, concluida_em: null});
  const c = DD.csv.ler(DD.exporta.treinos()), col = n => c.cab.indexOf(n); assert.equal(c.linhas.length, 2, 'série prevista e não feita fica de fora');
  assert.deepEqual([c.linhas[0][col('Carga (kg)')], c.linhas[0][col('Repetições')], c.linhas[0][col('Sobra')], c.linhas[0][col('Exercício')]], ['22,5', '10', '2', N.por('tb_exercicio', te.exercicio_id).nome]);
  assert.equal(c.linhas[0][col('Treino')], T.treinos()[0].nome);
});
test('exportar e importar em outra conta devolve os mesmos treinos', () => {
  const g = contaNova(), te = T.prescricao(T.treinos()[0].treino_id)[0]; importa(HEVY); const sid = sessao(g, '2026-09-20', te, [[22.5, 10, 2], [0, 9, null]]);
  N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', sid), {observacao: '=começa com igual; e tem "aspas"\ne linha nova', pausa_segundos: 125, eh_deload: true}));
  const antes = retrato(), csv = DD.exporta.treinos(); assert.equal(antes.length, 3);
  assert.equal(DD.previa(DD.le(csv), {}).treinos, 0, 'na mesma conta nada duplica');
  contaNova(); const p = importa(csv); assert.equal(p.origem, 'shape'); assert.deepEqual(retrato(), antes);
});
test('planilha salva de novo pelo Excel (data brasileira) ainda é lida', () => {
  contaNova(); importa(HEVY); const antes = retrato(), csv = DD.exporta.treinos().replace(/(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d):\d\d/g, '$3/$2/$1 $4'); contaNova(); importa(csv); assert.deepEqual(retrato(), antes);
});
test('a duração sobrevive à ida e volta, mesmo quando o Excel corta os segundos ou o treino durou menos de 1 minuto', () => {
  const excel = c => c.replace(/(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d):\d\d/g, '$3/$2/$1 $4');
  const volta = (ini, fim, mexe, pausa) => { const g = contaNova(), sid = sessao(g, '2026-09-20', T.prescricao(T.treinos()[0].treino_id)[0], [[22.5, 10, 2]]);
    N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', sid), {iniciada_em: '2026-09-20T' + ini + 'Z', concluida_em: '2026-09-20T' + fim + 'Z', pausa_segundos: pausa || 0}));
    const csv = DD.exporta.treinos(); contaNova(); importa(mexe ? mexe(csv) : csv); const s = N.linhas('tb_sessao')[0]; return (new Date(s.concluida_em) - new Date(s.iniciada_em)) / 1000; };
  assert.equal(volta('18:00:10', '18:00:50'), 40); assert.equal(volta('18:00:10.200', '18:00:10.900'), 1, 'menos de 1 segundo conta como 1');
  assert.equal(volta('18:00:10', '18:00:50', excel), 40); assert.equal(volta('18:00:40', '18:01:20', excel), 40, 'nem vira 1 minuto cheio');
  assert.equal(volta('18:00:10', '18:05:50', excel, 60), 340, 'com pausa'); assert.equal(volta('18:00:10', '18:00:10'), 0, 'sem duração continua sem');
  assert.equal(volta('18:00:00', '23:00:00', c => c.replace(/ (\d\d):00:00;300;/, (x, h) => ' ' + String(+h - 4).padStart(2, '0') + ':00:00;300;')), 3600, 'fim corrigido à mão na planilha vale mais que a duração');
});
test('planilha de medidas: um dia por linha, e volta sem trocar o que já existe', () => {
  contaNova(); const mede = (i, d, v) => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: i, data_medicao: d, valor: v, registrada_em: d + 'T08:00:00Z'});
  mede('peso_kg', '2026-09-01', 82.4); mede('cintura_cm', '2026-09-01', 90.5); mede('peso_kg', '2026-09-02', 82);
  const csv = DD.exporta.medidas(), c = DD.csv.ler(csv); assert.deepEqual(c.cab, ['Data', 'Peso (kg)', 'Cintura (cm)']); assert.deepEqual(c.linhas[0], ['2026-09-01', '82,4', '90,5']); assert.deepEqual(c.linhas[1], ['2026-09-02', '82', '']);
  contaNova(); mede('peso_kg', '2026-09-02', 70); const p = importa(csv);
  assert.equal(p.medidas, 2); assert.equal(p.medidasRepetidas >= 1, true); assert.equal(+T.medicao('peso_kg', '2026-09-02').valor, 70); assert.equal(+T.medicao('cintura_cm', '2026-09-01').valor, 90.5);
  DD.desfaz(p.id); assert.equal(T.medicao('cintura_cm', '2026-09-01'), null); assert.equal(+T.medicao('peso_kg', '2026-09-02').valor, 70);
});
test('medidas do Hevy entram com os lados separados', () => {
  contaNova(); const p = importa('date,weight_kg,fat_percent,neck_cm,shoulder_cm,left_bicep_cm,right_bicep_cm,waist,left_calf\n"6 Sep 2026, 08:00",80.5,18.5,38,120,36,36.5,84,38\n');
  assert.equal(p.medidas, 8); assert.equal(+T.medicao('braco_esquerdo_cm', '2026-09-06').valor, 36); assert.equal(+T.medicao('gordura_pct', '2026-09-06').valor, 18.5); assert.equal(+T.medicao('cintura_cm', '2026-09-06').valor, 84);
});
test('aparelho sem espaço: a prévia avisa, sem deixar resto', () => {
  contaNova(); const real = globalThis.localStorage.setItem, L = ['title,start_time,end_time,exercise_title,set_type,weight_kg,reps']; for (let i = 0; i < 1000; i++) L.push('T,"' + (1 + i % 28) + ' Sep 2026, 18:00","' + (1 + i % 28) + ' Sep 2026, 19:00",Ex ' + (i >> 5) + ',normal,20,10');
  const l = DD.le(L.join('\n')); assert.equal(DD.previa(l, {}).cabe, true);
  try { globalThis.localStorage.setItem = (k, v) => { if (String(v).length > 300000) throw new Error('QuotaExceededError'); real(k, v); }; assert.equal(DD.previa(l, {}).cabe, false); } finally { globalThis.localStorage.setItem = real; }
  assert.equal(globalThis.localStorage.getItem('ps2:prova'), null);
});
test('com a biblioteca, o nome em inglês cai no item certo e não cria exercício repetido', () => {
  contaNova(); const C = globalThis.CAT, id = 'supino-reto-com-barra', p = importa(HEVY), ex = C.naConta(id);
  assert.equal(p.exercicios.find(x => x.nome === 'Bench Press (Barbell)').catalogo, C.por(id).nome); assert.equal(N.linhas('tb_exercicio').some(e => e.nome === 'Bench Press (Barbell)'), false);
  assert.equal(T.historico(ex.exercicio_id).length, 1); assert.equal(ex.importacao_id, p.id); assert.equal(C.doExercicio(ex.exercicio_id).id, id); DD.desfaz(p.id); assert.equal(C.naConta(id), null);
});
test('item da biblioteca com nome em inglês próprio é achado por palavras, em qualquer ordem', () => {
  contaNova(); const acha = n => { const x = DD.previa(DD.le(HEVY.replace(/Lat Pulldown \(Cable\)/g, n)), {}).exercicios.find(y => y.nome === n); return x.catalogo || (N.por('tb_exercicio', x.destino) || {}).nome; };
  assert.equal(acha('Lat Pulldown (Cable)'), 'Puxada frente', 'já está na conta'); assert.equal(acha('Cable Lat Pulldown'), 'Puxada frente');
  assert.equal(acha('Barbell Squat'), 'Agachamento com barra', 'só está na biblioteca'); assert.equal(acha('Zercher Pulldown'), undefined);
});
test('conta grande: 12 mil séries passam pela prévia e pela gravação em poucos segundos', () => {
  contaNova(); const L = ['title,start_time,end_time,exercise_title,set_type,weight_kg,reps'];
  for (let i = 0; i < 600; i++) { const d = U.parse(U.addDias('2024-01-01', i)), q = d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear(); for (let k = 0; k < 20; k++) L.push('T,"' + q + ', 18:00","' + q + ', 19:00",Ex ' + (k >> 2) + ',normal,' + (20 + k) + ',10'); }
  const t0 = Date.now(), p = importa(L.join('\n')); assert.equal(p.series, 12000); assert.equal(p.grande, true, 'avisa antes de gravar'); assert.equal(N.linhas('tb_serie').length, 12000); assert.ok(Date.now() - t0 < 8000, (Date.now() - t0) + ' ms');
});
