/* Editable effort assumptions. Elapsed delivery time is never used as human effort. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decimal=value=>value.toLocaleString('pt-BR',{maximumFractionDigits:2});
const money=value=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const labels={PARAMETER_KEY:'Chaves',MENU:'Menus',MENU_ITEM:'Itens de menu',TOGGLE:'Toggles',ROUTE:'Rotas',RULE:'Regras'};
const examples={PARAMETER_KEY:[20,5],MENU:[60,15],MENU_ITEM:[15,4],TOGGLE:[10,2],ROUTE:[45,10],RULE:[120,30]};
const preferences=new Map();
let source={rows:[],ready:false,context:''},snapshots=[],lastResult=null;
const key=row=>JSON.stringify([row.service,row.feature]);
const unit=()=>$('cost-unit').value==='hours'?60:1;
function preference(row){
 const id=key(row);
 if(!preferences.has(id)){
  const [manual,portal]=examples[row.feature]||[60,10];
  preferences.set(id,{manual,portal,complexity:'simple'});
 }
 return preferences.get(id);
}
function weights(){
 return Object.fromEntries(['simple','medium','high'].map(level=>[level,$('complexity-'+level).valueAsNumber]));
}
function calculate(rows,hourly,factors){
 if(!Number.isFinite(hourly)||hourly<0||Object.values(factors).some(v=>!Number.isFinite(v)||v<=0))throw Error('Invalid assumptions');
 const details=rows.map(row=>{
  if(!Number.isSafeInteger(row.revisions)||row.revisions<0||![row.manual,row.portal].every(v=>Number.isFinite(v)&&v>=0)||!Object.hasOwn(factors,row.complexity))throw Error('Invalid feature assumptions');
  const factor=factors[row.complexity],manualMinutes=row.manual*factor,portalMinutes=row.portal*factor;
  const manualHours=row.revisions*manualMinutes/60,portalHours=row.revisions*portalMinutes/60;
  return {...row,manualMinutes,portalMinutes,manualHours,portalHours,manualCost:manualHours*hourly,portalCost:portalHours*hourly};
 });
 const total=details.reduce((sum,row)=>({revisions:sum.revisions+row.revisions,manualHours:sum.manualHours+row.manualHours,portalHours:sum.portalHours+row.portalHours,manualCost:sum.manualCost+row.manualCost,portalCost:sum.portalCost+row.portalCost}),{revisions:0,manualHours:0,portalHours:0,manualCost:0,portalCost:0});
 return {...total,details,savedHours:total.manualHours-total.portalHours,saving:total.manualCost-total.portalCost,reduction:total.manualCost>0?(total.manualCost-total.portalCost)/total.manualCost*100:null};
}
function renderRows(){
 const rows=source.rows;
 $('cost-feature-body').innerHTML=!source.ready?'<tr><td colspan="6">Carregue dados para configurar as features.</td></tr>':rows===null?'<tr><td colspan="6">Revisões publicadas por feature ainda não fornecidas pela API.</td></tr>':!rows.length?'<tr><td colspan="6">Nenhuma feature neste recorte.</td></tr>':rows.map(row=>{
  const p=preference(row),id=encodeURIComponent(key(row));
  const input=(field,label)=>'<input aria-label="'+esc(label+' de '+(labels[row.feature]||row.feature))+'" type="number" min="0" max="'+100000/unit()+'" step="any" data-cost-key="'+id+'" data-cost-field="'+field+'" value="'+(Number.isFinite(p[field])?Number((p[field]/unit()).toFixed(8)):'')+'">';
  return '<tr data-cost-row="'+id+'"><td>'+esc(labels[row.feature]||row.feature)+'<small>'+esc(row.service)+'</small></td><td>'+decimal(row.revisions)+'</td><td>'+input('manual','Tempo manual')+'</td><td>'+input('portal','Tempo pelo portal')+'</td><td><select aria-label="Complexidade de '+esc(labels[row.feature]||row.feature)+'" data-cost-key="'+id+'" data-cost-field="complexity" '+(!$('cost-use-complexity').checked?'disabled':'')+'>'+[['simple','Simples'],['medium','Média'],['high','Alta']].map(([value,label])=>'<option value="'+value+'" '+(p.complexity===value?'selected':'')+'>'+label+'</option>').join('')+'</select><small data-applied-times="'+id+'"></small></td><td data-feature-hours="'+id+'">—</td></tr>';
 }).join('');
 $('manual-unit').textContent=$('portal-unit').textContent=unit()===60?'h / revisão':'min / revisão';
}
function update(){
 lastResult=null;
 const valid=[...document.querySelectorAll('#cost-simulator input[type="number"]')].filter(input=>$('cost-use-complexity').checked||!input.id.startsWith('complexity-')).every(input=>input.value.trim()!==''&&input.validity.valid&&Number.isFinite(input.valueAsNumber));
 $('cost-error').hidden=valid;
 $('cost-save-scenario').disabled=!valid||!source.ready||source.rows===null||snapshots.length>=3;
 if(!valid||!source.ready||source.rows===null){
  $('cost-metrics').innerHTML='';$('cost-comparison').innerHTML='';
  $('cost-basis').textContent=!valid?'Ajuste os valores inválidos para calcular.':!source.ready?'Sem dados disponíveis para simular.':'Base da API: '+decimal(source.totalRevisions||0)+' revisões publicadas no recorte. Falta a distribuição de revisões distintas por feature; a simulação por feature está indisponível.';
  document.querySelectorAll('[data-feature-hours],[data-applied-times]').forEach(node=>node.textContent='—');
  return;
 }
 const factors=$('cost-use-complexity').checked?weights():{simple:1,medium:1,high:1};
 try{lastResult=calculate(source.rows.map(row=>({...row,...preference(row)})),$('hourly-cost').valueAsNumber,factors);}catch{
  $('cost-error').hidden=false;$('cost-save-scenario').disabled=true;$('cost-metrics').innerHTML='';$('cost-comparison').innerHTML='';$('cost-basis').textContent='Premissas ou quantidades inválidas; estimativa indisponível.';return;
 }
 const result=lastResult;
 const metric=(label,value)=>'<article class="metric"><span>'+label+'</span><strong>'+esc(value)+'</strong></article>';
 $('cost-metrics').innerHTML=metric('Revisões publicadas',decimal(result.revisions))+metric('Horas no processo manual',decimal(result.manualHours)+' h')+metric('Horas pelo portal',decimal(result.portalHours)+' h')+metric(result.savedHours<0?'Horas adicionais':'Horas poupadas',decimal(Math.abs(result.savedHours))+' h')+metric(result.saving<0?'Custo adicional estimado':'Economia estimada',money(Math.abs(result.saving)))+metric(result.reduction!==null&&result.reduction<0?'Aumento estimado':'Redução estimada',result.reduction===null?'—':decimal(Math.abs(result.reduction))+'%');
 const maximum=Math.max(1,...result.details.flatMap(row=>[row.manualCost,row.portalCost]));
 $('cost-comparison').innerHTML=!result.revisions?'<p class="empty">Nenhuma revisão publicada identificada neste recorte.</p>':'<div class="cost-chart-legend"><span>■ Processo manual</span><span>■ Pelo portal</span></div>'+result.details.filter(row=>row.revisions>0).map(row=>'<article class="cost-feature-chart"><h3>'+esc(labels[row.feature]||row.feature)+'<small>'+esc(row.service)+'</small></h3>'+[['Processo manual',row.manualCost,row.manualHours,'#b78024'],['Pelo portal',row.portalCost,row.portalHours,'#0a867c']].map(([label,cost,hours,color])=>'<div class="cost-chart-row"><div><strong>'+label+'</strong><span>'+decimal(hours)+' h estimadas</span></div><div class="cost-track"><div style="width:'+cost/maximum*100+'%;background:'+color+'"></div></div><strong>'+money(cost)+'</strong></div>').join('')+'</article>').join('');
 for(const row of result.details){
  const id=encodeURIComponent(key(row));
  const line=[...document.querySelectorAll('[data-cost-row]')].find(node=>node.dataset.costRow===id);
  if(line){line.querySelector('[data-feature-hours]').textContent=decimal(row.manualHours-row.portalHours)+' h';line.querySelector('[data-applied-times]').textContent='Aplicado: '+decimal(row.manualMinutes/unit())+' / '+decimal(row.portalMinutes/unit())+(unit()===60?' h':' min');}
 }
 $('cost-basis').textContent=source.context+' · '+decimal(result.revisions)+' revisões distintas publicadas. Mesma revisão em vários ambientes conta uma vez. '+(source.missing||0)+' eventos sem revisão excluídos. Pesos '+($('cost-use-complexity').checked?'aplicados igualmente aos dois processos.':'desligados.')+' Tempos e valor da hora são premissas editáveis.';
}
function render(input){source=input;renderRows();update();}
function renderSnapshots(){
 $('cost-scenarios').innerHTML=!snapshots.length?'<p class="footnote">Guarde um cenário, altere as premissas e guarde outro para comparar. Até três cenários, somente nesta sessão.</p>':'<div class="table-wrap"><table><thead><tr><th>Cenário / recorte</th><th>Revisões</th><th>Horas manuais</th><th>Horas pelo portal</th><th>Saldo de horas</th><th>Saldo estimado</th><th>Premissas</th></tr></thead><tbody>'+snapshots.map((s,index)=>'<tr><td>'+esc(s.name)+'<small>'+esc(s.context)+'</small></td><td>'+decimal(s.result.revisions)+'</td><td>'+decimal(s.result.manualHours)+' h</td><td>'+decimal(s.result.portalHours)+' h</td><td>'+decimal(s.result.savedHours)+' h</td><td>'+money(s.result.saving)+'</td><td><button type="button" data-cost-restore="'+index+'">Restaurar premissas</button><details><summary>Ver valores usados</summary><p>'+money(s.hourly)+'/h · Pesos '+(s.enabled?'ligados':'desligados')+'</p>'+s.result.details.map(row=>'<p>'+esc(labels[row.feature]||row.feature)+' · '+esc(row.service)+': '+decimal(row.manualMinutes)+' / '+decimal(row.portalMinutes)+' min por revisão (manual / portal)</p>').join('')+'</details></td></tr>').join('')+'</tbody></table></div><p class="footnote">Saldo negativo representa custo ou esforço adicional. Cada cenário preserva seu recorte e valores calculados; restaurar aplica somente as premissas aos dados atuais.</p>';
}
document.addEventListener('DOMContentLoaded',()=>{
 $('hourly-cost').addEventListener('input',update);
 $('cost-unit').addEventListener('change',()=>{renderRows();update();});
 $('cost-use-complexity').addEventListener('change',()=>{renderRows();update();});
 for(const level of ['simple','medium','high'])$('complexity-'+level).addEventListener('input',update);
 $('cost-feature-body').addEventListener('input',event=>{
  const input=event.target;if(!input.dataset.costKey||input.dataset.costField==='complexity')return;
  preferences.get(decodeURIComponent(input.dataset.costKey))[input.dataset.costField]=input.valueAsNumber*unit();update();
 });
 $('cost-feature-body').addEventListener('change',event=>{
  const input=event.target;if(input.dataset.costField!=='complexity')return;
  preferences.get(decodeURIComponent(input.dataset.costKey)).complexity=input.value;update();
 });
 $('cost-save-scenario').addEventListener('click',()=>{
  if(!lastResult||snapshots.length>=3)return;
  snapshots.push({name:$('cost-scenario-name').value.trim()||'Cenário '+(snapshots.length+1),context:source.context,result:structuredClone(lastResult),hourly:$('hourly-cost').valueAsNumber,unit:$('cost-unit').value,enabled:$('cost-use-complexity').checked,weights:weights(),preferences:structuredClone([...preferences])});
  $('cost-scenario-name').value='Cenário '+(snapshots.length+1);renderSnapshots();$('cost-save-scenario').disabled=snapshots.length>=3;
 });
 $('cost-clear-scenarios').addEventListener('click',()=>{snapshots=[];$('cost-scenario-name').value='Cenário 1';renderSnapshots();update();});
 $('cost-scenarios').addEventListener('click',event=>{
  const button=event.target.closest('[data-cost-restore]');if(!button)return;
  const saved=snapshots[Number(button.dataset.costRestore)];
  $('hourly-cost').value=saved.hourly;$('cost-unit').value=saved.unit;$('cost-use-complexity').checked=saved.enabled;
  for(const [level,value] of Object.entries(saved.weights))$('complexity-'+level).value=value;
  preferences.clear();for(const [id,p] of structuredClone(saved.preferences))preferences.set(id,p);
  renderRows();update();
 });
 renderSnapshots();
});
function reset(){
 preferences.clear();snapshots=[];lastResult=null;source={rows:[],ready:false,context:''};
 $('hourly-cost').value='100';$('cost-unit').value='minutes';$('cost-use-complexity').checked=false;$('cost-scenario-name').value='Cenário 1';
 for(const [level,value] of Object.entries({simple:1,medium:1.5,high:2}))$('complexity-'+level).value=value;
 renderRows();renderSnapshots();update();
}
window.AuditCost={render,calculate,reset};
})();
