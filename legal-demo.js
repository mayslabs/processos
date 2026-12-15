(() => {
  if (!LEGAL_DEMO_MODE) return;

  const day = offset => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((value, index) => String(value).padStart(index ? 2 : 4, '0')).join('-');
  };
  const task = (description, offset, kind = 'internal', time = '') =>
    mkTask(description, day(offset), false, kind, time);
  const tag = (id, label, color) => ({ id, label, color });
  const sampleTags = {
    review: tag('demo-review', 'Revisar documentos', '#FDE68A'),
    waiting: tag('demo-waiting', 'Aguardando cliente', '#C4B5FD'),
    priority: tag('demo-priority', 'Prioridade', '#FDBA74'),
    payment: tag('demo-payment', 'Aguardando pagamento', '#86EFAC'),
    done: tag('demo-done', 'Concluído', '#BBF7D0'),
  };

  clients = [
    {
      id: 'demo-01', name: 'Marina Exemplo', benefitType: 'Aposentadoria rural', column: 'em_analise',
      summary: 'Caso fictício para análise de documentos de atividade rural.',
      tasks: [task('Revisar documentos da atividade rural', 2)], tags: [sampleTags.review],
    },
    {
      id: 'demo-02', name: 'Rafael Exemplo', benefitType: 'BPC - Deficiência', column: 'aguardando_doc',
      summary: 'Aguardando um laudo atualizado para completar o cadastro fictício.',
      tasks: [mkTask('Solicitar laudo atualizado', day(-3), false, 'internal', '', 'waiting_external', 'client', day(3))],
      tags: [sampleTags.waiting],
    },
    {
      id: 'demo-03', name: 'Clara Exemplo', benefitType: 'Auxílio-doença', column: 'em_elaboracao',
      summary: 'Exemplo de preparação de requerimento com revisão dos anexos.',
      tasks: [task('Revisar a minuta do requerimento', -2)], tags: [sampleTags.priority],
    },
    {
      id: 'demo-04', name: 'Tomás Exemplo', benefitType: 'BPC - Idoso', via: 'Administrativa', column: 'req_administrativo',
      summary: 'Requerimento fictício em análise, com perícia agendada para demonstração.',
      tasks: [task('Perícia administrativa', 5, 'expertise', '09:30')],
    },
    {
      id: 'demo-05', name: 'Elisa Exemplo', benefitType: 'Pensão por morte', via: 'Judicial', column: 'processo_judicial',
      summary: 'Caso fictício com prazo para manifestação e audiência agendada.',
      tasks: [task('Apresentar manifestação', 0, 'process_deadline'), task('Audiência de instrução', 8, 'hearing', '14:00')],
      tags: [sampleTags.priority],
    },
    {
      id: 'demo-06', name: 'Bruno Exemplo', benefitType: 'Auxílio-acidente', via: 'Judicial', column: 'aguardando_pagamento',
      summary: 'Valores fictícios para demonstrar o acompanhamento de honorários e parcelas.',
      tags: [sampleTags.payment],
      tasks: [task('Conferir pagamento da parcela', 4, 'payment_deadline')],
      finance: {
        expectations: [{ description: 'Estimativa do acordo', estimatedClientReceipt: 6000, feePercent: '30%' }],
        expectationsLocked: true,
        installmentsLocked: true,
        installments: [
          { id: 'demo-part-received', description: 'Parcela 1/4', clientAmount: 1500, expectedDate: day(-12), clientReceived: true, feeReceived: true, myShareReceived: true },
          { id: 'demo-part-overdue', description: 'Parcela 2/4', clientAmount: 1500, expectedDate: day(-3), clientReceived: true },
          { id: 'demo-part-next', description: 'Parcela 3/4', clientAmount: 1500, expectedDate: day(4) },
          { id: 'demo-part-final', description: 'Parcela 4/4', clientAmount: 1500, expectedDate: day(34) },
        ],
      },
    },
    {
      id: 'demo-07', name: 'Lívia Exemplo', benefitType: 'Salário-maternidade rural', via: 'Administrativa', column: 'finalizado',
      summary: 'Caso fictício encerrado após a conclusão do acompanhamento.',
      tags: [sampleTags.done],
    },
  ].map(fields => normalizeClient(mkClient(fields)));
  addHistory(clients[0], 'Anotação', 'Exemplo de anotação: conferir datas dos documentos antes da revisão.', 'note');
  globalTags = Object.values(sampleTags);
  globalTasks = [];
  currentWorkspaceId = 'demo';
  WORKSPACE_LABELS.demo = 'Demo';
  currentUserProfile = { name: 'Demonstração', role: 'admin', workspaces: ['demo'] };

  document.title = 'Demonstração | Gestão Jurídica';
  document.querySelector('.legal-header').insertAdjacentHTML('afterend',
    `<aside class="legal-demo-banner" aria-label="Ambiente de demonstração">
      <div class="legal-demo-label">${legalIcon('flask-conical')}<strong>Demonstração</strong><span>Dados fictícios · Alterações temporárias</span></div>
      <button type="button" class="legal-button secondary small" onclick="location.reload()">${legalIcon('rotate-ccw')}Restaurar exemplos</button>
    </aside>`);
  document.body.classList.add('legal-demo');
  document.body.classList.remove('auth-locked');
  renderWorkspaceSwitcher();
  renderAll();
})();
