(()=>{'use strict';
const M=BooleanLab,$=id=>document.getElementById('bl-'+id),root=document.getElementById('boolean-lab');
let n=3,mode='sop',terms=[],cursor=0,base=Array(8).fill(0),dc=new Set(),formula='AB + AC',picked=[0,0,0],manual=false,form='sop',locked=false,groups=[],selected=new Set(),linked=null,timer=null,snapshots={};
const color=i=>'var(--bl-g'+i+')',math=s=>M.math(M.parse(s,n));
let paletteN=n,termPalette=new Map(),sourcePalette=new Map();
function termColor(source){
 if(paletteN!==n){paletteN=n;termPalette.clear();sourcePalette.clear();}if(sourcePalette.has(source))return sourcePalette.get(source);
 const ast=M.parse(source,n),key=Array.from({length:1<<n},(_,r)=>M.evaluate(ast,M.inputs(n,r))).join('');if(!termPalette.has(key))termPalette.set(key,termPalette.size);
 const result=color(termPalette.get(key));sourcePalette.set(source,result);return result;
}
const coloredSolution=a=>a.groups?.length?a.groups.map(g=>'<span style="color:'+termColor(g.source)+'">'+(a.form==='pos'?'(':'')+math(g.source)+(a.form==='pos'?')':'')+'</span>').join(a.form==='pos'?' · ':' + '):math(a.source);
let mapGroups=[],mapGrid=null,mapDrawPending=false;
function error(e){$('error').hidden=!e;$('error').textContent=e?e.message||String(e):'';height();}
function stop(){if(timer)clearTimeout(timer);timer=null;$('play').textContent='▶ Riproduci';}
function values(){return mode==='sop'||mode==='pos'?M.construction(n,mode,terms,Math.floor(cursor/2),[...dc]):base.map((v,r)=>dc.has(r)?'X':v);}
function clearGroups(){groups=[];selected.clear();linked=null;}
function changed(){clearGroups();error(null);render();}
function capture(){return {terms,cursor,base,dc:[...dc],formula};}
function restore(s){terms=s.terms||[];cursor=s.cursor||0;base=s.base||Array(1<<n).fill(0);dc=new Set(s.dc||[]);formula=s.formula||'AB + AC';}
function switchMode(next,transfer=false){
 stop();const current=values();snapshots[mode]=capture();mode=next;
 if(!transfer&&snapshots[mode])restore(snapshots[mode]);else{terms=[];cursor=0;base=current.map(v=>v==='X'?0:v);dc=new Set(current.flatMap((v,r)=>v==='X'?[r]:[]));if(mode==='sop'||mode==='pos')dc.clear();if(mode==='function')formula=M.minimize(current,'sop').source;}
 locked=false;clearGroups();error(null);render();
}
function addTerm(source){try{
 const t=M.term(source,n,mode),existing=terms.findIndex(item=>item.values.every((v,r)=>v===t.values[r]));stop();
 if(existing!==-1){const next=Math.max(cursor,2*(existing+1));if(next!==cursor){cursor=next;clearGroups();}error(null);$('term-input').value='';render();$('step-note').textContent='Il termine è già presente come T'+(existing+1)+': non viene aggiunto di nuovo.';return;}
 terms=terms.slice(0,Math.ceil(cursor/2));terms.push(t);cursor=terms.length*2;$('term-input').value='';changed();
}catch(e){error(e);}}
function rowTermIndex(r){const target=mode==='sop'?1:0;return terms.findIndex(t=>t.values.every((v,i)=>v===(i===r?target:1-target)));}
function removeTerm(i){if(cursor>2*i)cursor=Math.max(2*i,cursor-2);terms.splice(i,1);}
function rowAction(r){stop();linked=r;if(mode==='sop'||mode==='pos'){
 const i=rowTermIndex(r);if(i>=0)removeTerm(i);else{terms.push(M.term(M.completeTerm(n,r,mode),n,mode));cursor=terms.length*2;}changed();linked=r;
}else if(mode==='table'){const v=values()[r];if(v===0)base[r]=1;else if(v===1)dc.add(r);else{dc.delete(r);base[r]=0;}changed();linked=r;}render();}
function toggleX(r){stop();dc.has(r)?dc.delete(r):dc.add(r);changed();}
function renderPicker(){
 $('literal-buttons').innerHTML=M.NAMES.slice(0,n).map((name,i)=>'<button type="button" data-pick="'+i+'" data-literal="'+['absent','positive','negative'][picked[i]]+'" aria-label="'+name+': '+['non presente','diretta','negata'][picked[i]]+'">'+(picked[i]===2?'<span class="bl-not">'+name+'</span>':name)+(picked[i]===0?' ·':'')+'</button>').join('');
 const src=picked.flatMap((p,i)=>p?[(p===2?'!':'')+M.NAMES[i]]:[]).join(mode==='pos'?'+':'*');$('literal-preview').innerHTML=src?math(src):'Nessun letterale';$('add-picked').disabled=!src;
}
function rectangles(grid,group){
 const rowIds=[],colIds=[];grid.rows.forEach((row,i)=>row.forEach((r,j)=>{if(group.rows.includes(r)){if(!rowIds.includes(i))rowIds.push(i);if(!colIds.includes(j))colIds.push(j);}}));
 const runs=ids=>{const out=[];ids.sort((a,b)=>a-b).forEach(i=>{const last=out.at(-1);if(last&&last[1]===i-1)last[1]=i;else out.push([i,i]);});return out;};
 return runs(rowIds).flatMap(([top,bottom])=>runs(colIds).map(([left,right])=>({top,bottom,left,right})));
}
function queueMapDraw(){if(mapDrawPending)return;mapDrawPending=true;requestAnimationFrame(()=>{mapDrawPending=false;drawMap();});}
function drawMap(){
 const area=$('map');if(!mapGrid||!area.firstElementChild)return;const bounds=area.getBoundingClientRect();
 const rects=mapGroups.flatMap((g,k)=>rectangles(mapGrid,g).map(part=>{
  const first=area.querySelector('[data-cell="'+mapGrid.rows[part.top][part.left]+'"]').getBoundingClientRect(),last=area.querySelector('[data-cell="'+mapGrid.rows[part.bottom][part.right]+'"]').getBoundingClientRect(),inset=2+(k%3)*3;
  return '<rect x="'+(first.left-bounds.left+inset)+'" y="'+(first.top-bounds.top+inset)+'" width="'+Math.max(1,last.right-first.left-2*inset)+'" height="'+Math.max(1,last.bottom-first.top-2*inset)+'" rx="8" style="--bl-group-color:'+termColor(g.source)+'"/>';
 })).join('');
 area.querySelector('.bl-map-overlay')?.remove();area.insertAdjacentHTML('beforeend','<svg class="bl-map-overlay" aria-hidden="true" viewBox="0 0 '+bounds.width+' '+bounds.height+'">'+rects+'</svg>');
}
function render(){
 const v=values(),sop=M.minimize(v,'sop'),pos=M.minimize(v,'pos'),best=M.compare(sop,pos)<=0?'sop':'pos';if(!locked)form=best;
 const build=mode==='sop'||mode==='pos',idx=cursor?Math.floor((cursor-1)/2):-1,active=build&&idx>=0?terms[idx]:null;
 const drawn=manual?groups:(form==='sop'?sop:pos).groups;
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 $('n').value=n;$('builder').hidden=!build;$('function-editor').hidden=mode!=='function';$('function-input').value=formula;
 $('mode-help').textContent={sop:'Parti da tutti 0. Ogni prodotto aggiunge gli 1 alle righe in cui vale 1. Clicca Y per aggiungere o rimuovere un termine completo, oppure inserisci un termine incompleto.',pos:'Parti da tutti 1. Ogni fattore somma azzera le righe in cui vale 0. Clicca Y per aggiungere o rimuovere un termine completo, oppure inserisci un fattore incompleto.',table:'Clicca un’uscita Y per cambiarla: 0 → 1 → X → 0. La funzione e la mappa si aggiornano subito.',function:'Scrivi la funzione e premi Calcola. Puoi poi assegnare X alle combinazioni non vincolate.'}[mode];
 $('term-label').textContent=mode==='pos'?'Fattore somma':'Termine prodotto';$('term-input').placeholder=mode==='pos'?'A+B oppure A+!B':'AB oppure A*!B';
 renderPicker();$('counts').textContent=v.filter(x=>x===1).length+' uni · '+v.filter(x=>x===0).length+' zeri · '+dc.size+' X';
 const applied=terms.slice(0,Math.floor(cursor/2));$('built-expression').innerHTML='Y = '+(applied.length?applied.map((t,i)=>'<span style="color:'+termColor(t.source)+'">'+(mode==='pos'?'(':'')+math(t.source)+(mode==='pos'?')':'')+'</span>').join(mode==='pos'?' · ':' + '):mode==='pos'?'1':'0');
 $('progress').textContent=Math.floor(cursor/2)+' / '+terms.length+' termini applicati';$('first').disabled=$('back').disabled=cursor===0;$('next').disabled=cursor>=terms.length*2;$('play').disabled=!terms.length;
 $('terms').innerHTML=terms.map((t,i)=>'<span class="bl-term" style="border-left-color:'+termColor(t.source)+'" data-current="'+(i===idx)+'" data-pending="'+(i>=Math.floor(cursor/2))+'"><strong>T'+(i+1)+'</strong><span class="bl-math" style="color:'+termColor(t.source)+'">'+math(t.source)+'</span><button type="button" data-delete="'+i+'" aria-label="Rimuovi T'+(i+1)+'">×</button></span>').join('')||'<span class="bl-help">Aggiungi il primo termine oppure scegli un esempio.</span>';
 $('step-note').innerHTML=build?(active?'<strong>T'+(idx+1)+'</strong> '+math(active.source)+(cursor%2?' — osserva il contributo; Avanti lo applica.':' — applicato. Le righe evidenziate sono quelle in cui il termine '+(mode==='sop'?'vale 1.':'vale 0.')):'Nessun termine applicato: Y = '+(mode==='sop'?'0':'1')+'.'):'Le due forme semplificate rispettano tutte le uscite specificate.';
 if(mode==='function')$('function-preview').innerHTML='Y = '+math(formula);
 $('truth').innerHTML='<table class="bl-truth"><thead><tr><th scope="col">Riga</th>'+M.NAMES.slice(0,n).map(x=>'<th scope="col">'+x+'</th>').join('')+'<th scope="col" class="bl-output">Y</th><th scope="col">X</th>'+(active?'<th scope="col">T'+(idx+1)+'</th>':'')+'</tr></thead><tbody>'+v.map((x,r)=>{
 const high=active&&active.values[r]===(mode==='sop'?1:0),present=build&&rowTermIndex(r)>=0;
 return '<tr style="--bl-term-color:'+(active?termColor(active.source):color(0))+'" data-highlight="'+!!high+'" data-linked="'+(linked===r)+'"><td><button class="bl-row-pick" data-link="'+r+'" aria-label="Evidenzia riga '+r+' nella mappa">'+r+'</button></td>'+M.inputs(n,r).map(b=>'<td>'+b+'</td>').join('')+'<td class="bl-output"><button class="bl-value" data-row="'+r+'" data-value="'+x+'"'+(build?' aria-pressed="'+present+'"':'')+' aria-label="Riga '+r+', uscita '+x+(mode==='table'?', cambia valore':build?present?', rimuovi termine completo':', aggiungi termine completo':', evidenzia nella mappa')+'">'+x+'</button></td><td><button class="bl-dc-toggle" data-x="'+r+'" aria-pressed="'+dc.has(r)+'" aria-label="Indifferenza per la riga '+r+'">X</button></td>'+(active?'<td class="bl-contribution" style="color:'+termColor(active.source)+'">'+active.values[r]+'</td>':'')+'</tr>';
 }).join('')+'</tbody></table>';
 $('table-help').textContent=build?'Y aggiunge o rimuove il termine completo della riga. X rende l’uscita non vincolata. La colonna T mostra il solo contributo del termine evidenziato.':'Gli indici di riga collegano tabella e mappa. X indica un’indifferenza, non un terzo valore logico.';
 const grid=M.layout(n);$('group-form').value=form;$('manual').checked=manual;$('manual-tools').hidden=!manual;
 $('map').innerHTML='<table class="bl-kmap" aria-label="Mappa di Karnaugh in codice Gray"><thead><tr><th scope="col">'+grid.rowNames+' ∖ '+grid.colNames+'</th>'+grid.colCodes.map(c=>'<th scope="col">'+c+'</th>').join('')+'</tr></thead><tbody>'+grid.rows.map((row,i)=>'<tr><th scope="row">'+grid.rowCodes[i]+'</th>'+row.map(r=>{
 const ids=drawn.flatMap((g,i)=>g.rows.includes(r)?[i]:[]);
 return '<td><button class="bl-cell" type="button" data-cell="'+r+'" data-value="'+v[r]+'" data-highlight="'+!!(active&&active.values[r]===(mode==='sop'?1:0))+'" data-linked="'+(linked===r)+'" aria-pressed="'+selected.has(r)+'" aria-label="Riga '+r+', ingressi '+M.inputs(n,r).join('')+', uscita '+v[r]+(ids.length?', gruppi '+ids.map(i=>i+1).join(', '):'')+'"><small>r'+r+'</small><span class="bl-cell-value">'+v[r]+'</span><span class="bl-group-tags">'+ids.map(i=>'<span style="color:'+termColor(drawn[i].source)+'">G'+(i+1)+'</span>').join(' · ')+'</span></button></td>';
 }).join('')+'</tr>').join('')+'</tbody></table>';
 $('group-legend').innerHTML=drawn.map((g,i)=>'<span class="bl-group-chip" style="border-left-color:'+termColor(g.source)+'"><strong>G'+(i+1)+'</strong> <span class="bl-math" style="color:'+termColor(g.source)+'">'+math(g.source)+'</span> <small>r'+g.rows.join(',')+'</small>'+(manual?' <button data-remove-group="'+i+'" aria-label="Rimuovi G'+(i+1)+'">×</button>':'')+'</span>').join('')||'<span class="bl-help">'+(manual?'Nessun gruppo aggiunto.':'Non servono gruppi: funzione costante '+(form==='sop'?sop:pos).source+'.')+'</span>';
 if(manual){const own=M.manualStatus(v,groups,form);$('manual-result').dataset.complete=own.complete;$('manual-result').innerHTML='<strong>La tua espressione:</strong> <span class="bl-math">Y = '+coloredSolution(own)+'</span><br>'+(own.complete?(own.optimal?'Copertura completa e minima.':'Copertura completa; puoi ancora ridurre termini o letterali.'):'Da coprire: righe '+own.missing.join(', ')+'. L’espressione è ancora incompleta.')+'<br>'+own.terms+' termini · '+own.literals+' letterali · '+selected.size+' celle selezionate.';}
 $('solution-count').textContent=best.toUpperCase()+' consigliata';
 $('solutions').innerHTML=[sop,pos].map(a=>'<div class="bl-answer" data-best="'+(a.form===best)+'"><div class="bl-answer-label">'+(a.form==='sop'?'SOP · somma di prodotti':'POS · prodotto di somme')+(M.compare(sop,pos)===0?' · pari costo':a.form===best?' · consigliata':'')+'<button type="button" data-use="'+a.form+'">Usa funzione</button></div><div class="bl-math">Y = '+coloredSolution(a)+'</div><div class="bl-answer-cost">'+a.terms+' termini · '+a.literals+' letterali</div></div>').join('')+'<details class="bl-canonical"'+(mode==='table'?' open':'')+'><summary>Entrambe le forme canoniche</summary>'+['sop','pos'].map(f=>{const a=M.canonical(v,f);return '<div class="bl-answer"><div class="bl-answer-label">'+(f==='sop'?'Somma di mintermini':'Prodotto di maxtermini')+(dc.size?(f==='sop'?' · X assegnate a 0':' · X assegnate a 1'):'')+'</div><div class="bl-math">Y = '+coloredSolution(a)+'</div><small>'+(f==='sop'?'Σm':'ΠM')+'('+a.rows.join(', ')+')</small></div>';}).join('')+'</details>';
 $('dc-note').textContent=dc.size?'X alle righe '+[...dc].sort((a,b)=>a-b).join(', ')+'. Le forme possono differire sulle X, ma coincidono su tutte le uscite 0 e 1 assegnate.':'Ogni uscita è specificata: tutte le forme rappresentano la stessa tabella.';
 mapGroups=drawn;mapGrid=grid;queueMapDraw();height();
}
function height(){requestAnimationFrame(()=>{if(parent!==window)parent.postMessage({type:'light-lab-height',height:Math.min(2990,Math.ceil(root.scrollHeight+24))},location.origin);});}
function advance(){if(cursor<terms.length*2){cursor++;clearGroups();render();}else stop();}
function play(){if(timer){stop();return;}if(cursor>=terms.length*2)cursor=0;function tick(){advance();if(cursor<terms.length*2){timer=setTimeout(tick,Math.min(10,Math.max(.3,Number($('speed').value)||1.5))*1000);$('play').textContent='Ⅱ Pausa';}else stop();}timer=setTimeout(tick,100);$('play').textContent='Ⅱ Pausa';render();}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.mode)switchMode(b.dataset.mode);
 if(b.dataset.pick!==undefined){const i=+b.dataset.pick;picked[i]=(picked[i]+1)%3;renderPicker();}
 if(b.dataset.row!==undefined)rowAction(+b.dataset.row);
 if(b.dataset.x!==undefined)toggleX(+b.dataset.x);
 if(b.dataset.link!==undefined){linked=+b.dataset.link;render();}
 if(b.dataset.cell!==undefined){const r=+b.dataset.cell;if(manual){selected.has(r)?selected.delete(r):selected.add(r);error(null);render();}else rowAction(r);}
 if(b.dataset.delete!==undefined){stop();removeTerm(+b.dataset.delete);changed();}
 if(b.dataset.removeGroup!==undefined){groups.splice(+b.dataset.removeGroup,1);render();}
 if(b.dataset.use){const src=M.minimize(values(),b.dataset.use).source;switchMode('function',true);formula=src;base=Array.from({length:1<<n},(_,r)=>M.evaluate(M.parse(src,n),M.inputs(n,r)));render();}
});
$('term-form').addEventListener('submit',e=>{e.preventDefault();addTerm($('term-input').value);});
$('add-picked').onclick=()=>addTerm(picked.flatMap((p,i)=>p?[(p===2?'!':'')+M.NAMES[i]]:[]).join(mode==='pos'?'+':'*'));
$('function-form').addEventListener('submit',e=>{e.preventDefault();try{const src=$('function-input').value,ast=M.parse(src,n);formula=src;base=Array.from({length:1<<n},(_,r)=>M.evaluate(ast,M.inputs(n,r)));changed();}catch(err){error(err);}});
$('n').onchange=()=>{stop();n=+$('n').value;terms=[];cursor=0;base=Array(1<<n).fill(0);dc.clear();snapshots={};picked=Array(n).fill(0);formula=n===2?'A+B':'AB+AC';if(mode==='function')base=Array.from({length:1<<n},(_,r)=>M.evaluate(M.parse(formula,n),M.inputs(n,r)));locked=false;changed();};
$('reset').onclick=()=>{stop();terms=[];cursor=0;base=Array(1<<n).fill(0);dc.clear();picked=Array(n).fill(0);formula='0';changed();};
$('to-table').onclick=()=>switchMode('table',true);
$('first').onclick=()=>{stop();cursor=0;changed();};$('back').onclick=()=>{stop();cursor=Math.max(0,cursor-1);changed();};$('next').onclick=()=>{stop();advance();};$('play').onclick=play;
$('group-form').onchange=()=>{form=$('group-form').value;locked=true;clearGroups();error(null);render();};$('manual').onchange=()=>{manual=$('manual').checked;selected.clear();render();};
$('add-group').onclick=()=>{try{const g=M.groupFromRows(values(),[...selected],form);if(groups.some(x=>x.source===g.source))throw Error('Questo gruppo è già presente.');groups.push(g);selected.clear();error(null);render();}catch(e){error(e);}};
$('clear-selection').onclick=()=>{selected.clear();error(null);render();};$('clear-groups').onclick=()=>{clearGroups();error(null);render();};
$('preset').onchange=()=>{stop();const key=$('preset').value;if(!key)return;n=['wrap','dc'].includes(key)?4:Math.max(n,3);picked=Array(n).fill(0);snapshots={};dc.clear();cursor=0;terms=[];manual=false;locked=false;
 if(key==='wrap'||key==='dc'){mode='table';base=Array(16).fill(0);(key==='wrap'?[0,2,8,10]:[1,3,7,11,15]).forEach(r=>base[r]=1);if(key==='dc')dc=new Set([5,9,13]);}
 else{mode=key==='pos'?'pos':'sop';const src={overlap:'AB+AC',pos:'(A+B)*(A+C)',irrelevant:'!A!B',xor:'A*!B+!A*B'}[key];terms=M.factors(M.parse(src,n),mode==='sop'?'or':'and').map(a=>M.term(M.plain(a),n,mode));cursor=0;}
 $('preset').value='';changed();};
function theme(t){document.documentElement.dataset.theme=t;$('theme').textContent=t==='dark'?'Tema chiaro':'Tema scuro';height();}
$('theme').onclick=()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
window.addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='light-lab-theme')theme(e.data.theme==='dark'?'dark':'light');});
theme(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
$('full').onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen();return;}if(root.classList.contains('bl-expanded')){root.classList.remove('bl-expanded');document.body.classList.remove('bl-open');$('full').textContent='Schermo intero';return;}try{await root.requestFullscreen();}catch{root.classList.add('bl-expanded');document.body.classList.add('bl-open');$('full').textContent='Esci dallo schermo intero';}};
document.addEventListener('fullscreenchange',()=>{$('full').textContent=document.fullscreenElement?'Esci dallo schermo intero':'Schermo intero';height();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){root.classList.remove('bl-expanded');document.body.classList.remove('bl-open');$('full').textContent='Schermo intero';}});
$('export').onclick=()=>{
 const v=values(),grid=M.layout(n),style=getComputedStyle(document.documentElement),ink=style.getPropertyValue('--bl-ink').trim(),bg=style.getPropertyValue('--bl-panel').trim(),line=style.getPropertyValue('--bl-line').trim(),svg=[];
 const exports=['SOP: '+M.minimize(v,'sop').source,'POS: '+M.minimize(v,'pos').source];if(manual){const own=M.manualStatus(v,groups,form);exports.push('Gruppi manuali: '+own.source,own.complete?'Copertura completa':'Copertura incompleta');}
 const lines=exports.flatMap(s=>[...s.matchAll(/.{1,60}/g)].map(m=>m[0]).concat([''])),svgHeight=Math.max(620,140+v.length*29,490+lines.length*22);
 const txt=(x,y,s,size=16)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'">'+M.esc(s)+'</text>';
 svg.push('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="'+svgHeight+'" viewBox="0 0 1200 '+svgHeight+'"><rect width="100%" height="100%" fill="'+bg+'"/><g fill="'+ink+'" font-family="monospace" xml:space="preserve">',txt(28,38,'Tabella, funzione e Karnaugh',24),txt(28,76,'Riga   '+M.NAMES.slice(0,n).join('   ')+'   | Y'));
 v.forEach((x,r)=>svg.push(txt(28,108+r*29,String(r).padStart(2,' ')+'     '+M.inputs(n,r).join('   ')+'   | '+x)));
 svg.push(txt(560,76,grid.rowNames+' / '+grid.colNames));grid.colCodes.forEach((c,j)=>svg.push(txt(663+j*105,108,c)));
 grid.rows.forEach((row,i)=>{svg.push(txt(560,153+i*78,grid.rowCodes[i]));row.forEach((r,j)=>{svg.push('<rect x="'+(635+j*105)+'" y="'+(120+i*78)+'" width="95" height="68" fill="none" stroke="'+line+'"/>',txt(647+j*105,140+i*78,'r'+r,11),txt(668+j*105,168+i*78,v[r],22));});});
 const exportGroups=manual?groups:M.minimize(v,form).groups;exportGroups.forEach((g,k)=>rectangles(grid,g).forEach(part=>{const inset=2+(k%3)*3;svg.push('<rect x="'+(635+part.left*105+inset)+'" y="'+(120+part.top*78+inset)+'" width="'+((part.right-part.left)*105+95-2*inset)+'" height="'+((part.bottom-part.top)*78+68-2*inset)+'" rx="5" fill="none" stroke="'+style.getPropertyValue(termColor(g.source).slice(4,-1)).trim()+'" stroke-width="2"/>');}));
 lines.forEach((s,i)=>svg.push(txt(560,470+i*22,s,14)));svg.push('</g></svg>');
 const url=URL.createObjectURL(new Blob([svg.join('')],{type:'image/svg+xml;charset=utf-8'})),aTag=document.createElement('a');aTag.href=url;aTag.download='logica-booleana.svg';aTag.click();setTimeout(()=>URL.revokeObjectURL(url),2000);$('export-note').textContent='SVG esportato con i valori e le formule attuali.';
};
new ResizeObserver(()=>{height();queueMapDraw();}).observe(root);render();
})();
