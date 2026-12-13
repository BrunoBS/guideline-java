const {JSDOM}=require('jsdom');
const fs=require('fs'),assert=require('assert/strict');
const base=require('node:path').resolve(__dirname,'..')+'/';
const dom=new JSDOM(fs.readFileSync(base+'index.html','utf8'),{runScripts:'outside-only',url:'https://dashboard.example/'});
const w=dom.window,d=w.document,$=id=>d.getElementById(id),tick=()=>new Promise(r=>setImmediate(r));
const metadata={availability:'READY',processedDays:7,expectedDays:7,warnings:[],updatedAt:'2026-12-07T03:00:00Z'};
const data={auditedEvents:16,userActions:8,activeUsers:3,changes:2,publishedRevisions:4,resourcesWithActions:7,featuresWithActions:1,resourcesEdited:2,resourcesProcessed:5,packagesCancelled:1,activity:[{day:'2026-11-30',auditedEvents:12,userActions:8,consolidated:true,pending:false},{day:'2026-12-01',auditedEvents:null,userActions:null,consolidated:false,pending:false}],features:[{service:'config',feature:'PARAMETER_KEY',created:4,updated:2,deactivated:1,deleted:1,published:4,events:16,distinctResources:7}],topUsers:[{actor:'<img src=x onerror=alert(1)>',actions:8}],changesByFeature:[{service:'config',feature:'PARAMETER_KEY',changes:2}]};
const motorData={executedPackages:12,successfulPackages:8,failedPackages:4,successRate:66.666,averageExecutionMs:null};
let mode='ready',calls=[];
w.fetch=async(url,opts)=>{calls.push({url,opts});if(mode==='denied')return {ok:false,status:403};if(mode==='network')throw new TypeError('network');return {ok:true,json:async()=>({metadata:{...metadata,availability:mode==='missing'?'NOT_PROCESSED':mode==='partial'?'PARTIAL':'READY'},data:mode==='missing'?null:url.includes('/motor?')?motorData:data})};};
w.structuredClone=structuredClone;w.eval(fs.readFileSync(base+'event-categories.js','utf8'));w.eval(fs.readFileSync(base+'cost-simulator.js','utf8'));w.eval(fs.readFileSync(base+'api-view.js','utf8'));w.eval(fs.readFileSync(base+'demo-data.js','utf8'));w.eval(fs.readFileSync(base+'dashboard.js','utf8'));
(async()=>{await tick();
$('api-url').value='https://audit.example';$('api-workspace').value='workspace-one';$('api-token').value='secret';
$('api-connection').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();
assert.equal(calls.length,2);assert.equal(calls[0].opts.headers.authorization,'Bearer secret');assert.equal($('api-token').value,'');
assert.match($('kpis').textContent,/66,7%/);assert.match($('user-ranking').textContent,/<img/);assert.equal($('user-ranking').querySelector('img'),null);
assert.equal(w.localStorage.length,0);assert.match($('daily').textContent,/—/);assert.match($('cost-basis').textContent,/1 itens informados/);
$('cost-item-quantity').value='7';$('cost-item-quantity').dispatchEvent(new w.Event('input'));
assert.equal($('cost-metrics').querySelector('strong').textContent,'7');
assert.match($('type-chart').textContent,/Outros eventos/);
const apiOther=[...$('type-chart').querySelectorAll('.action-breakdown-row')].find(row=>row.textContent.includes('Outros eventos'));
assert.match(apiOther.textContent,/—/);assert.match($('type-chart').textContent,/Distribuição incompleta/);assert.equal($('type-chart').querySelector('.action-donut'),null);
assert.equal($('feature-action-chart').querySelectorAll('.service-action-column').length,7);
assert.equal($('feature-rows').querySelector('tr').cells.length,10);
assert.equal($('feature-rows').querySelector('tr').cells[7].textContent,'—');
assert.match($('account-ranking').textContent,/indisponível/);
$('summary-tab-1').click();await tick();
assert.equal($('summary-panel-1').hidden,false);
const apiFeature=$('summary-panel-1').querySelector('[data-feature="PARAMETER_KEY"]');
assert.equal(apiFeature.querySelectorAll('.metric').length,7);
assert.deepEqual([...apiFeature.querySelectorAll('.metric > span')].map(el=>el.textContent),['Criadas','Atualizadas','Desativadas','Reativadas','Removidas','Publicadas','Outros eventos']);
assert.equal(apiFeature.querySelector('[data-indicator="created"] strong').textContent,'4');
assert.equal(apiFeature.querySelector('[data-indicator="reactivated"] strong').textContent,'—');
assert.match(apiFeature.querySelector('[data-indicator="reactivated"]').textContent,/Ainda não disponível/);
data.features[0].reactivated=0;
$('summary-tab-2').click();await tick();
assert.equal($('summary-panel-2').hidden,false);
const apiStructures=[...$('summary-panel-2').querySelectorAll('[data-feature]')];
assert.deepEqual(apiStructures.map(row=>row.dataset.feature),['WORKSPACE','APPLICATION','ENVIRONMENT']);
for(const row of apiStructures)assert.deepEqual([...row.querySelectorAll('.metric > span')].map(el=>el.textContent),['Criadas','Atualizadas','Desativadas','Reativadas','Removidas','Publicadas','Outros eventos']);
assert.equal($('summary-panel-2').querySelector('.users-summary-row'),null);
$('summary-tab-1').click();await tick();
assert.equal($('summary-panel-0').querySelectorAll('.metric').length,12);
const motorCard=label=>[...$('summary-panel-0').querySelectorAll('.metric')].find(card=>card.querySelector('span').textContent===label);
assert.equal(motorCard('Pacotes executados com identificador de mudança').querySelector('strong').textContent,'—');
assert.equal(motorCard('Usuários que executaram pacotes').querySelector('strong').textContent,'—');
Object.assign(motorData,{averageSuccessfulExecutionMs:600000,averageFailedExecutionMs:1200000,packagesWithChangeIdentifier:7,packagesWithoutChangeIdentifier:5,executingUsers:3});
$('service').value='config';$('service').dispatchEvent(new w.Event('change'));await tick();assert.match(calls.at(-1).url,/microserviceCode=config/);
assert.equal(motorCard('Tempo médio das execuções com sucesso').querySelector('strong').textContent,'10 min');
assert.equal(motorCard('Tempo médio das execuções com falha').querySelector('strong').textContent,'20 min');
assert.equal(motorCard('Pacotes executados com identificador de mudança').querySelector('strong').textContent,'7');
assert.equal(motorCard('Pacotes executados sem identificador de mudança').querySelector('strong').textContent,'5');
assert.equal(motorCard('Usuários que executaram pacotes').querySelector('strong').textContent,'3');
assert.equal($('summary-panel-1').querySelector('[data-feature="PARAMETER_KEY"] [data-indicator="reactivated"] strong').textContent,'0');
const completeOther=[...$('type-chart').querySelectorAll('.action-breakdown-row')].find(row=>row.textContent.includes('Outros eventos'));assert.match(completeOther.textContent,/4/);assert.match(completeOther.textContent,/25%/);assert.ok($('type-chart').querySelector('.action-donut'));
assert.equal($('feature-tabs'),null);
data.features.push({service:'other-service',feature:'PARAMETER_KEY',created:3,updated:0,deactivated:0,reactivated:0,deleted:0,published:0,events:3,distinctResources:1},
 {service:'other-service',feature:'MENU',created:0,updated:2,deactivated:0,reactivated:0,deleted:0,published:0,events:2,distinctResources:1});
$('service').value='';
data.granularity='MONTH';data.activity=[{day:'2026-11-01',startDate:'2026-11-01',endDate:'2026-11-30',auditedEvents:12,userActions:8,partial:true,pending:false}];
mode='partial';$('week').value='2026-11-29';$('week').dispatchEvent(new w.Event('change'));await tick();assert.match($('api-status').textContent,/Cobertura parcial/);assert.equal($('granularity').textContent,'Por mês');assert.match($('daily').querySelector('.day').title,/Dados parciais/);assert.match(calls.at(-1).url,/granularity=AUTO/);
assert.equal($('feature-choice').options.length,3);
$('feature-choice').value='PARAMETER_KEY';$('feature-choice').dispatchEvent(new w.Event('change'));await tick();
assert.equal($('feature-choice').value,'PARAMETER_KEY');
assert.match($('feature-action-chart').querySelector('.feature-column').getAttribute('aria-label'),/Criações: 7/);
$('feature-choice').value='MENU';$('feature-choice').dispatchEvent(new w.Event('change'));await tick();
assert.match($('feature-action-chart').querySelectorAll('.feature-column')[1].getAttribute('aria-label'),/Atualizações: 2/);
$('feature-choice').value='';$('feature-choice').dispatchEvent(new w.Event('change'));await tick();
mode='missing';$('week').value='2026-11-28';$('week').dispatchEvent(new w.Event('change'));await tick();assert.match($('kpis').textContent,/ainda não consolidado/);assert.equal(w.AuditInsights.ready,false);assert.equal($('cost-item-quantity').value,'7');assert.equal($('cost-metrics').querySelectorAll('.metric').length,6);
mode='denied';$('week').value='2026-11-27';$('week').dispatchEvent(new w.Event('change'));await tick();assert.match($('api-status').textContent,/não autorizado/);assert.doesNotMatch($('kpis').textContent,/Pacotes criados/);
$('demo').click();assert.equal(w.AuditInsights.active,false);assert.match($('data-status').textContent,/fictícios/);
const demoFeatureRows=[...$('summary-panel-1').querySelectorAll('.feature-summary-row')];
assert.equal(demoFeatureRows.length,6);
for(const row of demoFeatureRows)assert.equal(row.querySelectorAll('.feature-summary-cards > .metric').length,7);
const demoKey=$('summary-panel-1').querySelector('[data-feature="PARAMETER_KEY"]');
assert.ok(Number(demoKey.querySelector('[data-indicator="reactivated"] strong').textContent)>0);
assert.equal($('summary-panel-1').querySelector('[data-feature="WORKSPACE"]'),null);
const structurePanel=$('summary-panel-2');
for(const code of ['WORKSPACE','APPLICATION','ENVIRONMENT']){
 const row=structurePanel.querySelector('[data-feature="'+code+'"]');
 assert.equal(row.querySelectorAll('.metric').length,7);
 const events=w.AUDIT_DEMO_DATA.events.filter(event=>event.accountIdentifier===$('account').value&&event.featureCode===code&&event.occurredAt.slice(0,10)>=$('week').value&&event.occurredAt.slice(0,10)<=$('end').value);
 const other=events.filter(event=>w.AuditActions.categoryOf(event.eventType)==='OTHER').length;
 assert.equal(row.querySelector('[data-indicator="other"] strong').textContent,String(other));
}
assert.equal(structurePanel.querySelectorAll('.users-summary-row').length,0);
assert.equal(structurePanel.querySelectorAll('.metric').length,21);
// Controlled twelve-account fixture verifies Top 10 denominator, categories and filters.
const eventTypes=[{code:'CREATED',settings:{grouping:false,eventTerminal:[],outcome:'NONE'}},
 {code:'UPDATED',settings:{grouping:false,eventTerminal:[],outcome:'NONE'}},
 {code:'NEW_CATALOG_RESULT',settings:{grouping:false,eventTerminal:[],outcome:'SUCCESS'}}];
const rows=[];
for(let account=0;account<12;account++)for(let n=0;n<12-account;n++)rows.push({
 identifier:'event-'+account+'-'+n,accountIdentifier:'account-'+String(account).padStart(2,'0'),microserviceCode:'config',featureCode:'PARAMETER_KEY',
 resourceIdentifier:'key-'+account,eventType:n===0?'CREATED':n===1?'NEW_CATALOG_RESULT':'UPDATED',actorIdentifier:'person-'+account,
 occurredAt:'2026-12-02T12:00:00Z',createdAt:'2026-12-02T12:00:01Z'});
w.AUDIT_DEMO_DATA={events:rows,eventTypes};$('demo').click();
const rank=[...$('account-ranking').querySelectorAll('tr')];
assert.equal(rank.length,10);assert.equal(rank[0].dataset.account,'account-00');
assert.equal(rank[0].cells[9].textContent,'12');assert.equal(rank[0].cells[10].textContent,'1');
assert.equal(rank[0].cells[8].textContent,'1');assert.equal(rank[0].cells[11].textContent,'15,4%'); // 12 / 78, including two accounts outside Top 10.
const distribution=[...$('type-chart').querySelectorAll('.action-breakdown-row')];
assert.equal(distribution.length,7);assert.equal(distribution.find(row=>row.dataset.action==='OTHER').querySelector('.action-count').textContent,'1');
assert.equal($('feature-action-chart').querySelector('[data-action="OTHER"]').dataset.count,'1');
const featureRow=$('feature-rows').querySelector('tr');assert.equal(featureRow.cells[7].textContent,'1');assert.equal(featureRow.cells[8].textContent,'12');
$('account').value='account-11';$('account').dispatchEvent(new w.Event('change'));await tick();
assert.equal($('account-ranking').querySelector('tr').dataset.account,'account-00'); // Account selection does not change comparison universe.
// Feature selection combines identical feature codes across services without duplicate options.
w.AUDIT_DEMO_DATA={events:rows.concat([
 {...rows[0],identifier:'extra-key',microserviceCode:'other-service'},
 {...rows[0],identifier:'extra-menu-1',microserviceCode:'other-service',featureCode:'MENU',eventType:'UPDATED'},
 {...rows[0],identifier:'extra-menu-2',microserviceCode:'other-service',featureCode:'MENU',eventType:'UPDATED'}]),eventTypes};
$('demo').click();assert.equal($('feature-tabs'),null);assert.equal($('feature-choice').options.length,3);
$('feature-choice').value='PARAMETER_KEY';$('feature-choice').dispatchEvent(new w.Event('change'));await tick();
assert.equal($('feature-action-chart').querySelector('[data-action="CREATED"]').dataset.count,'2');
assert.match($('feature-action-chart').textContent,/13 eventos/);
$('feature-choice').value='MENU';$('feature-choice').dispatchEvent(new w.Event('change'));await tick();
assert.equal($('feature-action-chart').querySelector('[data-action="UPDATED"]').dataset.count,'2');
$('service').value='other-service';$('service').dispatchEvent(new w.Event('change'));await tick();
$('feature-choice').value='PARAMETER_KEY';$('feature-choice').dispatchEvent(new w.Event('change'));await tick();
assert.equal($('feature-action-chart').querySelector('[data-action="CREATED"]').dataset.count,'1');
$('week').value='2026-12-14';$('week').dispatchEvent(new w.Event('change'));await tick();
assert.match($('account-ranking').textContent,/Sem eventos/);
console.log('PASS: aggregate rendering, 66.7% rate, auth headers, no token persistence, escaped actors, server filters, partial/missing coverage, denied access clears stale metrics, explicit demo switch');dom.window.close();
})().catch(e=>{console.error(e);process.exitCode=1;dom.window.close();});
