const { perfil, esc, dataHora, aviso, montarTopo } = UI;

const eu = perfil();
montarTopo('comunicacao.html');
const formulario = document.getElementById('formulario');
const painel = document.getElementById('mensagens');
let aba = 'recebidas';
let mensagens = [];

formulario.elements.para.innerHTML = Servico.SETORES
  .filter(s => s !== eu)
  .map(s => `<option>${s}</option>`)
  .join('');

formulario.elements.solicitacaoId.insertAdjacentHTML(
  'beforeend',
  Servico.listarSolicitacoes().map(s => `<option value="${s.id}">#${s.id} · ${esc(s.produto)}</option>`).join('')
);

const itemMensagem = m => `
  <article class="msg ${aba === 'recebidas' && !m.lida ? 'nova' : ''}" data-id="${m.id}">
    <header>
      <strong>${esc(m.assunto)}</strong>
      ${m.automatica ? '<span class="tag neutro">aviso automático</span>' : ''}
    </header>
    <p class="meta">${aba === 'recebidas' ? `De ${m.de}` : `Para ${m.para}`} · ${dataHora(m.criadaEm)}${m.solicitacaoId ? ` · Solicitação #${m.solicitacaoId}` : ''}</p>
    <p>${esc(m.texto)}</p>
  </article>`;

function desenhar() {
  const exibidas = mensagens.filter(m => (aba === 'recebidas' ? m.para === eu : m.de === eu));
  painel.innerHTML = exibidas.length ? exibidas.map(itemMensagem).join('') : '<p class="vazio">Nenhuma mensagem por aqui.</p>';
  document.querySelectorAll('[data-aba]').forEach(b => b.classList.toggle('sec', b.dataset.aba !== aba));
}

function carregar() {
  mensagens = Servico.mensagensDoSetor(eu);
  desenhar();
}

document.querySelector('.abas').onclick = e => {
  if (!e.target.dataset.aba) return;
  aba = e.target.dataset.aba;
  desenhar();
};

painel.onclick = e => {
  const nova = e.target.closest('.msg.nova');
  if (!nova) return;
  Servico.marcarLida(nova.dataset.id);
  carregar();
  montarTopo('comunicacao.html');
};

formulario.onsubmit = e => {
  e.preventDefault();
  try {
    Servico.enviarMensagem({ ...Object.fromEntries(new FormData(formulario)), de: eu });
    formulario.reset();
    aviso('Mensagem enviada');
    aba = 'enviadas';
    carregar();
  } catch (erro) {
    aviso(erro.message, true);
  }
};

carregar();
