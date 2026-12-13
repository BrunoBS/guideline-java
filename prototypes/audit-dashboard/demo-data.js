// Dados inteiramente fictícios. Mesmos campos de EventView e settings do catálogo.
(() => {
'use strict';
let sequence=1;
const uuid=n=>'00000000-0000-4000-8000-'+n.toString(16).padStart(12,'0');
const accounts=[uuid(900001),uuid(900002)];
const names={};
names[accounts[0]]='Conta demonstração · Comércio';
names[accounts[1]]='Conta demonstração · Serviços';
const actors=Array.from({length:12},(_,i)=>'usuario.demo'+String(i+1).padStart(2,'0'));
const types=['CREATED','UPDATED','ACTIVATED','DEACTIVATED','DELETED','CANCELLED'].map(code=>({code,settings:{grouping:false,eventTerminal:[],outcome:'NONE'}}));
for(const [request,success,failure,timeout] of [
 ['PUBLISH_REQUESTED','PUBLISHED','PUBLISH_FAILED','PUBLISH_TIMED_OUT'],
 ['PROMOTION_REQUESTED','PROMOTED','PROMOTION_FAILED','PROMOTION_TIMED_OUT'],
 ['ROLLBACK_REQUESTED','ROLLBACK','ROLLBACK_FAILED','ROLLBACK_TIMED_OUT']]){
 types.push({code:request,settings:{grouping:true,eventTerminal:[success,failure,timeout],outcome:'NONE',timeoutSeconds:7200,timeoutEventType:timeout}});
 for(const [code,outcome] of [[success,'SUCCESS'],[failure,'FAILURE'],[timeout,'TIMEOUT']])types.push({code,settings:{grouping:false,eventTerminal:[],outcome}});
}
const executionStarts={};
const events=[],features=['PARAMETER_KEY','MENU','WORKSPACE','APPLICATION','ENVIRONMENT','MENU_ITEM','TOGGLE','ROUTE','RULE'];
const timestamp=(date,hour,minute=0)=>date+'T'+String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')+':00-03:00';
function add(data){events.push({id:sequence,identifier:uuid(sequence++),applicationIdentifier:null,environmentIdentifier:null,originEventIdentifier:null,snapshotId:null,actorIdentifier:null,correlationId:null,resourceRevision:null,changeIdentifier:null,message:null,...data,createdAt:new Date(Date.parse(data.occurredAt)+1500).toISOString()});return events.at(-1);}
for(let week=0;week<2;week++)for(let accountIndex=0;accountIndex<accounts.length;accountIndex++)for(let d=0;d<7;d++){
 const date=new Date('2026-11-23T12:00:00Z');date.setUTCDate(date.getUTCDate()+week*7+d);const day=date.toISOString().slice(0,10);
 for(let f=0;f<features.length;f++){
  const feature=features[f],service=['MENU','MENU_ITEM','ROUTE'].includes(feature)?'portal-service':'account-service';
  const common={accountIdentifier:accounts[accountIndex],microserviceCode:service,featureCode:feature};
  for(let i=0;i<((d+f+week+accountIndex)%4)+1;i++){
   const resource=uuid(100000+accountIndex*10000+week*1000+d*50+f*7+i);
   const actor=actors[(d+i+f)%actors.length];
   const context={...common,resourceIdentifier:resource,actorIdentifier:actor,resourceRevision:1,environmentIdentifier:f<2?'DEV':null};
   add({...context,eventType:'CREATED',occurredAt:timestamp(day,8+i,10+f)});
   if(i%2===0)add({...context,eventType:'UPDATED',occurredAt:timestamp(day,12+i,20+f)});
   if(i===0&&d%3===0)add({...context,eventType:'DEACTIVATED',occurredAt:timestamp(day,15,10+f)});
   if(i===0&&d%3===0)add({...context,eventType:'ACTIVATED',occurredAt:timestamp(day,16,5)});
   if(i===0&&d%4===0)add({...context,eventType:'DELETED',occurredAt:timestamp(day,16,10+f)});
  }
  if(f>1)continue;
  const resource=uuid(200000+accountIndex*10000+week*1000+f*100+d);
  const operationIndex=d+f+week+accountIndex;
  const operation=operationIndex%5===0?'ROLLBACK':operationIndex%2===0?'PUBLISH':'PROMOTION';
  const request=operation+'_REQUESTED',success={PUBLISH:'PUBLISHED',PROMOTION:'PROMOTED',ROLLBACK:'ROLLBACK'}[operation];
  add({accountIdentifier:accounts[accountIndex],microserviceCode:service,featureCode:'PACKAGE',resourceIdentifier:resource,eventType:'CREATED',actorIdentifier:actors[(d+f)%actors.length],occurredAt:timestamp(day,9),environmentIdentifier:'HML'});
  // Cancelamento demonstrativo antes de iniciar a execução; não é um resultado de falha.
  if(operationIndex%6===0){
   add({accountIdentifier:accounts[accountIndex],microserviceCode:service,featureCode:'PACKAGE',resourceIdentifier:resource,eventType:'CANCELLED',actorIdentifier:actors[(d+f)%actors.length],occurredAt:timestamp(day,9,30),environmentIdentifier:'HML',message:'Cancelamento fictício para demonstração do indicador.'});
   continue;
  }
  const root=add({accountIdentifier:accounts[accountIndex],microserviceCode:service,featureCode:'PACKAGE',resourceIdentifier:resource,eventType:request,actorIdentifier:actors[(d+f)%actors.length],occurredAt:timestamp(day,10),environmentIdentifier:'HML',changeIdentifier:operationIndex%3===0?null:'DEMO-MUDANCA-'+(d+1)});
  executionStarts[root.identifier]=timestamp(day,10,5);
  // Um recurso por pacote aparece em DEV/HML com a mesma revisão, sem contar filho como interação.
  const target=uuid(300000+accountIndex*10000+week*1000+f*100+d);
  for(const env of ['DEV','HML'])add({...common,resourceIdentifier:target,resourceRevision:2,eventType:'UPDATED',actorIdentifier:root.actorIdentifier,originEventIdentifier:root.identifier,occurredAt:timestamp(day,11,env==='DEV'?5:15),environmentIdentifier:env});
  const outcome=operationIndex%7;
  const terminalBase={accountIdentifier:root.accountIdentifier,microserviceCode:service,featureCode:root.featureCode,resourceIdentifier:resource,originEventIdentifier:root.identifier,actorIdentifier:root.actorIdentifier,environmentIdentifier:'HML',changeIdentifier:root.changeIdentifier};
  if(outcome===0)continue;
  if(outcome===1||outcome===2)add({...terminalBase,eventType:operation+'_TIMED_OUT',actorIdentifier:'AUDIT_RECONCILER',occurredAt:timestamp(day,12,1)});
  if(outcome===1)continue;
  const terminal=outcome===3?operation+'_FAILED':success;
  add({...common,resourceIdentifier:target,resourceRevision:2,eventType:terminal,originEventIdentifier:root.identifier,actorIdentifier:root.actorIdentifier,environmentIdentifier:'HML',occurredAt:timestamp(day,13,10)});
  add({...terminalBase,eventType:terminal,occurredAt:timestamp(day,13,15)});
 }
}
window.AUDIT_DEMO_DATA={events,eventTypes:types};
// Horários de início efetivo são apenas dados de apresentação: esse campo não existe no Audit atual.
window.AUDIT_DEMO_EXECUTION_STARTS=executionStarts;
// Valores de apresentação: não são agregações dos eventos do mock.
window.AUDIT_DEMO_TIMELINES=[
 {feature:'PARAMETER_KEY',service:'account-service',label:'Chaves',total:'3 dias e 6 horas',stages:[
  {environment:'Dev',elapsed:'Início',caption:'Criação da chave'},
  {environment:'Homo',elapsed:'1 dia e 8 horas',caption:'Desde a criação'},
  {environment:'Prod',elapsed:'3 dias e 6 horas',caption:'Publicação final'}]},
 {feature:'MENU',service:'portal-service',label:'Menus',total:'2 dias e 4 horas',stages:[
  {environment:'Dev',elapsed:'Início',caption:'Criação do menu'},
  {environment:'Homo',elapsed:'18 horas',caption:'Desde a criação'},
  {environment:'Prod',elapsed:'2 dias e 4 horas',caption:'Publicação final'}]}
];
window.AUDIT_DEMO_LABELS=names;
})();
