// Desenho do movimento: um boneco articulado que vai e volta entre a posição inicial e a final, feito em SVG pelo próprio app.
// Cada desenho só diz onde ficam quadril, tronco, mãos e pés nas duas posições; cotovelos e joelhos saem da conta.
// O músculo principal aparece na cor do app e os auxiliares na mesma cor, mais clara.
(function (g) {
  'use strict';
  const CH = 184, TR = 48, BR = [27, 25], PE = [40, 38], RAD = Math.PI / 180;      // chão, tronco, braço e antebraço, coxa e canela
  const mix = (a, b, k) => a == null ? b : b == null ? a : Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
  const soma = (p, q) => [p[0] + q[0], p[1] + q[1]], dir = (ang, c) => [Math.sin(ang * RAD) * c, Math.cos(ang * RAD) * c];   // ângulo 0 = para baixo, 90 = para a frente
  // Junta do meio (cotovelo ou joelho) entre dois pontos; lado +1 dobra para a frente.
  function junta(a, b, l1, l2, lado) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(1, Math.hypot(dx, dy)), D = Math.min(d, l1 + l2 - 0.5), m = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), ux = dx / d, uy = dy / d;
    return {j: [a[0] + ux * m + uy * h * lado, a[1] + uy * m - ux * h * lado], f: [a[0] + ux * D, a[1] + uy * D]};
  }
  /* Posição: q quadril [x,y]; t inclinação do tronco (0 em pé, 90 deitado de bruços com a cabeça à direita, -90 de costas com a cabeça à esquerda).
     Braço: a [ângulo do braço, ângulo do antebraço], m mão a partir do ombro, M mão em ponto fixo, e cotovelo a partir do ombro, c lado do cotovelo (-1 para trás).
     Perna: l [ângulo da coxa, ângulo da canela], p tornozelo em ponto fixo, k joelho em ponto fixo, j lado do joelho, f ângulo do pé.
     a2, m2, M2, e2, l2, p2, k2, f2: o outro braço ou a outra perna. s: ombro sobe (encolher). */
  function membro(raiz, A, B, k, suf, nomes, comp, lado) {
    const v = n => mix(A[n + suf], B[n + suf], k), ang = v(nomes.ang), ex = v(nomes.meio);
    if (ang) { const j = soma(raiz, dir(ang[0], comp[0])); return {j, f: soma(j, dir(ang[1], comp[1]))}; }
    const rel = v(nomes.rel), fixo = v(nomes.fixo), alvo = rel ? soma(raiz, rel) : fixo;
    if (!alvo) return null;
    if (ex) return {j: nomes.meioRel ? soma(raiz, ex) : ex, f: alvo};
    return junta(raiz, alvo, comp[0], comp[1], lado);
  }
  const NB = {ang: 'a', rel: 'm', fixo: 'M', meio: 'e', meioRel: true}, NP = {ang: 'l', rel: '-', fixo: 'p', meio: 'k'};
  function quadro(D, k) {
    const A = D.A, B = D.B || D.A, frente = D.v === 'F', q = mix(A.q, B.q, k), t = mix(A.t || 0, B.t || 0, k), T = TR * (D.T || 1), s = mix(A.s || 0, B.s || 0, k);
    const topo = [q[0] + Math.sin(t * RAD) * T, q[1] - Math.cos(t * RAD) * T], pescoco = D.cab ? mix(D.cab, D.cab2 || D.cab, k) : [Math.sin(t * RAD) * 18, -Math.cos(t * RAD) * 18], o = {q, topo, t, cabeca: soma(topo, pescoco)};
    const cB = D.c || -1, cP = D.j || 1;
    if (!frente) {
      o.ombro = [topo[0], topo[1] + s];
      o.b1 = membro(o.ombro, A, B, k, '', NB, BR, cB); o.b2 = A.a2 || A.m2 || A.M2 ? membro(o.ombro, A, B, k, '2', NB, BR, D.c2 || cB) : null;
      o.p1 = membro(q, A, B, k, '', NP, PE, cP); o.p2 = A.l2 || A.p2 ? membro(q, A, B, k, '2', NP, PE, D.j2 || cP) : null;
      [['p1', 'f'], ['p2', 'f2']].forEach(x => { const p = o[x[0]]; if (!p) return; const fx = mix(A[x[1]], B[x[1]], k), can = Math.atan2(p.f[0] - p.j[0], p.f[1] - p.j[1]) / RAD; p.pe = soma(p.f, dir(fx != null ? fx : p.f[1] > 172 ? 88 : can + 90, 13)); });
    } else {
      const lo = D.lo || 17, lq = 9, esp = (n, lado) => { const f = P => { if (!P) return P; const R = {}; Object.keys(P).forEach(x => { R[x] = P[x]; }); return R; }; return [f(A), f(B), lado]; };
      const lados = [1, -1].map(L => {
        const suf = L < 0 && (A.a2 || A.m2 || A.M2 || A.l2 || A.p2) ? '2' : '', [PA, PB] = esp(null, L), rot = [Math.cos(t * RAD) * L, Math.sin(t * RAD) * L];
        const om = [topo[0] + rot[0] * lo, topo[1] + rot[1] * lo + s], qd = [q[0] + rot[0] * lq, q[1] + rot[1] * lq];
        const esq = p => p && [p[0] * L, p[1]], mem = (raiz, nomes, comp, temSuf, lado) => { const sf = temSuf ? '2' : '', v = n => mix(PA[n + sf], PB[n + sf], k), ang = v(nomes.ang);
          if (ang) { const j = soma(raiz, dir(ang[0] * L, comp[0])); return {j, f: soma(j, dir(ang[1] * L, comp[1]))}; }
          const cx = q[0], esF = p => p && [cx + (p[0] - cx) * L, p[1]], rel = v(nomes.rel), alvo = rel ? soma(raiz, esq(rel)) : esF(v(nomes.fixo)), ex = v(nomes.meio); if (!alvo) return null;
          if (ex) return {j: nomes.meioRel ? soma(raiz, esq(ex)) : esF(ex), f: alvo};
          return junta(raiz, alvo, comp[0], comp[1], lado * L); };
        const temB = suf && (A.a2 || A.m2 || A.M2), temP = suf && (A.l2 || A.p2);
        const b = mem(om, NB, BR, temB, D.c || 1), p = mem(qd, NP, PE, temP, D.j || 1);
        if (p) p.pe = soma(p.f, [6 * L, 5]);
        return {om, qd, b, p};
      });
      o.d = lados[0]; o.e = lados[1]; o.ombro = topo; o.b1 = lados[0].b; o.b2 = lados[1].b; o.p1 = lados[0].p; o.p2 = lados[1].p;
    }
    return o;
  }

  // ---------- os desenhos ----------
  // v 'F' = visto de frente. onde = ponto que leva a carga (mao, ombro, quadril, tornozelo, joelho, pe). cabo = de onde sai o cabo ou o elástico. pivo = eixo da alavanca da máquina. ap = apoios [x1,y1,x2,y2]. alto = barra fixa.
  const PEB = {p: [100, 180]}, EMPE = {q: [100, 102], t: 0, p: [100, 180]};
  const X = (a, b) => Object.assign({}, a, b), par = (base, a, b, o) => Object.assign({A: X(base, a), B: X(base, b)}, o || {});
  const DEITA = {q: [122, 134], t: -90, p: [168, 180]}, INC = {q: [112, 144], t: -48, p: [156, 180]}, SENTA = {q: [84, 138], t: 0, p: [122, 180]}, FR = {q: [110, 102], p: [122, 180]}, FS = {q: [110, 142], k: [128, 146], p: [126, 180]};
  const BANCO = [[62, 143, 134, 143]], BINC = [[70, 112, 104, 152], [104, 152, 132, 152]], ASS = [[70, 147, 104, 147]], ENC = [[70, 147, 104, 147], [72, 92, 72, 140]], ASSF = [[92, 151, 128, 151]];
  const D = {
    // peito
    'supino': par(DEITA, {m: [4, -50], e: [6, -26]}, {m: [8, -13], e: [14, 11]}, {ap: BANCO, pivo: [30, 120], cabo: [74, 182]}),
    'supino-inclinado': par(INC, {m: [14, -49], e: [8, -24]}, {m: [16, -12], e: [16, 14]}, {ap: BINC, pivo: [30, 96], cabo: [60, 182]}),
    'supino-declinado': par({q: [112, 122], t: -106, k: [150, 118], p: [158, 152]}, {m: [4, -50], e: [6, -26]}, {m: [10, -13], e: [14, 11]}, {ap: [[56, 146, 124, 128]], pivo: [24, 110], cabo: [74, 182]}),
    'supino-sentado': par(SENTA, {m: [16, 6], e: [-8, 20]}, {m: [50, 4], e: [26, 8]}, {ap: ENC, pivo: [120, 40], cabo: [30, 84]}),
    'supino-em-pe': par(X(EMPE, {q: [96, 103], t: 8, p: [112, 180], p2: [78, 180]}), {m: [14, 8], e: [-10, 20]}, {m: [50, 2], e: [26, 6]}, {cabo: [18, 62]}),
    'crucifixo': {v: 'F', T: 0.01, lo: 18, cab: [0, 4], c: 1, A: {q: [110, 140], m: [8, -50], e: [14, -25]}, B: {q: [110, 140], m: [49, -8], e: [26, 3]}, ap: [[94, 151, 126, 151]], cabo: [206, 178]},
    'voador': {v: 'F', A: X(FS, {m: [46, 2], e: [27, 4]}), B: X(FS, {m: [-14, 6], e: [17, 12]}), ap: ASSF, encF: 1, pivoF: 20},
    'crossover': {v: 'F', A: X(FR, {t: 0, m: [46, -14], e: [27, -2]}), B: X(FR, {m: [-10, 42], e: [14, 22]}), cabo: [212, 12]},
    'crossover-medio': {v: 'F', A: X(FR, {m: [48, 2], e: [27, 4]}), B: X(FR, {m: [-14, 10], e: [16, 14]}), cabo: [214, 60]},
    'crossover-baixo': {v: 'F', A: X(FR, {m: [36, 38], e: [20, 18]}), B: X(FR, {m: [-12, -4], e: [14, 16]}), cabo: [214, 178]},
    'flexao': {A: {q: [98, 146], t: 68.5, p: [26, 174], f: 20, M: [142, 180]}, B: {q: [102, 168], t: 86, p: [26, 174], f: 20, M: [142, 180]}, onde: 'costas', cabo: null},
    'flexao-inclinada': {A: {q: [88, 128], t: 46, p: [34, 176], f: 40, M: [144, 134]}, B: {q: [94, 136], t: 54, p: [36, 176], f: 40, M: [144, 134]}, ap: [[128, 140, 176, 140]]},
    'flexao-declinada': {A: {q: [94, 128], t: 92, p: [18, 134], f: 0, M: [142, 180]}, B: {q: [94, 142], t: 104, p: [18, 134], f: 0, M: [142, 180]}, ap: [[4, 150, 38, 150]]},
    'flexao-joelhos': {A: {q: [102, 152], t: 60, k: [70, 176], p: [36, 166], f: -120, M: [146, 180]}, B: {q: [106, 166], t: 84, k: [70, 176], p: [36, 166], f: -120, M: [150, 180]}},
    'flexao-pino': {A: {q: [84, 92], t: 150, p: [26, 140], f: 0, M: [112, 180]}, B: {q: [84, 104], t: 152, p: [26, 140], f: 0, M: [122, 180]}, ap: [[6, 154, 40, 154]]},
    'paralelas': {A: {q: [100, 88], t: 12, l: [10, -60], M: [112, 90]}, B: {q: [92, 116], t: 26, l: [16, -55], M: [112, 90]}, ap: [[92, 94, 134, 94]], pivo: [40, 150], ajuda: 1},
    'mergulho-banco': {A: {q: [92, 128], t: -4, p: [160, 178], f: 150, M: [80, 134]}, B: {q: [98, 158], t: -6, p: [160, 178], f: 150, M: [80, 134]}, ap: [[44, 140, 86, 140]]},
    'pullover': par(DEITA, {a: [180, 176]}, {a: [262, 252]}, {ap: BANCO, cabo: [10, 178], pivo: [72, 134]}),
    // costas
    'puxada': {v: 'F', A: X(FS, {t: 0, M: [150, 46]}), B: X(FS, {M: [146, 92], e: [18, 24]}), ap: ASSF, barraT: 1, cabo: [110, 4]},
    'puxada-neutra': {v: 'F', A: X(FS, {M: [117, 44], e: [8, -26]}), B: X(FS, {M: [117, 100], e: [14, 24]}), ap: ASSF, barraT: 1, cabo: [110, 4]},
    'barra-fixa': {v: 'F', A: {q: [110, 98], l: [4, 2], M: [148, 4]}, B: {q: [110, 64], l: [4, 2], M: [148, 4], e: [19, 18]}, alto: 4, c: 1, ajuda: 1},
    'barra-fixa-fechada': {v: 'F', A: {q: [110, 102], l: [4, 2], M: [122, 4], e: [2, -26]}, B: {q: [110, 64], l: [4, 2], M: [122, 4], e: [12, 24]}, alto: 4, ajuda: 1},
    'remada-curvada': par({q: [80, 108], t: 62, p: [94, 180]}, {m: [0, 50]}, {m: [-18, 22]}, {pivo: [14, 180], cabo: [104, 182]}),
    'remada-baixa': {A: {q: [72, 142], t: 14, p: [146, 164], f: 170, m: [46, 16]}, B: {q: [72, 142], t: -6, p: [146, 164], f: 170, m: [16, 26]}, ap: [[54, 150, 100, 150], [156, 146, 162, 178]], cabo: [208, 122]},
    'remada-maquina': par(X(SENTA, {t: 6}), {m: [48, 10]}, {m: [12, 20]}, {ap: [[70, 147, 104, 147], [106, 92, 104, 122]], pivo: [150, 176], cabo: [208, 100]}),
    'remada-apoiada': par({q: [84, 128], t: 52, p: [60, 178], f: 88}, {m: [0, 50]}, {m: [-16, 20]}, {ap: [[92, 134, 140, 98], [116, 118, 116, 180]], pivo: [170, 176]}),
    'remada-unilateral': {A: {q: [70, 108], t: 72, p: [74, 180], k2: [84, 146], p2: [48, 142], f2: -90, m: [0, 50], M2: [132, 142]}, B: {q: [70, 108], t: 70, p: [74, 180], k2: [84, 146], p2: [48, 142], f2: -90, m: [-22, 18], M2: [132, 142]}, ap: [[40, 150, 150, 150]], cabo: [200, 170], pivo: [14, 180]},
    'remada-invertida': {A: {q: [116, 160], t: -72, p: [190, 176], f: 170, M: [68, 98]}, B: {q: [116, 138], t: -62, p: [190, 176], f: 170, M: [68, 98]}, barraP: 1, cabo: [68, 4], c: 1},
    'braco-reto': par({q: [84, 106], t: 22, p: [96, 180]}, {a: [128, 124]}, {a: [18, 14]}, {cabo: [206, 14], pivo: [102, 60]}),
    'encolhimento': {v: 'F', A: X(FR, {a: [8, 4], s: 0}), B: X(FR, {a: [8, 4], s: -10}), pivoF: 176, cabo: [150, 182]},
    'remada-alta': {v: 'F', A: X(FR, {m: [-6, 50]}), B: X(FR, {m: [-8, 10], e: [22, -8]}), cabo: [110, 182], pivoF: 176},
    'face-pull': par({q: [82, 103], t: -4, p: [100, 180], p2: [66, 180]}, {m: [50, -2]}, {m: [8, -16], e: [-14, 2]}, {cabo: [210, 44]}),
    'crucifixo-inverso': {v: 'F', T: 0.5, cab: [0, 14], A: {q: [110, 108], p: [122, 180], m: [-4, 48], e: [6, 26]}, B: {q: [110, 108], p: [122, 180], m: [49, 0], e: [26, -2]}, cabo: [6, 178]},
    'voador-inverso': {v: 'F', A: X(FS, {m: [-10, 6], e: [16, 12]}), B: X(FS, {m: [49, 0], e: [27, 2]}), ap: ASSF, pivoF: 20, cabo: [4, 60]},
    // ombros
    'desenvolvimento': {v: 'F', A: X(FS, {m: [14, -10], e: [20, 18]}), B: X(FS, {m: [4, -50], e: [13, -24]}), ap: ASSF, encF: 1, pivoF: 30, cabo: [170, 182]},
    'desenvolvimento-pe': {v: 'F', A: X(FR, {m: [10, -8], e: [18, 19]}), B: X(FR, {m: [4, -50], e: [12, -24]}), cabo: [150, 182], pivoF: 176},
    'desenvolvimento-um': {v: 'F', A: X(FR, {m: [10, -8], e: [18, 19], m2: [10, 48]}), B: X(FR, {m: [2, -50], e: [10, -24], m2: [10, 48]}), cabo: [150, 182], pivo: [200, 182]},
    'elevacao-lateral': {v: 'F', A: X(FR, {a: [8, 8]}), B: X(FR, {a: [86, 90]}), pivoF: 60, cabo: [6, 178]},
    'elevacao-lateral-um': {v: 'F', A: X(FR, {a: [6, 2], m2: [14, 34]}), B: X(FR, {a: [86, 90], m2: [14, 34]}), cabo: [6, 178]},
    'elevacao-y': {v: 'F', A: X(FR, {a: [10, 6]}), B: X(FR, {a: [146, 148]}), cabo: [6, 178]},
    'elevacao-frontal': par(EMPE, {a: [8, 6]}, {a: [90, 94]}, {cabo: [60, 180]}),
    'rotacao-externa': {v: 'F', A: X(FR, {e: [4, 27], m: [-20, 26], m2: [10, 48]}), B: X(FR, {e: [4, 27], m: [28, 26], m2: [10, 48]}), cabo: [4, 82]},
    'rotacao-interna': {v: 'F', A: X(FR, {e: [4, 27], m: [28, 26], m2: [10, 48]}), B: X(FR, {e: [4, 27], m: [-20, 26], m2: [10, 48]}), cabo: [214, 82]},
    'rotacao-alta': {v: 'F', A: X(FR, {e: [27, 0], m: [32, 24]}), B: X(FR, {e: [27, 0], m: [31, -25]}), cabo: [110, 178]},
    // bíceps e antebraço
    'rosca': par(EMPE, {a: [0, 10]}, {a: [10, 142]}, {cabo: [150, 180], pivo: [96, 82]}),
    'rosca-alternada': par(EMPE, {a: [0, 10], a2: [10, 138]}, {a: [10, 138], a2: [0, 10]}, {cabo: [150, 180]}),
    'rosca-scott': par({q: [70, 138], t: 16, p: [112, 180]}, {a: [52, 58]}, {a: [52, 172]}, {ap: [[54, 147, 86, 147], [88, 96, 116, 124], [112, 122, 112, 180]], pivo: [105, 110], cabo: [200, 178]}),
    'rosca-inclinada': par({q: [104, 144], t: -38, p: [148, 180]}, {a: [-6, 0]}, {a: [-2, 128]}, {ap: [[70, 100, 98, 152], [98, 152, 126, 152]], cabo: [40, 180]}),
    'rosca-concentrada': par({q: [76, 142], t: 44, p: [120, 180], p2: [132, 180]}, {a: [-2, 6]}, {a: [-2, 134]}, {ap: [[58, 151, 96, 151]], cabo: [180, 180]}),
    'rosca-aranha': par({q: [84, 130], t: 48, p: [58, 178]}, {a: [0, 4]}, {a: [4, 132]}, {ap: [[92, 136, 136, 98], [114, 118, 114, 180]], cabo: [190, 178]}),
    'rosca-alta': {v: 'F', A: X(FR, {a: [88, 92]}), B: X(FR, {a: [90, 218]}), cabo: [214, 40]},
    'rosca-punho': par({q: [70, 138], t: 34, p: [112, 180]}, {e: [6, 27], m: [30, 30], u: 40}, {e: [6, 27], m: [30, 30], u: 140}, {ap: [[52, 147, 88, 147]], cabo: [170, 180]}),
    'rosca-punho-inversa': par({q: [70, 138], t: 34, p: [112, 180]}, {e: [6, 27], m: [30, 30], u: 30}, {e: [6, 27], m: [30, 30], u: 125}, {ap: [[52, 147, 88, 147]], cabo: [170, 180]}),
    // tríceps
    'triceps-polia': par({q: [98, 102], t: 8, p: [100, 180]}, {a: [6, 112]}, {a: [2, 6]}, {cabo: [140, 6], pivo: [100, 82]}),
    'triceps-frances': par(SENTA, {a: [168, 322]}, {a: [174, 184]}, {ap: ENC, cabo: [40, 178], pivo: [84, 62]}),
    'triceps-frances-pe': par(X(EMPE, {q: [100, 104], p: [112, 180], p2: [84, 180]}), {a: [162, 312]}, {a: [170, 180]}, {cabo: [30, 178]}),
    'triceps-testa': par(DEITA, {a: [184, 180]}, {a: [192, 296]}, {ap: BANCO, cabo: [14, 176], pivo: [68, 108]}),
    'triceps-coice': par({q: [78, 110], t: 66, p: [92, 180], p2: [66, 180]}, {a: [-74, 6]}, {a: [-76, -78]}, {cabo: [200, 120]}),
    'triceps-cruzado': {v: 'F', A: X(FR, {e: [22, 14], m: [2, 6]}), B: X(FR, {e: [22, 16], m: [40, 34]}), cabo: [6, 40]},
    // pernas
    'agachamento': par(PEB, {q: [100, 102], t: 4, m: [2, 3], e: [-10, 21]}, {q: [74, 142], t: 36, m: [6, 2], e: [-16, 16]}, {onde: 'ombro', pivo: [20, 60]}),
    'agachamento-frente': par(PEB, {q: [100, 102], t: 0, m: [13, 8], e: [14, 24]}, {q: [76, 142], t: 22, m: [15, 6], e: [18, 22]}, {cabo: [100, 182], onde: 'mao', pivo: [170, 178]}),
    'agachamento-livre': par(PEB, {q: [100, 102], t: 0, a: [6, 8]}, {q: [74, 142], t: 34, a: [84, 88]}, {}),
    'agachamento-lados': par(PEB, {q: [100, 102], t: 2, a: [0, 2]}, {q: [76, 140], t: 34, a: [2, 4]}, {cabo: [100, 182]}),
    'agachamento-alto': par(PEB, {q: [100, 102], t: 0, a: [176, 178]}, {q: [78, 142], t: 22, a: [172, 174]}, {}),
    'sentar-parede': {A: {q: [62, 142], t: 0, p: [101, 180], a: [10, 40]}, B: {q: [62, 140], t: 0, p: [101, 180], a: [10, 44]}, ap: [[50, 40, 50, 184]]},
    'agachamento-sumo': {v: 'F', A: {q: [110, 106], p: [142, 178], m: [-10, 48]}, B: {q: [110, 142], p: [142, 178], k: [146, 142], m: [-10, 48]}, onde: 'mao', central: 1},
    'agachamento-lateral': {v: 'F', A: {q: [110, 104], p: [146, 178], p2: [146, 178], m: [-10, 14], e: [8, 24]}, B: {q: [136, 142], p: [146, 178], k: [152, 142], p2: [172, 178], k2: [154, 160], m: [-10, 14], e: [8, 24]}, central: 1},
    'agachamento-unilateral': {A: {q: [100, 102], t: 2, p: [100, 180], l2: [24, 8], a: [30, 34]}, B: {q: [74, 144], t: 36, p: [100, 180], l2: [92, 86], a: [86, 88]}},
    'agachamento-preso': {A: {q: [92, 102], t: -2, p: [96, 180], m: [50, 0]}, B: {q: [64, 142], t: 18, p: [96, 180], m: [50, -14]}, cabo: [206, 40]},
    'hack': {A: {q: [92, 104], t: -22, p: [120, 176], m: [6, 6], e: [4, 24]}, B: {q: [72, 142], t: -22, p: [120, 176], m: [6, 6], e: [4, 24]}, ap: [[52, 40, 106, 184]], onde: 'ombro', trilho: 1},
    'leg-press': {A: {q: [72, 152], t: -46, p: [124, 100], f: 215, m: [26, 40]}, B: {q: [72, 152], t: -46, p: [98, 122], f: 215, m: [26, 40]}, ap: [[30, 108, 64, 160], [64, 160, 86, 164]], onde: 'pe', plataforma: 1},
    'leg-press-alto': {A: {q: [72, 152], t: -46, p: [116, 93], f: 215, m: [26, 40]}, B: {q: [72, 152], t: -46, p: [92, 114], f: 215, m: [26, 40]}, ap: [[30, 108, 64, 160], [64, 160, 86, 164]], onde: 'pe', plataforma: 1},
    'leg-press-horizontal': {A: {q: [60, 146], t: -16, p: [134, 138], f: 178, m: [16, 40]}, B: {q: [60, 146], t: -16, p: [106, 138], f: 178, m: [16, 40]}, ap: [[40, 96, 50, 152], [50, 154, 84, 154]], onde: 'pe', plataforma: 2},
    'extensora': {A: {q: [76, 134], t: -8, l: [88, 2], m: [4, 44]}, B: {q: [76, 134], t: -8, l: [88, 84], m: [4, 44]}, ap: [[62, 88, 68, 138], [66, 143, 110, 143]], onde: 'tornozelo', pivoJ: 1, cabo: [40, 178]},
    'flexora-deitada': {A: {q: [98, 134], t: 90, l: [-90, -88], f: 0, m: [22, 14]}, B: {q: [98, 134], t: 90, l: [-90, -196], m: [22, 14]}, ap: [[72, 144, 164, 144]], onde: 'tornozelo', pivoJ: 1, cabo: [6, 176]},
    'flexora-sentada': {A: {q: [76, 134], t: -8, l: [88, 82], m: [4, 44]}, B: {q: [76, 134], t: -8, l: [88, -14], m: [4, 44]}, ap: [[62, 88, 68, 138], [66, 143, 104, 143]], onde: 'tornozelo', pivoJ: 1, cabo: [208, 130]},
    'flexora-em-pe': {A: {q: [100, 102], t: 10, p2: [100, 180], l: [0, -4], m: [44, 4]}, B: {q: [100, 102], t: 10, p2: [100, 180], l: [-4, -104], m: [44, 4]}, ap: [[158, 56, 158, 100]], onde: 'tornozelo', pivoJ: 1, cabo: [206, 178]},
    'nordica': {A: {q: [84, 136], t: 0, k: [84, 176], p: [46, 172], f: -80, m: [12, 18], e: [-6, 22]}, B: {q: [116, 152], t: 56, k: [84, 176], p: [46, 172], f: -80, m: [24, 22], e: [2, 24]}, ap: [[34, 160, 48, 160]]},
    'flexora-bola': {A: {q: [104, 156], t: -104, p: [176, 150], f: 180, a: [80, 84]}, B: {q: [100, 142], t: -124, p: [134, 146], f: 180, a: [80, 84]}, bola: 1, cabo: [190, 4]},
    'afundo': {A: {q: [96, 106], t: 2, p: [128, 180], p2: [58, 174], f2: 40, a: [0, 2]}, B: {q: [96, 140], t: 4, p: [128, 180], p2: [54, 174], f2: 30, a: [0, 2]}, onde: 'mao', cabo: [128, 182]},
    'afundo-barra': {A: {q: [96, 106], t: 2, p: [128, 180], p2: [58, 174], f2: 40, m: [2, 3], e: [-10, 21]}, B: {q: [96, 140], t: 6, p: [128, 180], p2: [54, 174], f2: 30, m: [2, 3], e: [-10, 21]}, onde: 'ombro'},
    'afundo-atras': {A: {q: [104, 102], t: 0, p: [112, 180], p2: [96, 180], a: [0, 2]}, B: {q: [96, 140], t: 8, p: [112, 180], p2: [44, 172], f2: 30, a: [0, 2]}, onde: 'mao'},
    'bulgaro': {A: {q: [96, 106], t: 4, p: [122, 180], p2: [44, 138], f2: -60, a: [0, 2]}, B: {q: [88, 140], t: 16, p: [122, 180], p2: [44, 138], f2: -60, a: [0, 2]}, ap: [[18, 148, 56, 148]], onde: 'mao'},
    'subida-banco': {A: {q: [92, 104], t: 14, p: [124, 148], f: 90, p2: [78, 180], a: [0, 2]}, B: {q: [122, 72], t: 2, p: [124, 148], f: 90, p2: [112, 148], a: [0, 2]}, ap: [[104, 158, 156, 158]], onde: 'mao'},
    'terra': par({}, {q: [100, 102], t: 0, p: [100, 180], m: [6, 51]}, {q: [70, 128], t: 56, p: [92, 180], m: [-4, 52]}, {solo: 1, cabo: [110, 182], pivo: [14, 182]}),
    'terra-sumo': {v: 'F', A: {q: [110, 106], p: [146, 178], m: [-6, 50]}, B: {q: [110, 138], p: [146, 178], k: [146, 146], m: [-6, 50]}, chaoB: 1},
    'stiff': par({}, {q: [100, 102], t: 0, p: [100, 180], m: [6, 51]}, {q: [82, 106], t: 78, p: [98, 180], m: [-2, 51]}, {cabo: [18, 178]}),
    'stiff-unilateral': {A: {q: [100, 102], t: 0, p: [100, 180], l2: [-4, -20], a: [4, 4]}, B: {q: [96, 104], t: 78, p: [100, 180], l2: [-78, -84], a: [0, 0]}, cabo: [150, 182]},
    'bom-dia': par({}, {q: [100, 102], t: 0, p: [100, 180], m: [2, 3], e: [-10, 21]}, {q: [80, 106], t: 72, p: [98, 180], m: [6, -2], e: [6, 22]}, {onde: 'ombro', cabo: [104, 182]}),
    'puxada-entre-pernas': {A: {q: [78, 110], t: 66, p: [98, 180], a: [-44, -40]}, B: {q: [100, 102], t: 0, p: [100, 180], a: [10, 6]}, cabo: [6, 172]},
    'balanco': {A: {q: [80, 114], t: 62, p: [98, 180], a: [-36, -34]}, B: {q: [100, 102], t: 0, p: [100, 180], a: [84, 86]}},
    'elevacao-pelvica': {A: {q: [96, 162], t: -48, p: [146, 180], m: [28, 28]}, B: {q: [108, 131], t: -88, p: [146, 180], m: [44, 0]}, ap: [[36, 138, 72, 138], [40, 138, 40, 182]], onde: 'quadril', cabo: [146, 182], pivo: [40, 172]},
    'elevacao-pelvica-um': {A: {q: [96, 162], t: -48, p: [146, 180], l2: [104, 70], m: [6, -10], e: [22, -6]}, B: {q: [108, 131], t: -88, p: [146, 180], l2: [124, 70], m: [6, -10], e: [22, -6]}, ap: [[36, 138, 72, 138], [40, 138, 40, 182]], onde: 'quadril'},
    'ponte': {A: {q: [108, 174], t: -90, p: [144, 180], a: [84, 88]}, B: {q: [102, 148], t: -122, p: [144, 180], a: [84, 88]}, onde: 'quadril', cabo: [144, 182]},
    'ponte-um': {A: {q: [108, 174], t: -90, p: [144, 180], l2: [110, 100], a: [84, 88]}, B: {q: [102, 148], t: -122, p: [144, 180], l2: [128, 122], a: [84, 88]}, onde: 'quadril'},
    'coice-pe': {A: {q: [96, 102], t: 16, p2: [100, 180], l: [6, 0], m: [44, 14]}, B: {q: [96, 102], t: 24, p2: [100, 180], l: [-48, -50], m: [40, 8]}, ap: [[158, 68, 158, 104]], onde: 'tornozelo', cabo: [206, 176], pivo: [96, 102]},
    'coice-quatro': {A: {q: [78, 138], t: 82, k: [80, 178], p: [44, 176], f: -60, k2: [80, 178], p2: [44, 176], f2: -60, M: [128, 180]}, B: {q: [78, 138], t: 82, k: [40, 126], p: [30, 90], f: -140, k2: [80, 178], p2: [44, 176], f2: -60, M: [128, 180]}, onde: 'tornozelo', cabo: [140, 178]},
    'hidrante': {v: 'F', T: 0.6, cab: [0, 8], lo: 17, A: {q: [110, 136], k: [120, 178], p: [120, 172], k2: [120, 178], p2: [120, 172], m: [0, 70], e: [0, 34]}, B: {q: [110, 136], k: [156, 142], p: [150, 168], k2: [120, 178], p2: [120, 172], m: [0, 70], e: [0, 34]}, onde: 'joelho'},
    'abdutora': {v: 'F', A: X(FS, {k: [118, 146], p: [118, 180], m: [2, 44]}), B: X(FS, {k: [148, 146], p: [152, 178], m: [2, 44]}), ap: ASSF, encF: 1, onde: 'joelho'},
    'adutora': {v: 'F', A: X(FS, {k: [148, 146], p: [152, 178], m: [2, 44]}), B: X(FS, {k: [118, 146], p: [118, 180], m: [2, 44]}), ap: ASSF, encF: 1, onde: 'joelho'},
    'abducao-pe': {v: 'F', A: {q: [104, 102], l: [2, 0], p2: [112, 180], m: [8, 44]}, B: {q: [104, 102], l: [42, 44], p2: [112, 180], m: [8, 44]}, onde: 'tornozelo', cabo: [6, 176], pivo: [104, 98]},
    'aducao-pe': {v: 'F', A: {q: [104, 102], l: [36, 38], p2: [112, 180], m: [8, 44]}, B: {q: [104, 102], l: [-12, -14], p2: [112, 180], m: [8, 44]}, onde: 'tornozelo', cabo: [214, 176]},
    'abducao-deitado': {v: 'F', gira: 90, A: {q: [100, 110], l: [-2, -2], l2: [2, 2], m: [8, 40]}, B: {q: [100, 110], l: [-2, -2], l2: [42, 42], m: [8, 40]}, onde: 'tornozelo2'},
    'concha': {v: 'F', T: 1, A: X(FS, {k: [118, 146], p: [118, 180], m: [2, 44]}), B: X(FS, {k: [146, 144], p: [120, 178], m: [2, 44]}), onde: 'joelho'},
    'passo-lateral': {v: 'F', A: {q: [104, 116], p: [116, 180], p2: [116, 180], m: [-10, 14], e: [10, 22]}, B: {q: [116, 116], p: [146, 180], p2: [138, 180], m: [-10, 14], e: [10, 22]}, onde: 'joelho'},
    // panturrilha
    'panturrilha-pe': par({t: 0, f: 88}, {q: [100, 96], p: [100, 174], f: 60, m: [2, 3], e: [-10, 21]}, {q: [100, 82], p: [104, 160], f: 24, m: [2, 3], e: [-10, 21]}, {onde: 'ombro', degrau: 1, pivo: [30, 40], ap: [[104, 180, 126, 180]]}),
    'panturrilha-livre': par({t: 0}, {q: [100, 96], p: [100, 174], f: 60, a: [2, 4]}, {q: [100, 82], p: [104, 160], f: 24, a: [2, 4]}, {onde: 'mao', ap: [[104, 180, 126, 180]]}),
    'panturrilha-um': par({t: 0}, {q: [100, 96], p: [100, 174], f: 60, l2: [14, -70], a: [2, 4], a2: [70, 74]}, {q: [100, 82], p: [104, 160], f: 24, l2: [14, -70], a: [2, 4], a2: [70, 74]}, {onde: 'mao', ap: [[104, 180, 126, 180]]}),
    'panturrilha-sentado': {A: {q: [70, 138], t: 4, k: [110, 138], p: [106, 174], f: 60, m: [34, 38]}, B: {q: [70, 138], t: 4, k: [110, 126], p: [108, 162], f: 24, m: [34, 28]}, ap: [[54, 147, 90, 147], [112, 181, 132, 181]], onde: 'joelho', pivo: [160, 150]},
    'panturrilha-leg-press': {A: {q: [72, 152], t: -46, p: [122, 98], f: 180, m: [26, 40]}, B: {q: [72, 152], t: -46, p: [122, 98], f: 142, m: [26, 40]}, ap: [[30, 108, 64, 160], [64, 160, 86, 164]], onde: 'pe', plataforma: 1},
    'panturrilha-burro': par({t: 82}, {q: [82, 96], p: [82, 174], f: 60, M: [142, 128]}, {q: [82, 82], p: [86, 160], f: 24, M: [142, 128]}, {onde: 'quadril', ap: [[86, 180, 108, 180], [126, 134, 160, 134]], pivo: [20, 60]}),
    'tibial': par({t: -6}, {q: [84, 104], p: [96, 180], f: 88, a: [4, 6]}, {q: [84, 104], p: [96, 180], f: 128, a: [4, 6]}, {onde: 'pe', ap: [[62, 40, 62, 184]]}),
    // abdômen e lombar
    'abdominal': {A: {q: [112, 174], t: -90, p: [150, 180], e: [-14, -16], m: [-14, -4]}, B: {q: [112, 174], t: -58, p: [150, 180], e: [2, -24], m: [-10, -14]}, onde: 'peito', cabo: [6, 172]},
    'abdominal-completo': {A: {q: [104, 172], t: -90, p: [146, 180], m: [14, -12]}, B: {q: [104, 170], t: 8, p: [146, 180], m: [18, 8]}, onde: 'peito'},
    'abdominal-declinado': {A: {q: [104, 128], t: -112, k: [138, 108], p: [152, 142], m: [14, -10]}, B: {q: [104, 128], t: -42, k: [138, 108], p: [152, 142], m: [14, 6]}, ap: [[50, 158, 112, 134], [112, 134, 138, 118]], onde: 'peito'},
    'abdominal-bola': {A: {q: [104, 138], t: -112, p: [150, 180], e: [-14, -16], m: [-14, -4]}, B: {q: [104, 138], t: -62, p: [150, 180], e: [2, -24], m: [-10, -14]}, bolaC: [88, 158, 24]},
    'abdominal-maquina': {A: {q: [84, 138], t: -4, p: [122, 176], m: [10, -8], e: [16, 14]}, B: {q: [84, 138], t: 42, p: [122, 176], m: [10, -2], e: [18, 14]}, ap: ENC, onde: 'mao', pivo: [84, 118], cabo: [60, 6]},
    'abdominal-polia': {A: {q: [76, 142], t: 14, k: [92, 178], p: [56, 176], f: -60, m: [12, -14], e: [20, 8]}, B: {q: [72, 142], t: 88, k: [92, 178], p: [56, 176], f: -60, m: [14, 4], e: [6, 22]}, cabo: [150, 6]},
    'infra': {A: {q: [112, 174], t: -90, l: [92, 90], a: [84, 88]}, B: {q: [112, 174], t: -90, l: [176, 174], a: [84, 88]}, onde: 'tornozelo', ap2: 1},
    'infra-joelhos': {A: {q: [112, 172], t: -90, l: [120, 60], a: [84, 88]}, B: {q: [108, 164], t: -98, l: [208, 120], a: [84, 88]}, onde: 'tornozelo'},
    'suspenso': {A: {q: [100, 98], t: 0, l: [2, 0], M: [100, -1]}, B: {q: [104, 95], t: -14, l: [92, 90], M: [100, -1]}, altoP: 1, onde: 'tornozelo'},
    'suspenso-joelhos': {A: {q: [100, 98], t: 0, l: [4, -4], M: [100, -1]}, B: {q: [104, 95], t: -14, l: [118, 10], M: [100, -1]}, altoP: 1, onde: 'tornozelo'},
    'cadeira-romana': {A: {q: [92, 96], t: 0, l: [2, 0], e: [4, 26], m: [28, 26]}, B: {q: [92, 96], t: 0, l: [96, 20], e: [4, 26], m: [28, 26]}, ap: [[80, 46, 80, 100], [92, 84, 126, 84]]},
    'prancha': {A: {q: [98, 152], t: 78, p: [24, 176], f: 20, e: [0, 26], m: [24, 27]}, B: {q: [98, 150], t: 79, p: [24, 176], f: 20, e: [0, 26], m: [24, 27]}, onde: 'costas'},
    'prancha-alta': {A: {q: [98, 146], t: 68.5, p: [26, 174], f: 20, M: [142, 180]}, B: {q: [98, 144], t: 68.5, p: [26, 174], f: 20, M: [142, 180]}},
    'prancha-toque': {A: {q: [98, 146], t: 68.5, p: [26, 174], f: 20, M: [142, 180], M2: [142, 180]}, B: {q: [98, 146], t: 68.5, p: [26, 174], f: 20, M: [142, 180], M2: [128, 132]}},
    'prancha-lateral': {A: {q: [96, 154], t: 72, p: [24, 176], f: 60, e: [2, 26], m: [22, 28], a2: [180, 180]}, B: {q: [96, 148], t: 66, p: [24, 176], f: 60, e: [2, 26], m: [22, 28], a2: [180, 180]}},
    'escalador': {A: {q: [98, 142], t: 66, l: [96, -40], p2: [26, 174], f2: 20, M: [142, 180]}, B: {q: [98, 142], t: 66, l: [-60, -62], p2: [92, 172], f2: 60, M: [142, 180]}},
    'roda': {A: {q: [76, 142], t: 38, k: [80, 178], p: [44, 176], f: -60, M: [124, 170]}, B: {q: [104, 152], t: 74, k: [80, 178], p: [44, 176], f: -60, M: [186, 172]}, roda: 1, cabo: [150, 4], c: 1},
    'bicicleta': {A: {q: [112, 172], t: -64, l: [150, 60], l2: [98, 96], e: [2, -24], m: [-10, -14]}, B: {q: [112, 172], t: -64, l: [98, 96], l2: [150, 60], e: [2, -24], m: [-10, -14]}},
    'canivete': {A: {q: [112, 172], t: -90, l: [92, 92], a: [264, 266]}, B: {q: [112, 170], t: -40, l: [138, 138], a: [116, 116]}, onde: 'mao'},
    'inseto': {A: {q: [112, 174], t: -90, l: [176, 90], l2: [176, 90], a: [180, 180], a2: [180, 180]}, B: {q: [112, 174], t: -90, l: [100, 96], l2: [176, 90], a: [256, 258], a2: [180, 180]}},
    'perdigueiro': {A: {q: [78, 138], t: 82, k: [80, 178], p: [44, 176], f: -60, k2: [80, 178], p2: [44, 176], f2: -60, M: [128, 180], M2: [128, 180]}, B: {q: [78, 138], t: 84, k: [42, 132], p: [12, 128], f: -20, k2: [80, 178], p2: [44, 176], f2: -60, M: [174, 118], M2: [128, 180]}},
    'giro': {v: 'F', A: {q: [110, 160], T: 1, k: [126, 140], p: [122, 172], m: [-34, 28], m2: [2, 28]}, B: {q: [110, 160], k: [126, 140], p: [122, 172], m: [2, 28], m2: [-34, 28]}, central: 1, cabo: [6, 120]},
    'flexao-lateral': {v: 'F', A: X(FR, {t: 0, m: [6, 50], m2: [6, 50]}), B: X(FR, {t: 26, m: [12, 48], m2: [0, 50]}), umaMao: 1, cabo: [200, 180]},
    'pallof': {v: 'F', A: X(FR, {m: [-14, 16], e: [10, 20]}), B: X(FR, {m: [-14, 2], e: [6, 6]}), central: 1, cabo: [6, 74]},
    'lenhador': {v: 'F', A: X(FR, {t: -6, m: [18, -34], m2: [-52, -34]}), B: X(FR, {t: 8, m: [-46, 44], m2: [14, 44]}), central: 1, cabo: [208, 8]},
    'lenhador-baixo': {v: 'F', A: X(FR, {t: 8, m: [-46, 44], m2: [14, 44]}), B: X(FR, {t: -6, m: [18, -34], m2: [-52, -34]}), central: 1, cabo: [6, 178]},
    'rotacao-tronco': {v: 'F', A: X(FS, {m: [-32, 10], m2: [4, 10]}), B: X(FS, {m: [4, 10], m2: [-32, 10]}), ap: ASSF, central: 1, pivoF: 30, cabo: [6, 96]},
    'lombar': {A: {q: [104, 122], t: 128, l: [-42, -40], m: [6, 12], e: [18, -4]}, B: {q: [104, 122], t: 50, l: [-42, -40], m: [6, 12], e: [18, 4]}, ap: [[78, 146, 104, 134], [40, 170, 52, 184]], onde: 'peito'},
    'lombar-maquina': {A: {q: [84, 138], t: 44, p: [122, 176], m: [14, 12], e: [6, 22]}, B: {q: [84, 138], t: -12, p: [122, 176], m: [14, 12], e: [6, 22]}, ap: ASS, onde: 'costas', pivo: [84, 132]},
    'super-homem': {A: {q: [96, 172], t: 92, l: [-90, -90], f: -90, a: [92, 92]}, B: {q: [96, 172], t: 76, l: [-104, -106], f: -100, a: [106, 108]}},
    // corpo inteiro
    'caminhada': {A: {q: [100, 104], t: 2, p: [124, 180], p2: [76, 176], f2: 60, a: [2, 4]}, B: {q: [104, 104], t: 2, p: [80, 176], f: 60, p2: [128, 180], a: [2, 4]}, onde: 'mao'},
    'caminhada-alta': {A: {q: [100, 104], t: 2, p: [124, 180], p2: [76, 176], f2: 60, a: [178, 180]}, B: {q: [104, 104], t: 2, p: [80, 176], f: 60, p2: [128, 180], a: [178, 180]}, onde: 'mao'},
    'treno': {A: {q: [70, 116], t: 56, p: [84, 176], p2: [28, 174], f2: 40, m: [48, 4]}, B: {q: [84, 116], t: 56, p: [42, 174], f: 40, p2: [100, 176], m: [48, 4]}, treno: 1},
    'treno-puxar': {A: {q: [70, 122], t: -16, p: [100, 180], p2: [64, 180], m: [48, 16]}, B: {q: [60, 122], t: -16, p: [70, 180], p2: [84, 180], m: [48, 16]}, treno: 2},
    'agachar-empurrar': par(PEB, {q: [76, 142], t: 22, m: [15, 2], e: [18, 20]}, {q: [100, 102], t: 0, a: [176, 180]}, {}),
    'arranque': par(PEB, {q: [72, 128], t: 54, m: [-2, 52]}, {q: [100, 102], t: 0, m: [2, -51]}, {}),
    'levantar-ombro': par(PEB, {q: [72, 128], t: 54, m: [-2, 52]}, {q: [96, 112], t: 4, m: [14, 2], e: [20, 18]}, {}),
    'burpee': {A: {q: [98, 160], t: 78, p: [30, 176], f: 20, M: [146, 180]}, B: {q: [104, 88], t: 0, p: [104, 166], f: 40, M: [106, 0]}, c: -1},
    'salto': {A: {q: [62, 134], t: 40, p: [78, 180], a: [-40, -30]}, B: {q: [132, 100], t: 26, p: [146, 148], f: 90, a: [70, 90]}, ap: [[120, 158, 176, 158], [124, 158, 124, 184], [172, 158, 172, 184]], livre: 1},
    'urso': {A: {q: [76, 124], t: 86, p: [70, 176], f: 40, p2: [48, 176], f2: 40, M: [126, 180], M2: [146, 180]}, B: {q: [84, 124], t: 86, p: [54, 176], f: 40, p2: [80, 176], f2: 40, M: [152, 180], M2: [132, 180]}},
    'levantar-turco': {A: {q: [96, 140], t: 2, p: [128, 180], p2: [54, 174], f2: 30, a: [180, 180], a2: [30, 60]}, B: {q: [100, 102], t: 0, p: [112, 180], p2: [88, 180], f2: 88, a: [180, 180], a2: [8, 10]}},
    'arremesso-bola': {A: {q: [100, 102], t: -4, p: [100, 180], a: [176, 184]}, B: {q: [78, 126], t: 50, p: [100, 180], a: [30, 20]}},
    'ondas': {A: {q: [82, 118], t: 28, p: [100, 180], a: [40, 100], a2: [30, 60]}, B: {q: [82, 118], t: 28, p: [100, 180], a: [30, 60], a2: [40, 100]}, cordas: 1, livre: 1},
    // variações que mudam o ponto de apoio ou o caminho
    'suspenso-parado': {A: {q: [100, 98], t: 0, l: [2, 0], M: [100, -1]}, B: {q: [100, 95], t: 0, l: [2, 0], M: [100, -1], s: 3}, altoP: 1},
    'paralelas-maquina': par(X(SENTA, {t: 6}), {m: [10, 14], e: [-14, 14]}, {m: [8, 50], e: [0, 26]}, {ap: ENC, pivo: [170, 120]}),
    'agachamento-cinto': par(PEB, {q: [100, 102], t: 0, a: [14, 60]}, {q: [74, 142], t: 26, a: [40, 90]}, {onde: 'quadril', pivo: [176, 176]}),
    'sissy': {A: {q: [100, 102], t: 0, p: [100, 172], f: 60, a: [6, 10], a2: [60, 100]}, B: {q: [100, 130], t: -46, k: [132, 146], p: [100, 168], f: 40, a: [6, 10], a2: [60, 100]}},
    'salto-vertical': {A: {q: [76, 140], t: 36, p: [100, 180], a: [-40, -30]}, B: {q: [100, 78], t: 0, p: [100, 156], f: 30, a: [120, 140]}},
    'nordica-inversa': {A: {q: [92, 138], t: 0, k: [92, 176], p: [54, 174], f: -80, m: [12, 18], e: [-4, 22]}, B: {q: [64, 146], t: -50, k: [92, 176], p: [54, 174], f: -80, m: [16, 20], e: [0, 24]}},
    'afundo-atras-barra': {A: {q: [104, 102], t: 0, p: [112, 180], p2: [96, 180], m: [2, 3], e: [-10, 21]}, B: {q: [96, 140], t: 8, p: [112, 180], p2: [44, 172], f2: 30, m: [2, 3], e: [-10, 21]}, onde: 'ombro'},
    'bulgaro-barra': {A: {q: [96, 106], t: 4, p: [122, 180], p2: [44, 138], f2: -60, m: [2, 3], e: [-10, 21]}, B: {q: [88, 140], t: 16, p: [122, 180], p2: [44, 138], f2: -60, m: [2, 3], e: [-10, 21]}, ap: [[18, 148, 56, 148]], onde: 'ombro'},
    'subida-banco-barra': {A: {q: [92, 104], t: 14, p: [124, 148], f: 90, p2: [78, 180], m: [2, 3], e: [-10, 21]}, B: {q: [122, 72], t: 2, p: [124, 148], f: 90, p2: [112, 148], m: [2, 3], e: [-10, 21]}, ap: [[104, 158, 156, 158]], onde: 'ombro'},
    'sumo-barra': {v: 'F', A: {q: [110, 106], p: [142, 178], m: [20, 2], e: [14, 22]}, B: {q: [110, 142], p: [142, 178], k: [146, 142], m: [20, 2], e: [14, 22]}},
    'terra-alto': par({}, {q: [76, 112], t: 50, p: [92, 180], m: [2, 51]}, {q: [100, 102], t: 0, p: [100, 180], m: [6, 51]}, {ap: [[96, 148, 140, 148], [118, 148, 118, 184]]}),
    'hiper-invertida': {A: {q: [96, 128], t: 90, l: [0, 0], M: [150, 152]}, B: {q: [96, 128], t: 90, l: [-90, -90], M: [150, 152]}, ap: [[98, 140, 168, 140], [134, 140, 134, 184]], onde: 'tornozelo', pivo: [96, 122]},
    'ponta-pe': {A: {q: [70, 160], t: -14, l: [94, 94], f: 176, m: [30, 30]}, B: {q: [70, 160], t: -14, l: [94, 94], f: 118, m: [30, 30]}, onde: 'pe', cabo: [84, 122]},
    'pular-corda': {v: 'F', A: X(FR, {m: [22, 38], e: [8, 26]}), B: {q: [110, 90], p: [118, 166], m: [22, 38], e: [8, 26]}, corda: 1},
    'abdominal-polia-pe': {A: {q: [96, 104], t: 4, p: [100, 180], m: [8, -8], e: [18, 14]}, B: {q: [84, 106], t: 52, p: [100, 180], m: [8, 0], e: [14, 20]}, cabo: [40, 6]},
    'abdominal-pes-altos': {A: {q: [112, 174], t: -90, k: [116, 134], p: [154, 134], f: 178, e: [-14, -16], m: [-14, -4]}, B: {q: [112, 174], t: -58, k: [116, 134], p: [154, 134], f: 178, e: [2, -24], m: [-10, -14]}, ap: [[126, 146, 178, 146], [152, 146, 152, 184]], onde: 'peito'},
    'canivete-alto': {A: {q: [112, 174], t: -90, l: [176, 176], a: [170, 170]}, B: {q: [112, 174], t: -56, l: [176, 176], a: [142, 142]}},
    'recolhimento-sentado': {A: {q: [84, 138], t: -26, l: [80, 78], M: [56, 142]}, B: {q: [84, 138], t: -10, l: [128, 40], M: [56, 142]}, ap: [[46, 148, 98, 148], [72, 148, 72, 184]]},
    'tesoura': {A: {q: [112, 174], t: -90, l: [100, 100], l2: [124, 124], a: [84, 88]}, B: {q: [112, 174], t: -90, l: [124, 124], l2: [100, 100], a: [84, 88]}},
    'suspenso-alto': {A: {q: [100, 98], t: 0, l: [2, 0], M: [100, -1]}, B: {q: [119, 69], t: -58, l: [186, 202], M: [100, -1]}, altoP: 1},
    'cadeira-romana-reta': {A: {q: [92, 96], t: 0, l: [2, 0], e: [4, 26], m: [28, 26]}, B: {q: [92, 96], t: 0, l: [90, 88], e: [4, 26], m: [28, 26]}, ap: [[80, 46, 80, 100], [92, 84, 126, 84]]},
    'recolhimento-prancha': {A: {q: [98, 138], t: 74, p: [22, 148], f: -60, M: [142, 180]}, B: {q: [92, 124], t: 62, k: [114, 156], p: [78, 148], f: -60, M: [142, 180]}, onde: 'tornozelo', cabo: [50, 4], bola: 1},
    'dragao': {A: {q: [104, 126], t: -98, l: [98, 98], a: [196, 200]}, B: {q: [90, 98], t: -140, l: [140, 140], a: [200, 204]}, ap: [[26, 144, 130, 144], [78, 144, 78, 184]]},
    'prancha-inclinada': {A: {q: [90, 134], t: 62, p: [28, 176], f: 30, e: [4, 26], m: [26, 28]}, B: {q: [90, 132], t: 62, p: [28, 176], f: 30, e: [4, 26], m: [26, 28]}, bolaC: [146, 160, 24]},
    'prancha-invertida': {A: {q: [98, 172], t: -50, p: [172, 178], f: 150, M: [54, 180]}, B: {q: [100, 152], t: -68, p: [172, 178], f: 150, M: [54, 180]}, c: 1},
    'canoa': {A: {q: [108, 174], t: -88, l: [92, 92], a: [264, 266]}, B: {q: [108, 174], t: -72, l: [110, 110], a: [244, 246]}},
    'vacuo': {A: {q: [78, 138], t: 82, k: [80, 178], p: [44, 176], f: -60, M: [128, 180]}, B: {q: [78, 134], t: 82, k: [80, 178], p: [44, 176], f: -60, M: [128, 180]}},
    'l-sit': {A: {q: [96, 112], t: 0, l: [30, 10], M: [102, 114]}, B: {q: [96, 112], t: -4, l: [90, 90], M: [102, 114]}, ap: [[82, 120, 130, 120], [106, 120, 106, 184]]},
    'giro-pe': {v: 'F', A: X(FR, {t: -4, m: [28, 30], m2: [-46, 30]}), B: X(FR, {t: 4, m: [-46, 30], m2: [28, 30]}), central: 1},
    'polichinelo': {v: 'F', A: X(FR, {a: [8, 6]}), B: {q: [110, 96], p: [148, 172], a: [150, 164]}},
    'corrida': {A: {q: [100, 100], t: 10, l: [54, -20], l2: [-22, -80], a: [-46, 50], a2: [34, 120]}, B: {q: [100, 100], t: 10, l: [-22, -80], l2: [54, -20], a: [34, 120], a2: [-46, 50]}, livre: 1},
    'andar': {A: {q: [100, 103], t: 4, p: [122, 180], p2: [78, 176], f2: 60, a: [-20, 0], a2: [22, 40]}, B: {q: [100, 103], t: 4, p: [78, 176], f: 60, p2: [122, 180], a: [22, 40], a2: [-20, 0]}, livre: 1},
    'pedalar': {A: {q: [84, 106], t: 30, p: [122, 158], p2: [102, 178], M: [146, 88]}, B: {q: [84, 106], t: 30, p: [102, 178], p2: [122, 158], M: [146, 88]}, ap: [[72, 118, 98, 118], [84, 118, 112, 168], [112, 168, 146, 92]], livre: 1}
  };

  // ---------- do desenho para o SVG ----------
  const N1 = 7, KS = []; for (let i = 0; i <= N1; i++) KS.push((1 - Math.cos(Math.PI * i / N1)) / 2);
  const CICLO = KS.concat(1, KS.slice(0, -1).reverse());                   // vai, segura um instante e volta
  const f1 = n => (Math.round(n * 10) / 10).toString(), pt = p => f1(p[0]) + ',' + f1(p[1]);
  function svg(nome, o) {
    const d = D[nome]; if (!d) return '';
    o = o || {}; const eq = o.equip || 'peso_corporal', mus = o.musculos || [], F = d.v === 'F', parado = o.fase != null, quadros = CICLO.map(k => quadro(d, k)), fim = quadro(d, 1), ini = quadros[0], pose = o.fase === 0 ? ini : fim;
    const anim = (at, vals) => parado || vals.every(v => v === vals[0]) ? '' : `<animate attributeName="${at}" dur="3s" repeatCount="indefinite" values="${vals.join(';')}"/>`;
    // fase 0 ou 1: só a posição inicial ou só a final, sem animação (para quem pede menos movimento).
    const linha = (cls, w, fn) => { const vals = quadros.map(q => { const ps = fn(q); return ps ? ps.map(pt).join(' ') : ''; }); if (!vals[0]) return ''; const at = ` class="${cls}" stroke-width="${w}"`;
      return parado ? `<polyline${at} points="${fn(pose).map(pt).join(' ')}"/>` : `<polyline${at} points="${vals[0]}">${anim('points', vals)}</polyline>`; };
    const bola = (cls, r, fn, ex) => { if (!fn(ini)) return ''; const ps = quadros.map(fn), p0 = parado ? fn(pose) : ps[0]; return `<circle class="${cls}" r="${r}" cx="${f1(p0[0])}" cy="${f1(p0[1])}"${ex || ''}>${anim('cx', ps.map(p => f1(p[0])))}${anim('cy', ps.map(p => f1(p[1])))}</circle>`; };
    const entre = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    const lado = (a, b, k1, k2, off) => { const dx = b[0] - a[0], dy = b[1] - a[1], c = Math.hypot(dx, dy) || 1, n = [dy / c * off, -dx / c * off]; return [soma(entre(a, b, k1), n), soma(entre(a, b, k2), n)]; };
    // corpo
    const perna = (k, cls) => linha(cls, 13, q => q[k] && [F ? (k === 'p1' ? q.d.qd : q.e.qd) : q.q, q[k].j, q[k].f]) + linha(cls, 8, q => q[k] && [q[k].f, q[k].pe]);
    const braco = (k, cls) => linha(cls, 10, q => q[k] && [F ? (k === 'b1' ? q.d.om : q.e.om) : q.ombro, q[k].j, q[k].f]) + (F ? '' : linha(cls, 7, q => q[k] && [q[k].f, maoFim(q, k)]));
    const uA = d.A.u, uB = (d.B || d.A).u;
    const maoFim = (q, k) => { const i = quadros.indexOf(q), kk = i < 0 ? 1 : CICLO[i], ang = uA != null ? mix(uA, uB, kk) : null, v = ang != null ? dir(ang, 8) : (() => { const dx = q[k].f[0] - q[k].j[0], dy = q[k].f[1] - q[k].j[1], c = Math.hypot(dx, dy) || 1; return [dx / c * 4, dy / c * 4]; })(); return soma(q[k].f, v); };
    // músculos
    const zona = m => { const c = m[1] === 1 || m[2] ? 'dm' : 'dm dm2', s = m[0];
      if (F) { const amb = fn => ['d', 'e'].map(L => fn(L)).join(''), T = q => [q.q, q.topo];
        if (s === 'ombros') return amb(L => bola(c + ' ch', 6.5, q => q[L].om));
        if (s === 'biceps' || s === 'triceps') return amb(L => linha(c, 5.5, q => q[L].b && [entre(q[L].om, q[L].b.j, .25), entre(q[L].om, q[L].b.j, .9)]));
        if (s === 'peito') return amb(L => linha(c, 10, q => [soma(entre(q.topo, q[L].om, .3), [0, 11]), soma(entre(q.topo, q[L].om, .7), [0, 9])]));
        if (s === 'costas') return amb(L => linha(c, 6, q => [entre(q[L].om, q[L].qd, .16), entre(q[L].om, q[L].qd, .62)]));
        if (s === 'abdomen') return linha(c, 11, q => [entre(...T(q), .18), entre(...T(q), .5)]);
        if (s === 'gluteos') return amb(L => bola(c + ' ch', 6.5, q => q[L].qd));
        if (s === 'quadriceps' || s === 'posterior') return amb(L => linha(c, 7, q => q[L].p && [entre(q[L].qd, q[L].p.j, .2), entre(q[L].qd, q[L].p.j, .85)]));
        if (s === 'panturrilhas') return amb(L => linha(c, 6, q => q[L].p && [entre(q[L].p.j, q[L].p.f, .15), entre(q[L].p.j, q[L].p.f, .6)]));
        return ''; }
      const memb = (raiz, k, a, b, off, w) => linha(c, w, q => q[k] && lado(raiz(q), q[k].j, a, b, off)), ativa = d.A.p2 || d.A.l2 ? ['p1'] : ['p1'];
      if (s === 'ombros') return bola(c + ' ch', 6.5, q => q.ombro);
      if (s === 'biceps') return memb(q => q.ombro, 'b1', .3, .9, 2, 5.5);
      if (s === 'triceps') return memb(q => q.ombro, 'b1', .22, .85, -2, 5.5);
      if (s === 'peito') return linha(c, 8, q => lado(q.topo, q.q, .16, .4, 6));
      if (s === 'costas') return linha(c, 7, q => lado(q.topo, q.q, .1, .6, -6));
      if (s === 'abdomen') return linha(c, 7, q => lado(q.topo, q.q, .52, .88, 5.5));
      if (s === 'gluteos') return bola(c + ' ch', 7, q => lado(q.topo, q.q, 1, 1, -4)[0]);
      if (s === 'quadriceps') return ativa.map(k => memb(q => q.q, k, .22, .9, 3, 6)).join('');
      if (s === 'posterior') return ativa.map(k => memb(q => q.q, k, .22, .9, -3, 6)).join('');
      if (s === 'panturrilhas') return ativa.map(k => linha(c, 6, q => q[k] && lado(q[k].j, q[k].f, .14, .6, -2.5))).join('');
      return ''; };
    // carga e aparelho
    const onde = d.onde || 'mao', ponto = q => onde === 'ombro' ? soma(q.ombro, dir(q.t - 90, 0)).map((v, i) => v + (i ? 0 : -Math.cos(q.t * RAD) * 7) + (i ? -Math.sin(q.t * RAD) * 7 : 0)) : onde === 'quadril' ? lado(q.topo, q.q, .94, .94, 12)[0] : onde === 'peito' ? lado(q.topo, q.q, .25, .25, 11)[0] : onde === 'costas' ? lado(q.topo, q.q, .35, .35, -10)[0] : onde === 'joelho' ? soma(q.p1.j, [0, -9]) : onde === 'tornozelo' ? q.p1.f : onde === 'tornozelo2' ? q.p2.f : onde === 'pe' ? q.p1.pe : F ? q.b1.f : maoFim(q, 'b1');
    const outro = q => onde === 'mao' && q.b2 ? (F ? q.b2.f : maoFim(q, 'b2')) : null, meioM = q => q.b2 && F ? entre(q.b1.f, q.b2.f, .5) : ponto(q);
    let atras = '', frente = '';
    const discos = (fn, r) => bola('dc', r, fn) + bola('dcm', 3, fn), peq = fn => bola('dc', 6.5, fn) + bola('dcm', 2, fn);
    const cabo = (cls, de, fn) => linha(cls, 1.8, q => [de, fn(q)]) + `<circle class="dx" r="4" cx="${de[0]}" cy="${de[1]}"/>`;
    if (d.livre) frente += '';
    else if (d.corda) frente += linha('dl', 2.5, q => [q.b2.f, [q.b2.f[0] - 26, q.b2.f[1] + 30], [q.q[0] - 26, CH], [q.q[0] + 26, CH], [q.b1.f[0] + 26, q.b1.f[1] + 30], q.b1.f]);
    else if (eq === 'barra' || eq === 'smith') {
      if (F && !d.central && !d.umaMao) { const ex = L => q => { const a = q.b1.f, b = q.b2.f, m = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; return [[m + 34 * L, y], [m + 66 * L, y]]; }; frente += linha('db', 3.5, q => { const m = (q.b1.f[0] + q.b2.f[0]) / 2, y = (q.b1.f[1] + q.b2.f[1]) / 2; return [[m - 74, y], [m + 74, y]]; }) + [1, -1].map(L => linha('dp', 6, q => { const m = (q.b1.f[0] + q.b2.f[0]) / 2, y = (q.b1.f[1] + q.b2.f[1]) / 2; return [[m + 66 * L, y - 13], [m + 66 * L, y + 13]]; })).join(''); }
      else (onde === 'mao' ? 0 : 1, frente += discos(F ? meioM : ponto, onde === 'mao' && !d.solo ? 11 : 14));
      if (eq === 'smith') { if (F) atras += [44, 176].map(x => `<path class="dt" d="M${x} 6V${CH}"/>`).join(''); else { const x = f1(ponto(fim)[0]); atras += `<path class="dt" d="M${x} 6V${CH}"/>`; } }
    } else if (eq === 'halter' || eq === 'kettlebell' || eq === 'anilha' || eq === 'outro') {
      const um = fn => eq === 'kettlebell' ? bola('dc', 7.5, q => soma(fn(q), [0, 9])) + bola('dkb', 5, q => soma(fn(q), [0, 1])) : eq === 'anilha' ? discos(fn, 10) : eq === 'outro' ? bola('dbo', 10, fn) : F ? linha('dp', 8, q => { const p = fn(q); return [[p[0] - 7, p[1]], [p[0] - 5, p[1]]]; }) + linha('dp', 8, q => { const p = fn(q); return [[p[0] + 5, p[1]], [p[0] + 7, p[1]]]; }) + linha('db', 3, q => { const p = fn(q); return [[p[0] - 6, p[1]], [p[0] + 6, p[1]]]; }) : peq(fn);
      if (d.central) frente += um(meioM); else { frente += um(ponto); if (outro(ini) && !d.umaMao && !o.um) (F ? frente += um(outro) : atras += um(outro)); }
    } else if (eq === 'polia' || eq === 'elastico' || eq === 'suspensao') {
      const cls = eq === 'elastico' ? 'de' : 'dl', a = eq === 'suspensao' ? (d.cabo && d.cabo[1] < 60 ? d.cabo : [d.cabo ? d.cabo[0] : 110, 4]) : d.cabo || [100, 182];
      if (d.barraT) { frente += cabo(cls, a, meioM) + linha('db', 4, q => [q.b2.f, q.b1.f].map((p, i) => [p[0] + (i ? 7 : -7), p[1]])); }
      else if (F && onde === 'joelho') frente += linha(cls, 3, q => [q.p1.j, q.p2.j]);
      else if (F && !d.central && !d.umaMao && outro(ini) && !o.um && !d.A.m2) { const e = [220 - a[0], a[1]]; frente += cabo(cls, a, ponto) + cabo(cls, e, outro); }
      else frente += cabo(cls, a, d.central ? meioM : ponto);
    } else if (eq === 'maquina' || eq === 'maquina_anilha') {
      const an = eq === 'maquina_anilha';
      if (d.treno) frente += '';
      else if (d.plataforma) frente += linha('dp', 6, q => { const p = q.p1.pe, c = q.p1.f, m = entre(p, c, .5), v = d.plataforma === 2 ? [0, 1] : [Math.SQRT1_2, Math.SQRT1_2], n = d.plataforma === 2 ? [5, 0] : [4, -4]; return [[m[0] + n[0] - v[0] * 24, m[1] + n[1] - v[1] * 24], [m[0] + n[0] + v[0] * 24, m[1] + n[1] + v[1] * 24]]; }) + (an ? bola('dc', 11, q => soma(entre(q.p1.pe, q.p1.f, .5), [15, -15])) : '');
      else if (d.barraT) frente += cabo('dl', d.cabo, meioM) + linha('db', 4, q => [q.b2.f, q.b1.f].map((p, i) => [p[0] + (i ? 7 : -7), p[1]]));
      else if (d.ajuda) frente += linha('db', 5, q => { const j = F ? [q.q[0], q.p1.j[1]] : q.p1.j; return [[j[0] - 20, j[1] + 9], [j[0] + 20, j[1] + 9]]; });
      else if (d.trilho) frente += linha('dp', 7, q => { const p = q.ombro; return [[p[0] + 2, p[1] - 8], [p[0] + 14, p[1] - 3]]; }) + (an ? bola('dc', 11, q => soma(q.ombro, [-14, -8])) : '');
      else if (d.pivoJ) frente += linha('db', 3.5, q => [q.p1.j, q.p1.f]) + bola('dx', 4, q => q.p1.j) + bola('dr', 6, q => q.p1.f);
      else if (F && d.pivoF != null) frente += ['b1', 'b2'].map((k, i) => linha('db', 3.5, q => [[i ? 60 : 160, d.pivoF], q[k].f]) + `<circle class="dx" r="4" cx="${i ? 60 : 160}" cy="${d.pivoF}"/>`).join('');
      else if (F && onde === 'joelho') frente += ['p1', 'p2'].map((k, i) => bola('dr', 6.5, q => soma(q[k].j, [(nome === 'adutora' ? -8 : 8) * (i ? -1 : 1), 0]))).join('');
      else { const pv = d.pivo || [30, 176]; frente += linha('db', 4, q => [pv, ponto(q)]) + `<circle class="dx" r="4.5" cx="${pv[0]}" cy="${pv[1]}"/>` + (onde !== 'mao' ? bola('dr', 6, ponto) : '') + (an ? bola('dc', 11, q => entre(pv, ponto(q), .72)) : ''); }
    }
    if (d.alto) atras += `<path class="dt" d="M40 ${d.alto}H180M44 ${d.alto}V${CH}M176 ${d.alto}V${CH}"/>`;
    if (d.altoP) atras += `<circle class="dc" r="5" cx="${f1(ini.b1.f[0])}" cy="${f1(ini.b1.f[1])}"/><path class="dt" d="M150 ${f1(ini.b1.f[1])}H${f1(ini.b1.f[0])}M150 ${f1(ini.b1.f[1])}V${CH}"/>`;
    if (d.barraP && eq !== 'suspensao') atras += `<circle class="dc" r="6" cx="${d.A.M[0]}" cy="${d.A.M[1]}"/><path class="dt" d="M${d.A.M[0]} ${d.A.M[1]}V${CH}"/>`;
    if (d.bolaC) atras += `<circle class="dbo" r="${d.bolaC[2]}" cx="${d.bolaC[0]}" cy="${d.bolaC[1]}"/>`;
    if (d.bola && eq === 'peso_corporal') atras += bola('dbo', 16, q => soma(q.p1.f, [0, 20]));
    if (d.roda && eq === 'peso_corporal') frente += bola('dbo', 11, q => soma(q.b1.f, [2, 2]));
    if (d.treno) atras += linha('dp', 7, q => { const x = q.b1.f[0] + (d.treno === 2 ? 44 : 6); return [[x, 178], [x + 44, 178]]; }) + linha('db', 4, q => { const x = q.b1.f[0] + (d.treno === 2 ? 44 : 6); return d.treno === 2 ? [q.b1.f, [x, 176]] : [[x, 178], [x, 90]]; }) + bola('dc', 12, q => [q.b1.f[0] + (d.treno === 2 ? 68 : 30), 163]);
    if (d.cordas) frente += ['b1', 'b2'].map(k => linha('dl', 3.5, q => [q[k].f, [152, 138 + (q[k].f[1] - 104) * .9], [182, 168 - (q[k].f[1] - 104) * .5], [214, 182]])).join('');
    const apoio = (d.ap || []).map(a => `<path class="dap" d="M${a[0]} ${a[1]}L${a[2]} ${a[3]}"/>`).join('') + (d.encF ? `<path class="dap" d="M110 ${88}V144" stroke-width="30"/>` : '');
    const cab = bola('dh ch', 10, q => q.cabeca), tronco = F ? linha('dh', 11, q => [q.d.om, q.e.om]) + linha('dh', 24, q => [entre(q.topo, q.q, .12), q.q]) : linha('dh', 18, q => [q.topo, q.q]) + linha('dh', 8, q => [q.topo, q.cabeca]);
    const longe = F ? '' : perna('p2', 'dh2') + braco('b2', 'dh2'), perto = F ? perna('p1', 'dh') + perna('p2', 'dh') : perna('p1', 'dh');
    const bracos = F ? braco('b1', 'dh') + braco('b2', 'dh') : braco('b1', 'dh'), ordem = mus.slice().sort((a, b) => a[1] - b[1]), nosB = m => /^(biceps|triceps|ombros)$/.test(m[0]);
    const corpo = atras + longe + apoio + perto + tronco + cab + ordem.filter(m => !nosB(m)).map(zona).join('') + bracos + ordem.filter(nosB).map(zona).join('') + frente, rot = esc(o.rotulo || 'Desenho do movimento');
    return `<svg class="mov" viewBox="0 -14 220 204" role="img" aria-label="${rot}"><path class="dch" d="M6 ${CH + 3}H214"/>${d.gira ? `<g transform="rotate(${d.gira} 110 110) translate(10 -34)">${corpo}</g>` : corpo}</svg>`;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  g.DES = {svg, quadro, existe: n => !!D[n], nomes: () => Object.keys(D), _D: D};
})(typeof window !== 'undefined' ? window : globalThis);
