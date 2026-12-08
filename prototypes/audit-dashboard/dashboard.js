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
let events = [], types = new Map(), loaded = false, scoped = [], demoMode = false;
const identity = event => JSON.stringify([event.microserviceCode,event.featureCode,event.resourceIdentifier]);
const revisionKey = event => JSON.stringify([identity(event),event.resourceRevision]);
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
 const account=$('account').value;
 const rows=events.filter(e=>e.accountIdentifier===account);
 setOptions('service',rows.map(e=>e.microserviceCode),'Todos');
 setOptions('feature',rows.filter(e=>!$('service').value||e.microserviceCode===$('service').value).map(e=>e.featureCode),'Todas');
 setOptions('environment',rows.map(e=>e.environmentIdentifier),'Todos');
 $('environment').add(new Option('Sem ambiente','__none'));
}
function scope(e) {
 return e.accountIdentifier===$('account').value && (!$('service').value||e.microserviceCode===$('service').value) &&
 (!$('feature').value||e.featureCode===$('feature').value) &&
 (!$('environment').value||($('environment').value==='__none'?!e.environmentIdentifier:e.environmentIdentifier===$('environment').value));
}
function weekDays() {
 const start=$('week').value;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start))return [];
 return Array.from({length:7},(_,i)=>{const date=new Date(start+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+i);return date.toISOString().slice(0,10);});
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
function metric(title,value,caption) { return '<article class="metric"><span>'+title+'</span><strong>'+ (loaded?number(value):'—')+'</strong><small>'+caption+'</small></article>'; }
function render() {
 const days=weekDays(), active=loaded&&$('account').value;
 scoped=events.filter(e=>scope(e)&&days.includes(day(e.occurredAt)));
 const origins=scoped.filter(action);
 const created=scoped.filter(e=>e.eventType==='CREATED');
 // These are display aliases, not new catalog entries. The table always preserves exact imported codes.
 const featureCreated = codes => created.filter(e=>codes.includes(e.featureCode.toUpperCase())).length;
 $('kpis').innerHTML=metric('Chaves criadas',featureCreated(['PARAMETER_KEY']),'Eventos CREATED da feature')+
 metric('Menus criados',featureCreated(['MENU']),'Eventos CREATED da feature')+
 metric('Workspaces criados',featureCreated(['WORKSPACE']),'Eventos CREATED da feature')+
 metric('Aplicações criadas',featureCreated(['APPLICATION']),'Eventos CREATED da feature')+
 metric('Usuários com ações',countDistinct(origins,e=>e.actorIdentifier),'Atores distintos na semana');
 $('scope-label').textContent=active?($('account').selectedOptions[0]?.textContent||$('account').value)+' · '+days[0]+' a '+days.at(-1):'Conta não selecionada';
 const daily=days.map(d=>({date:d,total:scoped.filter(e=>day(e.occurredAt)===d).length,actions:origins.filter(e=>day(e.occurredAt)===d).length}));
 const max=Math.max(1,...daily.map(d=>d.total));
 $('daily').innerHTML=!active||!scoped.length?empty():daily.map(d=>'<div class="day"><span class="day-value">'+number(d.total)+' / '+number(d.actions)+'</span><div class="bar-pair"><div class="bar blue" style="height:'+d.total/max*100+'%"></div><div class="bar teal" style="height:'+d.actions/max*100+'%"></div></div><span class="day-label">'+d.date.slice(8)+'/'+d.date.slice(5,7)+'</span></div>').join('');
 const byType=group(scoped,e=>e.eventType).sort((a,b)=>b[1].length-a[1].length);
 $('type-chart').innerHTML=!byType.length?empty():byType.map(([code,rows])=>'<div class="distribution"><div class="distribution-head"><span>'+escape(labels[code]||code)+'</span><strong>'+number(rows.length)+'</strong></div><div class="track"><div class="fill" style="width:'+rows.length/scoped.length*100+'%"></div></div></div>').join('');
 const features=group(scoped,e=>JSON.stringify([e.microserviceCode,e.featureCode])).sort((a,b)=>b[1].length-a[1].length);
 $('feature-rows').innerHTML=!features.length?'<tr><td colspan="6">'+empty()+'</td></tr>':features.map(([,rows])=>'<tr><td>'+escape(rows[0].featureCode)+'<small>'+escape(rows[0].microserviceCode)+'</small></td>'+['CREATED','UPDATED','PUBLISHED'].map(t=>'<td>'+number(rows.filter(e=>e.eventType===t).length)+'</td>').join('')+'<td>'+number(rows.length)+'</td><td>'+number(countDistinct(rows,identity))+'</td></tr>').join('');
 const roots=events.filter(e=>e.accountIdentifier===$('account').value&&!e.originEventIdentifier&&types.get(e.eventType).grouping&&days.includes(day(e.occurredAt))&&
 (scope(e)||events.some(c=>c.originEventIdentifier===e.identifier&&scope(c))));
 const summaries=roots.map(root=>{
  const settings=types.get(root.eventType);
  const terminals=events.filter(e=>e.accountIdentifier===root.accountIdentifier&&e.originEventIdentifier===root.identifier&&sameResource(e,root)&&settings.eventTerminal.includes(e.eventType)).sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt));
  const real=terminals.filter(e=>types.get(e.eventType).outcome!=='TIMEOUT');
  const terminal=real.length===1?real[0]:real.length===0?terminals[0]:null;
  return {root,terminal,timedOut:terminals.some(e=>types.get(e.eventType).outcome==='TIMEOUT'),status:real.length>1?'CONFLICT':terminal?types.get(terminal.eventType).outcome:'NO_OUTCOME'};
 });
 const completed=summaries.filter(s=>['SUCCESS','FAILURE'].includes(s.status));
 const duration=completed.length?completed.reduce((n,s)=>n+(Date.parse(s.terminal.occurredAt)-Date.parse(s.root.occurredAt))/60000,0)/completed.length:null;
 const statuses=[['SUCCESS','Concluídas'],['FAILURE','Falhas'],['TIMEOUT','Timeout atual'],['NO_OUTCOME','Sem desfecho'],['CONFLICT','Conflitos']];
 $('operation-summary').innerHTML=!active?empty():!roots.length?empty('Nenhum agrupamento iniciado neste recorte.'):'<div class="status-grid">'+statuses.map(([s,label])=>'<div><span>'+label+'</span><strong>'+number(summaries.filter(x=>x.status===s).length)+'</strong></div>').join('')+'<div><span>Timeout recuperado</span><strong>'+number(summaries.filter(s=>s.timedOut&&s.status==='SUCCESS').length)+'</strong></div></div><div class="duration">Tempo médio até resultado real: <strong>'+(duration==null?'—':number(Math.round(duration))+' min')+'</strong> · Base: '+completed.length+' operações</div>';
 const users=group(origins,e=>e.actorIdentifier).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
 $('user-ranking').innerHTML=!users.length?empty('Sem ações de origem com ator identificado.') : users.slice(0,10).map(([actor,rows],i)=>'<div class="rank"><span class="position">'+String(i+1).padStart(2,'0')+'</span><div><button type="button" data-actor="'+escape(actor)+'">'+escape(actor)+'</button><div class="track"><div class="fill" style="width:'+rows.length/users[0][1].length*100+'%"></div></div></div><strong>'+number(rows.length)+'</strong></div>').join('');
 const revisions=group(scoped.filter(e=>e.resourceRevision!=null),revisionKey).sort((a,b)=>b[1].length-a[1].length);
 $('revision-count').textContent=(loaded?number(revisions.length):'—')+' revisões';
 $('revision-rows').innerHTML=!revisions.length?'<tr><td colspan="6">'+empty('Sem revisão informada neste recorte.')+'</td></tr>':revisions.slice(0,20).map(([,rows])=>{
 const sorted=[...rows].sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt));
 return '<tr><td>'+escape(rows[0].resourceIdentifier)+'<small>'+escape(rows[0].microserviceCode+' / '+rows[0].featureCode)+'</small></td><td>r'+rows[0].resourceRevision+'</td><td>'+[...new Set(rows.map(e=>e.environmentIdentifier||'Sem ambiente'))].map(e=>'<span class="pill">'+escape(e)+'</span>').join('')+'</td><td>'+escape(displayTime(sorted[0].occurredAt))+'<small>'+escape(displayTime(sorted.at(-1).occurredAt))+'</small></td><td>'+rows.length+'</td><td>'+escape([...new Set(rows.filter(e=>types.get(e.eventType).outcome!=='NONE').map(e=>labels[e.eventType]||e.eventType))].join(', ')||'Sem desfecho registrado')+'</td></tr>';
 }).join('');
 $('revision-note').textContent='Não indica ciclo concluído. Identidade entre ambientes depende do produtor. '+(loaded?number(scoped.filter(e=>e.resourceRevision==null).length):'—')+' eventos sem revisão. Exibição limitada às 20 revisões com mais eventos.';
}
function applyDataset(input,isDemo=false) {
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
$('account').addEventListener('change',()=>{refreshOptions();render();});
$('service').addEventListener('change',()=>{refreshOptions();render();});
for(const id of ['feature','environment','week'])$(id).addEventListener('change',render);
$('clear').addEventListener('click',()=>{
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
