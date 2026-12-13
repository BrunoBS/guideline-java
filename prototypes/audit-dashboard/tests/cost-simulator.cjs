const {JSDOM}=require('jsdom');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
const dom=new JSDOM(fs.readFileSync(path.join(base,'index.html'),'utf8'),{runScripts:'outside-only',url:'https://dashboard.example/'});
const w=dom.window,$=id=>w.document.getElementById(id);
w.structuredClone=structuredClone;
w.eval(fs.readFileSync(path.join(base,'cost-simulator.js'),'utf8'));
w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
const calculate=w.AuditCost.calculate;
const examples=[{service:'config',feature:'PARAMETER_KEY',revisions:100,manual:20,portal:5,complexity:'simple'},
 {service:'menu',feature:'MENU',revisions:20,manual:60,portal:15,complexity:'simple'},
 {service:'config',feature:'RULE',revisions:10,manual:120,portal:30,complexity:'simple'}];
const factors={simple:1,medium:1.5,high:2};
const result=calculate(examples,100,factors);
assert.equal(result.revisions,130);assert.ok(Math.abs(result.savedHours-55)<1e-9);assert.ok(Math.abs(result.saving-5500)<1e-9);
const costly=calculate([{...examples[0],revisions:1,manual:5,portal:20}],100,factors);
assert.equal(costly.savedHours,-0.25);assert.ok(Math.abs(costly.saving+25)<1e-9);assert.ok(Math.abs(costly.reduction+300)<1e-9);
assert.equal(calculate(examples,0,factors).reduction,null);
assert.equal(calculate([],100,factors).savedHours,0);
assert.throws(()=>calculate([{...examples[0],revisions:1.5}],100,factors));
assert.throws(()=>calculate([{...examples[0],manual:-1}],100,factors));
const data={rows:examples.map(({service,feature,revisions})=>({service,feature,revisions})),ready:true,context:'Demonstração · dezembro'};
w.AuditCost.render(data);
assert.equal($('cost-feature-body').querySelectorAll('tr').length,3);
assert.match($('cost-metrics').textContent,/55 h/);
const input=$('cost-feature-body').querySelector('[data-cost-field="manual"]');
input.value='30';input.dispatchEvent(new w.Event('input',{bubbles:true}));
assert.match($('cost-metrics').textContent,/71,67 h/);
$('cost-unit').value='hours';$('cost-unit').dispatchEvent(new w.Event('change'));
assert.equal($('cost-feature-body').querySelector('[data-cost-field="manual"]').value,'0.5');
assert.match($('cost-metrics').textContent,/71,67 h/); // Unit changes must preserve canonical minutes.
$('cost-use-complexity').checked=true;$('cost-use-complexity').dispatchEvent(new w.Event('change'));
const complexity=$('cost-feature-body').querySelector('[data-cost-field="complexity"]');complexity.value='high';complexity.dispatchEvent(new w.Event('change',{bubbles:true}));
assert.match($('cost-feature-body').querySelector('[data-applied-times]').textContent,/Aplicado: 1 \/ 0,17 h/);
$('cost-save-scenario').click();assert.equal($('cost-scenarios').querySelectorAll('tbody tr').length,1);
$('hourly-cost').value='200';$('hourly-cost').dispatchEvent(new w.Event('input'));
$('cost-save-scenario').click();assert.equal($('cost-scenarios').querySelectorAll('tbody tr').length,2);
$('cost-scenarios').querySelector('[data-cost-restore="0"]').click();assert.equal($('hourly-cost').value,'100');
$('cost-save-scenario').click();assert.equal($('cost-save-scenario').disabled,true);
$('cost-clear-scenarios').click();assert.equal($('cost-scenarios').querySelector('table'),null);
const invalid=$('cost-feature-body').querySelector('[data-cost-field="portal"]');invalid.value='-1';invalid.dispatchEvent(new w.Event('input',{bubbles:true}));
assert.equal($('cost-error').hidden,false);assert.equal($('cost-metrics').textContent,'');assert.equal($('cost-save-scenario').disabled,true);
w.AuditCost.render({rows:null,ready:true,totalRevisions:4,context:'API'});
assert.match($('cost-basis').textContent,/4 revisões/);assert.equal($('cost-metrics').textContent,'');
assert.equal(w.localStorage.length,0);
w.AuditCost.reset();assert.equal($('cost-scenarios').querySelector('table'),null);assert.equal($('cost-save-scenario').disabled,true);
dom.window.close();

// Actual imported events: same revision published in two environments counts once.
const integration=new JSDOM(fs.readFileSync(path.join(base,'index.html'),'utf8'),{runScripts:'outside-only',url:'https://dashboard.example/'});
const v=integration.window;v.structuredClone=structuredClone;
const types=['CREATED','PUBLISHED','PROMOTED'].map(code=>({code,settings:{grouping:false,eventTerminal:[],outcome:code==='CREATED'?'NONE':'SUCCESS'}}));
const records=[['PUBLISHED','dev',1],['PROMOTED','prod',1],['PUBLISHED','prod',2],['PUBLISHED','dev',null]].map(([eventType,environmentIdentifier,resourceRevision],i)=>({identifier:'e'+i,accountIdentifier:'account',microserviceCode:'config',featureCode:'PARAMETER_KEY',resourceIdentifier:'key',eventType,environmentIdentifier,resourceRevision,occurredAt:'2026-12-02T12:00:00Z',createdAt:'2026-12-02T12:00:01Z'}));
v.AUDIT_DEMO_DATA={events:records,eventTypes:types};
v.eval(fs.readFileSync(path.join(base,'cost-simulator.js'),'utf8'));v.eval(fs.readFileSync(path.join(base,'dashboard.js'),'utf8'));
assert.equal(v.document.querySelector('#cost-feature-body tr').cells[1].textContent,'2');
assert.match(v.document.getElementById('cost-basis').textContent,/1 eventos sem revisão excluídos/);
integration.window.close();
console.log('PASS: per-feature effort, units, weights, negative savings, scenario snapshots, validation, missing API breakdown, revision deduplication across environments');
