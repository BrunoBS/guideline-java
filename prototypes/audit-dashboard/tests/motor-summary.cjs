const {JSDOM}=require('jsdom'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
const dom=new JSDOM(fs.readFileSync(path.join(base,'index.html'),'utf8'),{runScripts:'outside-only',url:'https://dashboard.example/'});
const w=dom.window,d=w.document,$=id=>d.getElementById(id);w.structuredClone=structuredClone;
const events=[],starts={};let sequence=0;
const time=minutes=>new Date(Date.parse('2026-12-02T10:00:00Z')+minutes*60000).toISOString();
function execution(resource,outcome,minutes,actor,rootChange,terminalChange){
 const root={identifier:'root-'+sequence++,accountIdentifier:'account',microserviceCode:'motor',featureCode:'PACKAGE',resourceIdentifier:resource,eventType:'PROMOTION_REQUESTED',actorIdentifier:actor,changeIdentifier:rootChange,occurredAt:time(0),createdAt:time(0)};
 events.push(root);starts[root.identifier]=time(0);
 events.push({...root,identifier:'terminal-'+sequence++,eventType:outcome,originEventIdentifier:root.identifier,actorIdentifier:'AUDIT_RECONCILER',changeIdentifier:terminalChange,occurredAt:time(minutes),createdAt:time(minutes)});
}
execution('A','PROMOTED',5,'old-actor','old-change',null); // Earlier attempt must not count a second time.
execution('A','PROMOTION_FAILED',20,'alice','  ','change-from-terminal');
execution('B','PROMOTED',10,'bob',' GMUD-2 ',null);
execution('C','PROMOTION_TIMED_OUT',30,'bob','   ',null);
execution('D','PROMOTED',10,'AUDIT_RECONCILER',null,null);
execution('E','PROMOTION_FAILED',40,'   ',null,null);
const eventTypes=[{code:'PROMOTION_REQUESTED',settings:{grouping:true,eventTerminal:['PROMOTED','PROMOTION_FAILED','PROMOTION_TIMED_OUT'],outcome:'NONE'}},
 ...[['PROMOTED','SUCCESS'],['PROMOTION_FAILED','FAILURE'],['PROMOTION_TIMED_OUT','TIMEOUT']].map(([code,outcome])=>({code,settings:{grouping:false,eventTerminal:[],outcome}}))];
w.AUDIT_DEMO_DATA={events,eventTypes};w.AUDIT_DEMO_EXECUTION_STARTS=starts;
w.eval(fs.readFileSync(path.join(base,'event-categories.js'),'utf8'));w.eval(fs.readFileSync(path.join(base,'cost-simulator.js'),'utf8'));w.eval(fs.readFileSync(path.join(base,'dashboard.js'),'utf8'));
const cards=()=>[...$('summary-panel-0').querySelectorAll('.metric')];
const value=label=>cards().find(card=>card.querySelector('span').textContent===label).querySelector('strong').textContent;
assert.equal(cards().length,12);
assert.equal(value('Pacotes executados'),'5');
assert.equal(value('Pacotes executados com sucesso'),'2');
assert.equal(value('Pacotes executados com falha'),'3');
assert.equal(value('Taxa de sucesso'),'40%');
assert.equal(value('Tempo médio das execuções com sucesso'),'10 min');
assert.equal(value('Tempo médio das execuções com falha'),'30 min');
assert.equal(value('Pacotes executados com identificador de mudança'),'2');
assert.equal(value('Pacotes executados sem identificador de mudança'),'3');
assert.equal(value('Usuários que executaram pacotes'),'2');
assert.equal(cards().some(card=>card.querySelector('span').textContent==='Tempo médio de execução'),false);
const imported={...w.AUDIT_DEMO_DATA};
// Effective starts are demonstration-only: missing starts must not be inferred from request time.
w.AUDIT_DEMO_EXECUTION_STARTS={};$('demo').click();
assert.equal(value('Tempo médio das execuções com sucesso'),'—');assert.equal(value('Tempo médio das execuções com falha'),'—');
$('week').value='2026-12-14';$('week').dispatchEvent(new w.Event('change'));
assert.equal(value('Pacotes executados'),'0');assert.equal(value('Usuários que executaram pacotes'),'0');
dom.window.close();
console.log('PASS: 12 motor cards, latest package cohort, split effective durations, timeout, trimmed change identifiers and distinct human initiators');
