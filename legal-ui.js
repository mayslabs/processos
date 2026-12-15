let legalExpandedTasks = false;
let legalExpandedPayments = false;
let legalFinanceSummaryOpen = false;
let legalExpandedFinalized = false;
let legalRevealedCpf = false;
let legalEditingNote = null;
let legalDashboardScroll = 0;

const legalOriginal = { openModal, tabResumoEdit, leaveApp };

function legalIcon(name) {
  return `<i data-lucide="${name}" aria-hidden="true"></i>`;
}

function legalRefreshIcons() {
  if (window.lucide) lucide.createIcons({ attrs: { 'stroke-width': 1.7 } });
}

function legalRelativeDate(date) {
  if (!date) return { label: 'Sem data', tone: 'muted' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((new Date(`${date}T00:00:00`) - today) / 86400000);
  if (days < 0) return { label: `${Math.abs(days)} ${days === -1 ? 'dia' : 'dias'} de atraso`, tone: 'late' };
  if (!days) return { label: 'Hoje', tone: 'today' };
  return { label: `Em ${days} ${days === 1 ? 'dia' : 'dias'}`, tone: 'muted' };
}

function legalTaskItems(list = clients) {
  return getSidebarTaskItems(list)
    .concat(getProcessDeadlineItems(list), getPaymentDeadlineItems(list), getScheduleItems(list))
    .sort((a, b) => {
      const priority = task => isPaymentDeadline(task) && isPastDate(task.deadline) ? 3 : isPastDate(task.deadline) ? 0 : task.deadline ? 1 : 2;
      const priorityOrder = priority(a) - priority(b);
      const dateOrder = (a.deadline || '9999-99-99').localeCompare(b.deadline || '9999-99-99');
      return priorityOrder || dateOrder || String(a.time || '').localeCompare(String(b.time || ''));
    });
}

function legalFinanceTotals(list) {
  const totals = { received: 0, charge: 0, confirm: 0, scheduled: 0, total: 0, mineReceived: 0, minePending: 0 };
  list.forEach(client => {
    const summary = calcFinanceSummary(client);
    const expectedFees = Math.max(summary.confirmedFees, summary.expFee);
    totals.total += expectedFees;
    totals.scheduled += Math.max(summary.expFee - summary.confirmedFees, 0);
    totals.mineReceived += summary.mineReceived;
    totals.minePending += Math.max(Math.max(summary.confirmedMine, summary.expMine) - summary.mineReceived, 0);
    (client.finance?.installments || []).forEach(part => {
      const amounts = calculateFinanceAmounts(part.clientAmount, part.feeMode, part.feePercent, part.mySharePercent);
      if (part.feeReceived) totals.received += amounts.fee;
      else if (part.clientReceived && normalizeFeeMode(part.feeMode) !== FEE_MODE_FULL) totals.charge += amounts.fee;
      else if (isPastDate(part.expectedDate)) totals.confirm += amounts.fee;
      else totals.scheduled += amounts.fee;
    });
  });
  return totals;
}

function legalFinanceSummary(list, compact = false) {
  const totals = legalFinanceTotals(list);
  const segments = [
    ['received', 'Recebido'], ['charge', 'A cobrar'], ['confirm', 'A confirmar'], ['scheduled', 'Previsto'],
  ];
  return `<div class="legal-finance-title"><span>Honorários contratados</span><strong>${formatMoneyValue(totals.total)}</strong></div>
    <div class="legal-money-bar" aria-label="Distribuição dos honorários">
      ${segments.map(([key, label]) => `<span class="${key}" style="flex-grow:${totals[key] || 0}" title="${label}: ${formatMoneyValue(totals[key])}"></span>`).join('')}
    </div>
    <div class="legal-money-grid ${compact ? 'compact' : ''}">
      ${segments.map(([key, label]) => `<div class="${key}"><span>${label}</span><strong>${formatMoneyValue(totals[key])}</strong></div>`).join('')}
    </div>
    <p class="legal-my-share">Minha parte <span>Recebida <strong>${formatMoneyValue(totals.mineReceived)}</strong></span><span>Falta receber <strong>${formatMoneyValue(totals.minePending)}</strong></span></p>`;
}

function legalFinanceAlerts(list, limit = 3) {
  const alerts = getFinanceAlerts(list).filter(item => ['late', 'charge', 'share', 'upcoming'].includes(item.tone));
  return alerts.slice(0, limit).map(item => `<div class="legal-finance-alert ${item.tone}">
    <span class="legal-dot"></span>
    <div><strong>${esc(item.title)}</strong><p>${esc(item.clientName)} · ${esc(item.installment.description || 'Parcela')}${item.date ? ` · ${fmtDate(item.date)}` : ''}${isPastDate(item.date) ? '<span class="legal-overdue-label">Data vencida</span>' : ''}</p></div>
    <button class="legal-button secondary small" onclick="legalOpenFinance('${item.clientId}','${item.installment.id}')">Ver parcela</button>
  </div>`).join('');
}

function legalTaskOverview(list) {
  const tasks = legalTaskItems(list);
  const overdue = tasks.filter(task => task.deadline && isPastDate(task.deadline)).length;
  const visible = legalExpandedTasks ? tasks : tasks.slice(0, 5);
  const categories = ['documents', 'deadline', 'hearing', 'finance'];
  tasks.forEach(task => { const category = legalTaskCategory(task); if (!categories.includes(category)) categories.push(category); });
  return `<div class="legal-section-head"><div><h2>Tarefas</h2><span>${tasks.length} em aberto${overdue ? ` · ${overdue} atrasadas` : ''}</span></div>
    <button class="legal-button ghost" onclick="legalOpenTaskChooser()">${legalIcon('plus')}Nova tarefa</button></div>
    <div class="legal-task-legend" aria-label="Tipos de tarefa">${categories.map(category => `<span class="legal-task-theme category-${category}"><span></span>${LEGAL_TASK_CATEGORY_LABELS[category]}</span>`).join('')}</div>
    <ul class="legal-task-list">${visible.map(task => {
      const due = legalRelativeDate(task.deadline);
      const category = legalTaskCategory(task);
      const dateLabel = task.deadline ? fmtDate(task.deadline).slice(0, 5) + (task.time ? ` · ${task.time.replace(':', 'h')}` : '') : 'Sem prazo';
      const openTask = task.clientId ? `openPanel('${task.clientId}');legalGoTo('tarefas')` : 'legalOpenTaskChooser()';
      return `<li class="legal-task-row legal-task-theme category-${category}">
        <input type="checkbox" aria-label="Concluir ${esc(task.description)}" onchange="legalCompleteTask('${task.clientId || ''}','${task.id}')" ${canEdit() ? '' : 'disabled'}>
        <span class="legal-task-stripe" aria-hidden="true"></span>
        <div class="legal-task-text"><button class="legal-task-open" onclick="${openTask}"><strong>${esc(task.description)}</strong></button>
          <div class="legal-task-meta"><span class="legal-task-category">${LEGAL_TASK_CATEGORY_LABELS[category]}</span>${task.clientId ? `<button class="legal-task-client" onclick="${openTask}">${esc(task.clientName)}</button>` : '<span class="legal-task-client">Sem cliente</span>'}</div>
          ${task.waitingExternal ? `<span class="legal-waiting">Aguardando ${esc(waitingOnLabel(task.waitingOn))}</span>` : ''}
        </div><div class="legal-task-schedule"><time ${task.deadline ? `datetime="${task.deadline}"` : ''} title="${task.waitingExternal ? 'Data de acompanhamento' : 'Prazo'}">${esc(dateLabel)}</time>${task.deadline ? `<span class="legal-due-pill ${due.tone}">${esc(due.label)}</span>` : ''}</div>
      </li>`;
    }).join('') || '<li class="legal-empty">Nenhuma tarefa pendente.</li>'}</ul>
    ${tasks.length > 5 ? `<button class="legal-button ghost legal-show-more" onclick="legalExpandedTasks=!legalExpandedTasks;renderBoard()">${legalExpandedTasks ? 'Mostrar menos' : `Ver todas as ${tasks.length} tarefas`}${legalIcon(legalExpandedTasks ? 'chevron-up' : 'chevron-down')}</button>` : ''}`;
}

const LEGAL_TASK_CATEGORY_LABELS = { documents: 'Documentos', deadline: 'Prazo processual', hearing: 'Audiência', finance: 'Financeiro', expertise: 'Perícia', task: 'Tarefa' };

function legalTaskCategory(task) {
  const byKind = { process_deadline: 'deadline', payment_deadline: 'finance', hearing: 'hearing', expertise: 'expertise' };
  if (byKind[taskKindValue(task)]) return byKind[taskKindValue(task)];
  const description = tagKey(task.description);
  if (/honorario|pagamento|parcela|cobranca|repasse/.test(description)) return 'finance';
  if (task.waitingOn === 'documents' || /document|laudo|atestado|procuracao|contrato/.test(description)) return 'documents';
  return 'task';
}

function legalPaymentItems(list = clients) {
  return getFinanceAlerts(list).map(item => {
    const part = item.installment;
    const amounts = calculateFinanceAmounts(part.clientAmount, part.feeMode, part.feePercent, part.mySharePercent);
    return { ...item, amount: item.tone === 'share' ? amounts.mine : amounts.fee };
  }).filter(item => item.amount > 0);
}

function legalPaymentDate(date) {
  if (!date) return '<span class="legal-payment-calendar undated">Sem<br>data</span>';
  const value = new Date(`${date}T12:00:00`);
  const month = value.toLocaleDateString('pt-BR', { month: 'short' }).replace(/\.$/, '');
  return `<time class="legal-payment-calendar" datetime="${date}" title="${fmtDate(date)}"><strong>${date.slice(-2)}</strong><span>${month}</span></time>`;
}

function legalPaymentList(payments, headingId, emptyMessage = '') {
  const visible = legalExpandedPayments ? payments : payments.slice(0, 4);
  return `<ul class="legal-payment-list" aria-labelledby="${headingId}">${visible.map(item => {
      const part = item.installment;
      const status = { charge: ['A cobrar', 'Registrar'], late: ['A confirmar', 'Confirmar'], share: ['Minha parte', 'Registrar'] }[item.tone];
      const due = legalRelativeDate(item.date);
      const label = status ? status[0] : due.label;
      const full = normalizeFeeMode(part.feeMode) === FEE_MODE_FULL;
      const detail = item.tone === 'late' ? (full ? 'confirmar recebimento integral' : 'confirmar se o cliente recebeu') : item.tone === 'share' ? 'minha parte a receber' : '';
      return `<li class="legal-payment-row" data-payment="${esc(part.id)}" data-client="${esc(item.clientId)}">
        ${legalPaymentDate(item.date)}
        <div class="legal-payment-copy"><button class="legal-payment-client" onclick="legalOpenFinance('${item.clientId}','${part.id}')">${esc(item.clientName)}</button><p>${esc(part.description || 'Parcela')}${detail ? ` · ${detail}` : ''}</p></div>
        <div class="legal-payment-value"><strong>${formatMoneyValue(item.amount)}</strong><span class="legal-payment-badge ${item.tone}">${esc(label)}</span></div>
        ${status ? `<button class="legal-button secondary legal-payment-action" onclick="legalReviewPayment('${item.clientId}','${part.id}')" title="${item.tone === 'share' ? 'Conferir o recebimento da minha parte' : item.tone === 'charge' ? 'Registrar os honorários recebidos' : 'Conferir o recebimento da parcela'}">${canEdit() ? status[1] : 'Ver'}</button>` : ''}
      </li>`;
    }).join('') || `<li class="legal-empty">${emptyMessage}</li>`}</ul>`;
}

function legalPaymentOverview(list) {
  const payments = legalPaymentItems(list);
  const upcoming = [], undated = [], overdue = [];
  for (const payment of payments) {
    if (!payment.date) undated.push(payment);
    else if (isPastDate(payment.date)) overdue.push(payment);
    else upcoming.push(payment);
  }
  const hasMore = [upcoming, undated, overdue].some(group => group.length > 4);
  return `<div class="legal-section-head"><div><h2 id="legal-upcoming-payments">Próximos pagamentos</h2><span>Honorários a receber</span></div></div>
    ${legalPaymentList(upcoming, 'legal-upcoming-payments', 'Nenhum próximo pagamento.')}
    ${undated.length ? `<div class="legal-payment-group"><h3 id="legal-undated-payments">Pagamentos sem data</h3>${legalPaymentList(undated, 'legal-undated-payments')}</div>` : ''}
    ${overdue.length ? `<div class="legal-payment-group"><h3 class="late" id="legal-overdue-payments">Pagamentos atrasados</h3>${legalPaymentList(overdue, 'legal-overdue-payments')}</div>` : ''}
    ${hasMore ? `<button class="legal-button ghost legal-show-more" onclick="legalExpandedPayments=!legalExpandedPayments;renderBoard()">${legalExpandedPayments ? 'Mostrar menos' : `Ver todos os ${payments.length} pagamentos`}${legalIcon(legalExpandedPayments ? 'chevron-up' : 'chevron-down')}</button>` : ''}
    <details class="legal-overview-finance-summary" id="legal-home-finance-summary" ${legalFinanceSummaryOpen ? 'open' : ''} ontoggle="legalFinanceSummaryOpen=this.open"><summary>Resumo financeiro${legalIcon('chevron-down')}</summary>${legalFinanceSummary(list, true)}</details>`;
}

function legalReviewPayment(clientId, installmentId) {
  legalOpenFinance(clientId, installmentId);
  const client = clients.find(item => item.id === clientId);
  const part = client?.finance?.installments.find(item => item.id === installmentId);
  if (!part || !canEdit()) return;
  if (client.finance.installmentsLocked) editFinanceInstallments(clientId);
  const status = financeInstallmentStatus(part).key;
  const field = status === 'share' ? 'myShareReceived' : status === 'charge' || normalizeFeeMode(part.feeMode) === FEE_MODE_FULL ? 'feeReceived' : 'clientReceived';
  const row = document.querySelector(`[data-installment="${CSS.escape(installmentId)}"]`);
  row?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  row?.querySelector(`[data-finance-field="${field}"]`)?.focus({ preventScroll: true });
}

function legalCompleteTask(clientId, taskId) {
  if (!canEdit()) return;
  if (clientId) toggleTask(clientId, taskId);
  else toggleGlobalTask(taskId);
  renderBoard();
}

function legalFilteredClients() {
  if (!searchQ) return clients;
  return clients.filter(client => [client.name, client.benefitType, client.processNumber, client.summary, client.credentials?.cpf,
    ...(client.tasks || []).map(task => task.description)].join(' ').toLocaleLowerCase('pt-BR').includes(searchQ));
}

function renderLegalBoard() {
  const list = legalFilteredClients();
  const board = document.getElementById('board');
  board.className = 'board legal-board';
  board.innerHTML = COLS.map(column => {
    const cards = list.filter(client => client.column === column.id);
    const visible = column.id === 'finalizado' && !legalExpandedFinalized ? cards.slice(0, 3) : cards;
    return `<section class="legal-column" style="--stage:${column.color}" aria-label="${esc(column.label)}">
      <div class="legal-column-heading"><span class="legal-dot"></span><h3>${esc(column.label)}</h3><span class="legal-column-count">${cards.length}</span>
        <button class="legal-icon-button" title="Adicionar cliente em ${esc(column.label)}" onclick="openModal('${column.id}')">${legalIcon('plus')}</button></div>
      <div class="legal-column-body col-body" id="col-${column.id}" ondragover="onDragOver(event,'${column.id}')" ondragleave="onDragLeave(event)" ondrop="onDrop(event,'${column.id}')">
        ${visible.map(renderLegalCard).join('') || '<div class="legal-column-empty">Nenhum processo</div>'}
      </div>
      ${column.id === 'finalizado' && cards.length > 3 ? `<button class="legal-button ghost legal-show-more" onclick="legalExpandedFinalized=!legalExpandedFinalized;renderBoard()">${legalExpandedFinalized ? 'Mostrar menos' : `Ver mais ${cards.length - 3} finalizados`}</button>` : ''}
    </section>`;
  }).join('');
  document.getElementById('legal-tasks-overview').innerHTML = legalTaskOverview(list);
  document.getElementById('legal-finance-overview').innerHTML = legalPaymentOverview(list);
  const finished = clients.filter(client => client.column === 'finalizado').length;
  document.getElementById('legal-client-subtitle').textContent = `${clients.length} clientes · ${clients.length - finished} em andamento · ${finished} finalizados`;
  document.getElementById('legal-current-date').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  renderKanbanDeadlineAlerts(clients);
  document.getElementById('legal-notification-count').textContent = legalTaskItems().length + getFinanceAlerts().length;
  const profileName = currentUserProfile?.name || 'Mayssa';
  document.getElementById('legal-account-name').textContent = profileName;
  document.getElementById('user-email').textContent = currentUser?.email || currentUserProfile?.email || '';
  document.getElementById('legal-account-initials').textContent = finalInitials(profileName);
  legalRefreshIcons();
}

function renderLegalCard(client) {
  const next = legalTaskItems([client])[0];
  const tags = normalizeClientTagsForDisplay(client);
  const parts = client.finance?.installments || [];
  const received = parts.filter(part => part.clientReceived || part.feeReceived).length;
  const total = calcFinanceSummary(client);
  return `<article class="legal-card card" id="card-${client.id}" draggable="true" tabindex="0" role="button" aria-label="Abrir ${esc(client.name)}"
    onclick="openPanel('${client.id}')" onkeydown="if(event.key==='Enter')openPanel('${client.id}')" ondragstart="onDragStart(event,'${client.id}')" ondragend="onDragEnd(event)">
    <h4>${esc(client.name)}</h4><p>${esc([client.benefitType, client.via].filter(Boolean).join(' · '))}</p>
    ${tags.length ? `<div class="legal-card-tags">${tags.map(tag => `<span style="${softColorStyle(tag.color, .15)}">${esc(tag.label)}</span>`).join('')}</div>` : ''}
    ${next ? `<div class="legal-card-next ${isPastDate(next.deadline) ? 'late' : ''}">${legalIcon(isHearingTask(next) ? 'calendar-days' : isExpertiseTask(next) ? 'stethoscope' : 'clock-3')}<span>${esc(next.description)}</span><time>${next.deadline ? fmtDate(next.deadline).slice(0, 5) : ''}</time></div>` : ''}
    ${client.column === 'aguardando_pagamento' && parts.length ? `<div class="legal-card-payment"><div><span>Parcelas recebidas</span><strong>${received} de ${parts.length}</strong></div><progress value="${received}" max="${parts.length}"></progress><span>${formatMoneyValue(total.pendingFees)} a cobrar</span></div>` : ''}
  </article>`;
}

function openLegalClient(id) {
  const client = clients.find(item => item.id === id);
  if (!client) return;
  legalDashboardScroll = window.scrollY;
  activeClientId = id;
  activeTab = 'resumo';
  resumoEditMode = false;
  taskComposerOpen = false;
  editingTaskId = null;
  deletingTaskId = null;
  legalEditingNote = null;
  legalRevealedCpf = false;
  document.querySelectorAll('.legal-client-menu[open],.legal-header details[open]').forEach(detail => { detail.open = false; });
  document.body.classList.add('legal-client-open');
  document.getElementById('panel').classList.add('on');
  document.getElementById('panel-body').replaceChildren();
  window.scrollTo(0, 0);
  renderPanel();
}

function closeLegalClient() {
  document.querySelectorAll('.legal-client-menu[open]').forEach(detail => { detail.open = false; });
  document.body.classList.remove('legal-client-open');
  document.getElementById('panel').classList.remove('on');
  document.getElementById('overlay').classList.remove('on');
  activeClientId = null;
  taskComposerOpen = false;
  editingTaskId = null;
  deletingTaskId = null;
  legalEditingNote = null;
  window.scrollTo(0, legalDashboardScroll);
}

function renderLegalClient() {
  const client = clients.find(item => item.id === activeClientId);
  if (!client) return;
  renderPanelBody();
}

function renderLegalClientHeader(client) {
  const column = COLS.find(item => item.id === client.column) || COLS[0];
  const position = COLS.indexOf(column);
  document.getElementById('panel-name').textContent = client.name;
  document.getElementById('panel-avatar').textContent = finalInitials(client.name);
  document.getElementById('panel-sub').innerHTML = `<span class="legal-stage-chip" style="--stage:${column.color}"><span class="legal-dot"></span>${esc(column.label)}</span><span>${esc([client.benefitType, client.via].filter(Boolean).join(' · '))}</span>${client.processNumber ? `<span>Proc. ${esc(client.processNumber)}</span>` : ''}`;
  document.getElementById('legal-client-tags').innerHTML = normalizeClientTagsForDisplay(client).map(tag => `<span style="${softColorStyle(tag.color, .15)}">${esc(tag.label)}</span>`).join('') + '<button class="legal-text-button" onclick="legalGoTo(\'etiquetas\')">+ Etiqueta</button>';
  document.getElementById('legal-stage-progress').innerHTML = `<div class="legal-stage-control"><label>Etapa <select aria-label="Etapa do cliente" onchange="moveClientToCol('${client.id}',this.value);renderPanel()" ${canEdit() ? '' : 'disabled'}>${COLS.map(item => `<option value="${item.id}" ${item.id === column.id ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}</select></label><span>${position + 1} de ${COLS.length}</span></div><div class="legal-stage-track" aria-hidden="true">${COLS.map((item, index) => `<span class="${index <= position ? 'complete' : ''}"></span>`).join('')}</div>`;
}

function renderLegalClientBody() {
  const client = clients.find(item => item.id === activeClientId);
  if (!client) return;
  renderLegalClientHeader(client);
  const body = document.getElementById('panel-body');
  const openDetails = [...body.querySelectorAll('details[open][id]')].map(element => element.id);
  if (resumoEditMode) {
    body.innerHTML = `<section class="legal-section legal-edit-client"><h2>Editar cliente</h2><label class="fl"><span class="fl-label">Representante legal</span><input class="fi" id="re-representative" value="${esc(client.legalRepresentative || '')}"></label>${legalOriginal.tabResumoEdit(client)}</section>`;
  } else {
    body.innerHTML = `<div class="legal-client-columns"><div class="legal-client-primary">
      <section class="legal-section legal-client-tasks" id="legal-client-tasks">${tabTarefas(client)}</section>
      <section class="legal-section" id="legal-client-finance"><div class="legal-section-head"><h2>Financeiro</h2><button class="legal-button ghost" onclick="legalOpenFinance('${client.id}')">${legalIcon('pencil')}Editar financeiro</button></div>
        ${legalFinanceSummary([client])}<div class="legal-finance-alerts">${legalFinanceAlerts([client], 4)}</div>
        ${legalInstallmentTable(client)}
        <details class="legal-finance-editor" id="legal-finance-editor"><summary>Expectativas, parcelas e acordo${legalIcon('chevron-down')}</summary>${tabHonorarios(client)}</details>
      </section>
    </div><aside class="legal-client-aside">
      <section class="legal-section" id="legal-client-data"><div class="legal-section-head"><h2>Dados do processo e do cliente</h2><button class="legal-icon-button" title="Editar dados" onclick="enterResumoEdit()">${legalIcon('pencil')}</button></div>${legalClientData(client)}</section>
      <section class="legal-section"><div class="legal-section-head"><h2>Resumo do caso</h2><button class="legal-icon-button" title="Editar resumo" onclick="enterResumoEdit()">${legalIcon('pencil')}</button></div><p class="legal-case-summary">${esc(client.summary || client.currentSituation || 'Nenhum resumo cadastrado.')}</p></section>
      <section class="legal-section" id="legal-client-activity">${legalActivity(client)}<details class="legal-history-details" id="legal-history-details"><summary>Ver histórico completo${legalIcon('chevron-down')}</summary>${tabHistorico(client)}</details></section>
      <details class="legal-section legal-tags-details" id="legal-client-labels"><summary>Etiquetas${legalIcon('chevron-down')}</summary>${tabEtiquetas(client)}</details>
    </aside></div>`;
    openDetails.forEach(id => { const detail = document.getElementById(id); if (detail) detail.open = true; });
    if (activeTab === 'honorarios') document.getElementById('legal-finance-editor').open = true;
    if (activeTab === 'etiquetas') document.getElementById('legal-client-labels').open = true;
    if (activeTab === 'historico') document.getElementById('legal-history-details').open = true;
  }
  if (!canEdit()) body.querySelectorAll('input,select,textarea').forEach(input => { input.disabled = true; });
  legalRefreshIcons();
}

function legalClientData(client) {
  const info = (label, value) => `<div><dt>${label}</dt><dd>${esc(value || 'Não informado')}</dd></div>`;
  const cpf = client.credentials?.cpf || client.credentials?.govUser || '';
  const masked = cpf ? `•••.•••.•••-${cpf.replace(/\D/g, '').slice(-2)}` : 'Não informado';
  return `<dl class="legal-data-list">
    ${info('Número do processo', client.processNumber)}${info('Tribunal', client.tribunal)}${info('Parte contrária', client.opposingParty)}${info('Data de entrada', client.createdAt ? fmtDate(client.createdAt.slice(0, 10)) : '')}
    ${info('Representante legal', client.legalRepresentative)}
    <div><dt>CPF</dt><dd>${esc(legalRevealedCpf ? cpf : masked)}${cpf ? `<button class="legal-text-button" onclick="legalRevealedCpf=!legalRevealedCpf;renderPanelBody()">${legalRevealedCpf ? 'Ocultar' : 'Mostrar'}</button>` : ''}</dd></div>
    ${info('Telefone', client.credentials?.phone)}
  </dl>`;
}

function legalInstallmentTable(client) {
  const parts = client.finance?.installments || [];
  return `<div class="legal-section-head legal-installment-heading"><h3>Parcelas confirmadas</h3><button class="legal-button ghost" onclick="legalAddInstallment('${client.id}')">${legalIcon('plus')}Adicionar parcela</button></div>
    <div class="legal-table-wrap"><table class="legal-installment-table"><thead><tr><th>Parcela</th><th>Data</th><th>Valor</th><th>Honorários</th><th>Minha parte</th><th>Situação</th></tr></thead><tbody>${parts.map(part => {
      const amounts = calculateFinanceAmounts(part.clientAmount, part.feeMode, part.feePercent, part.mySharePercent);
      const status = financeInstallmentStatus(part);
      const labels = { done: 'Recebida', share: 'Repasse pendente', charge: 'A cobrar', late: 'A confirmar', pending: 'Prevista' };
      return `<tr><th scope="row">${esc(part.description || 'Parcela')}</th><td>${part.expectedDate ? fmtDate(part.expectedDate) : 'Sem data'}</td><td>${formatMoneyValue(amounts.total)}</td><td>${formatMoneyValue(amounts.fee)}</td><td>${formatMoneyValue(amounts.mine)}</td><td><button class="legal-payment-status ${status.key}" onclick="legalOpenFinance('${client.id}','${part.id}')"><span></span>${labels[status.key]}</button></td></tr>`;
    }).join('') || '<tr><td colspan="6" class="legal-empty">Nenhuma parcela confirmada.</td></tr>'}</tbody></table></div>`;
}

function legalOpenFinance(clientId, installmentId = '') {
  if (activeClientId !== clientId) openPanel(clientId);
  const client = clients.find(item => item.id === clientId);
  if (!client) return;
  activeTab = 'honorarios';
  renderPanelBody();
  const editor = document.getElementById('legal-finance-editor');
  editor.open = true;
  const target = installmentId ? editor.querySelector(`[data-installment="${CSS.escape(installmentId)}"]`) : editor;
  (target || editor).scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function legalAddInstallment(clientId) {
  const client = clients.find(item => item.id === clientId);
  if (!client || !canEdit()) return;
  legalOpenFinance(clientId);
  if (client.finance.installmentsLocked) editFinanceInstallments(clientId);
  addFinanceInstallment(clientId);
  const editor = document.getElementById('legal-finance-editor');
  editor.open = true;
  editor.querySelector('.finance-row:last-child input')?.focus();
}

function legalGoTo(tab) {
  activeTab = tab;
  resumoEditMode = false;
  renderPanelBody();
  const ids = { resumo: 'legal-client-data', tarefas: 'legal-client-tasks', honorarios: 'legal-client-finance', anotacoes: 'legal-client-activity', historico: 'legal-client-activity', etiquetas: 'legal-client-labels' };
  document.getElementById(ids[tab] || ids.resumo)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function legalActivity(client) {
  const notes = (client.history || []).filter(item => item.type === 'note').sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  return `<div class="legal-section-head"><h2>Anotações e histórico</h2></div><div class="legal-note-composer"><label class="legal-sr-only" for="note-input">Nova anotação</label><textarea class="fi" id="note-input" rows="2" placeholder="Escreva uma anotação sobre o caso..."></textarea><div><label><input type="checkbox" id="note-pin">Fixar no topo</label><button class="legal-button primary small" onclick="addNote('${client.id}')">Salvar anotação</button></div></div>
    <div class="legal-notes">${notes.map(note => `<article class="legal-note"><span class="legal-note-avatar">${legalIcon(note.pinned ? 'pin' : 'message-square-text')}</span><div>
      <div class="legal-note-meta">${note.pinned ? '<strong>Fixada</strong> · ' : ''}${fmtDateTime(note.date)}</div>
      ${legalEditingNote === note.id ? `<textarea class="fi" id="legal-note-edit">${esc(note.details)}</textarea><div class="legal-note-actions"><button class="legal-button secondary small" onclick="legalEditingNote=null;renderPanelBody()">Cancelar</button><button class="legal-button primary small" onclick="legalSaveNote('${client.id}','${note.id}')">Salvar</button></div>` : `<p>${esc(note.details).replace(/\n/g, '<br>')}</p><div class="legal-note-actions"><button class="legal-text-button" onclick="legalEditingNote='${note.id}';renderPanelBody()">Editar</button><button class="legal-text-button" onclick="deleteNote('${client.id}','${note.id}')">Excluir</button></div>`}
    </div></article>`).join('') || '<p class="legal-empty">Nenhuma anotação cadastrada.</p>'}</div>`;
}

function legalSaveNote(clientId, noteId) {
  const client = clients.find(item => item.id === clientId);
  const note = client?.history.find(item => item.id === noteId);
  const value = document.getElementById('legal-note-edit')?.value.trim();
  if (!note || !value || !canEdit()) return;
  note.details = value;
  note.date = now();
  legalEditingNote = null;
  save();
  renderPanelBody();
}

function legalOpenTaskChooser() {
  if (activeClientId) {
    legalGoTo('tarefas');
    openTaskComposer();
    return;
  }
  const dialog = document.getElementById('legal-task-chooser');
  dialog.innerHTML = `<form method="dialog"><h2>Nova tarefa</h2><label>Cliente<select class="fi-select" id="legal-task-client" required><option value="">Selecione o cliente</option>${clients.map(client => `<option value="${client.id}">${esc(client.name)}</option>`).join('')}</select></label><div class="legal-form-actions"><button class="legal-button secondary" value="cancel">Cancelar</button><button class="legal-button primary" type="button" onclick="legalChooseTaskClient()">Continuar</button></div></form>`;
  dialog.showModal();
}

function legalChooseTaskClient() {
  const select = document.getElementById('legal-task-client');
  if (!select.reportValidity()) return;
  document.getElementById('legal-task-chooser').close();
  openPanel(select.value);
  legalGoTo('tarefas');
  openTaskComposer();
}

function legalSetVia(value) {
  document.getElementById('f-via').value = value;
  document.querySelectorAll('[name="new-client-via"]').forEach(input => { input.checked = input.value === value; });
  document.getElementById('legal-judicial-fields').hidden = value !== 'Judicial';
}

function legalNewFeeInput(input) {
  formatPercentInput(input);
  updateNewClientHonorariosCalc();
  legalNewSharePreview();
}

function legalNewSharePreview() {
  const total = parseMoney(document.getElementById('f-hon-calc').value);
  document.getElementById('legal-new-my-share').textContent = formatMoneyValue(total * percentOrDefault(document.getElementById('f-share').value, DEFAULT_MY_SHARE_PERCENT) / 100);
}

function openLegalModal(column = 'em_analise') {
  legalOriginal.openModal();
  document.getElementById('f-column').value = typeof column === 'string' ? column : 'em_analise';
  ['f-phone', 'f-representative'].forEach(id => { document.getElementById(id).value = ''; });
  document.getElementById('f-minor').checked = false;
  document.getElementById('legal-representative-field').hidden = true;
  document.getElementById('f-opposing-party').value = isPersonalWorkspace() ? '' : 'INSS';
  document.getElementById('f-fee-mode').value = 'percentage';
  document.getElementById('f-hon').value = '30%';
  document.getElementById('f-hon').readOnly = false;
  document.getElementById('f-share').value = '50%';
  document.getElementById('f-open-client').checked = true;
  document.getElementById('legal-new-my-share').textContent = formatMoneyValue(0);
  legalSetVia('');
  document.getElementById('modal-bg').scrollTop = 0;
  requestAnimationFrame(() => document.getElementById('f-name').focus());
}

function legalUpdateAuthGreeting() {
  const date = new Date();
  const timeZone = 'America/Sao_Paulo';
  const hour = Number(new Intl.DateTimeFormat('pt-BR', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(date));
  document.getElementById('auth-greeting').textContent = hour >= 5 && hour < 12 ? 'Bom dia!' : hour >= 12 && hour < 18 ? 'Boa tarde!' : 'Boa noite!';
  const dateLabel = date.toLocaleDateString('pt-BR', { timeZone, weekday: 'long', day: 'numeric', month: 'long' });
  document.getElementById('auth-date').textContent = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);
}

function legalSetPasswordVisibility(visible) {
  document.getElementById('auth-password').type = visible ? 'text' : 'password';
  const button = document.getElementById('auth-password-toggle');
  const label = visible ? 'Ocultar senha' : 'Mostrar senha';
  button.setAttribute('aria-pressed', String(visible));
  button.setAttribute('aria-label', label);
  button.title = label;
  button.innerHTML = legalIcon(visible ? 'eye-off' : 'eye');
  legalRefreshIcons();
}

function legalTogglePasswordVisibility() {
  legalSetPasswordVisibility(document.getElementById('auth-password').type === 'password');
}

function legalRememberEmail() {
  const rememberEmail = document.getElementById('auth-remember').checked;
  const input = document.getElementById('auth-email');
  const email = rememberEmail && input.validity.valid ? input.value.trim().toLowerCase() : '';
  try { localStorage.setItem('legal-login-preferences', JSON.stringify({ rememberEmail, email })); } catch (error) {}
}

function legalSetAuthNotice(message) {
  const notice = document.getElementById('auth-notice');
  notice.textContent = message;
  notice.classList.toggle('on', Boolean(message));
}

function legalLogin(event) {
  legalRememberEmail();
  legalSetAuthNotice('');
  login(event);
}

async function legalRequestPasswordReset() {
  const emailInput = document.getElementById('auth-email');
  if (!emailInput.reportValidity()) return;
  if (!auth) return setAuthError('Não foi possível conectar. Recarregue a página e tente novamente.');
  const button = document.getElementById('auth-recovery');
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = 'Enviando...';
  setAuthError('');
  legalSetAuthNotice('');
  const confirmation = 'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.';
  try {
    await auth.sendPasswordResetEmail(emailInput.value.trim().toLowerCase());
    legalSetAuthNotice(confirmation);
  } catch (error) {
    if (['auth/user-not-found', 'auth/user-disabled'].includes(error.code)) legalSetAuthNotice(confirmation);
    else setAuthError(error.code === 'auth/too-many-requests' ? 'Muitas tentativas. Aguarde um pouco e tente novamente.' : 'Não foi possível enviar o link. Verifique a conexão e tente novamente.');
  } finally {
    button.disabled = false;
    button.textContent = 'Esqueci a senha';
  }
}

function legalInitializeAuth() {
  legalUpdateAuthGreeting();
  try {
    const preferences = JSON.parse(localStorage.getItem('legal-login-preferences') || 'null');
    if (preferences && typeof preferences.rememberEmail === 'boolean') {
      document.getElementById('auth-remember').checked = preferences.rememberEmail;
      if (preferences.rememberEmail && typeof preferences.email === 'string') document.getElementById('auth-email').value = preferences.email;
    }
  } catch (error) {}
  legalSetPasswordVisibility(false);
  document.addEventListener('visibilitychange', legalUpdateAuthGreeting);
  window.addEventListener('focus', legalUpdateAuthGreeting);
  setInterval(() => { if (document.body.classList.contains('auth-locked')) legalUpdateAuthGreeting(); }, 60000);
}

function initializeLegalLayout() {
  if (LEGAL_DEMO_MODE) document.getElementById('auth-view').remove();
  else legalInitializeAuth();
  document.querySelector('.sidebar').remove();
  document.body.classList.remove('sidebar-collapsed');
  document.querySelector('.topbar').outerHTML = `<header class="legal-header">
    <button class="legal-brand" onclick="closePanel()"><span>${legalIcon('scale')}</span>Gestão Jurídica</button>
    <div id="workspace-switcher" class="workspace-switcher" role="group" aria-label="Ambiente"></div>
    <label class="legal-search">${legalIcon('search')}<input type="search" id="search-input" aria-label="Buscar cliente, CPF, processo ou tarefa" placeholder="Buscar cliente, CPF, nº do processo ou tarefa" oninput="handleSearch(this.value)"><kbd>Ctrl K</kbd></label>
    <div class="legal-header-actions"><div id="sync-status" role="status"></div>
      <details class="legal-notifications"><summary class="legal-icon-button" title="Compromissos e notificações">${legalIcon('bell')}<span id="legal-notification-count">0</span></summary><div class="legal-notification-popover"><h2>Compromissos</h2><div id="kanban-alerts"></div></div></details>
      <button class="legal-button primary" onclick="openModal()">${legalIcon('plus')}Novo cliente</button>
      <details class="legal-account"><summary class="legal-avatar" id="legal-account-initials" title="Minha conta"></summary><div><strong id="legal-account-name"></strong><span id="user-email"></span>${LEGAL_DEMO_MODE ? '' : `<a class="legal-button secondary small" href="./?demo=1" target="_blank" rel="noopener noreferrer">${legalIcon('external-link')}Abrir demonstração</a><button class="legal-button secondary small" onclick="logout()">${legalIcon('log-out')}Sair</button>`}</div></details>
    </div></header>`;
  document.getElementById('page-kanban').innerHTML = `<div class="legal-page-heading"><div><h1 id="topbar-title">Processos</h1><p id="legal-client-subtitle">0 clientes</p></div><p id="legal-current-date"></p></div>
    <div class="legal-overview"><section class="legal-section" id="legal-tasks-overview"></section><section class="legal-section" id="legal-finance-overview"></section></div>
    <section class="legal-board-band"><h2>Quadro</h2><div id="board" class="board legal-board"></div></section>`;
  const panel = document.getElementById('panel');
  panel.innerHTML = `<div class="legal-client-shell"><button class="legal-button ghost legal-back" onclick="closePanel()">${legalIcon('arrow-left')}Voltar ao quadro</button>
    <section class="legal-client-heading"><div class="legal-client-heading-top"><span class="legal-avatar large" id="panel-avatar"></span><div class="legal-client-name"><h1 id="panel-name"></h1><div id="panel-sub"></div><div class="legal-card-tags" id="legal-client-tags"></div></div><div class="legal-client-heading-actions"><button class="legal-button secondary" onclick="enterResumoEdit()">${legalIcon('pencil')}Editar</button><details class="legal-client-menu"><summary class="legal-icon-button" title="Mais ações">${legalIcon('ellipsis')}</summary><button class="legal-button danger" onclick="deleteClient(activeClientId)">${legalIcon('trash-2')}Excluir cliente</button></details><button class="legal-button primary" onclick="legalOpenTaskChooser()">${legalIcon('plus')}Nova tarefa</button></div></div><div id="legal-stage-progress"></div></section>
    <nav id="panel-tabs" hidden>${['resumo', 'tarefas', 'anotacoes', 'historico', 'honorarios', 'etiquetas'].map(tab => `<button class="ptab" data-tab="${tab}" onclick="switchTab(this)">${tab}</button>`).join('')}</nav><div id="panel-body"></div></div>`;
  document.querySelector('.main').insertBefore(panel, document.getElementById('page-kanban'));
  document.querySelector('.modal').outerHTML = legalNewClientMarkup();
  document.body.insertAdjacentHTML('beforeend', '<dialog class="legal-dialog" id="legal-task-chooser"></dialog>');
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      document.getElementById('search-input').focus();
    }
    if (event.key === 'Escape') {
      if (document.getElementById('modal-bg').classList.contains('on')) closeModal();
      else document.querySelectorAll('.legal-header details[open]').forEach(detail => { detail.open = false; });
    }
  });
  renderWorkspaceSwitcher();
  legalRefreshIcons();
}

function legalNewClientMarkup() {
  return `<form class="modal legal-new-client" role="dialog" aria-modal="true" aria-labelledby="modal-title" onclick="event.stopPropagation()" onsubmit="event.preventDefault();saveClient()">
    <div class="modal-hd"><div><h1 id="modal-title">Novo cliente</h1><p>Dados do cliente e do processo</p></div><button class="legal-icon-button" type="button" onclick="closeModal()" aria-label="Fechar cadastro">${legalIcon('x')}</button></div>
    <div class="modal-bd"><section class="legal-form-section"><h2><span>1</span>Cliente</h2><div class="legal-form-grid"><label class="legal-span-2">Nome completo *<input id="f-name" placeholder="Nome do cliente" required></label><label>CPF / usuário GOV.br<input id="f-cpf" placeholder="000.000.000-00" inputmode="numeric"></label><label>Telefone / WhatsApp<input id="f-phone" placeholder="(00) 00000-0000" oninput="formatPhoneInput(this)" type="tel"></label><label class="legal-checkbox legal-span-2"><input type="checkbox" id="f-minor" onchange="document.getElementById('legal-representative-field').hidden=!this.checked">Cliente menor ou incapaz (tem representante legal)</label><label class="legal-span-3" id="legal-representative-field" hidden>Representante legal<input id="f-representative" placeholder="Nome da mãe, pai ou curador"></label></div></section>
    <section class="legal-form-section"><h2><span>2</span>Processo</h2><div class="legal-form-grid"><label><span id="f-benefit-label">Benefício *</span><select id="f-benefit" required></select></label><label>Etapa inicial *<select id="f-column">${COLS.map(column => `<option value="${column.id}">${esc(column.label)}</option>`).join('')}</select></label><label>Parte contrária<input id="f-opposing-party" list="legal-parties"><datalist id="legal-parties"><option>INSS</option><option>Banco</option><option>Empresa</option></datalist></label></div>
      <fieldset class="legal-via-options"><legend>Via</legend>${[['', 'Ainda não definida'], ['Administrativa', 'Administrativa (INSS)'], ['Judicial', 'Judicial']].map(([value, label]) => `<label><input type="radio" name="new-client-via" value="${value}" onchange="legalSetVia(this.value)">${label}</label>`).join('')}</fieldset><select id="f-via" hidden><option value=""></option><option>Administrativa</option><option>Judicial</option></select>
      <div class="legal-form-grid" id="legal-judicial-fields" hidden><label>Tribunal<select id="f-tribunal"></select></label><label class="legal-span-2">Número do processo<input id="f-proc" placeholder="0000000-00.0000.0.00.0000"></label></div><label>Descrição curta<input id="f-short-desc" placeholder="Ex.: Concessão de benefício"></label><label>Resumo do caso<textarea id="f-summary" rows="3" placeholder="Histórico, motivo do pedido, decisão do INSS..."></textarea></label></section>
    <section class="legal-form-section"><h2><span>3</span>Honorários <small>opcional</small></h2><div class="legal-form-grid"><label>Modelo<select id="f-fee-mode" onchange="document.getElementById('f-hon').value=this.value==='full'?'100%':'30%';document.getElementById('f-hon').readOnly=this.value==='full';updateNewClientHonorariosCalc();legalNewSharePreview()"><option value="percentage">Percentual</option><option value="full">Integral (100%)</option></select></label><label>Honorários<input id="f-hon" placeholder="30%" oninput="legalNewFeeInput(this)"></label><label>Minha parte<input id="f-share" placeholder="50%" oninput="formatPercentInput(this);legalNewSharePreview()"></label><label>Valor da causa<input id="f-causa" placeholder="R$ 0,00" oninput="formatMoneyInput(this);updateNewClientHonorariosCalc();legalNewSharePreview()"></label><label>Honorários estimados<input id="f-hon-calc" placeholder="R$ 0,00" readonly></label><div class="legal-form-output"><span>Minha parte</span><strong id="legal-new-my-share">R$ 0,00</strong></div><label class="legal-span-3">Observação<input id="f-hon-obs" placeholder="Condições do contrato de honorários"></label></div></section></div>
    <div class="modal-ft"><label class="legal-checkbox"><input id="f-open-client" type="checkbox" checked>Abrir a ficha ao cadastrar</label><div><button class="legal-button secondary" type="button" onclick="closeModal()">Cancelar</button><button class="legal-button primary" type="submit">${legalIcon('check')}Cadastrar cliente</button></div></div></form>`;
}

renderBoard = renderLegalBoard;
renderCard = renderLegalCard;
openPanel = openLegalClient;
closePanel = closeLegalClient;
renderPanel = renderLegalClient;
renderPanelSub = renderLegalClientHeader;
renderPanelBody = renderLegalClientBody;
switchTab = element => legalGoTo(element.dataset.tab);
openModal = openLegalModal;
leaveApp = () => {
  legalOriginal.leaveApp();
  if (!document.getElementById('auth-remember').checked) document.getElementById('auth-email').value = '';
  document.getElementById('auth-password').value = '';
  legalSetPasswordVisibility(false);
  legalSetAuthNotice('');
  legalUpdateAuthGreeting();
};
updateCounts = () => {};
updateWorkspaceTitle = () => {};
setSyncStatus = status => {
  const labels = { connecting: 'Conectando', saving: 'Salvando', synced: 'Sincronizado', error: 'Erro de conexão' };
  document.getElementById('sync-status').innerHTML = `<span class="legal-sync ${status}"><span></span>${labels[status] || labels.connecting}</span>`;
};

initializeLegalLayout();
if (LEGAL_DEMO_MODE) {
  const demo = document.createElement('script');
  demo.src = './legal-demo.js?v=20261215-demo';
  demo.onerror = () => {
    document.body.classList.remove('auth-locked');
    document.getElementById('page-kanban').textContent = 'Não foi possível abrir a demonstração. Recarregue a página.';
  };
  document.head.appendChild(demo);
}
initFirebase();
