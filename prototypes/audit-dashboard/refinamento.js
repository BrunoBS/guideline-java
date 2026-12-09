(() => {
'use strict';
const files={
 refinement:'refinement/refinement.md',
 '01-create-tables.sql':'refinement/sql/01-create-tables.sql',
 '02-rebuild-day.sql':'refinement/sql/02-rebuild-day.sql',
 '03-execution-candidates.sql':'refinement/sql/03-execution-candidates.sql',
 '04-dashboard-queries.sql':'refinement/sql/04-dashboard-queries.sql',
 '05-motor-query.sql':'refinement/sql/05-motor-query.sql'
};
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function inline(value){
 const tokens=[];
 const protect=html=>{tokens.push(html);return '\u0001'+(tokens.length-1)+'\u0001';};
 let text=value.replace(/`([^`]+)`/g,(_,code)=>protect('<code>'+escape(code)+'</code>'));
 text=text.replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,label,target)=>{
  const name=target.split('/').at(-1);
  const href=files[name]?'refinamento.html?doc='+encodeURIComponent(name):target.includes('prototypes/audit-dashboard/README.md')?'README.md':/^https:\/\//.test(target)?target:null;
  return protect(href?'<a href="'+escape(href)+'">'+escape(label)+'</a>':escape(label));
 });
 return escape(text).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\u0001(\d+)\u0001/g,(_,i)=>tokens[Number(i)]);
}
function markdown(source){
 const lines=source.replace(/\r/g,'').split('\n'),out=[];let i=0;
 const cells=line=>line.trim().replace(/^\||\|$/g,'').split('|').map(v=>v.trim());
 while(i<lines.length){
  const line=lines[i];
  if(!line.trim()){i++;continue;}
  if(line.startsWith('```')){const code=[];i++;while(i<lines.length&&!lines[i].startsWith('```'))code.push(lines[i++]);i++;out.push('<pre><code>'+escape(code.join('\n'))+'</code></pre>');continue;}
  const heading=line.match(/^(#{1,6})\s+(.*)/);
  if(heading){const level=heading[1].length;out.push('<h'+level+'>'+inline(heading[2])+'</h'+level+'>');i++;continue;}
  if(line.startsWith('|')&&/^\s*\|?\s*:?-{3,}/.test(lines[i+1]||'')){
   const headers=cells(line);i+=2;const rows=[];
   while(i<lines.length&&lines[i].startsWith('|'))rows.push(cells(lines[i++]));
   out.push('<div class="table-scroll"><table><thead><tr>'+headers.map(c=>'<th>'+inline(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+inline(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>');continue;
  }
  if(line.startsWith('>')){const quotes=[];while(i<lines.length&&lines[i].startsWith('>'))quotes.push(lines[i++].replace(/^>\s?/,''));out.push('<blockquote>'+inline(quotes.join(' '))+'</blockquote>');continue;}
  if(/^\s*(?:- |\d+\. )/.test(line)){
   const ordered=/^\d+\./.test(line),tag=ordered?'ol':'ul',items=[];
   while(i<lines.length&&/^\s*(?:- |\d+\. )/.test(lines[i]))items.push(lines[i++].replace(/^\s*(?:- |\d+\. )/,''));
   out.push('<'+tag+'>'+items.map(t=>'<li>'+inline(t)+'</li>').join('')+'</'+tag+'>');continue;
  }
  const paragraph=[line];i++;
  while(i<lines.length&&lines[i].trim()&&!/^(#|>|\||```|- |\d+\. )/.test(lines[i]))paragraph.push(lines[i++]);
  out.push('<p>'+inline(paragraph.join(' '))+'</p>');
 }
 return out.join('\n');
}
const key=new URLSearchParams(location.search).get('doc')||'refinement';
async function load(){
 try{
  if(!Object.hasOwn(files,key))throw Error('Documento não encontrado.');
  const response=await fetch(files[key]);if(!response.ok)throw Error('Não foi possível carregar o documento.');
  const source=await response.text();
  document.getElementById('source-link').href=files[key];
  document.getElementById('document').innerHTML=key==='refinement'?markdown(source):'<h1>'+escape(key)+'</h1><pre><code>'+escape(source)+'</code></pre>';
  document.getElementById('status').hidden=true;
  document.title=(key==='refinement'?'Refinamento':key)+' · Audit Insights';
 }catch(error){document.getElementById('status').textContent=error.message;}
}
load();
})();
