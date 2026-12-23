const UI = (() => {
  const PAGINAS = [
    ['index.html', 'Painel'],
    ['solicitacoes.html', 'Solicitações'],
    ['fluxo.html', 'Processo'],
    ['comunicacao.html', 'Comunicação'],
  ];

  const perfil = () => sessionStorage.getItem('fluxoadmin:perfil') || 'Administrativo';

  const esc = texto =>
    String(texto).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const dataHora = ts => new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

  function aviso(texto, falha = false) {
    const el = document.createElement('div');
    el.className = `aviso${falha ? ' erro' : ''}`;
    el.textContent = texto;
    document.body.append(el);
    setTimeout(() => el.remove(), 3500);
  }

  function prazo(s) {
    if (s.status === 'concluida') return '';
    if (s.atrasada) return `<span class="tag perigo">Atrasada há ${-s.horasRestantes}h</span>`;
    return `<span class="tag ${s.horasRestantes <= 24 ? 'atencao' : 'ok'}">${s.horasRestantes}h restantes</span>`;
  }

  function montarTopo(atual) {
    const setor = perfil();
    const naoLidas = Servico.mensagensDoSetor(setor).filter(m => m.para === setor && !m.lida).length;

    document.getElementById('topo').innerHTML = `
      <a class="marca" href="index.html">Fluxo<span>Admin</span></a>
      <nav>${PAGINAS.map(([arquivo, nome]) => `
        <a href="${arquivo}" class="${arquivo === atual ? 'ativo' : ''}">${nome}${arquivo === 'comunicacao.html' && naoLidas ? `<b class="selo">${naoLidas}</b>` : ''}</a>`).join('')}
      </nav>
      <label class="perfil">Atuando como
        <select id="perfil">${Servico.SETORES.map(s => `<option ${s === setor ? 'selected' : ''}>${s}</option>`).join('')}</select>
      </label>`;

    document.getElementById('perfil').onchange = e => {
      sessionStorage.setItem('fluxoadmin:perfil', e.target.value);
      location.reload();
    };
  }

  return { perfil, esc, dataHora, aviso, prazo, montarTopo };
})();
