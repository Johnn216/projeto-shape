// Imagem do treino para compartilhar: desenha o resumo num canvas, com as cores do tema da pessoa, e manda pelo menu do aparelho ou salva.
// Tudo acontece no aparelho. Entram só treino, data, séries, cargas e recordes; peso, medidas, dor e notas ficam de fora.
(function (g) {
  'use strict';
  const d = g.document, N = g.N, T = g.T, U = N.U, {esc, num, kg} = U;
  const FORMATOS = {story: {nome: 'Story', l: 1080, a: 1920, topo: 250, base: 210, linha: 92}, post: {nome: 'Post', l: 1080, a: 1350, topo: 76, base: 70, linha: 76}}, M = 84;
  const DISPLAY = '"Big Shoulders Display","Arial Narrow",sans-serif', TEXTO = '"Hanken Grotesk",system-ui,sans-serif';
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

  // ---------- o que vai na imagem ----------
  // A melhor série do exercício no jeito dele: mais tempo, mais longe, menos ajuda ou maior força estimada.
  function melhorSerie(f, tipo) {
    const nota = x => tipo === 'tempo' ? +x.tempo_segundos || x.repeticoes || 0 : tipo === 'distancia' ? +x.distancia_m || 0 : tipo === 'assistido' ? -(+x.carga_kg || 0) + (x.repeticoes || 0) / 1000 : +x.carga_kg > 0 ? 1000 + T.e1rm(x) : (x.repeticoes || 0) / 1000;
    return f.reduce((a, x) => nota(x) > nota(a) ? x : a);
  }
  function dados(sid) {
    const s = N.por('tb_sessao', sid); if (!s) return null;
    const r = T.resumoSessao(s), t = N.por('tb_treino', s.treino_id) || {}, recs = new Set(g.CL.recordesDoTreino(sid).map(x => x.exercicio_id)), p = g.AJ.treino.ler(), un = x => g.RT.naUnidade(x, p);
    const exercicios = T.exDaSessao(sid).map(se => {
      const f = T.seriesDe(se.sessao_exercicio_id).filter(x => T.feita(x) && T.deTrabalho(x)); if (!f.length) return null;
      const nome = (N.por('tb_exercicio', se.exercicio_id) || {}).nome || 'Exercício', t0 = g.CL.tipoDe(se.exercicio_id), tipo = t0 === 'carga' && !f.some(x => +x.carga_kg > 0) ? 'corpo' : t0;
      return {nome, series: T.contaSeries(f), melhor: un(g.CL.serieTxt(melhorSerie(f, tipo), tipo)), recorde: recs.has(se.exercicio_id)};
    }).filter(Boolean);
    const numeros = [[String(r.series), r.series === 1 ? 'série' : 'séries']];
    if (r.volume > 0) { const v = g.CALC.txtVolume(r.volume, p.unidade).split(' '); numeros.push([v[0], v[1] + ' de volume']); }
    if (r.minutos) numeros.push([String(r.minutos), r.minutos === 1 ? 'minuto' : 'minutos']);
    return {nome: s.nome || t.nome || 'Treino', foco: t.foco || '', cor: ['push', 'pull', 'legs'][((t.ordem || 1) - 1) % 3], quando: U.DIAS[U.diaSemana(s.data_sessao)] + ', ' + U.fmtData(s.data_sessao), numeros, exercicios, recordes: recs.size};
  }
  const texto = x => 'Treino ' + x.nome + ' concluído no Projeto Shape: ' + x.numeros.map(n => n.join(' ')).join(', ') + '.' + (x.recordes ? ' ' + plural(x.recordes, 'recorde', 'recordes') + '.' : '');

  // ---------- desenho ----------
  const cores = () => { const s = getComputedStyle(d.documentElement), v = n => s.getPropertyValue('--' + n).trim(); return {bg: v('bg'), surface: v('surface'), line: v('line'), ink: v('ink'), muted: v('muted'), accent: v('accent'), sobre: v('on-accent'), push: v('push'), pull: v('pull'), legs: v('legs')}; };
  function corta(c, txt, larg) { if (c.measureText(txt).width <= larg) return txt; let t = txt; while (t.length > 1 && c.measureText(t.trimEnd() + '…').width > larg) t = t.slice(0, -1); return t.trimEnd() + '…'; }
  // Uma linha ou duas, o que deixar a letra maior; nome comprido demais é cortado.
  function titulo(c, nome, larg) {
    const tam = l => { c.font = '900 100px ' + DISPLAY; return Math.min(300, Math.floor(100 * larg / Math.max(1, c.measureText(l).width))); };
    const p = nome.toUpperCase().split(/\s+/).filter(Boolean); let melhor = {linhas: [p.join(' ')], px: tam(p.join(' '))};
    for (let i = 1; i < p.length; i++) { const ls = [p.slice(0, i).join(' '), p.slice(i).join(' ')], px = Math.min(190, tam(ls[0]), tam(ls[1])); if (px > melhor.px * 1.15) melhor = {linhas: ls, px}; }
    melhor.px = Math.max(84, melhor.px); c.font = '900 ' + melhor.px + 'px ' + DISPLAY; melhor.linhas = melhor.linhas.map(l => corta(c, l, larg));
    return melhor;
  }
  function anilha(c, x, y, r, cor, fundo) { [[1, cor], [0.9, fundo], [0.872, cor], [0.33, fundo], [0.29, cor], [0.12, fundo]].forEach(a => { c.beginPath(); c.arc(x, y, r * a[0], 0, Math.PI * 2); c.fillStyle = a[1]; c.fill(); }); }
  function desenha(cv, x, formato) {
    const F = FORMATOS[formato], K = cores(), c = cv.getContext('2d'), cor = K[x.cor], dir = F.l - M; let y = F.topo;
    cv.width = F.l; cv.height = F.a; c.textBaseline = 'alphabetic';
    const t = titulo(c, x.nome, dir - M - 250), altT = t.px * 0.84, fimCab = y + 40 + 34 + t.linhas.length * altT + (t.linhas.length - 1) * 18 + (x.foco ? 78 : 24) + 54;
    c.fillStyle = K.bg; c.fillRect(0, 0, F.l, F.a); c.fillStyle = K.surface; c.fillRect(0, 0, F.l, fimCab); c.fillStyle = K.line; c.fillRect(0, fimCab, F.l, 3);
    c.save(); c.beginPath(); c.rect(0, 0, F.l, fimCab); c.clip(); anilha(c, F.l + 10, (F.topo + fimCab) / 2 - 16, 232, cor, K.surface); c.restore();
    const escreve = (txt, px, py, fonte, tinta, lado, larg) => { c.font = fonte; c.fillStyle = tinta; c.textAlign = lado || 'left'; c.fillText(larg ? corta(c, txt, larg) : txt, px, py); };
    y += 34; escreve(x.quando.toUpperCase(), M, y, '700 34px ' + TEXTO, K.muted);
    y += 40; t.linhas.forEach((l, i) => { y += altT + (i ? 18 : 0); escreve(l, M - 4, y, '900 ' + t.px + 'px ' + DISPLAY, K.ink); });
    if (x.foco) escreve(x.foco, M, y + 66, '500 38px ' + TEXTO, K.ink, 'left', dir - M - 250);
    // números
    y = fimCab + 150; const mede = (t, f) => { c.font = f; return c.measureText(t).width; }, fN = '900 124px ' + DISPLAY, fR = '600 32px ' + TEXTO;
    const larg = x.numeros.map(n => Math.max(mede(n[0], fN), mede(n[1], fR))), vao = Math.min(150, (dir - M - larg.reduce((a, b) => a + b, 0)) / Math.max(1, larg.length - 1)); let nx = M;
    x.numeros.forEach((n, i) => { escreve(n[0], nx, y, fN, K.ink); escreve(n[1], nx, y + 50, fR, K.muted); nx += larg[i] + vao; });
    y += 102;
    // exercícios: cabem quantos a altura deixar; o resto vira "e mais N"
    const alt = F.linha, meio = alt / 2, chao = F.a - F.base - 86, cabem = Math.max(1, Math.floor((chao - y) / alt)), todos = x.exercicios, mostra = todos.length > cabem ? todos.slice(0, cabem - 1) : todos;
    mostra.forEach(e => {
      c.fillStyle = K.line; c.fillRect(M, y, dir - M, 2); c.fillStyle = cor; c.fillRect(M, y + meio - 20, 8, 42);
      c.font = '700 38px ' + TEXTO; let ld = c.measureText(e.melhor).width; escreve(e.melhor, dir, y + meio + 15, '700 38px ' + TEXTO, K.ink, 'right');
      if (e.recorde) { c.font = '800 25px ' + TEXTO; const w = c.measureText('RECORDE').width + 30, x0 = dir - ld - 22 - w; c.fillStyle = K.accent; c.beginPath(); c.roundRect(x0, y + meio - 18, w, 40, 20); c.fill(); escreve('RECORDE', x0 + 15, y + meio + 11, '800 25px ' + TEXTO, K.sobre); ld += w + 22; }
      const cabe = dir - M - 28 - ld - 28; let px = 38; while (px > 31 && mede(e.nome, '500 ' + px + 'px ' + TEXTO) > cabe) px--;      // nome comprido encolhe um pouco antes de ser cortado
      escreve(e.nome, M + 28, y + meio + 15, '500 ' + px + 'px ' + TEXTO, K.ink, 'left', cabe); y += alt;
    });
    if (mostra.length < todos.length) { c.fillStyle = K.line; c.fillRect(M, y, dir - M, 2); escreve('e mais ' + plural(todos.length - mostra.length, 'exercício', 'exercícios'), M + 28, y + meio + 15, '500 36px ' + TEXTO, K.muted); }
    // assinatura
    const pe = F.a - F.base, s = d.querySelector('#marca-p'), m = M + (s ? 72 : 0);
    if (s) { c.save(); c.translate(M, pe - 49); c.scale(.56, .56); c.translate(50, 50); c.rotate(-12 * Math.PI / 180); c.translate(-50, -50); c.fillStyle = cor; c.fill(new Path2D(s.getAttribute('d'))); c.restore(); }      // o símbolo do topo do app
    escreve('PROJETO ', m, pe, '800 54px ' + DISPLAY, K.ink); const w = c.measureText('PROJETO ').width; escreve('SHAPE', m + w, pe, '900 54px ' + DISPLAY, cor);
  }

  // ---------- janela com a prévia ----------
  let dlg = null, atual = null, arquivo = null, pedido = 0;
  const toast = t => { if (g.__app) g.__app.toast(t); };
  async function pinta() {
    const meu = ++pedido, cv = dlg.querySelector('canvas'); arquivo = null; botoes();
    try { await Promise.all(['900 100px ' + DISPLAY, '800 54px ' + DISPLAY, '500 38px ' + TEXTO, '700 38px ' + TEXTO].map(f => d.fonts.load(f))); } catch (e) { /* sem as fontes, sai com a do aparelho */ }
    if (meu !== pedido) return;
    desenha(cv, atual.x, atual.formato);
    // O arquivo fica pronto antes do toque: o iPhone só abre o menu de compartilhar se a chamada vier direto do toque.
    const b = await new Promise(ok => cv.toBlob(ok, 'image/png')); if (meu !== pedido || !b) return;
    arquivo = new File([b], 'treino-' + atual.x.nome.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() + '.png', {type: 'image/png'}); botoes();
  }
  const podeEnviar = f => { try { return !!(f && g.navigator.canShare && g.navigator.share && g.navigator.canShare({files: [f]})); } catch (e) { return false; } };
  function botoes() {
    const env = dlg.querySelector('[data-img=enviar]'), sal = dlg.querySelector('[data-img=salvar]'); sal.disabled = !arquivo;
    env.hidden = !!arquivo && !podeEnviar(arquivo); env.disabled = !arquivo; sal.classList.toggle('pri', env.hidden);
    dlg.querySelectorAll('[data-img=formato]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === atual.formato)));
  }
  function monta() {
    dlg = d.createElement('dialog'); dlg.id = 'img-treino'; dlg.setAttribute('aria-labelledby', 'img-t');
    dlg.innerHTML = '<div class="cab"><h2 id="img-t">Imagem do treino</h2><button type="button" class="btn sm" data-img="fechar">Fechar</button></div><canvas role="img"></canvas>'
      + '<div class="seg" role="group" aria-label="Formato">' + Object.keys(FORMATOS).map(k => '<button type="button" data-img="formato" data-f="' + k + '">' + esc(FORMATOS[k].nome) + '</button>').join('') + '</div>'
      + '<div class="acoes"><button type="button" class="btn pri" data-img="enviar">Compartilhar</button><button type="button" class="btn" data-img="salvar">Salvar imagem</button></div>';
    dlg.addEventListener('click', ev => {
      if (ev.target === dlg) return dlg.close();                          // toque fora da janela
      const b = ev.target.closest('button[data-img]'); if (!b || b.disabled) return;
      if (b.dataset.img === 'fechar') return dlg.close();
      if (b.dataset.img === 'formato') { atual.formato = b.dataset.f; return void pinta(); }
      if (b.dataset.img === 'enviar') return void g.navigator.share({files: [arquivo], text: texto(atual.x)}).catch(e => { if (e && e.name !== 'AbortError') toast('Não deu para compartilhar. Use Salvar imagem.'); });
      const u = URL.createObjectURL(arquivo), a = d.createElement('a'); a.href = u; a.download = arquivo.name; dlg.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    });
    d.body.appendChild(dlg);
  }
  function abrir(sid) {
    const x = dados(sid); if (!x || !x.exercicios.length) return toast('Este treino ainda não tem série feita.');
    if (!dlg) monta(); atual = {x, formato: 'story'}; dlg.querySelector('canvas').setAttribute('aria-label', texto(x)); if (!dlg.open) dlg.showModal(); return pinta();
  }
  const botao = sid => '<button type="button" class="btn sm" data-img-treino="' + esc(sid) + '">Compartilhar</button>';
  d.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('button[data-img-treino]'); if (b) abrir(b.dataset.imgTreino); });
  g.IMG = {abrir, botao, dados, desenha, FORMATOS};
})(window);
