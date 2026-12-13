/* API mode consumes aggregates directly; it never manufactures source events. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v==null?'—':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:1});
const categories=[['created','Criações','#2859c7'],['updated','Atualizações','#0a867c'],['deactivated','Desativações','#b78024'],['deleted','Remoções','#b64c63'],['published','Publicações','#7957c5'],['other','Outros eventos','#64748b']];
const withOther=row=>({...row,other:Math.max(0,row.events-categories.slice(0,5).reduce((n,[key])=>n+row[key],0))});
let connection=null, request=null, sequence=0, cache=null, signature='', service='', feature='', initialOptions=true;
const api=window.AuditInsights={active:false,revisions:0,refresh,disconnect};
const empty=text=>'<div class="empty">'+esc(text)+'</div>';
const metric=(label,value,caption='No período selecionado')=>'<article class="metric"><span>'+esc(label)+'</span><strong>'+esc(num(value))+'</strong><small>'+esc(caption)+'</small></article>';
function clearView(message){
 api.revisions=0;api.revisionFeatures=null;api.ready=false;
 for(const id of ['kpis','daily','daily-total','type-chart','action-metrics','feature-action-chart','changes-by-feature','user-ranking','delivery-timelines','cost-metrics','cost-comparison','activity-summary','activity-summary-total'])$(id).innerHTML=empty(message);
 $('feature-rows').innerHTML='<tr><td colspan="9">'+esc(message)+'</td></tr>';
 $('account-ranking').innerHTML='<tr><td colspan="11">'+esc(message)+'</td></tr>';
 $('account-ranking-caption').textContent='Ranking de contas indisponível enquanto os dados não forem carregados.';
 $('change-count').textContent='—';$('feature-tabs').replaceChildren();$('feature-choice').replaceChildren();
 $('cost-basis').textContent=message;window.renderAuditCost?.();
}
function disconnect(){
 request?.abort();sequence++;connection=null;api.active=false;api.ready=false;api.revisions=0;api.revisionFeatures=null;cache=null;signature='';
 for(const id of ['account','service','feature','environment'])$(id).disabled=false;
 $('api-token').value='';$('api-status').textContent='Desconectado. Selecione demonstração ou importe dados para continuar.';
}
function options(id,values){
 const old=$(id).value;
 $(id).replaceChildren(new Option(id==='feature'?'Todas':'Todos',''));
 for(const value of [...new Set(values)].sort())$(id).add(new Option(value,value));
 if([...$(id).options].some(o=>o.value===old))$(id).value=old;
}
async function refresh(){
 if(!connection)return;
 const params=new URLSearchParams({startDate:$('week').value,endDate:$('end').value,granularity:'AUTO'});
 if($('service').value)params.set('microserviceCode',$('service').value);
 if($('feature').value)params.set('featureCode',$('feature').value);
 if($('environment').value==='__none')params.set('withoutEnvironment','true');
 else if($('environment').value)params.set('environmentIdentifier',$('environment').value);
 if(connection.application)params.set('applicationIdentifier',connection.application);
 const key=params.toString();
 if(key===signature&&cache){render(cache);return;}
 signature=key;request?.abort();request=new AbortController();const current=++sequence;
 clearView('Carregando indicadores…');$('api-status').textContent='Consultando API…';
 try{
  const base=connection.url+'/api/v1/workspaces/'+encodeURIComponent(connection.workspace)+'/insights';
  const headers={authorization:'Bearer '+connection.token,'workspace-identifier':connection.workspace,'correlation-id':crypto.randomUUID()};
  if(connection.application)headers['application-identifier']=connection.application;
  if(connection.environment)headers['environment-identifier']=connection.environment;
  const responses=await Promise.all(['','/motor'].map(async suffix=>{
   const response=await fetch(base+suffix+'?'+params,{headers,signal:request.signal,redirect:'error',credentials:'omit',cache:'no-store'});
   if(!response.ok)throw Error(response.status===401||response.status===403?'Acesso não autorizado. Confira a sessão e o workspace.':'Não foi possível consultar os indicadores (HTTP '+response.status+').');
   const body=await response.json();
   if(!body.metadata||!['AVAILABLE','READY','PARTIAL','STALE','NOT_PROCESSED'].includes(body.metadata.availability)||!Object.hasOwn(body,'data'))throw Error('Resposta incompatível com o contrato do Insights.');
   return body;
  }));
  if(current!==sequence)return;
  cache=responses;render(cache);
 }catch(error){
  if(current!==sequence||error.name==='AbortError')return;
  cache=null;signature='';clearView('Indicadores indisponíveis.');
  $('api-status').textContent=error instanceof TypeError?'Não foi possível conectar. Confira endereço, disponibilidade e permissão de origem (CORS) da API.':error.message;
 }
}
function bars(rows,label,count){
 const max=Math.max(1,...rows.map(count));
 return rows.length?rows.map(row=>'<div class="feature-action-row"><div class="feature-action-heading"><span>'+esc(label(row))+'</span><strong>'+num(count(row))+'</strong></div><div class="track"><div class="fill" style="width:'+count(row)/max*100+'%"></div></div></div>').join(''):empty('Sem atividade neste recorte.');
}
function renderFeatures(inputRows){
 const rows=inputRows.map(withOther);
 const features=rows.filter(r=>r.feature!=='PACKAGE');
 const services=[...new Set(features.map(r=>r.service))];
 if(!services.includes(service))service=services[0]||'';
 $('feature-tabs').innerHTML=services.map((s,i)=>'<button type="button" role="tab" aria-selected="'+(s===service)+'" tabindex="'+(s===service?0:-1)+'" data-api-service="'+esc(s)+'">'+esc(s)+'</button>').join('');
 const serviceRows=features.filter(r=>r.service===service);
 if(!serviceRows.some(r=>r.feature===feature))feature='';
 const total=row=>categories.reduce((n,[key])=>n+row[key],0);
 $('feature-choice').innerHTML='<option value="">Total do serviço · '+num(serviceRows.reduce((n,r)=>n+total(r),0))+' eventos</option>'+serviceRows.map(r=>'<option value="'+esc(r.feature)+'">'+esc(r.feature)+' · '+num(total(r))+' eventos</option>').join('');
 $('feature-choice').value=feature;
 const selected=feature?serviceRows.filter(r=>r.feature===feature):serviceRows;
 const counts=categories.map(([key])=>selected.reduce((n,r)=>n+r[key],0));
 const max=Math.max(1,...counts);
 $('feature-action-legend').innerHTML=categories.map(([,label,color])=>'<span><i style="background:'+color+'"></i>'+label+'</span>').join('');
 $('feature-action-chart').innerHTML=!selected.length?empty('Sem ações neste recorte.'):'<div class="feature-column-bars">'+categories.map(([,label,color],i)=>'<div class="service-action-column"><div class="feature-column" style="--column-height:'+counts[i]/max*100+'%;--column-color:'+color+'" role="img" aria-label="'+label+': '+num(counts[i])+'"><span class="service-column-value">'+num(counts[i])+'</span><span class="feature-column-fill"></span></div><span class="service-column-label">'+label+'</span></div>').join('')+'</div>';
 const totals=categories.map(([key])=>features.reduce((n,r)=>n+r[key],0));const sum=totals.reduce((n,v)=>n+v,0);let cursor=0;
 const slices=categories.map(([,label,color],i)=>{const start=cursor;cursor+=sum?totals[i]/sum*100:0;return color+' '+start+'% '+cursor+'%';});
 $('type-chart').innerHTML=!sum?empty('Sem ações neste recorte.'):'<div class="action-donut-layout"><div class="action-donut" role="img" aria-label="Distribuição das ações" style="background:conic-gradient('+slices.join(',')+')"><div class="donut-center"><strong>'+num(sum)+'</strong><span>eventos</span></div></div><div class="action-breakdown">'+categories.map(([,label],i)=>'<div class="action-breakdown-row"><span>'+label+'</span><strong>'+num(totals[i])+'</strong><span>'+num(totals[i]/sum*100)+'%</span></div>').join('')+'</div></div>';
 $('feature-rows').innerHTML=rows.length?rows.map(r=>'<tr><td>'+esc(r.feature)+'<small>'+esc(r.service)+'</small></td>'+[...categories.map(([key])=>r[key]),r.events,r.distinctResources].map(v=>'<td>'+num(v)+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="9">Sem atividade.</td></tr>';
}
function render([overview,motor]){
 const metadata=overview.metadata,d=overview.data,m=motor.data;
 api.ready=!!d;
 if(d&&initialOptions){options('service',d.features.map(r=>r.service));options('feature',d.features.map(r=>r.feature));initialOptions=false;}
 const state={AVAILABLE:'Disponível',READY:'Atualizado',PARTIAL:'Cobertura parcial',STALE:'Aguardando atualização',NOT_PROCESSED:'Período não consolidado'};
 $('api-status').textContent='Resumo: '+state[metadata.availability]+' · Motor: '+state[motor.metadata.availability]+' · '+metadata.processedDays+'/'+metadata.expectedDays+' dias consolidados'+(metadata.updatedAt?' · Atualização: '+new Date(metadata.updatedAt).toLocaleString('pt-BR'):'');
 $('data-status').textContent='API de auditoria · '+state[metadata.availability];
 $('data-caption').textContent='Dados agregados. '+(metadata.warnings?.includes('COVERAGE_NOT_TRACKED_ZERO_DEFAULT')?'Dias sem indicadores retornam zero; cobertura não é rastreada. ':'')+(metadata.warnings||[]).join(' · ');
 document.querySelector('.badge').textContent='API · DADOS CONSOLIDADOS';
 $('scope-label').textContent=connection.workspace+' · '+$('week').value+' a '+$('end').value;
 if(!d){clearView('Período ainda não consolidado.');return;}
 const created=code=>d.features.filter(r=>r.feature===code).reduce((n,r)=>n+r.created,0);
 const groups=[
 [['Pacotes criados',created('PACKAGE')],['Pacotes cancelados',d.packagesCancelled],['Pacotes executados',m?.executedPackages],['Pacotes executados com sucesso',m?.successfulPackages],['Pacotes executados com falha',m?.failedPackages],['Taxa de sucesso',m?.successRate],['Tempo médio das execuções com sucesso',m?.averageSuccessfulExecutionMs],['Tempo médio das execuções com falha',m?.averageFailedExecutionMs],['Recursos processados',d.resourcesProcessed],['Pacotes executados com identificador de mudança',m?.packagesWithChangeIdentifier],['Pacotes executados sem identificador de mudança',m?.packagesWithoutChangeIdentifier],['Usuários que executaram pacotes',m?.executingUsers]],
 [],
 []];
 const selected=Number(document.querySelector('[data-summary-tab][aria-selected="true"]')?.dataset.summaryTab||0);
 $('kpis').innerHTML=groups.map((rows,i)=>'<section class="summary-group" role="tabpanel" id="summary-panel-'+i+'" aria-labelledby="summary-tab-'+i+'" '+(i===selected?'':'hidden')+'>'+(i===1?window.renderAuditFeatureSummary(d.features.map(row=>({...row,reactivated:row.reactivated??row.activated??null}))):i===2?window.renderAuditStructureSummary(d.features.map(row=>({...row,other:Math.max(0,row.events-row.created-row.updated-row.deactivated)})),d.activeUsers):'<div class="kpis">'+rows.map(([label,value])=>label==='Taxa de sucesso'?'<article class="metric"><span>'+label+'</span><strong>'+(value==null?'—':num(value)+'%')+'</strong></article>':label.startsWith('Tempo médio das execuções')?'<article class="metric"><span>'+label+'</span><strong>'+(value==null?'—':num(value/60000)+' min')+'</strong><small>Início efetivo indisponível quando não registrado</small></article>':metric(label,value,value==null?'Ainda não disponível na API':'No período selecionado')).join('')+'</div>')+'</section>').join('');
 for(const [field,target,suffix] of [['userActions','daily',''],['auditedEvents','daily-total','-total']]){
  const max=Math.max(1,...d.activity.map(r=>r[field]??0));
  $(target).innerHTML=d.activity.map(r=>'<div class="day" title="'+esc((r.startDate||r.day)+' a '+(r.endDate||r.day))+(r[field]==null?' · Não consolidado':r.partial?' · Dados parciais':r.pending?' · Atualização pendente':'')+'"><span class="day-value">'+num(r[field])+'</span><div class="bar-pair"><div class="bar teal" style="height:'+(r[field]??0)/max*100+'%"></div></div><span class="day-label">'+esc((r.startDate||r.day).slice(5)+(d.granularity==='MONTH'?' / mês':d.granularity==='WEEK'?' / semana':''))+'</span></div>').join('');
  $('activity-summary'+suffix).innerHTML=metric(field==='userActions'?'Ações dos usuários':'Eventos auditados',d[field],state[metadata.availability]);
  $('granularity'+suffix).textContent={DAY:'Por dia',WEEK:'Por semana',MONTH:'Por mês'}[d.granularity]||'Por dia';
 }
 renderFeatures(d.features);
 const actionTotal=d.features.filter(r=>r.feature!=='PACKAGE').reduce((n,r)=>n+r.events,0);
 $('action-metrics').innerHTML=metric('Total de eventos',actionTotal,'Inclui outros eventos; exclui pacotes')+metric('Recursos com ações principais',d.resourcesWithActions,'Cinco categorias principais; demais recursos ainda não expostos pela API')+metric('Features com eventos',d.features.filter(r=>r.feature!=='PACKAGE'&&r.events>0).length);
 $('change-count').textContent=num(d.changes);
 $('changes-by-feature').innerHTML=bars(d.changesByFeature,r=>r.service+' / '+r.feature,r=>r.changes);
 $('user-ranking').innerHTML=bars(d.topUsers,r=>r.actor,r=>r.actions);
 $('users').querySelector('p').textContent='Mais ações iniciadas nesta conta e período';
 $('account-ranking').innerHTML='<tr><td colspan="11">Ranking de contas indisponível nesta consulta. A API precisa fornecer o ranking administrativo global.</td></tr>';
 $('account-ranking-caption').textContent='A consulta atual retorna uma conta; não permite calcular participação entre contas.';
 $('delivery-timelines').innerHTML=empty('Indicador indisponível: trajetória da revisão ainda não definida na fonte.');
 api.revisions=d.publishedRevisions;
 api.revisionFeatures=Array.isArray(d.revisionsByFeature)?d.revisionsByFeature.map(row=>({service:row.service,feature:row.feature,revisions:row.publishedRevisions})):null;
 window.renderAuditCost?.();
}
document.addEventListener('DOMContentLoaded',()=>{
 $('api-connection').addEventListener('submit',event=>{
  event.preventDefault();
  try{
   const url=new URL($('api-url').value);
   if(url.username||url.password||url.search||url.hash||!['https:','http:'].includes(url.protocol))throw Error('Endereço de API inválido.');
   if(url.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('Use HTTPS para enviar credenciais; HTTP é permitido somente em localhost.');
   const workspace=$('api-workspace').value.trim(),token=$('api-token').value.trim().replace(/^Bearer\s+/i,'');
   if(!workspace||!token)throw Error('Informe workspace e token.');
   request?.abort();connection={url:url.href.replace(/\/$/,''),workspace,token,application:$('api-application').value.trim(),environment:$('api-environment').value.trim()};api.active=true;$('clear').disabled=false;cache=null;signature='';initialOptions=true;
   $('api-token').value='';$('account').replaceChildren(new Option(workspace,workspace));$('account').disabled=true;
   options('service',[]);options('feature',[]);$('environment').replaceChildren(new Option('Todos',''),new Option('Sem ambiente','__none'));
   const environment=$('api-environment').value.trim();
   if(environment){$('environment').add(new Option(environment,environment));$('environment').value=environment;}
   refresh();
  }catch(error){$('api-status').textContent=error.message;}
 });
 $('api-disconnect').addEventListener('click',()=>{disconnect();$('clear').click();clearView('Desconectado. Escolha uma fonte de dados.');document.querySelector('.badge').textContent='SEM CONEXÃO';});
 $('feature-tabs').addEventListener('click',event=>{const tab=event.target.closest('[data-api-service]');if(api.active&&tab){service=tab.dataset.apiService;feature='';renderFeatures(cache[0].data.features);}});
 $('feature-choice').addEventListener('change',()=>{if(api.active&&cache){feature=$('feature-choice').value;renderFeatures(cache[0].data.features);}});
});
})();
