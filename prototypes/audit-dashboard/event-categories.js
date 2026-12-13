/* One taxonomy for summaries, distribution, feature charts, movement and account ranking. */
(() => {
'use strict';
const categories=Object.freeze([
 {code:'CREATED',field:'created',label:'Criações',summaryLabel:'Criadas',color:'#2859c7'},
 {code:'UPDATED',field:'updated',label:'Atualizações',summaryLabel:'Atualizadas',color:'#0a867c'},
 {code:'DEACTIVATED',field:'deactivated',label:'Desativações',summaryLabel:'Desativadas',color:'#b78024'},
 {code:'REACTIVATED',field:'reactivated',label:'Reativações',summaryLabel:'Reativadas',color:'#0891b2'},
 {code:'DELETED',field:'deleted',label:'Remoções',summaryLabel:'Removidas',color:'#b64c63'},
 {code:'PUBLISHED',field:'published',label:'Publicações',summaryLabel:'Publicadas',color:'#7957c5'},
 {code:'OTHER',field:'other',label:'Outros eventos',summaryLabel:'Outros eventos',color:'#64748b'}
].map(item=>Object.freeze(item)));
const mainCodes=new Set(categories.filter(item=>item.code!=='OTHER').map(item=>item.code));
function categoryOf(code){
 if(code==='ACTIVATED'||code==='REACTIVATED')return 'REACTIVATED';
 return mainCodes.has(code)?code:'OTHER';
}
function normalizeAggregate(row){
 const reactivated=row.reactivated??row.activated??(row.events===0?0:null);
 const known=['created','updated','deactivated','deleted','published'].reduce((sum,field)=>sum+row[field],0);
 return {...row,reactivated,other:reactivated===null?null:Math.max(0,row.events-known-reactivated)};
}
function sum(rows,field){
 return rows.some(row=>row[field]==null)?null:rows.reduce((total,row)=>total+row[field],0);
}
window.AuditActions={categories,categoryOf,normalizeAggregate,sum};
})();
