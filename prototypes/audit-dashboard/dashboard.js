(() => {
'use strict';
const $ = id => document.getElementById(id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = value => value.toLocaleString('pt-BR');
const labels = {CREATED:'Criação',UPDATED:'Edição',ACTIVATED:'Ativação',DEACTIVATED:'Desativação',DELETED:'Exclusão',PUBLISH_REQUESTED:'Publicação solicitada',PUBLISHED:'Publicação concluída',PUBLISH_FAILED:'Publicação falhou',PROMOTION_REQUESTED:'Promoção solicitada',PROMOTED:'Promoção concluída',PROMOTION_FAILED:'Promoção falhou',ROLLBACK_REQUESTED:'Rollback solicitado',ROLLBACK:'Rollback concluído',ROLLBACK_FAILED:'Rollback falhou',UNHANDLED_FAILURE:'Falha não tratada',PUBLISH_TIMED_OUT:'Timeout de publicação',PROMOTION_TIMED_OUT:'Timeout de promoção',ROLLBACK_TIMED_OUT:'Timeout de rollback'};
const dayFormatter = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const day = timestamp => {
 const parts = Object.fromEntries(dayFormatter.formatToParts(new Date(timestamp)).map(p => [p.type,p.value]));
 return parts.year+'-'+parts.month+'-'+parts.day;
};
const displayTime = value => new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
const actionCategories=[
 {code:'CREATED',label:'Criações',color:'#2859c7'},
 {code:'UPDATED',label:'Atualizações',color:'#0a867c'},
 {code:'DEACTIVATED',label:'Desativações',color:'#b78024'},
 {code:'DELETED',label:'Remoções',color:'#b64c63'},
 {code:'PUBLISHED',label:'Publicações',color:'#7957c5'},
 {code:'OTHER',label:'Outros eventos',color:'#64748b'}
];
const eventCategory = event => actionCategories.slice(0,5).some(c=>c.code===event.eventType)?event.eventType:'OTHER';
let events = [], types = new Map(), loaded = false, scoped = [], demoMode = false;
const identity = event => JSON.stringify([event.microserviceCode,event.featureCode,event.resourceIdentifier]);
const sameResource = (a,b) => identity(a) === identity(b);
const action = e => !e.originEventIdentifier && e.actorIdentifier && e.actorIdentifier !== 'AUDIT_RECONCILER' && types.get(e.eventType).outcome === 'NONE';
const countDistinct = (rows,key) => new Set(rows.map(key)).size;
function group(rows,key) { const map = new Map(); for(const row of rows){const k=key(row);if(!map.has(k))map.set(k,[]);map.get(k).push(row);}return [...map]; }
function empty(message='Nenhum evento neste recorte.') { return '<div class="empty">'+escape(loaded?message:'Importe dados reais para visualizar os indicadores.')+'</div>'; }
function setOptions(id,values,placeholder) {
 const old=$(id).value; $(id).replaceChildren(new Option(placeholder,''));
 for(const value of [...new Set(values.filter(Boolean))].sort())$(id).add(new Option(demoMode && id==='account' ? (window.AUDIT_DEMO_LABELS?.[value]||value) : value,value));
 if([...$(id).options].some(o=>o.value===old))$(id).value=old;
}
function refreshOptions() {
 if(window.AuditInsights?.active)return;
 const account=$('account').value;
 const rows=events.filter(e=>e.accountIdentifier===account);
 setOptions('service',rows.map(e=>e.microserviceCode),'Todos');
 setOptions('feature',rows.filter(e=>!$('service').value||e.microserviceCode===$('service').value).map(e=>e.featureCode),'Todas');
 setOptions('environment',rows.map(e=>e.environmentIdentifier),'Todos');
 $('environment').add(new Option('Sem ambiente','__none'));
}
function scope(e, includeAllAccounts=false) {
 return (includeAllAccounts||e.accountIdentifier===$('account').value) && (!$('service').value||e.microserviceCode===$('service').value) &&
 (!$('feature').value||e.featureCode===$('feature').value) &&
 (!$('environment').value||($('environment').value==='__none'?!e.environmentIdentifier:e.environmentIdentifier===$('environment').value));
}
function weekDays() {
 const start=$('week').value;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start))return [];
 const preset=$('period').value;
 const date=new Date(start+'T12:00:00Z');
 let end=new Date(date);
 if(preset==='custom'){
  $('end').readOnly=false;
  if(!/^\d{4}-\d{2}-\d{2}$/.test($('end').value))return [];
  end=new Date($('end').value+'T12:00:00Z');
 }else{
  $('end').readOnly=true;
  if(preset==='week'||preset==='fortnight')end.setUTCDate(end.getUTCDate()+(preset==='week'?6:14));
  else {
   const months={month:1,bimonth:2,quarter:3,semester:6,year:12}[preset]||1;
   const lastDay=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+months+1,0)).getUTCDate();
   end=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+months,Math.min(date.getUTCDate(),lastDay),12));
   end.setUTCDate(end.getUTCDate()-1);
  }
  $('end').value=end.toISOString().slice(0,10);
 }
 const length=Math.floor((end-date)/86400000)+1;
 if(length<1||length>1096)return [];
 return Array.from({length},(_,i)=>{const d=new Date(date);d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10);});
}
function chartBuckets(days,origins) {
 const size=days.length<=15?'day':days.length<=100?'week':'month';
 $('granularity').textContent={day:'Por dia',week:'Por semana',month:'Por mês'}[size];
 const groups=new Map();
 for(let i=0;i<days.length;i++){
  const key=size==='month'?days[i].slice(0,7):size==='week'?days[Math.floor(i/7)*7]:days[i];
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(days[i]);
 }
 return [...groups].map(([key,dates])=>({
  date:key,label:size==='month'?key.slice(5)+'/'+key.slice(2,4):key.slice(8)+'/'+key.slice(5,7),
  total:scoped.filter(e=>dates.includes(day(e.occurredAt))).length,
  actions:origins.filter(e=>dates.includes(day(e.occurredAt))).length
 }));
}
function readDataset(input) {
 if(!input || !Array.isArray(input.events) || !Array.isArray(input.eventTypes))throw Error('Informe events e eventTypes como listas. Consulte o contrato.');
 const catalog = new Map();
 for(const item of input.eventTypes){
  if(typeof item.code!=='string'||catalog.has(item.code))throw Error('Código de catálogo inválido ou duplicado.');
  const s=typeof item.settings==='string'?JSON.parse(item.settings):item.settings;
  if(!s||typeof s.grouping!=='boolean'||!Array.isArray(s.eventTerminal)||!['NONE','SUCCESS','FAILURE','TIMEOUT'].includes(s.outcome??'NONE'))throw Error('Settings do catálogo inválidos.');
  if(s.eventTerminal.some(t=>typeof t!=='string')||new Set(s.eventTerminal).size!==s.eventTerminal.length||s.eventTerminal.includes(item.code))throw Error('Referências terminais inválidas.');
  if(s.grouping ? (!s.eventTerminal.length||(s.outcome??'NONE')!=='NONE') : (s.eventTerminal.length||s.timeoutSeconds!=null||s.timeoutEventType!=null))throw Error('Regras de agrupamento inconsistentes.');
  if((s.timeoutSeconds!=null)!==(s.timeoutEventType!=null)||(s.timeoutSeconds!=null&&(!Number.isSafeInteger(s.timeoutSeconds)||s.timeoutSeconds<=0||!s.eventTerminal.includes(s.timeoutEventType))))throw Error('Regras de timeout inválidas.');
  catalog.set(item.code,{...s,outcome:s.outcome??'NONE'});
 }
 for(const settings of catalog.values()){
  for(const code of settings.eventTerminal)if(!catalog.has(code)||catalog.get(code).grouping||catalog.get(code).outcome==='NONE')throw Error('Catálogo com terminal inexistente ou inválido.');
  if(settings.timeoutEventType&&catalog.get(settings.timeoutEventType).outcome!=='TIMEOUT')throw Error('Terminal de timeout inválido.');
 }
 const ids=new Set();
 for(const event of input.events){
  for(const field of ['identifier','accountIdentifier','microserviceCode','featureCode','resourceIdentifier','eventType'])if(typeof event[field]!=='string'||!event[field].trim())throw Error('Evento sem '+field+'.');
  if(!catalog.has(event.eventType)||ids.has(event.identifier))throw Error('Tipo desconhecido ou identifier duplicado.');
  for(const field of ['occurredAt','createdAt'])if(typeof event[field]!=='string'||!/(Z|[+-]\d{2}:\d{2})$/.test(event[field])||!Number.isFinite(Date.parse(event[field])))throw Error('Timestamp inválido ou sem fuso: '+field+'.');
  for(const field of ['actorIdentifier','applicationIdentifier','environmentIdentifier','originEventIdentifier','changeIdentifier'])if(event[field]!=null&&typeof event[field]!=='string')throw Error('Campo textual inválido: '+field+'.');
  if(event.resourceRevision!=null&&(!Number.isSafeInteger(event.resourceRevision)||event.resourceRevision<0))throw Error('Revisão inválida ou fora da precisão segura do navegador.');
  ids.add(event.identifier);
 }
 const byId=new Map(input.events.map(e=>[e.identifier,e]));
 for(const e of input.events)if(e.originEventIdentifier){
  const root=byId.get(e.originEventIdentifier);
  if(!root||root.accountIdentifier!==e.accountIdentifier||root.originEventIdentifier||!catalog.get(root.eventType).grouping)throw Error('Exporte também todas as raízes referenciadas, na mesma conta.');
 }
 return {events:input.events,types:catalog};
}
function renderFeatureSummary(rows) {
 const featureLabels={PARAMETER_KEY:'Chaves',MENU:'Menus',MENU_ITEM:'Itens de menu',TOGGLE:'Toggles',ROUTE:'Rotas',RULE:'Regras'};
 const excluded=new Set(['PACKAGE','ACCOUNT','WORKSPACE','APPLICATION','ENVIRONMENT']);
 const visible=rows.filter(row=>!excluded.has(row.feature));
 for(const code of Object.keys(featureLabels))if(!visible.some(row=>row.feature===code)&&(!$('feature').value||$('feature').value===code))visible.push({feature:code,service:'',created:0,updated:0,deactivated:0,reactivated:0,published:0});
 if(!visible.length)return empty('Nenhuma feature de recurso neste recorte.');
 const order=Object.keys(featureLabels);
 visible.sort((a,b)=>(order.includes(a.feature)?order.indexOf(a.feature):99)-(order.includes(b.feature)?order.indexOf(b.feature):99)||a.feature.localeCompare(b.feature)||(a.service||'').localeCompare(b.service||''));
 const indicators=[['created','Criadas'],['updated','Atualizadas'],['deactivated','Desativadas'],['reactivated','Reativadas'],['published','Publicadas']];
 return '<div class="feature-summary-list">'+visible.map(row=>'<section class="feature-summary-row" data-feature="'+escape(row.feature)+'"><div class="feature-summary-heading"><h3>'+escape(featureLabels[row.feature]||row.feature)+'</h3>'+(row.service?'<small>'+escape(row.service)+'</small>':'')+'</div><div class="feature-summary-scroll"><div class="feature-summary-cards">'+indicators.map(([field,label])=>'<article class="metric" data-indicator="'+field+'"><span>'+label+'</span><strong>'+((loaded||window.AuditInsights?.ready)?(row[field]==null?'—':number(row[field])):'—')+'</strong><small>'+(row[field]==null?'Ainda não disponível na API':'Eventos no período')+'</small></article>').join('')+'</div></div></section>').join('')+'</div>';
}
window.renderAuditFeatureSummary=renderFeatureSummary;
function metric(title,value,caption) { return '<article class="metric"><span>'+title+'</span><strong>'+ ((loaded||window.AuditInsights?.ready)?number(value):'—')+'</strong><small>'+caption+'</small></article>'; }
let selectedServiceTab='';
let selectedChartFeature='';
let selectedSummaryTab=0;
function renderCostSimulator(){
 if(window.AuditInsights?.active&&!window.AuditInsights.ready){$('cost-metrics').innerHTML='';$('cost-comparison').innerHTML='';$('cost-basis').textContent='Sem dados consolidados para simular.';return;}
 const inputs=['hourly-cost','manual-minutes','portal-minutes'].map(id=>$(id));
 const valid=inputs.every(input=>input.value.trim()!==''&&input.validity.valid&&Number.isFinite(Number(input.value)));
 $('cost-error').hidden=valid;
 if(!valid){$('cost-metrics').innerHTML='';$('cost-comparison').innerHTML='';$('cost-basis').textContent='Ajuste as premissas para calcular a estimativa.';return;}
 const [hourly,manualMinutes,portalMinutes]=inputs.map(input=>Number(input.value));
 const published=scoped.filter(e=>e.featureCode!=='PACKAGE'&&e.resourceRevision!=null&&['PUBLISHED','PROMOTED'].includes(e.eventType));
 const revisions=window.AuditInsights?.active ? window.AuditInsights.revisions : countDistinct(published,e=>JSON.stringify([identity(e),e.resourceRevision]));
 const manualHours=revisions*manualMinutes/60,portalHours=revisions*portalMinutes/60;
 const manualCost=manualHours*hourly,portalCost=portalHours*hourly,saving=manualCost-portalCost;
 const money=value=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const decimal=value=>value.toLocaleString('pt-BR',{maximumFractionDigits:1});
 const reduction=manualCost>0?(saving/manualCost*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—';
 $('cost-metrics').innerHTML=metric('Revisões publicadas',revisions,'Uma vez por recurso e revisão no período')+metric('Horas poupadas',decimal(manualHours-portalHours)+' h','Esforço manual menos esforço pelo portal')+metric(saving<0?'Custo adicional estimado':'Economia estimada',money(Math.abs(saving)),saving<0?'Portal acima do cenário manual':'Diferença estimada entre os cenários')+metric('Redução estimada',reduction,'Em relação ao custo manual informado');
 const maxCost=Math.max(manualCost,portalCost,1);
 $('cost-comparison').innerHTML=!(loaded||window.AuditInsights?.ready)?empty('Carregue dados para simular os custos.'):!revisions?empty('Nenhuma revisão publicada identificada neste recorte.'): '<div class="cost-chart" aria-label="Comparação dos custos estimados"><div class="cost-chart-row"><div><strong>Processo manual</strong><span>'+decimal(manualHours)+' horas de trabalho estimadas</span></div><div class="cost-track"><div style="width:'+manualCost/maxCost*100+'%;background:#b78024"></div></div><strong>'+money(manualCost)+'</strong></div><div class="cost-chart-row"><div><strong>Pelo portal</strong><span>'+decimal(portalHours)+' horas de trabalho estimadas</span></div><div class="cost-track"><div style="width:'+portalCost/maxCost*100+'%;background:#0a867c"></div></div><strong>'+money(portalCost)+'</strong></div></div>';
 const missing=countDistinct(scoped.filter(e=>e.featureCode!=='PACKAGE'&&e.resourceRevision==null&&['PUBLISHED','PROMOTED'].includes(e.eventType)),e=>e.identifier);
 $('cost-basis').textContent='Base: '+number(revisions)+' revisões distintas com publicação ou promoção concluída no período e filtros selecionados. A mesma revisão em vários ambientes conta uma vez. '+number(missing)+' eventos sem número de revisão foram excluídos. Quantidades '+(demoMode?'fictícias de demonstração.':'da exportação carregada.');
}
function render() {
 hideChartTooltip();
 if(window.AuditInsights?.active){weekDays();window.AuditInsights.refresh();return;}
 const days=weekDays(), active=loaded&&$('account').value;
 $('end').setCustomValidity(days.length?'':'Informe um período válido de até três anos.');
 scoped=events.filter(e=>scope(e)&&days.includes(day(e.occurredAt)));
 renderCostSimulator();
 const origins=scoped.filter(action);
 const created=scoped.filter(e=>e.eventType==='CREATED');
 // These are display aliases, not new catalog entries. The table always preserves exact imported codes.
 const featureCreated = codes => created.filter(e=>codes.includes(e.featureCode.toUpperCase())).length;
 $('scope-label').textContent=active?($('account').selectedOptions[0]?.textContent||$('account').value)+' · '+(days.length?days[0]+' a '+days.at(-1):'Período inválido'):'Conta não selecionada';
 const daily=chartBuckets(days,origins);
 for(const series of ['actions','total']){
 const suffix=series==='actions'?'':'-total';
 const seriesLabel=series==='actions'?'Ações dos usuários':'Eventos auditados';
 const totalActivity=daily.reduce((sum,d)=>sum+d[series],0);
 const peak=daily.reduce((best,d)=>!best||d[series]>best[series]?d:best,null);
 const max=Math.max(1,...daily.map(d=>d[series]));
 $('activity-summary'+suffix).innerHTML='<div><span>'+seriesLabel+' no período</span><strong>'+ (active?number(totalActivity):'—')+'</strong></div><div><span>Maior atividade</span><strong class="activity-peak">'+(active&&peak&&peak[series]>0?escape(peak.label)+' · '+number(peak[series]):'—')+'</strong></div>';
 $(series==='actions'?'daily':'daily-total').setAttribute('aria-label',seriesLabel+' por intervalo. Total: '+totalActivity+'.');
 $(series==='actions'?'daily':'daily-total').innerHTML=!active||!scoped.length?empty():daily.map(d=>'<div class="day" title="'+escape(d.label+': '+number(d[series])+' '+seriesLabel.toLowerCase())+'"><span class="day-value">'+number(d[series])+'</span><div class="bar-pair"><div class="bar '+(series==='actions'?'teal':'blue')+'" style="height:'+d[series]/max*100+'%"></div></div><span class="day-label">'+d.label+'</span></div>').join('');
 }
 $('granularity-total').textContent=$('granularity').textContent;
 const actionEvents=scoped.filter(e=>e.featureCode!=='PACKAGE');
 const actionCounts=actionCategories.map(c=>({...c,count:actionEvents.filter(e=>eventCategory(e)===c.code).length}));
 const actionTotal=actionEvents.length;
 const percent=value=>(value*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
 let cursor=0;
 const slices=actionCounts.map(c=>{const start=cursor;cursor+=actionTotal?c.count/actionTotal*100:0;return c.color+' '+start+'% '+cursor+'%';});
 const chartDescription=actionCounts.map(c=>c.label+': '+c.count+' ('+percent(actionTotal?c.count/actionTotal:0)+')').join('; ');
 $('type-chart').innerHTML=!actionTotal?empty('Nenhum evento neste recorte.') :
 '<div class="action-donut-layout"><div class="action-donut" role="img" aria-label="'+escape(chartDescription)+'" style="background:conic-gradient('+slices.join(',')+')"><div class="donut-center"><strong>'+number(actionTotal)+'</strong><span>eventos no período</span></div></div><div class="action-breakdown">'+actionCounts.map(c=>
 '<div class="action-breakdown-row" data-action="'+c.code+'"><span class="action-name"><i style="background:'+c.color+'"></i>'+c.label+'</span><strong class="action-count">'+number(c.count)+'</strong><span class="action-percent">'+percent(c.count/actionTotal)+'</span></div>').join('')+'</div></div>';
 $('action-metrics').innerHTML=metric('Total de eventos',actionTotal,'Cinco categorias principais e outros eventos; exclui pacotes')+metric('Recursos com eventos',countDistinct(actionEvents,identity),'Recursos distintos em todas as categorias')+metric('Features com eventos',countDistinct(actionEvents,e=>JSON.stringify([e.microserviceCode,e.featureCode])),'Combinações de serviço e feature com eventos');
 $('feature-action-legend').innerHTML=actionCategories.map(c=>'<span><i style="background:'+c.color+'"></i>'+c.label+'</span>').join('');
 const featureActions=group(scoped.filter(e=>e.featureCode!=='PACKAGE'),e=>JSON.stringify([e.microserviceCode,e.featureCode])).sort((a,b)=>b[1].length-a[1].length);
 const tabKeys=[...new Set(featureActions.map(([,rows])=>rows[0].microserviceCode))];
 if(!tabKeys.includes(selectedServiceTab))selectedServiceTab=tabKeys[0]||'';
 const tabLabels={PARAMETER_KEY:'Chaves',MENU:'Menus',MENU_ITEM:'Itens de menu',TOGGLE:'Toggles',ROUTE:'Rotas',RULE:'Regras',WORKSPACE:'Workspaces',APPLICATION:'Aplicações',ACCOUNT:'Contas',ENVIRONMENT:'Ambientes'};
 $('feature-tabs').innerHTML=tabKeys.map((code,i)=>'<button type="button" role="tab" id="feature-tab-'+i+'" aria-controls="feature-action-chart" aria-selected="'+(code===selectedServiceTab)+'" tabindex="'+(code===selectedServiceTab?'0':'-1')+'" data-service-tab="'+escape(code)+'">'+escape(code)+'</button>').join('');
 if(tabKeys.length)$('feature-action-chart').setAttribute('aria-labelledby','feature-tab-'+tabKeys.indexOf(selectedServiceTab));
 else $('feature-action-chart').removeAttribute('aria-labelledby');
 const visibleCategories=actionCategories;
 const serviceFeatures=featureActions.filter(([,rows])=>rows[0].microserviceCode===selectedServiceTab);
 const featureCodes=serviceFeatures.map(([,rows])=>rows[0].featureCode);
 if(!featureCodes.includes(selectedChartFeature))selectedChartFeature='';
 const serviceRows=serviceFeatures.flatMap(([,rows])=>rows);
 const totalFor=rows=>rows.length;
 $('feature-choice').innerHTML='<option value="">Total do serviço · '+number(totalFor(serviceRows))+' eventos</option>'+serviceFeatures.map(([,rows])=>'<option value="'+escape(rows[0].featureCode)+'">'+escape(tabLabels[rows[0].featureCode]||rows[0].featureCode)+' · '+number(totalFor(rows))+' eventos</option>').join('');
 $('feature-choice').value=selectedChartFeature;
 $('feature-choice').disabled=!serviceFeatures.length;
 const chartRows=selectedChartFeature?serviceRows.filter(e=>e.featureCode===selectedChartFeature):serviceRows;
 const chartLabel=selectedChartFeature?(tabLabels[selectedChartFeature]||selectedChartFeature):'Total do serviço';
 const chartMax=Math.max(1,...visibleCategories.map(c=>chartRows.filter(e=>eventCategory(e)===c.code).length));
 const axisMax=Math.max(4,Math.ceil(chartMax/4)*4);
 const ticks=Array.from({length:5},(_,i)=>number(axisMax*(4-i)/4));
 $('feature-action-chart').innerHTML=!serviceFeatures.length?empty('Nenhuma feature neste recorte.'):
 '<div class="service-chart-heading"><strong>'+escape(chartLabel)+'</strong><span>'+number(totalFor(chartRows))+' eventos</span></div><div class="feature-column-layout"><div class="feature-y-axis" aria-hidden="true">'+ticks.map(t=>'<span>'+t+'</span>').join('')+'</div><div class="feature-columns-scroll"><div class="feature-columns"><div class="feature-column-group"><div class="feature-column-bars">'+visibleCategories.map(c=>{
  const count=chartRows.filter(e=>eventCategory(e)===c.code).length;
  const description=chartLabel+' · '+c.label+': '+number(count);
  return '<div class="service-action-column"><button type="button" class="feature-column" data-action="'+c.code+'" data-count="'+count+'" style="--column-height:'+count/axisMax*100+'%;--column-color:'+c.color+'" aria-label="'+escape(description)+'"><span class="service-column-value">'+number(count)+'</span><span class="feature-column-fill"></span></button><span class="service-column-label">'+c.label+'</span></div>';
 }).join('')+'</div></div></div></div></div>';
 const features=group(scoped,e=>JSON.stringify([e.microserviceCode,e.featureCode])).sort((a,b)=>b[1].length-a[1].length);
 $('feature-rows').innerHTML=!features.length?'<tr><td colspan="9">'+empty()+'</td></tr>':features.map(([,rows])=>'<tr><td>'+escape(rows[0].featureCode)+'<small>'+escape(rows[0].microserviceCode)+'</small></td>'+actionCategories.map(c=>'<td>'+number(rows.filter(e=>eventCategory(e)===c.code).length)+'</td>').join('')+'<td>'+number(rows.length)+'</td><td>'+number(countDistinct(rows,identity))+'</td></tr>').join('');
 const roots=events.filter(e=>e.accountIdentifier===$('account').value&&!e.originEventIdentifier&&types.get(e.eventType).grouping&&days.includes(day(e.occurredAt))&&
 (scope(e)||events.some(c=>c.originEventIdentifier===e.identifier&&scope(c))));
 const summaries=roots.map(root=>{
  const settings=types.get(root.eventType);
  const terminals=events.filter(e=>e.accountIdentifier===root.accountIdentifier&&e.originEventIdentifier===root.identifier&&sameResource(e,root)&&settings.eventTerminal.includes(e.eventType)).sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt));
  const real=terminals.filter(e=>types.get(e.eventType).outcome!=='TIMEOUT');
  const terminal=real.length===1?real[0]:real.length===0?terminals[0]:null;
  return {root,terminal,timedOut:terminals.some(e=>types.get(e.eventType).outcome==='TIMEOUT'),status:real.length>1?'CONFLICT':terminal?types.get(terminal.eventType).outcome:'NO_OUTCOME'};
 });
 const ended=summaries.filter(s=>['SUCCESS','FAILURE','TIMEOUT'].includes(s.status));
 const timedExecutions=ended.map(s=>{
  const start=demoMode?window.AUDIT_DEMO_EXECUTION_STARTS?.[s.root.identifier]:null;
  const minutes=start&&s.terminal?(Date.parse(s.terminal.occurredAt)-Date.parse(start))/60000:null;
  return {...s,minutes};
 }).filter(s=>s.minutes!=null&&s.minutes>=0);
 const duration=timedExecutions.length?timedExecutions.reduce((n,s)=>n+s.minutes,0)/timedExecutions.length:null;
 const packages=group(ended.filter(s=>s.root.featureCode==='PACKAGE'),s=>identity(s.root)).map(([,rows])=>
  [...rows].sort((a,b)=>Date.parse(a.terminal.occurredAt)-Date.parse(b.terminal.occurredAt)).at(-1));
 const packageSuccess=packages.filter(s=>s.status==='SUCCESS').length;
 const packageExecuted=packages.length;
 const packageFailures=packages.filter(s=>['FAILURE','TIMEOUT'].includes(s.status)).length;
 const rootsById=new Map(events.map(e=>[e.identifier,e]));
 const changeOf=e=>{
  const root=rootsById.get(e.originEventIdentifier);
  return (e.changeIdentifier?.trim()||(root?.accountIdentifier===e.accountIdentifier?root.changeIdentifier?.trim():'')||'');
 };
 const changeEvents=scoped.filter(e=>changeOf(e));
 const featureLabel=code=>({PARAMETER_KEY:'Chaves',MENU:'Menus',MENU_ITEM:'Itens de menu',TOGGLE:'Toggles',ROUTE:'Rotas',RULE:'Regras',WORKSPACE:'Workspaces',APPLICATION:'Aplicações',ACCOUNT:'Contas',ENVIRONMENT:'Ambientes'}[code]||code);
 $('change-count').textContent=loaded?number(countDistinct(changeEvents,changeOf)):'—';
 const changeFeatures=group(changeEvents.filter(e=>e.featureCode!=='PACKAGE'),e=>JSON.stringify([e.microserviceCode,e.featureCode])).map(([,rows])=>({label:featureLabel(rows[0].featureCode),service:rows[0].microserviceCode,count:countDistinct(rows,changeOf)})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
 const maxFeatureChanges=Math.max(1,...changeFeatures.map(c=>c.count));
 $('changes-by-feature').innerHTML=!changeFeatures.length?empty('Nenhuma feature com mudança informada neste recorte.'):changeFeatures.map(c=>'<div class="feature-action-row"><div class="feature-action-heading"><span>'+escape(c.label)+'<small>'+escape(c.service)+'</small></span><strong>'+number(c.count)+'</strong></div><div class="track"><div class="fill" style="width:'+c.count/maxFeatureChanges*100+'%"></div></div></div>').join('');
 const processedResources=countDistinct(scoped.filter(e=>{
  const root=rootsById.get(e.originEventIdentifier);
  return root&&root.accountIdentifier===e.accountIdentifier&&types.get(root.eventType).grouping&&
   !sameResource(e,root)&&['SUCCESS','FAILURE'].includes(types.get(e.eventType).outcome);
 }),e=>JSON.stringify([e.originEventIdentifier,identity(e)]));
 const summaryGroup=(title,caption,content)=>'<section class="summary-group"><div class="summary-group-heading"><h3>'+title+'</h3><span>'+caption+'</span></div><div class="kpis">'+content+'</div></section>';
 $('kpis').innerHTML=
 summaryGroup('Motor de promoção','Pacotes e execuções no período',
  metric('Pacotes criados',featureCreated(['PACKAGE']),'Eventos CREATED de pacotes')+
  metric('Pacotes cancelados',countDistinct(scoped.filter(e=>e.featureCode==='PACKAGE'&&e.eventType==='CANCELLED'),identity),'Pacotes distintos com evento CANCELLED')+
  metric('Pacotes executados',packageExecuted,'Com desfecho de sucesso ou falha')+
  metric('Pacotes executados com sucesso',packageSuccess,'Último desfecho considerado por pacote')+
  metric('Pacotes executados com falha',packageFailures,'Inclui encerramento por timeout')+
  metric('Taxa de sucesso',packageExecuted?(packageSuccess/packageExecuted*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—','Sucessos sobre pacotes executados')+
  metric('Tempo médio de execução',duration==null?'—':number(Math.round(duration))+' min','Início efetivo até sucesso ou falha')+
  metric('Recursos processados',processedResources,'Recursos com resultado, por agrupamento'))+
 '<section class="summary-group">'+renderFeatureSummary(group(scoped,e=>JSON.stringify([e.microserviceCode,e.featureCode])).map(([,rows])=>({
  feature:rows[0].featureCode,service:rows[0].microserviceCode,
  created:rows.filter(e=>e.eventType==='CREATED').length,
  updated:rows.filter(e=>e.eventType==='UPDATED').length,
  deactivated:rows.filter(e=>e.eventType==='DEACTIVATED').length,
  reactivated:rows.filter(e=>['ACTIVATED','REACTIVATED'].includes(e.eventType)).length,
  published:rows.filter(e=>e.eventType==='PUBLISHED').length
 })))+'</section>'+
 summaryGroup('Estrutura e uso','Conta, plataforma e participação dos usuários',
  metric('Aplicações criadas',featureCreated(['APPLICATION']),'Eventos CREATED da feature')+
  metric('Workspaces criados',featureCreated(['WORKSPACE']),'Eventos CREATED da feature')+
  metric('Ambientes criados',featureCreated(['ENVIRONMENT']),'Eventos CREATED da feature ENVIRONMENT')+
  metric('Usuários ativos no período',countDistinct(origins,e=>e.actorIdentifier),'Atores distintos no período'));
 document.querySelectorAll('#kpis .summary-group').forEach((panel,i)=>{
  panel.id='summary-panel-'+i;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','summary-tab-'+i);panel.tabIndex=0;panel.hidden=i!==selectedSummaryTab;
 });
 const users=group(origins,e=>e.actorIdentifier).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
 $('user-ranking').innerHTML=!users.length?empty('Sem ações de origem com ator identificado.') : users.slice(0,10).map(([actor,rows],i)=>'<div class="rank"><span class="position">'+String(i+1).padStart(2,'0')+'</span><div><button type="button" data-actor="'+escape(actor)+'">'+escape(actor)+'</button><div class="track"><div class="fill" style="width:'+rows.length/users[0][1].length*100+'%"></div></div></div><strong>'+number(rows.length)+'</strong></div>').join('');
 const accountEvents=events.filter(e=>scope(e,true)&&days.includes(day(e.occurredAt)));
 const accountRows=group(accountEvents,e=>e.accountIdentifier).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
 $('account-ranking').innerHTML=!accountRows.length?'<tr><td colspan="11">Sem eventos neste recorte.</td></tr>':accountRows.slice(0,10).map(([account,rows],i)=>
  '<tr data-account="'+escape(account)+'"><td>'+String(i+1).padStart(2,'0')+'</td><td>'+escape(demoMode?(window.AUDIT_DEMO_LABELS?.[account]||account):account)+'</td>'+actionCategories.map(c=>'<td>'+number(rows.filter(e=>eventCategory(e)===c.code).length)+'</td>').join('')+'<td><strong>'+number(rows.length)+'</strong></td><td>'+number(countDistinct(rows.filter(action),e=>e.actorIdentifier))+'</td><td>'+percent(rows.length/accountEvents.length)+'</td></tr>').join('');
 $('account-ranking-caption').textContent=number(accountRows.length)+' contas com atividade · '+number(accountEvents.length)+' eventos no recorte. Ranking compara todas as contas carregadas; o seletor Conta não restringe esta tabela.';
 const timelines=demoMode?(window.AUDIT_DEMO_TIMELINES||[]).filter(t=>(!$('feature').value||t.feature===$('feature').value)&&(!$('service').value||t.service===$('service').value)):[];
 $('delivery-timelines').innerHTML=!demoMode?empty('Timeline ilustrativa disponível no modo de demonstração. As regras de cálculo ainda serão refinadas.'):!timelines.length?empty('Sem exemplo visual para a feature selecionada.'):timelines.map(t=>
 '<article class="delivery-row"><div class="delivery-label"><strong>'+escape(t.label)+'</strong><small>'+escape(t.feature)+'</small><span class="delivery-total">'+escape(t.total)+' até publicação</span></div><ol class="delivery-stages">'+t.stages.map((step,i)=>'<li><div class="stage-dot">'+(i===2?'✓':i+1)+'</div><strong>'+escape(step.environment)+'</strong><span>'+escape(step.elapsed)+'</span><small>'+escape(step.caption)+'</small></li>').join('')+'</ol></article>').join('');

}
window.renderAuditCost=renderCostSimulator;
function applyDataset(input,isDemo=false) {
 window.AuditInsights?.disconnect();
 const data=readDataset(input);
 events=data.events;types=data.types;loaded=true;demoMode=isDemo;
 setOptions('account',events.map(e=>e.accountIdentifier),'Selecione uma conta');
 if($('account').options.length>1)$('account').selectedIndex=1;
 refreshOptions();
 if(events.length)$('week').value=day(events.reduce((a,b)=>Date.parse(a.occurredAt)>Date.parse(b.occurredAt)?a:b).occurredAt);
 const date=new Date($('week').value+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));$('week').value=date.toISOString().slice(0,10);
 $('error').hidden=true;$('clear').disabled=false;
 $('data-status').textContent=(isDemo?'Dados fictícios de demonstração':'Exportação carregada')+' · '+number(events.length)+' eventos';
 $('data-caption').textContent=isDemo?'Mock no formato real do Audit Service. Todos os totais e gráficos são calculados sobre estes eventos fictícios.':'Prévia calculada localmente. Completude, corte e autorização da exportação são responsabilidade da origem.';
 document.querySelector('.badge').textContent=isDemo?'DEMONSTRAÇÃO · DADOS FICTÍCIOS':'PROTÓTIPO · DADOS IMPORTADOS';
 render();
}
$('dataset').addEventListener('change',async event=>{
 const file=event.target.files[0]; if(!file)return;
 try{
  if(file.size>10*1024*1024)throw Error('Use uma exportação com até 10 MB.');
  applyDataset(JSON.parse(await file.text()));
 }catch(error){$('error').textContent='Não foi possível importar: '+error.message;$('error').hidden=false;}
 event.target.value='';
});
$('demo').addEventListener('click',()=>{if(window.AUDIT_DEMO_DATA)applyDataset(window.AUDIT_DEMO_DATA,true);});
$('filters').addEventListener('submit',e=>e.preventDefault());
$('summary-tabs').addEventListener('click',event=>{
 const tab=event.target.closest('[data-summary-tab]');if(!tab)return;
 selectedSummaryTab=Number(tab.dataset.summaryTab);
 $('summary-tabs').querySelectorAll('[role="tab"]').forEach((button,i)=>{button.setAttribute('aria-selected',String(i===selectedSummaryTab));button.tabIndex=i===selectedSummaryTab?0:-1;});
 render();tab.focus();
});
$('summary-tabs').addEventListener('keydown',event=>{
 const tabs=[...$('summary-tabs').querySelectorAll('[role="tab"]')],index=tabs.indexOf(event.target);
 if(index<0||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[next].click();
});
const chartTooltip=document.createElement('div');
chartTooltip.id='chart-tooltip';chartTooltip.className='chart-tooltip';chartTooltip.role='tooltip';chartTooltip.hidden=true;
document.body.append(chartTooltip);
let tooltipAnchor=null;
function hideChartTooltip(){
 if(tooltipAnchor)tooltipAnchor.removeAttribute('aria-describedby');
 tooltipAnchor=null;chartTooltip.hidden=true;
}
function showChartTooltip(button){
 if(tooltipAnchor&&tooltipAnchor!==button)tooltipAnchor.removeAttribute('aria-describedby');
 tooltipAnchor=button;chartTooltip.textContent=button.getAttribute('aria-label');chartTooltip.hidden=false;
 button.setAttribute('aria-describedby',chartTooltip.id);
 const rect=button.getBoundingClientRect(),fill=button.querySelector('.feature-column-fill').getBoundingClientRect();
 const box=chartTooltip.getBoundingClientRect(),gap=10,margin=12;
 const left=Math.max(margin,Math.min(rect.left+rect.width/2-box.width/2,window.innerWidth-box.width-margin));
 const above=fill.top-box.height-gap;
 const top=above>=margin?above:Math.min(window.innerHeight-box.height-margin,fill.bottom+gap);
 chartTooltip.style.left=left+'px';chartTooltip.style.top=Math.max(margin,top)+'px';
}
const actionChart=$('feature-action-chart');
for(const eventName of ['pointerover','focusin','click'])actionChart.addEventListener(eventName,event=>{
 const button=event.target.closest('.feature-column');if(button)showChartTooltip(button);
});
actionChart.addEventListener('pointerout',event=>{
 const button=event.target.closest('.feature-column');
 if(button&&!button.contains(event.relatedTarget)&&document.activeElement!==button)hideChartTooltip();
});
actionChart.addEventListener('focusout',hideChartTooltip);
document.addEventListener('pointerdown',event=>{if(!event.target.closest('.feature-column'))hideChartTooltip();});
document.addEventListener('keydown',event=>{if(event.key==='Escape')hideChartTooltip();});
window.addEventListener('scroll',hideChartTooltip,true);
window.addEventListener('resize',hideChartTooltip);
for(const id of ['hourly-cost','manual-minutes','portal-minutes'])$(id).addEventListener('input',renderCostSimulator);
$('feature-choice').addEventListener('change',()=>{selectedChartFeature=$('feature-choice').value;render();});
$('feature-tabs').addEventListener('click',event=>{
 const tab=event.target.closest('[data-service-tab]');if(!tab)return;
 selectedServiceTab=tab.dataset.serviceTab;selectedChartFeature='';render();
 [...$('feature-tabs').querySelectorAll('[role="tab"]')].find(t=>t.dataset.serviceTab===selectedServiceTab)?.focus();
});
$('feature-tabs').addEventListener('keydown',event=>{
 const tabs=[...$('feature-tabs').querySelectorAll('[role="tab"]')],index=tabs.indexOf(event.target);
 if(index<0||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();
 const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
 tabs[next].click();
});
$('account').addEventListener('change',()=>{refreshOptions();render();});
$('service').addEventListener('change',()=>{refreshOptions();render();});
for(const id of ['feature','environment','week','period','end'])$(id).addEventListener('change',render);
$('clear').addEventListener('click',()=>{
 window.AuditInsights?.disconnect();
 events=[];types=new Map();loaded=false;scoped=[];demoMode=false;setOptions('account',[],'Importe dados para selecionar');refreshOptions();
 $('clear').disabled=true;$('error').hidden=true;document.querySelector('.badge').textContent='PROTÓTIPO · SEM DADOS';$('data-status').textContent='Aguardando dados de auditoria';
 $('data-caption').textContent='Nenhum número foi simulado. Importe uma exportação autorizada de eventos e catálogo.';render();
});
$('user-ranking').addEventListener('click',event=>{
 const button=event.target.closest('[data-actor]');if(!button)return;
 const actor=button.dataset.actor,rows=scoped.filter(e=>action(e)&&e.actorIdentifier===actor);
 $('detail-title').textContent='Ações de origem · '+actor;
 $('detail-content').innerHTML='<div class="table-wrap"><table><thead><tr><th>Data</th><th>Feature</th><th>Evento</th><th>Recurso</th></tr></thead><tbody>'+rows.map(e=>'<tr><td>'+escape(displayTime(e.occurredAt))+'</td><td>'+escape(e.featureCode)+'</td><td>'+escape(labels[e.eventType]||e.eventType)+'</td><td>'+escape(e.resourceIdentifier)+'</td></tr>').join('')+'</tbody></table></div>';
 $('detail').showModal();
});
$('close-detail').addEventListener('click',()=>$('detail').close());
if(window.AUDIT_DEMO_DATA)applyDataset(window.AUDIT_DEMO_DATA,true);else render();
})();
