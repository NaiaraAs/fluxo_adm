const { perfil, esc, prazo, montarTopo } = UI;
const LIMITE_CARGA = 5;

montarTopo('index.html');
const ind = Servico.indicadores();

const kpis = [
  ['Solicitações', ind.total, 'registradas', ''],
  ['Concluídas', ind.concluidas, `${ind.pendentes} em andamento`, ''],
  ['Cumprimento do SLA', ind.taxaPrazo === null ? '—' : `${ind.taxaPrazo}%`, `prazo de ${Servico.SLA_HORAS}h por etapa`, ''],
  ['Atrasadas', ind.atrasadas, 'fora do prazo agora', ind.atrasadas ? 'alerta' : ''],
  ['Tempo médio', ind.tempoMedioHoras === null ? '—' : `${ind.tempoMedioHoras} h`, 'até a conclusão', ''],
  ['Retrabalho', ind.devolucoes, 'devoluções para ajuste', ''],
];

document.getElementById('kpis').innerHTML = kpis
  .map(([titulo, valor, nota, classe]) => `
    <article class="cartao kpi ${classe}"><span>${titulo}</span><strong>${valor}</strong><span>${nota}</span></article>`)
  .join('');

const maior = Math.max(LIMITE_CARGA, ...Object.values(ind.porSetor));
const sobrecarregados = Object.entries(ind.porSetor).filter(([, n]) => n >= LIMITE_CARGA).map(([setor]) => setor);

document.getElementById('carga').innerHTML =
  Object.entries(ind.porSetor)
    .map(([setor, n]) => `
      <div class="linha-carga ${n >= LIMITE_CARGA ? 'alta' : ''}">
        <span>${setor}</span><span>${n} pendente(s)</span>
        <div class="barra"><i style="width:${(n / maior) * 100}%"></i></div>
      </div>`)
    .join('') +
  (sobrecarregados.length
    ? `<p class="alerta-carga">Carga elevada em ${sobrecarregados.join(', ')}. Redistribua demandas e alinhe com a gestão para preservar o bem-estar da equipe.</p>`
    : '');

const minhas = Servico.listarSolicitacoes()
  .filter(s => s.responsavel === perfil())
  .sort((a, b) => a.horasRestantes - b.horasRestantes);

document.getElementById('tituloMinhas').textContent = `Pendências de ${perfil()}`;
document.getElementById('minhas').innerHTML = minhas.length
  ? minhas.map(s => `
      <div class="pendencia">
        <span><strong>#${s.id}</strong> ${esc(s.produto)}<br><small class="meta">${Servico.ETAPAS[s.etapa].nome}${s.status === 'devolvida' ? ' · devolvida' : ''}</small></span>
        ${prazo(s)}
      </div>`).join('') + '<p><a href="solicitacoes.html">Abrir solicitações</a></p>'
  : '<p class="vazio">Nenhuma pendência para este setor. Bom trabalho!</p>';

document.getElementById('zerar').onclick = () => {
  if (!confirm('Apagar todas as solicitações e mensagens?')) return;
  Servico.reiniciar();
  location.reload();
};
