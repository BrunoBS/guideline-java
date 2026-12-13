const {JSDOM}=require('jsdom'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
const dom=new JSDOM(fs.readFileSync(path.join(base,'index.html'),'utf8'),{runScripts:'outside-only',url:'https://dashboard.example/'});
const w=dom.window,d=w.document,$=id=>d.getElementById(id);
w.eval(fs.readFileSync(path.join(base,'event-categories.js'),'utf8'));
const rules=w.AuditActions;
assert.equal(rules.categoryOf('ACTIVATED'),'REACTIVATED');assert.equal(rules.categoryOf('REACTIVATED'),'REACTIVATED');assert.equal(rules.categoryOf('FUTURE_EVENT'),'OTHER');
const aggregate={events:8,created:1,updated:1,deactivated:1,deleted:1,published:1,reactivated:2};
assert.equal(rules.normalizeAggregate(aggregate).other,1);
assert.equal(rules.normalizeAggregate({...aggregate,reactivated:undefined,activated:2}).other,1);
assert.equal(rules.normalizeAggregate({...aggregate,reactivated:undefined}).other,null);
assert.equal(rules.normalizeAggregate({...aggregate,reactivated:undefined}).reactivated,null);
assert.equal(rules.normalizeAggregate({events:0,created:0,updated:0,deactivated:0,deleted:0,published:0}).reactivated,0);
assert.equal(rules.sum([rules.normalizeAggregate(aggregate)],'reactivated'),2);
assert.equal(rules.sum([rules.normalizeAggregate({...aggregate,reactivated:undefined})],'other'),null);
const codes=['CREATED','UPDATED','DEACTIVATED','ACTIVATED','REACTIVATED','DELETED','PUBLISHED','FUTURE_EVENT'];
const records=['PARAMETER_KEY','WORKSPACE'].flatMap(featureCode=>codes.map((eventType,i)=>({identifier:featureCode+i,accountIdentifier:'account',microserviceCode:'service',featureCode,resourceIdentifier:featureCode,eventType,actorIdentifier:'person',occurredAt:'2026-12-02T12:00:00Z',createdAt:'2026-12-02T12:00:01Z'})));
w.AUDIT_DEMO_DATA={events:records,eventTypes:codes.map(code=>({code,settings:{grouping:false,eventTerminal:[],outcome:code==='PUBLISHED'?'SUCCESS':'NONE'}}))};
w.eval(fs.readFileSync(path.join(base,'cost-simulator.js'),'utf8'));w.eval(fs.readFileSync(path.join(base,'dashboard.js'),'utf8'));
const one=[1,1,1,2,1,1,1],both=one.map(n=>n*2);
for(const [panel,feature] of [['summary-panel-1','PARAMETER_KEY'],['summary-panel-2','WORKSPACE']]){
 const cards=[...$(panel).querySelector('[data-feature="'+feature+'"]').querySelectorAll('.metric strong')];
 assert.deepEqual(cards.map(node=>Number(node.textContent)),one);
}
const distribution=[...$('type-chart').querySelectorAll('.action-count')].map(node=>Number(node.textContent));assert.deepEqual(distribution,both);
const percentages=[...$('type-chart').querySelectorAll('.action-percent')].map(node=>Number(node.textContent.replace('%','').replace(',','.')));
assert.equal(percentages.reduce((a,b)=>a+b,0),100);
assert.deepEqual([...$('feature-action-chart').querySelectorAll('[data-count]')].map(node=>Number(node.dataset.count)),both);
for(const row of $('feature-rows').querySelectorAll('tr')){
 assert.equal(row.cells.length,10);assert.deepEqual([...row.cells].slice(1,8).map(cell=>Number(cell.textContent)),one);assert.equal(Number(row.cells[8].textContent),8);
}
const account=$('account-ranking').querySelector('tr');assert.equal(account.cells.length,12);
assert.deepEqual([...account.cells].slice(2,9).map(cell=>Number(cell.textContent)),both);assert.equal(Number(account.cells[9].textContent),16);
assert.equal($('summary-panel-0').querySelectorAll('.metric').length,12); // Motor keeps its own twelve-card vocabulary.
dom.window.close();
console.log('PASS: seven shared categories, both reactivation codes, no double counting, identical summary/chart/table/ranking totals and honest missing API values');
