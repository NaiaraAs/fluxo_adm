const Servico = (() => {
  const CHAVE = 'fluxoadmin:dados';
  const SLA_HORAS = 48;
  const SETORES = ['Solicitante', 'Administrativo', 'Gestão', 'Compras', 'Almoxarifado'];
  const ETAPAS = [
    { id: 'analise', nome: 'Análise', setor: 'Administrativo' },
    { id: 'aprovacao', nome: 'Aprovação', setor: 'Gestão' },
    { id: 'compra', nome: 'Compra', setor: 'Compras' },
    { id: 'recebimento', nome: 'Recebimento e conferência', setor: 'Almoxarifado' },
    { id: 'finalizacao', nome: 'Registro e finalização', setor: 'Administrativo' },
  ];

  const preenchido = valor => String(valor ?? '').trim();
  const carregar = () => JSON.parse(localStorage.getItem(CHAVE)) ?? { seq: 0, solicitacoes: [], mensagens: [] };
  const salvar = db => localStorage.setItem(CHAVE, JSON.stringify(db));
  const horasDesde = ts => (Date.now() - ts) / 36e5;

  const responsavel = s => {
    if (s.status === 'concluida') return null;
    return s.status === 'devolvida' ? 'Solicitante' : ETAPAS[s.etapa].setor;
  };

  const enriquecer = s => {
    const restante = SLA_HORAS - horasDesde(s.etapaDesde);
    const aberta = s.status !== 'concluida';
    return {
      ...s,
      responsavel: responsavel(s),
      horasRestantes: aberta ? Math.round(restante) : null,
      atrasada: aberta && restante < 0,
    };
  };

  const novaMensagem = (db, de, para, assunto, texto, solicitacaoId = null, automatica = true) => {
    const mensagem = { id: ++db.seq, de, para, assunto, texto, solicitacaoId, criadaEm: Date.now(), lida: false, automatica };
    db.mensagens.push(mensagem);
    return mensagem;
  };

  function criarSolicitacao(dados) {
    const obrigatorios = ['produto', 'quantidade', 'origem', 'especificacao', 'justificativa', 'centroCusto'];
    const faltando = obrigatorios.filter(campo => !preenchido(dados[campo]));
    if (faltando.length) throw new Error(`Preencha os campos obrigatórios: ${faltando.join(', ')}`);
    if (!(Number(dados.quantidade) >= 1)) throw new Error('Quantidade inválida');

    const db = carregar();
    const agora = Date.now();
    const s = {
      id: ++db.seq,
      produto: preenchido(dados.produto),
      quantidade: Number(dados.quantidade),
      origem: preenchido(dados.origem),
      especificacao: preenchido(dados.especificacao),
      justificativa: preenchido(dados.justificativa),
      centroCusto: preenchido(dados.centroCusto),
      orcamento: Boolean(dados.orcamento),
      etapa: 0,
      status: 'andamento',
      criadaEm: agora,
      etapaDesde: agora,
      atrasos: 0,
      devolucoes: 0,
      concluidaEm: null,
      historico: [{ em: agora, setor: 'Solicitante', acao: 'Solicitação registrada' }],
    };
    db.solicitacoes.push(s);
    novaMensagem(db, 'Solicitante', 'Administrativo', `Nova solicitação #${s.id}`, `${s.produto} (${s.quantidade}) aguarda análise.`, s.id);
    salvar(db);
    return enriquecer(s);
  }

  function transitar(id, acao, { setor, motivo }) {
    const db = carregar();
    const s = db.solicitacoes.find(x => x.id === Number(id));
    if (!s) throw new Error('Solicitação não encontrada');

    const dono = responsavel(s);
    if (!dono) throw new Error('Solicitação já concluída');
    if (setor !== dono) throw new Error(`Esta ação é de responsabilidade de: ${dono}`);

    const agora = Date.now();
    const registrar = texto => s.historico.push({ em: agora, setor, acao: texto });

    if (acao === 'avancar') {
      if (s.status === 'devolvida') throw new Error('Reenvie a solicitação com os ajustes');
      const atual = ETAPAS[s.etapa];
      if (horasDesde(s.etapaDesde) > SLA_HORAS) s.atrasos++;
      registrar(`${atual.nome} concluída`);

      if (s.etapa === ETAPAS.length - 1) {
        s.status = 'concluida';
        s.concluidaEm = agora;
        novaMensagem(db, setor, 'Solicitante', `Solicitação #${s.id} concluída`, `${s.produto} foi finalizada.`, s.id);
      } else {
        s.etapa++;
        const proxima = ETAPAS[s.etapa];
        novaMensagem(db, setor, proxima.setor, `Solicitação #${s.id} aguarda ${proxima.nome.toLowerCase()}`, `${s.produto} (${s.quantidade}).`, s.id);
      }
    } else if (acao === 'devolver') {
      if (s.status === 'devolvida' || s.etapa > 1) throw new Error('A devolução só é possível na análise e na aprovação');
      if (!preenchido(motivo)) throw new Error('Informe o motivo da devolução');
      s.status = 'devolvida';
      s.devolucoes++;
      registrar(`Devolvida: ${preenchido(motivo)}`);
      novaMensagem(db, setor, 'Solicitante', `Solicitação #${s.id} devolvida`, `Ajustes necessários: ${preenchido(motivo)}`, s.id);
    } else {
      if (s.status !== 'devolvida') throw new Error('Apenas solicitações devolvidas podem ser reenviadas');
      s.status = 'andamento';
      s.etapa = 0;
      registrar('Reenviada com ajustes');
      novaMensagem(db, setor, 'Administrativo', `Solicitação #${s.id} reenviada`, `${s.produto} foi ajustada e aguarda nova análise.`, s.id);
    }

    s.etapaDesde = agora;
    salvar(db);
    return enriquecer(s);
  }

  function enviarMensagem({ de, para, assunto, texto, solicitacaoId }) {
    if (!SETORES.includes(de) || !SETORES.includes(para)) throw new Error('Setor inválido');
    if (de === para) throw new Error('Escolha um setor de destino diferente do seu');
    if (!preenchido(assunto) || !preenchido(texto)) throw new Error('Assunto e mensagem são obrigatórios');

    const db = carregar();
    const mensagem = novaMensagem(db, de, para, preenchido(assunto), preenchido(texto), solicitacaoId ? Number(solicitacaoId) : null, false);
    salvar(db);
    return mensagem;
  }

  function marcarLida(id) {
    const db = carregar();
    const mensagem = db.mensagens.find(m => m.id === Number(id));
    if (!mensagem) throw new Error('Mensagem não encontrada');
    mensagem.lida = true;
    salvar(db);
  }

  function indicadores() {
    const lista = carregar().solicitacoes.map(enriquecer);
    const concluidas = lista.filter(s => s.status === 'concluida');
    const pendentes = lista.filter(s => s.status !== 'concluida');
    const media = concluidas.length
      ? concluidas.reduce((soma, s) => soma + (s.concluidaEm - s.criadaEm) / 36e5, 0) / concluidas.length
      : null;

    return {
      total: lista.length,
      concluidas: concluidas.length,
      pendentes: pendentes.length,
      atrasadas: pendentes.filter(s => s.atrasada).length,
      taxaPrazo: concluidas.length ? Math.round((100 * concluidas.filter(s => !s.atrasos).length) / concluidas.length) : null,
      tempoMedioHoras: media === null ? null : Math.round(media * 10) / 10,
      devolucoes: lista.reduce((soma, s) => soma + s.devolucoes, 0),
      porSetor: Object.fromEntries(SETORES.map(n => [n, pendentes.filter(s => s.responsavel === n).length])),
    };
  }

  return {
    SETORES,
    ETAPAS,
    SLA_HORAS,
    criarSolicitacao,
    transitar,
    enviarMensagem,
    marcarLida,
    indicadores,
    listarSolicitacoes: () => carregar().solicitacoes.map(enriquecer).reverse(),
    mensagensDoSetor: setor => carregar().mensagens.filter(m => m.de === setor || m.para === setor).reverse(),
    reiniciar: () => localStorage.removeItem(CHAVE),
  };
})();
