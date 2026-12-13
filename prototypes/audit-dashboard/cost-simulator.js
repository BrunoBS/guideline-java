/* One selected feature, editable effort assumptions, six results and one comparison. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decimal=value=>value.toLocaleString('pt-BR',{maximumFractionDigits:2});
const money=value=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const labels={PARAMETER_KEY:'Chaves',MENU:'Menus',MENU_ITEM:'Itens de menu',TOGGLE:'Toggles',ROUTE:'Rotas',RULE:'Regras',WORKSPACE:'Workspaces',APPLICATION:'Aplicações',ENVIRONMENT:'Ambientes'};
const examples={PARAMETER_KEY:[20,5],MENU:[60,15],MENU_ITEM:[15,4],TOGGLE:[10,2],ROUTE:[45,10],RULE:[120,30]};
const preferences=new Map();
let source={rows:[],ready:false,context:''},selected='';
const key=row=>JSON.stringify([row.service,row.feature]);
const current=()=>source.rows?.find(row=>key(row)===selected);
function preference(row){
 const id=key(row);
 if(!preferences.has(id)){
  const [manual,portal]=examples[row.feature]||[60,10];
  preferences.set(id,{manual,portal});
 }
 return preferences.get(id);
}
function calculate({revisions,manual,portal,hourly}){
 if(!Number.isSafeInteger(revisions)||revisions<0||![manual,portal,hourly].every(value=>Number.isFinite(value)&&value>=0))throw Error('Invalid assumptions');
 const manualHours=revisions*manual/60,portalHours=revisions*portal/60;
 const manualCost=manualHours*hourly,portalCost=portalHours*hourly;
 return {revisions,manualHours,portalHours,manualCost,portalCost,savedHours:manualHours-portalHours,saving:manualCost-portalCost,reduction:manualCost>0?(manualCost-portalCost)/manualCost*100:null};
}
function update(){
 const row=current();
 const valid=['hourly-cost','cost-manual-minutes','cost-portal-minutes'].every(id=>$(id).value.trim()!==''&&$(id).validity.valid&&Number.isFinite($(id).valueAsNumber));
 $('cost-error').hidden=valid||!source.ready||!row;
 if(!source.ready||!row||!valid){
  $('cost-metrics').innerHTML='';$('cost-comparison').innerHTML='';
  $('cost-basis').textContent=!source.ready?'Carregue dados e selecione uma feature para simular.':source.rows===null?'Base da API: '+decimal(source.totalRevisions||0)+' revisões publicadas no recorte. Falta a distribuição de revisões distintas por feature; simulação indisponível.':!row?'Nenhuma feature disponível neste recorte.':'Ajuste os valores inválidos para calcular.';
  return;
 }
 let result;
 try{result=calculate({revisions:row.revisions,...preference(row),hourly:$('hourly-cost').valueAsNumber});}catch{
  $('cost-error').hidden=false;$('cost-metrics').innerHTML='';$('cost-comparison').innerHTML='';$('cost-basis').textContent='Valores ou quantidade de revisões inválidos.';return;
 }
 const metric=(label,value)=>'<article class="metric"><span>'+label+'</span><strong>'+esc(value)+'</strong></article>';
 $('cost-metrics').innerHTML=metric('Revisões publicadas',decimal(result.revisions))+metric('Horas no processo manual',decimal(result.manualHours)+' h')+metric('Horas pelo portal',decimal(result.portalHours)+' h')+metric(result.savedHours<0?'Horas adicionais':'Horas poupadas',decimal(Math.abs(result.savedHours))+' h')+metric(result.saving<0?'Custo adicional estimado':'Economia estimada',money(Math.abs(result.saving)))+metric(result.reduction!==null&&result.reduction<0?'Aumento estimado':'Redução estimada',result.reduction===null?'—':decimal(Math.abs(result.reduction))+'%');
 const max=Math.max(result.manualCost,result.portalCost,1);
 $('cost-comparison').innerHTML='<h3>'+esc(labels[row.feature]||row.feature)+' · custo estimado</h3><div class="cost-chart">'+[['Processo manual',result.manualCost,result.manualHours,'#b78024'],['Pelo portal',result.portalCost,result.portalHours,'#0a867c']].map(([label,cost,hours,color])=>'<div class="cost-chart-row"><div><strong>'+label+'</strong><span>'+decimal(hours)+' h estimadas</span></div><div class="cost-track"><div style="width:'+cost/max*100+'%;background:'+color+'"></div></div><strong>'+money(cost)+'</strong></div>').join('')+'</div>';
 $('cost-basis').textContent=source.context+' · '+(labels[row.feature]||row.feature)+' · '+decimal(result.revisions)+' revisões distintas publicadas. Mesma revisão em vários ambientes conta uma vez. '+(row.missing??source.missing??0)+' eventos sem revisão excluídos. Tempos e valor da hora são premissas editáveis.';
}
function loadInputs(){
 const row=current();
 for(const id of ['cost-manual-minutes','cost-portal-minutes'])$(id).disabled=!source.ready||!row;
 if(row){const p=preference(row);$('cost-manual-minutes').value=Number.isFinite(p.manual)?p.manual:'';$('cost-portal-minutes').value=Number.isFinite(p.portal)?p.portal:'';}
}
function render(input){
 source=input;
 const rows=input.ready&&Array.isArray(input.rows)?input.rows:[];
 if(!rows.some(row=>key(row)===selected))selected=rows.length?key(rows.find(row=>row.revisions>0)||rows[0]):'';
 $('cost-feature-selector').innerHTML=rows.length?rows.map(row=>'<option value="'+esc(key(row))+'">'+esc(labels[row.feature]||row.feature)+' · '+esc(row.service)+' · '+decimal(row.revisions)+' revisões</option>').join(''):'<option value="">'+(input.rows===null?'Indisponível na API':'Sem features no recorte')+'</option>';
 $('cost-feature-selector').value=selected;$('cost-feature-selector').disabled=!rows.length;
 loadInputs();update();
}
function reset(){preferences.clear();selected='';$('hourly-cost').value='100';$('cost-manual-minutes').value='60';$('cost-portal-minutes').value='10';render({rows:[],ready:false,context:''});}
document.addEventListener('DOMContentLoaded',()=>{
 $('cost-feature-selector').addEventListener('change',()=>{selected=$('cost-feature-selector').value;loadInputs();update();});
 $('hourly-cost').addEventListener('input',update);
 for(const [id,field] of [['cost-manual-minutes','manual'],['cost-portal-minutes','portal']])$(id).addEventListener('input',()=>{
  const row=current();if(row)preference(row)[field]=$(id).valueAsNumber;update();
 });
});
window.AuditCost={render,calculate,reset};
})();
