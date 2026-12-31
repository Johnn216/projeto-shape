// Peças visuais usadas por todas as telas: ícones, disco com ícone e mostradores. Só desenho, sem dado e sem regra.
// PECAS.icone('agua')            o traço, na cor do texto
// PECAS.disco('agua')            o traço dentro de um disco, para abrir uma linha
// PECAS.medidor({valor, meta, estado, rotulo, dentro})  mostrador pequeno, para caber num quadro. estado: '', 'good', 'warn', 'bad'
// PECAS.mostrador({valor, meta, centro, sub, nome, cor, riscos, href, rotulo})  mostrador de painel, com riscos e ponteiro. cor: 'comida', 'agua' ou nada (a do app)
// PECAS.luzes(feitas, total)  uma luz por série ou por dia: acesa é feita, apagada é a que falta
// PECAS.cabe('102,5')         style com a largura do número: a letra encolhe até ele caber no campo (.stp e .tile, pecas.css)
(function () {
  'use strict';
  const ICONES = {
    sino: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4',
    lua: 'M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z',
    agua: 'M12 3.5c3.6 4.2 5.5 7.3 5.5 10a5.5 5.5 0 0 1-11 0c0-2.7 1.9-5.8 5.5-10z',
    coracao: 'M12 20C6.5 16 3.5 12.8 3.5 9.3A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8.5 1.7C20.5 12.8 17.5 16 12 20z',
    alvo: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
    raio: 'M13 3 5.5 13.5H11L10 21l8-11h-5.5z',
    recado: 'M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H11l-4.5 4v-4a2 2 0 0 1-2-2z',
    seta: 'M6 9l6 6 6-6',
    troca: 'M4.5 9H18M14.5 5.5 18 9l-3.5 3.5M19.5 15.5H6M9.5 12 6 15.5 9.5 19',
    pasta: 'M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z',
    enviar: 'M12 15V4M7.5 8 12 3.8 16.5 8M5 13.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4.5',
    ciclo: 'M19.5 12a7.5 7.5 0 0 1-13.3 4.8M4.5 12a7.5 7.5 0 0 1 13.3-4.8M18.5 3.5v4h-4M5.5 20.5v-4h4',
    varia: 'M4 7h3.5c4.5 0 4.5 10 9 10H20M4 17h3.5c1.8 0 2.9-1.6 3.7-3.4M13 9.7C13.8 8.2 14.8 7 16.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5',
    fase: 'M4 18.5 9.5 12l3.5 3 7-8.5M15.5 6.5H20V11',
    fogo: 'M12 3.5c.6 3.2 5.5 5 5.5 10a5.5 5.5 0 0 1-11 0c0-2 .9-3.5 2.2-4.7.2 1.5.9 2.4 1.8 2.9C10.2 8.5 10.6 5.7 12 3.5z',
    livro: 'M12 6.5C10 5 7.5 4.5 4 4.5V18c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4.5c-3.5 0-6 .5-8 2zM12 6.5V20',
    escudo: 'M12 3.5 5 6v5.5c0 4.3 2.9 7.3 7 9 4.1-1.7 7-4.7 7-9V6zM9 12l2.2 2.2L15.2 10',
    garfo: 'M7.5 3.5v17M5 3.5v5a2.5 2.5 0 0 0 5 0v-5M16.5 20.5v-17c-2 1.7-3 4.8-3 8.5h3',
    letra: 'M4.5 18.5 9 6l4.5 12.5M6 14.5h6M20 12v6.5M20 15.2a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0z',
    regra: 'M12 4v16M5 20h14M5.5 7h13M5.5 7 3 13.5h5zM18.5 7 16 13.5h5z',
    pessoa: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5c.6-4 3.5-6 7.5-6s6.9 2 7.5 6',
    pessoas: 'M9 4.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM3 19c.4-3.6 2.8-5.6 6-5.6s5.6 2 6 5.6M15.5 5.2a3.2 3.2 0 0 1 0 5.6M17.6 14c2 .7 3.2 2.4 3.4 5',
    cores: 'M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.6-2.2-.5-1.6.4-2.8 2-2.8h2a2.9 2.9 0 0 0 2.9-3c-.2-5-4-9-8.5-9zM7.8 12.5v0M9.5 8v0M14.5 8v0',
    som: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
    halter: 'M3 9.5v5M6.5 6.5v11M17.5 6.5v11M21 9.5v5M6.5 12h11',
    anilha: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 9.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
    celular: 'M8.5 3.5h7a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM11 17.5h2',
    convite: 'M10 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM3.5 19.5c.5-3.3 2.9-5 6.5-5 1.5 0 2.8.3 3.8.9M18 14v6M15 17h6',
    dados: 'M12 4c-4.1 0-7 1.2-7 2.8v10.4C5 18.8 7.9 20 12 20s7-1.2 7-2.8V6.8C19 5.2 16.1 4 12 4zM5 6.8c0 1.6 2.9 2.8 7 2.8s7-1.2 7-2.8M5 12c0 1.6 2.9 2.8 7 2.8s7-1.2 7-2.8',
    chave: 'M8 11.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM11.2 12.8 19.5 4.5M16 8l2.5 2.5',
    corpo: 'M12 3.5a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6zM5 10.5c2.3.7 4.7 1 7 1s4.7-.3 7-1M9.5 11.5v4L8 21M14.5 11.5v4L16 21M9.5 15.5h5',
    barras: 'M5 20v-6M10 20V9M15 20v-8M20 20V5',
    certo: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8.3 12.2l2.6 2.6 4.9-5.2',
    linha: 'M4 5v14.5h16M7.5 15l4-5 3 3 5-7',
    forca: 'M5 19.5V13M9.7 19.5V10M14.3 19.5V7M19 19.5V4',
    trofeu: 'M8 4h8v5.5a4 4 0 0 1-8 0zM8 5.5H4.5c0 3 1.2 4.7 3.7 5M16 5.5h3.5c0 3-1.2 4.7-3.7 5M12 13.5V17M8.5 20.5c0-2.3 1.3-3.5 3.5-3.5s3.5 1.2 3.5 3.5z',
    papel: 'M7 3.5h7l4 4v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM14 3.5v4h4M8.5 12h6.5M8.5 16h4.5',
    calendario: 'M5.5 5.5h13a1.5 1.5 0 0 1 1.5 1.5v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5V7a1.5 1.5 0 0 1 1.5-1.5zM4 10h16M8.5 3.5v4M15.5 3.5v4',
    mapa: 'M12 20.5c-4-4.3-6-7.6-6-10.2a6 6 0 0 1 12 0c0 2.6-2 5.9-6 10.2zM12 8a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 0 0 12 8z',
    pausa: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM9.8 9v6M14.2 9v6',
    tenis: 'M3.5 17.5V9.5c1.6 1 3.4.6 4.6-1.5l1.6.2 3.6 4.3 5 1.3a2.8 2.8 0 0 1 2.2 2.7v1zM3.5 14.8h9.2M11.6 10.4l-1.4 1.1M13.4 12.5 12 13.6',
    balanca: 'M6 4.5h12A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5zM8 10.2a5.6 5.6 0 0 1 8 0l-2.2 2.3h-3.6z',
    antes: 'M14.5 6l-6 6 6 6',
    depois: 'M9.5 6l6 6-6 6',
    mais: 'M12 5v14M5 12h14'
  };
  // Que ícone abre cada seção (AJ.secao e as seções da Evolução). Seção sem ícone aqui sai sem disco; uma nova pode passar icone: 'nome'.
  const SECAO = {avisos: 'sino', dia: 'lua', semana7: 'lua', atalhos: 'raio', jeito: 'recado', foco: 'alvo', 'h-musculos': 'corpo', 'h-recordes': 'trofeu', cardio: 'coracao', meta: 'alvo', prontidao: 'raio', recados: 'recado',
    'outro-plano': 'troca', guardados: 'pasta', 'enviar-plano': 'enviar', ciclo: 'ciclo', variedade: 'varia', fase: 'fase', metas: 'alvo',
    aquece: 'fogo', 'ori-regra_treino': 'livro', 'ori-cuidado': 'escudo', 'ori-dieta': 'garfo', termos: 'letra', regras: 'regra',
    pausa: 'pausa', lugares: 'mapa', perfil: 'pessoa', aparencia: 'cores', treino: 'som', carga: 'halter', anilhas: 'anilha', lembretes: 'sino', app: 'celular', equipe: 'pessoas', convites: 'convite', profissionais: 'pessoas', dados: 'dados', 'termo-uso': 'papel', conta: 'chave',
    musculos: 'corpo', treinos: 'barras', aderencia: 'certo', exercicio: 'linha', classes: 'fase', niveis: 'forca', recordes: 'trofeu', checkin: 'calendario', relatorio: 'papel'};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const icone = nome => ICONES[nome] ? `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[nome]}"/></svg>` : '';
  const disco = nome => ICONES[nome] ? `<span class="disco">${icone(nome)}</span>` : '';
  const daSecao = (id, nome) => disco(nome || SECAO[id] || (/^ori-/.test(id) ? 'livro' : ''));
  // O arco dos mostradores tem 240 graus: dois terços da volta.
  const VOLTA = 2 / 3, parte = o => o.meta > 0 ? Math.max(0, Math.min(1, o.valor / o.meta)) : 0;
  function medidor(o) {
    const p = parte(o) * 100;
    return `<span class="medidor ${esc(o.estado || '')}"${o.rotulo ? ` role="img" aria-label="${esc(o.rotulo)}"` : ''}><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="m-t" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${(100 * VOLTA).toFixed(1)} 100"/>${p > 0 ? `<circle class="m-v" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${(p * VOLTA).toFixed(1)} 100"/>` : ''}</svg>${o.dentro ? `<span class="m-d">${o.dentro}</span>` : ''}</span>`;
  }
  const noArco = (r, g) => { const a = g * Math.PI / 180; return (50 + r * Math.cos(a)).toFixed(1) + ' ' + (50 + r * Math.sin(a)).toFixed(1); };
  function mostrador(o) {
    const p = parte(o), n = o.riscos || 4, fim = 150 + 240 * p; let k = '';
    for (let i = 0; i <= n; i++) { const g = 150 + 240 * i / n; k += 'M' + noArco(38.5, g) + 'L' + noArco(34, g); }
    const tag = o.href ? 'a' : o.acao ? 'button' : 'span';
    return `<${tag} class="mst${o.cor ? ' ' + esc(o.cor) : ''}"${o.href ? ` href="${esc(o.href)}"` : o.acao ? ` type="button" ${o.acao}` : ''}${o.href || o.acao ? '' : ' role="img"'} aria-label="${esc(o.rotulo)}"><span class="mst-d" aria-hidden="true"><svg viewBox="0 0 100 78"><circle class="m-t" cx="50" cy="50" r="45" pathLength="100" stroke-dasharray="${(100 * VOLTA).toFixed(1)} 100"/>${p > 0 ? `<circle class="m-v" cx="50" cy="50" r="45" pathLength="100" stroke-dasharray="${(100 * VOLTA * p).toFixed(1)} 100"/>` : ''}<path class="m-r" d="${k}"/>${o.meta > 0 ? `<path class="m-p" d="M${noArco(50, fim)}L${noArco(33, fim)}"/>` : ''}</svg><span class="mst-c"><b>${esc(o.centro)}</b><span>${esc(o.sub || '')}</span></span></span><span class="mst-n" aria-hidden="true">${esc(o.nome)}</span></${tag}>`;
  }
  const luzes = (f, n, cls) => n > 0 ? `<span class="luzes${cls ? ' ' + cls : ''}" aria-hidden="true">${Array.from({length: n}, (_, i) => `<i${i < f ? ' class="on"' : ''}></i>`).join('')}</span>` : '';
  // Largura do número na letra dos números, em em: algarismo 0,515, sinal de pontuação 0,31. Campo vazio conta como um "0,0".
  const larg = v => { const s = String(v == null ? '' : v); let n = 0; for (const c of s) n += /[.,:]/.test(c) ? 0.31 : 0.515; return Math.max(1.34, n).toFixed(2); };
  const cabe = v => ` style="--n:${larg(v)}"`;
  if (window.document && document.addEventListener) {
    const mede = el => { if (el && el.style && el.style.getPropertyValue('--n')) el.style.setProperty('--n', larg(el.value)); };
    document.addEventListener('input', ev => mede(ev.target));
    document.addEventListener('change', ev => { const el = ev.target; requestAnimationFrame(() => mede(el)); });      // quem corrige o valor digitado faz isso no mesmo aviso
  }
  window.PECAS = {icone, disco, daSecao, medidor, mostrador, luzes, cabe, larg, ICONES, SECAO};
})();
