const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
// All records are synthetic. Firebase initialization and external requests are disabled.
process.chdir(path.resolve(__dirname,'..'));
const html=fs.readFileSync('index.html','utf8');
for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){if(match[1].trim())new Function(match[1]);}
const root=process.cwd(),output=path.join(os.tmpdir(),'legal-redesign-qa');
fs.mkdirSync(output,{recursive:true});
const server=http.createServer((request,response)=>{
 const pathname=new URL(request.url,'http://localhost').pathname;
 const relative=pathname==='/'?'index.html':decodeURIComponent(pathname.slice(1));
 if(relative.includes('..')){response.writeHead(403).end();return;}
 const file=path.join(root,relative);
 if(!fs.existsSync(file)){response.writeHead(404).end();return;}
 const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.woff2':'font/woff2'};
 response.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
 let content=fs.readFileSync(file);
 if(relative==='legal-ui.js')content=Buffer.from(content.toString().replace(/\binitFirebase\(\);\s*$/,''));
 response.end(content);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || (process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':undefined),headless:true});
 const errors=[];
 try{
 const page=await browser.newPage({viewport:{width:1920,height:1100}});
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('https://**/*',route=>route.abort());
 await page.clock.setFixedTime(new Date('2026-12-10T15:00:00Z'));
 await page.goto(url);
 await page.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}'});
 await page.evaluate(()=>{
  currentUserProfile={name:'Mayssa',role:'admin',workspaces:['leticia','pessoal']};
  currentUser={uid:'qa'};fbReady=true;
  let stored=null;
  kanbanSync=createKanbanSync({async transaction(update){
   const next=update(stored);
   if(next===undefined) return {committed:false};
   stored=next;
   return {committed:true};
  }},setSyncStatus);
  kanbanSync.observe(stored,true);
  const finance=normalizeFinance({expectations:[{id:'exp',estimatedClientReceipt:'R$ 20.000,00',feePercent:'40%',mySharePercent:'50%',description:'Expectativa'}],expectationsLocked:true,installments:[
   {id:'p1',description:'Parcela 1/12',clientAmount:'R$ 1.621,00',expectedDate:'2026-10-05',feePercent:'40%',mySharePercent:'50%',clientReceived:true,feeReceived:true,myShareReceived:true},
   {id:'p2',description:'Honorários das parcelas 3 e 4',clientAmount:'R$ 3.242,00',expectedDate:'2026-12-05',feePercent:'40%',mySharePercent:'50%',clientReceived:true},
   {id:'p3',description:'Parcela 3/12',clientAmount:'R$ 1.621,00',expectedDate:'2026-12-03',feePercent:'40%',mySharePercent:'50%'},
   {id:'p4',description:'Parcela 6/12',clientAmount:'R$ 1.621,00',expectedDate:'2027-01-03',feePercent:'40%',mySharePercent:'50%'},
   {id:'p5',description:'Parcela 7/12',clientAmount:'R$ 1.621,00',expectedDate:'2027-02-03',feePercent:'40%',mySharePercent:'50%'},
  ],installmentsLocked:true},{});
  clients=[
   normalizeClient(mkClient({id:'qa1',name:'Gabriel Henrique Rocha Prado',benefitType:'BPC - Deficiência',via:'Judicial',column:'aguardando_pagamento',summary:'BPC à pessoa com deficiência. Acompanhamento médico contínuo. O benefício foi implantado e o caso segue na fase de pagamento.',processNumber:'0000000-00.2026.4.05.0000',tribunal:'TRF5',opposingParty:'INSS',credentials:{cpf:'000.000.000-00',phone:'63999990000'},legalRepresentative:'Representante de exemplo',finance,tags:[{id:'t1',label:'Cumprimento de sentença',color:'#C4B5FD'}],tasks:[mkTask('Cobrar honorários das parcelas anteriores','2026-12-05'),mkTask('Confirmar recebimento da próxima parcela','2026-12-12')]})),
   normalizeClient(mkClient({id:'qa2',name:'Davi Lucas Moreira Nunes',benefitType:'BPC - Deficiência',via:'Judicial',column:'processo_judicial',tags:[{id:'t2',label:'Aguardando decisão',color:'#93C5FD'}],tasks:[mkTask('Anexar novos documentos médicos','2026-12-03'),mkTask('Manifestar nos autos','2026-12-04',false,'process_deadline')]})),
   normalizeClient(mkClient({id:'qa3',name:'Larissa Campos Teixeira',benefitType:'Salário-maternidade rural',via:'Judicial',column:'processo_judicial',tags:[{id:'t3',label:'Aguardando audiência',color:'#FCD34D'}],tasks:[mkTask('Audiência de instrução','2026-12-15',false,'hearing','14:00')]})),
   normalizeClient(mkClient({id:'qa4',name:'Valéria Nunes Coutinho',benefitType:'Salário-maternidade urbano',column:'finalizado',tags:[{id:'t4',label:'Contato perdido',color:'#FCA5A5'}]})),
   normalizeClient(mkClient({id:'qa5',name:'Ernesto Alves Barreto',benefitType:'Auxílio-acidente',column:'finalizado',tags:[{id:'t5',label:'Concluído',color:'#86EFAC'}]})),
  ];
  globalTags=extractGlobalTags(clients);globalTasks=[];
  document.body.classList.remove('auth-locked');
  renderWorkspaceSwitcher();setSyncStatus('synced');renderAll();
 });
 await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.locator('.sidebar').count(),0);
 assert.equal(await page.locator('.legal-card').count(),5);
 assert.ok(await page.evaluate(()=>document.fonts.check('400 12px Poppins')));
 assert.deepEqual(await page.evaluate(()=>{
  const size=selector=>parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
  return {card:size('.legal-card h4'),benefit:size('.legal-card>p'),financeLabel:size('.legal-money-grid span'),financeDetails:size('.legal-payment-copy p'),myShare:size('.legal-my-share')};
 }),{card:14,benefit:12,financeLabel:13,financeDetails:13,myShare:12});
 assert.equal(await page.locator('.legal-card h4').first().evaluate(element=>getComputedStyle(element).fontWeight),'500');
 assert.equal(await page.locator('.legal-header .lucide').count()>0,true);
 assert.equal(await page.locator('.legal-task-list>.legal-task-row').count(),5);
 assert.equal(await page.locator('#legal-tasks-overview .legal-section-head span').textContent(),'5 em aberto · 3 atrasadas');
 assert.deepEqual(await page.locator('.legal-task-list .legal-task-category').allTextContents(),['Documentos','Prazo processual','Financeiro','Financeiro','Audiência']);
 assert.equal(await page.locator('.legal-task-schedule time').last().textContent(),'15/12 · 14h00');
 assert.deepEqual(await page.locator('.legal-payment-row').evaluateAll(rows=>rows.map(row=>row.dataset.payment)),['p4','p5','p2','p3']);
 const upcomingPayments=page.getByRole('list',{name:'Próximos pagamentos',exact:true});
 const overduePayments=page.getByRole('list',{name:'Pagamentos atrasados',exact:true});
 const paymentIds=list=>list.locator('.legal-payment-row').evaluateAll(rows=>rows.map(row=>row.dataset.payment));
 assert.deepEqual(await paymentIds(upcomingPayments),['p4','p5']);
 assert.deepEqual(await paymentIds(overduePayments),['p2','p3']);
 assert.equal(await page.locator('#legal-home-finance-summary').getAttribute('open'),null);
 assert.deepEqual(await page.evaluate(()=>{
  const client=normalizeClient(mkClient({name:'Valores QA',finance:{installments:[
   {id:'full-future',clientAmount:'R$ 1.000,00',feeMode:'full',expectedDate:'2027-01-03'},
   {id:'zero-fee',clientAmount:'R$ 1.000,00',feePercent:'0%',expectedDate:'2027-01-03'},
   {id:'full-late',clientAmount:'R$ 500,00',feeMode:'full',expectedDate:'2026-12-01'},
   {id:'share',clientAmount:'R$ 1.000,00',feePercent:'25%',mySharePercent:'40%',feeReceived:true},
   {id:'done',clientAmount:'R$ 1.000,00',myShareReceived:true},
  ]}}));
  return legalPaymentItems([client]).map(item=>({id:item.installment.id,amount:item.amount,tone:item.tone}));
 }),[{id:'full-future',amount:1000,tone:'scheduled'},{id:'full-late',amount:500,tone:'late'},{id:'share',amount:100,tone:'share'}]);
 assert.deepEqual(await page.evaluate(()=>[
  legalTaskCategory(mkTask('Despachar com juiz')),
  legalTaskCategory(mkTask('Perícia INSS','2026-12-20',false,'expertise')),
  legalTaskCategory(mkTask('Juntar documentos','2026-12-20',false,'process_deadline')),
 ]),['task','expertise','deadline']);
 assert.deepEqual(await page.evaluate(()=>{
   const list=legalTaskItems([normalizeClient(mkClient({name:'Ordem teste',tasks:[mkTask('Pagamento atrasado','2026-12-01',false,'payment_deadline'),mkTask('Tarefa futura','2026-12-15'),mkTask('Audiência vencida','2026-12-02',false,'hearing')]}))]);
   return list.map(t=>t.description);
 }),['Audiência vencida','Tarefa futura','Pagamento atrasado']);
 await page.locator('#search-input').fill('Gabriel');
 assert.equal(await page.locator('.legal-card').count(),1);
 await page.locator('#search-input').fill('');
 await page.waitForTimeout(500);await page.screenshot({path:path.join(output,'dashboard-desktop.png'),fullPage:true});
 await page.setViewportSize({width:1501,height:1000});
 await page.locator('.legal-overview').screenshot({path:path.join(output,'overview-desktop.png')});
 const overviewHeights=await page.evaluate(()=>{
  const client=clients.find(client=>client.id==='qa1');
  const installments=client.finance.installments;
  try {
   client.finance.installments=installments.filter(part=>part.id==='p4');
   renderBoard();
   const height=id=>document.getElementById(id).getBoundingClientRect().height;
   return {tasks:height('legal-tasks-overview'),payments:height('legal-finance-overview')};
  } finally {
   client.finance.installments=installments;
   renderBoard();
  }
 });
 assert.ok(overviewHeights.tasks<410,`Task panel should stay compact: ${overviewHeights.tasks}px`);
 assert.ok(overviewHeights.payments<185,`One payment should not stretch the panel: ${overviewHeights.payments}px`);
 await page.setViewportSize({width:1920,height:1100});
 console.log('Dashboard',await page.locator('.legal-card').count(),await page.locator('.legal-header').boundingBox());
 for(const [partId,action,field] of [['p2','Registrar','feeReceived'],['p3','Confirmar','clientReceived']]){
  const before=await page.evaluate(()=>JSON.stringify(clients.find(client=>client.id==='qa1').finance.installments));
  await page.locator(`[data-payment="${partId}"]`).getByRole('button',{name:action,exact:true}).click();
  assert.equal(await page.locator('#panel-name').textContent(),'Gabriel Henrique Rocha Prado');
  assert.equal(await page.locator(`[data-installment="${partId}"] [data-finance-field="${field}"]`).isEnabled(),true);
  assert.equal(await page.evaluate(()=>JSON.stringify(clients.find(client=>client.id==='qa1').finance.installments)),before);
  await page.getByRole('button',{name:'Salvar parcelas',exact:true}).click();
  await page.getByRole('button',{name:'Voltar ao quadro',exact:true}).click();
 }
 await page.evaluate(()=>{globalTasks=[mkGlobalTask('Tarefa geral QA','2026-12-30')];renderBoard()});
 await page.getByRole('button',{name:'Ver todas as 6 tarefas',exact:true}).click();
 assert.equal(await page.locator('.legal-task-list>.legal-task-row').count(),6);
 await page.getByRole('checkbox',{name:'Concluir Tarefa geral QA',exact:true}).click();
 assert.equal(await page.evaluate(()=>globalTasks[0].done),true);
 assert.equal(await page.locator('.legal-task-list>.legal-task-row').count(),5);
 await page.evaluate(()=>{
  const client=clients.find(client=>client.id==='qa1');
  const future=client.finance.installments.find(part=>part.id==='p5');
  client.finance.installments.push(
   {...future,id:'extra-today',expectedDate:'2026-12-10'},
   {...future,id:'extra-march',expectedDate:'2027-03-03'},
   {...future,id:'extra-april',expectedDate:'2027-04-03'},
   {...future,id:'extra-undated',expectedDate:'',clientReceived:true},
  );
  renderBoard();
 });
 assert.deepEqual(await paymentIds(upcomingPayments),['extra-today','p4','p5','extra-march']);
 assert.deepEqual(await paymentIds(overduePayments),['p2','p3']);
 assert.deepEqual(await paymentIds(page.getByRole('list',{name:'Pagamentos sem data',exact:true})),['extra-undated']);
 await page.getByRole('button',{name:'Ver todos os 8 pagamentos',exact:true}).click();
 assert.equal(await page.locator('.legal-payment-row').count(),8);
 assert.deepEqual(await paymentIds(upcomingPayments),['extra-today','p4','p5','extra-march','extra-april']);
 await page.evaluate(()=>{
  const client=clients.find(client=>client.id==='qa1');
  client.finance.installments=client.finance.installments.filter(part=>!part.id.startsWith('extra-'));
  legalExpandedPayments=false;
  renderBoard();
 });
 await page.locator('#card-qa1').click();
 assert.deepEqual(await page.locator('#legal-client-activity').evaluate(section=>({
  parent:section.parentElement.className,
  previous:section.previousElementSibling.querySelector('h2').textContent,
  next:section.nextElementSibling.id,
 })),{parent:'legal-client-aside',previous:'Resumo do caso',next:'legal-client-labels'});
 await page.waitForTimeout(500);await page.screenshot({path:path.join(output,'client-desktop.png'),fullPage:true});
 console.log('Client sections',await page.locator('#panel-body .legal-section').count());
 await page.getByRole('button',{name:'Mostrar',exact:true}).click();
 await page.getByRole('button',{name:'Ocultar',exact:true}).click();
 await page.locator('.legal-client-heading-actions').getByRole('button',{name:'Nova tarefa',exact:true}).click();
 await page.locator('#new-task-desc').fill('Tarefa teste QA');
 await page.locator('#new-task-date').fill('2026-12-20');
 await page.getByRole('button',{name:'Adicionar tarefa',exact:true}).click();
 assert.equal(await page.locator('.task-main strong').filter({hasText:'Tarefa teste QA'}).count(),1);
 const taskId=await page.evaluate(()=>clients.find(c=>c.id==='qa1').tasks.find(t=>t.description==='Tarefa teste QA').id);
 await page.locator('.task-table-row').filter({has:page.locator('.task-main strong').filter({hasText:'Tarefa teste QA'})}).getByRole('button',{name:'Editar',exact:true}).click();
 await page.locator('#edit-task-'+taskId+'-status').selectOption('waiting_external');
 await page.locator('#edit-task-'+taskId+'-follow-up').fill('2026-12-30');
 await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();
 assert.equal(await page.evaluate(id=>clients.find(c=>c.id==='qa1').tasks.find(t=>t.id===id).status,taskId),'waiting_external');
 await page.getByRole('checkbox',{name:'Concluir Tarefa teste QA',exact:true}).click();
 assert.equal(await page.evaluate(id=>clients.find(c=>c.id==='qa1').tasks.find(t=>t.id===id).done,taskId),true);
 await page.getByRole('button',{name:'Editar financeiro',exact:true}).click();
 assert.equal(await page.locator('#legal-finance-editor').getAttribute('open'),'');

 await page.locator('.finance-section-actions').first().getByRole('button',{name:'Editar',exact:true}).click();
 await page.getByRole('button',{name:'+ Adicionar pagamento',exact:true}).click();
 assert.equal(await page.locator('[data-expectation]').count(),2);
 await page.getByRole('button',{name:'Salvar expectativa',exact:true}).click();
 assert.equal(await page.locator('#fin-exp-client-exp').isDisabled(),true);
 await page.locator('.finance-section-actions').nth(1).getByRole('button',{name:'Editar',exact:true}).click();
 await page.locator('#fin-fee-mode-p3').selectOption('full');
 assert.equal(await page.locator('#fin-fee-p3').textContent(),await page.evaluate(()=>formatMoneyValue(1621)));
 await page.getByRole('button',{name:'Salvar parcelas',exact:true}).click();
 assert.equal(await page.locator('#fin-client-p3').isDisabled(),true);
 assert.equal(await page.evaluate(()=>clients.find(c=>c.id==='qa1').finance.installments.find(p=>p.id==='p3').feeMode),'full');
 await page.locator('.finance-section-actions').nth(1).getByRole('button',{name:'Editar',exact:true}).click();
 await page.locator('[data-installment=p3]').getByLabel('Parcela integral recebida', {exact:true}).check();
 await page.getByRole('button',{name:'Salvar parcelas',exact:true}).click();
 assert.equal(await page.evaluate(()=>clients.find(c=>c.id==='qa1').finance.installments.find(p=>p.id==='p3').feeReceived),true);
 await page.locator('#note-input').fill('Anotação QA');
 await page.locator('#note-pin').check();
 await page.getByRole('button',{name:'Salvar anotação',exact:true}).click();
 assert.equal(await page.locator('.legal-note').count(),1);
 await page.locator('.legal-note').getByRole('button',{name:'Editar',exact:true}).click();
 await page.locator('#legal-note-edit').fill('Anotação editada QA');
 await page.locator('.legal-note').getByRole('button',{name:'Salvar',exact:true}).click();
 assert.equal(await page.locator('.legal-note p').textContent(),'Anotação editada QA');
 await page.locator('.legal-client-aside').screenshot({path:path.join(output,'notes-right-column.png')});
 await page.locator('.legal-client-heading-actions').getByRole('button',{name:'Editar',exact:true}).click();
 await page.locator('#re-name').fill('Gabriel Henrique QA');
 await page.locator('#re-representative').fill('');
 await page.getByRole('button',{name:'Salvar',exact:true}).click();
 assert.equal(await page.locator('#panel-name').textContent(),'Gabriel Henrique QA');
 assert.equal(await page.evaluate(()=>clients.find(c=>c.id==='qa1').legalRepresentative),'');
 assert.ok((await page.locator('#panel-sub').textContent()).includes('Proc.'));
 await page.getByRole('button',{name:'+ Etiqueta',exact:true}).click();
 await page.locator('#tag-label').fill('Etiqueta QA');
 await page.locator('#tag-color').fill('#22aabb');
 await page.getByRole('button',{name:'Criar',exact:true}).click();
 assert.ok((await page.locator('#legal-client-tags').textContent()).includes('Etiqueta QA'));
 assert.ok((await page.locator('#card-qa1').textContent()).includes('Etiqueta QA'));
 await page.getByRole('button',{name:'Voltar ao quadro',exact:true}).click();
 await page.locator('#card-qa2').dragTo(page.locator('#col-em_analise'));
 assert.equal(await page.evaluate(()=>clients.find(c=>c.id==='qa2').column),'em_analise');
 await page.locator('.legal-notifications>summary').click();
 assert.ok((await page.locator('.legal-notification-popover').textContent()).includes('Audiência'));
 await page.locator('.legal-notifications>summary').click();
 await page.locator('.legal-header-actions').getByRole('button',{name:'Novo cliente',exact:true}).click();
 await page.waitForFunction(()=>document.activeElement?.id==='f-name');
 await page.locator('#f-name').fill('Cliente de cadastro teste');
 await page.locator('#f-benefit').selectOption('BPC - Idoso');
 await page.locator('#f-phone').fill('63999991111');
 await page.locator('#f-minor').check();
 await page.locator('#f-representative').fill('Responsável QA');
 await page.locator('[name=new-client-via][value=Judicial]').check();
 await page.locator('#f-tribunal').selectOption('TRF1');
 await page.locator('#f-causa').fill('100000');
 await page.locator('#f-fee-mode').selectOption('full');
 assert.equal(await page.locator('#f-hon').inputValue(),'100%');
 await page.waitForTimeout(500);await page.screenshot({path:path.join(output,'new-client-desktop.png'),fullPage:true});
 await page.getByRole('button',{name:'Cadastrar cliente',exact:true}).click();
 assert.equal(await page.locator('#panel-name').textContent(),'Cliente de cadastro teste');
 assert.deepEqual(await page.evaluate(()=>{const c=clients.find(c=>c.id===activeClientId);return {phone:c.credentials.phone,representative:c.legalRepresentative,mode:c.finance.expectations[0].feeMode,fee:calcFinanceSummary(c).expFee,mine:calcFinanceSummary(c).expMine}}),{phone:'(63) 99999-1111',representative:'Responsável QA',mode:'full',fee:1000,mine:500});
 await page.getByRole('combobox',{name:'Etapa do cliente',exact:true}).selectOption('finalizado');
 assert.equal(await page.evaluate(()=>clients.find(c=>c.id===activeClientId).column),'finalizado');
 assert.equal(await page.evaluate(()=>clients.find(c=>c.id===activeClientId).tags.length),0);
 await page.locator('.legal-client-menu>summary').click();
 page.once('dialog',dialog=>dialog.dismiss());
 await page.getByRole('button',{name:'Excluir cliente',exact:true}).click();
 assert.equal(await page.evaluate(()=>clients.length),6);
 await page.getByRole('button',{name:'Voltar ao quadro',exact:true}).click();
 for(const width of [320,390,768,1024,1366,1920]){
  await page.setViewportSize({width,height:844});
  for(const [selector,size] of [
   ['#topbar-title','26px'],
   ['#legal-client-subtitle, .legal-overview .legal-section-head span, .legal-task-text strong, .legal-task-meta .legal-task-client, .legal-payment-client, .legal-payment-value>strong','14px'],
   ['#legal-current-date','15px'],
   ['.legal-overview .legal-section-head h2','16px'],
   ['.legal-task-legend, .legal-task-schedule time, .legal-payment-copy p','13px'],
   ['.legal-task-category, .legal-due-pill, .legal-payment-badge, .legal-overview-finance-summary>summary, .legal-payment-calendar span','12px'],
   ['.legal-payment-calendar strong','17px'],
  ]){
   const sizes=await page.locator(selector).evaluateAll(elements=>elements.map(element=>getComputedStyle(element).fontSize));
   assert.ok(sizes.length && sizes.every(actual=>actual===size),`Incorrect font size for ${selector} at ${width}: ${sizes}`);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Dashboard overflow at '+width);
  assert.equal(await page.evaluate(()=>{
   const brand=document.querySelector('.legal-brand').getBoundingClientRect(),workspace=document.querySelector('.workspace-switcher').getBoundingClientRect();
   return brand.right<=workspace.left;
  }),true,'Header labels overlap at '+width);
  assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.legal-payment-row button')].every(element=>element.scrollWidth<=element.clientWidth+1)),true,'Financial action text clipped at '+width);
  assert.equal(await page.locator('.legal-overview').evaluate(element=>element.scrollWidth<=element.clientWidth+1),true,'Overview overflow at '+width);
 }
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(500);await page.screenshot({path:path.join(output,'dashboard-mobile.png'),fullPage:true});
 await page.locator('#card-qa1').click();
 await page.waitForTimeout(500);await page.screenshot({path:path.join(output,'client-mobile.png'),fullPage:true});
 const overflow=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,main:document.querySelector('.main').scrollWidth}));
 assert.equal(overflow.scroll,390);
 await page.getByRole('button',{name:'Editar financeiro',exact:true}).click();
 for(const width of [320,390,768,1024,1366]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Client overflow at '+width);
  assert.equal(await page.locator('#legal-client-activity').evaluate(section=>{
   const previous=section.previousElementSibling.getBoundingClientRect(),current=section.getBoundingClientRect();
   return Math.abs(previous.x-current.x)<1 && current.y>=previous.bottom;
  }),true,'Notes must remain below the case summary at '+width);
  assert.equal(await page.locator('#legal-client-activity').evaluate(section=>section.scrollWidth<=section.clientWidth+2),true,'Notes overflow at '+width);
  const overflowing=await page.evaluate(()=>[...document.querySelectorAll('.finance-row')].filter(e=>e.scrollWidth>e.clientWidth+2).length);
  assert.equal(overflowing,0,'Financial editor overflow at '+width);
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('.legal-header-actions').getByRole('button',{name:'Novo cliente',exact:true}).click();
 for(const width of [320,390,768,1366]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'New client form overflow at '+width);
  assert.equal(await page.locator('.legal-new-client .modal-ft>div').evaluate(element=>element.scrollWidth<=element.clientWidth+1),true,'New client actions overflow at '+width);
 }
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(500);await page.screenshot({path:path.join(output,'new-client-mobile.png')});
 await page.getByRole('button',{name:'Fechar cadastro',exact:true}).click();
 await page.evaluate(()=>{currentUserProfile.role='viewer';document.body.classList.add('read-only');renderAll()});
 assert.equal(await page.locator('.legal-client-heading-actions').isVisible(),false);
 assert.equal(await page.locator('.task-radio:not(:disabled)').count(),0);
 assert.equal(await page.locator('.legal-finance-editor input:not(:disabled)').count(),0);
 assert.equal(await page.evaluate(()=>{
  const client=clients.find(client=>client.id==='qa1');
  const before=JSON.stringify(client.finance);
  legalReviewPayment('qa1','p2');
  return JSON.stringify(client.finance)===before;
 }),true,'Read-only payment review must not change financial data');
 await page.evaluate(async()=>{
  const saved=JSON.stringify({schemaVersion:DATA_SCHEMA_VERSION,clients,globalTags,globalTasks});
  loadUserProfile=async()=>({name:'Mayssa QA',email:'qa@example.test',role:'admin',workspaces:['leticia','pessoal']});
  window.firebase={database:()=>({ref:()=>({once:async()=>({val:()=>null})})})};
  workspaceRef=workspace=>({off(){},on(event,callback){
    const content=workspace==='leticia'?saved:JSON.stringify({schemaVersion:DATA_SCHEMA_VERSION,clients:[],globalTags:[],globalTasks:[]});
    callback({val:()=>content,exists:()=>true});
  }});
  await enterApp({uid:'qa-bootstrap',email:'qa@example.test'});
 });
 await page.waitForFunction(()=>fbReady && currentWorkspaceId==='leticia');
 assert.equal(await page.locator('.legal-card').count(),6);
 await page.getByRole('button',{name:'Pessoal',exact:true}).click();
 await page.waitForFunction(()=>fbReady && currentWorkspaceId==='pessoal');
 assert.equal(await page.locator('.legal-card').count(),0);
 await page.getByRole('button',{name:'Letícia',exact:true}).click();
 await page.waitForFunction(()=>fbReady && currentWorkspaceId==='leticia');
 assert.equal(await page.locator('.legal-card').count(),6);
 await page.evaluate(()=>leaveApp());
 assert.equal(await page.locator('.main').isVisible(),false);
 assert.equal(await page.locator('#auth-view').isVisible(),true);
 console.log(JSON.stringify({errors:errors.map(e=>String(e).slice(0,1000)),output,url},null,2));
 assert.equal(errors.length,0);
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(String(error.stack || error).slice(0,2000));process.exitCode=1;server.close();});
