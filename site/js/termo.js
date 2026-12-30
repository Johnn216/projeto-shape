// Termo de uso do app inteiro, para a fase de testes. O termo de quem aceita um profissional é outro e mora em aluno.js (AL.TERMO).
// TU.linhaLogin() entra na tela de entrada, TU.cartao() em Ajustes e TU.aviso() no topo de Hoje e de Alunos até a pessoa aceitar.
(function (g) {
  'use strict';
  const d = g.document, N = g.N, {esc} = N.U;
  // RASCUNHO: sem revisão de advogado. Mudou o texto, muda a versão: quem já aceitou vê o aviso de novo, uma vez.
  const VERSAO = 'testes-1';
  const TEXTO = [
    ['O app está em desenvolvimento inicial', 'O Shape é um projeto em fase de testes. Ele pode ter erros, ficar fora do ar, mudar ou perder funções a qualquer momento, sem aviso.'],
    ['Seus dados podem se perder', 'Nesta fase não existe cópia de segurança garantida. Treinos, dietas, medidas, recados e qualquer outro registro podem sumir ou ficar errados. O Shape e quem o administra não se responsabilizam por perda de dados, dentro do que a lei permite.'],
    ['Guarde a sua cópia', 'Em Ajustes, Seus dados, você baixa uma cópia completa e planilhas quando quiser. Faça isso de tempos em tempos e não deixe só aqui nada que você não possa perder.'],
    ['É de graça', 'Durante os testes ninguém paga para usar o app, nem alunos nem profissionais. Se um dia isso mudar, você será avisado antes e decide se continua.'],
    ['Não substitui um profissional', 'Cargas, metas e cardápios são calculados por regras gerais e podem não servir para você. O app não faz diagnóstico nem substitui médico, nutricionista ou educador físico. Dor no peito, falta de ar, tontura ou qualquer sinal estranho: pare e procure um médico.'],
    ['Se você atende alunos', 'O treino e a dieta que você monta são responsabilidade sua, assim como ter a formação e o registro que a sua profissão exige. O app não confere isso. Use os dados dos alunos só para atender e guarde fora do app uma cópia do que for importante.'],
    ['Seus dados pessoais', 'O app guarda o que você registra, e parte disso é dado de saúde, como peso, dor e sono, usado para o app funcionar para você. Fica num servidor nos Estados Unidos. Quem administra o app tem acesso técnico ao banco, para manter o serviço. Outras pessoas só veem o que você decidir mostrar.'],
    ['Seus direitos', 'Este termo não tira nenhum direito que a lei te dá, inclusive os da Lei Geral de Proteção de Dados. Para corrigir ou apagar os seus dados, ou a conta inteira, fale com quem te deu acesso ao app.'],
    ['Idade', 'Por enquanto, só maiores de 18 anos.']];

  // O aceite fica só no aparelho, por conta: trocar de aparelho mostra o aviso mais uma vez.
  const K = 'ps2:termo:'; let sessao = {};      // sem espaço no aparelho, vale até fechar o app
  const lido = () => { try { return localStorage.getItem(K + N.uid); } catch (e) { return null; } };
  const aceito = () => sessao[N.uid] === VERSAO || lido() === VERSAO;
  function aceita() { sessao[N.uid] = VERSAO; try { localStorage.setItem(K + N.uid, VERSAO); } catch (e) { /* fica na memória */ } }

  const corpo = () => TEXTO.map(x => `<h3 class="rot">${esc(x[0])}</h3><p>${esc(x[1])}</p>`).join('') + `<p class="nota">Versão ${VERSAO}.</p>`;
  const cartao = () => `<section class="card" id="tu-cartao"><h2>Termo de uso</h2>${corpo()}</section>`;
  const linhaLogin = () => '<p class="nota" id="tu-login">App em fase de testes, grátis e sem garantia: os dados podem se perder. <button type="button" class="lkb" data-tu="ler">Ler o termo de uso</button></p>';
  const aviso = () => N.modo !== 'nuvem' || !N.logado || aceito() ? '' : '<section class="tu" aria-label="Termo de uso"><p>O app está em fase de testes e os seus dados podem se perder.</p><div class="acoes"><button type="button" class="btn sm" data-tu="ler">Ler o termo</button><button type="button" class="btn sm" data-tu="aceitar">Li e aceito</button></div></section>';

  function abre() {
    let el = d.getElementById('tu-janela');
    if (!el) { el = d.createElement('dialog'); el.id = 'tu-janela'; el.setAttribute('aria-labelledby', 'tu-t'); d.body.appendChild(el); el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-tu]')) el.close(); }); }
    const falta = !!aviso();
    el.innerHTML = `<div><h2 id="tu-t" tabindex="-1" autofocus>Termo de uso</h2>${corpo()}<div class="acoes">${falta ? '<button type="button" class="btn pri" data-tu="aceitar">Li e aceito</button>' : ''}<button type="button" class="btn${falta ? '' : ' pri'}" data-tu="fechar">Fechar</button></div></div>`;
    el.showModal(); el.scrollTop = 0;
  }
  d.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-tu]'); if (!b) return;
    if (b.dataset.tu === 'ler') return abre();
    if (b.dataset.tu === 'aceitar') { aceita(); d.querySelectorAll('.tu').forEach(x => x.remove()); }
  });

  g.TU = {VERSAO, TEXTO, aceito, aviso, cartao, linhaLogin};
})(window);
