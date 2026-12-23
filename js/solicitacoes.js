const { perfil, esc, dataHora, prazo, aviso, montarTopo } = UI;

montarTopo('solicitacoes.html');
const formulario = document.getElementById('formulario');
const campos = formulario.elements;
const filtro = document.getElementById('filtro');
const lista = document.getElementById('lista');
let solicitacoes = [];

const preenchido = nome => campos[nome].value.trim() !== '';
const regras = {
  'Formulário preenchido': () => ['produto', 'quantidade', 'origem'].every(preenchido),
  'Descrição completa (quantidade, especificação e justificativa)': () => ['quantidade', 'especificacao', 'justificativa'].every(preenchido),
  'Centro de custo informado': () => preenchido('centroCusto'),
  'Orçamento ou cotação anexado (quando necessário)': () => campos.orcamento.checked,
};

const atualizarChecklist = () => {
  document.getElementById('checklist').innerHTML = Object.entries(regras)
    .map(([texto, cumprida]) => `<li class="${cumprida() ? 'cumprido' : ''}">${texto}</li>`)
    .join('');
};

const filtros = {
  todas: () => true,
  meu: s => s.responsavel === perfil(),
  atrasadas: s => s.atrasada,
  concluidas: s => s.status === 'concluida',
};

const trilha = s => Servico.ETAPAS.map((etapa, i) => {
  let estado = '';
  if (s.status === 'concluida' || i < s.etapa) estado = 'feito';
  else if (i === s.etapa) estado = s.status === 'devolvida' ? 'devolvida' : 'atual';
  return `<li class="${estado}">${etapa.nome}<small>${etapa.setor}</small></li>`;
}).join('');

const botoes = s => {
  if (s.responsavel !== perfil()) return '';
  if (s.status === 'devolvida') return `<button data-id="${s.id}" data-acao="reenviar">Reenviar com ajustes</button>`;
  const etapa = Servico.ETAPAS[s.etapa];
  const confirmar = etapa.id === 'recebimento' ? 'data-confirmar="Quantidade e qualidade do material foram conferidas?"' : '';
  return `<button data-id="${s.id}" data-acao="avancar" ${confirmar}>Concluir: ${etapa.nome}</button>` +
    (s.etapa <= 1 ? `<button class="sec" data-id="${s.id}" data-acao="devolver">Devolver ao solicitante</button>` : '');
};

const cartao = s => `
  <article class="cartao solic">
    <header>
      <h3>#${s.id} ${esc(s.produto)} <small>× ${s.quantidade}</small></h3>
      ${s.status === 'concluida' ? '<span class="tag ok">Concluída</span>' : prazo(s)}
      ${s.status === 'devolvida' ? '<span class="tag perigo">Devolvida</span>' : ''}
    </header>
    <p class="meta">${esc(s.origem)} · CC ${esc(s.centroCusto)} · aberta em ${dataHora(s.criadaEm)}</p>
    <ol class="trilha">${trilha(s)}</ol>
    <p>${esc(s.justificativa)}</p>
    <div class="acoes">${botoes(s)}</div>
    <details><summary>Histórico</summary>
      <ul>${s.historico.map(h => `<li>${dataHora(h.em)} · ${h.setor}: ${esc(h.acao)}</li>`).join('')}</ul>
    </details>
  </article>`;

function desenhar() {
  const exibidas = solicitacoes.filter(filtros[filtro.value]);
  lista.innerHTML = exibidas.length ? exibidas.map(cartao).join('') : '<p class="vazio">Nenhuma solicitação neste filtro.</p>';
}

function carregar() {
  solicitacoes = Servico.listarSolicitacoes();
  desenhar();
}

function executar(operacao, sucesso) {
  try {
    operacao();
    aviso(sucesso);
    carregar();
    return true;
  } catch (e) {
    aviso(e.message, true);
    return false;
  }
}

formulario.oninput = atualizarChecklist;
filtro.onchange = desenhar;

formulario.onsubmit = e => {
  e.preventDefault();
  const dados = { ...Object.fromEntries(new FormData(formulario)), orcamento: campos.orcamento.checked };
  if (executar(() => Servico.criarSolicitacao(dados), 'Solicitação registrada')) {
    formulario.reset();
    atualizarChecklist();
  }
};

lista.onclick = e => {
  const botao = e.target.closest('button[data-acao]');
  if (!botao) return;
  const { id, acao, confirmar } = botao.dataset;
  const dados = { setor: perfil() };

  if (confirmar && !confirm(confirmar)) return;
  if (acao === 'devolver') {
    dados.motivo = prompt('Motivo da devolução:');
    if (!dados.motivo) return;
  }
  executar(() => Servico.transitar(id, acao, dados), 'Solicitação atualizada');
};

atualizarChecklist();
carregar();
