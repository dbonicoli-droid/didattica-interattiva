const assert=require('node:assert/strict'),M=require('../assets/logica/model.js');
const evalAll=(s,n)=>Array.from({length:1<<n},(_,r)=>M.evaluate(M.parse(s,n),M.inputs(n,r)));
// Independent shortest-cover oracle: all admissible cubes, breadth-first dynamic programming.
function oracle(values,form){
 const n=Math.log2(values.length),target=form==='sop'?1:0,required=values.reduce((s,v,r)=>v===target?s|1<<r:s,0),cubes=[];
 for(let c=0;c<3**n;c++){let t=c;const p=Array.from({length:n},()=>{const v=t%3;t=Math.floor(t/3);return v-1;});const rows=Array.from({length:1<<n},(_,r)=>r).filter(r=>p.every((v,i)=>v<0||v===((r>>(n-i-1))&1)));if(rows.every(r=>values[r]===target||values[r]==='X')){const mask=rows.reduce((s,r)=>values[r]===target?s|1<<r:s,0);if(mask)cubes.push([mask,p.filter(x=>x>=0).length]);}}
 const d=new Map([[0,[0,0]]]);for(let k=0;k<values.length;k++){const next=new Map(d);for(const [mask,cost]of d)for(const[c,l]of cubes){const newMask=mask|c,old=next.get(newMask),v=[cost[0]+1,cost[1]+l];if(!old||v[0]<old[0]||v[0]===old[0]&&v[1]<old[1])next.set(newMask,v);}d.clear();for(const e of next)d.set(...e);if(d.has(required))return d.get(required);}
 return [0,0];
}
assert.deepEqual(evalAll('A + B*C',3),[0,0,0,1,1,1,1,1]);
for(const [a,b] of [['C*!A*B','!A*B*C'],['C+!A+B','!A+B+C'],['BC+!AB+AC','AC+BC+!AB'],['(C+A)(B+!A)','(!A+B)(A+C)']]){
 assert.equal(M.math(M.parse(a,3)),M.math(M.parse(b,3)),'Ordine coerente senza cambiare la funzione');
 assert.deepEqual(evalAll(M.plain(M.parse(a,3)),3),evalAll(a,3));
}
assert.equal(M.math(M.parse('A+A',2)),'A + A','Nessuna semplificazione implicita');
assert.deepEqual(evalAll("!(A+B)'",2),evalAll('A+B',2));
assert.deepEqual(evalAll('Y = NOT A AND B OR A B\u0305',2),[0,1,1,0]);
for(const bad of ['A+','A**B','(A+B','D','process.exit()','A ^ B'])assert.throws(()=>M.parse(bad,3));
assert.throws(()=>M.term('A+B',3,'sop'));assert.throws(()=>M.term('AB',3,'pos'));
for(let n=2;n<=4;n++)for(let r=0;r<1<<n;r++)for(const form of ['sop','pos']){const a=evalAll(M.completeTerm(n,r,form),n);assert.equal(a.filter(x=>x===(form==='sop'?1:0)).length,1);assert.equal(a[r],form==='sop'?1:0);}
for(let n=2;n<=3;n++)for(let f=0;f<2**(1<<n);f++){
 const v=Array.from({length:1<<n},(_,r)=>(f>>r)&1);
 for(const form of ['sop','pos']){const s=M.minimize(v,form);assert.deepEqual(evalAll(s.source,n),v);assert.deepEqual([s.terms,s.literals],oracle(v,form));assert.deepEqual(evalAll(M.canonical(v,form).source,n),v);}
}
let seed=219;for(let i=0;i<80;i++){const v=Array.from({length:16},()=>{seed=(seed*1664525+1013904223)>>>0;return [0,1,'X'][seed%3];});for(const form of ['sop','pos']){const s=M.minimize(v,form),a=evalAll(s.source,4);v.forEach((x,r)=>{if(x!=='X')assert.equal(a[r],x);});if(i<12)assert.deepEqual([s.terms,s.literals],oracle(v,form));}}
const a=evalAll('AB+AC',3),s=M.minimize(a,'sop');assert.deepEqual([s.terms,s.literals],[2,4]);
const terms=['AB','AC'].map(x=>M.term(x,3,'sop'));assert.deepEqual(M.construction(3,'sop',terms,2),a);assert.equal(M.construction(3,'sop',terms,2)[7],1);assert.deepEqual(M.construction(3,'sop',terms,0),Array(8).fill(0));assert.equal(M.construction(3,'sop',terms,2,[7])[7],'X');
assert.deepEqual(M.construction(3,'pos',['A+B','A+C'].map(x=>M.term(x,3,'pos')),2),evalAll('(A+B)(A+C)',3));
const corners=Array.from({length:16},(_,r)=>[0,2,8,10].includes(r)?1:0);assert.equal(M.groupFromRows(corners,[0,2,8,10],'sop').source,'!B*!D');assert.equal(M.minimize(corners,'sop').terms,1);
assert.throws(()=>M.groupFromRows(Array(16).fill(1),[0,5],'sop'));assert.throws(()=>M.groupFromRows(Array(16).fill(1),[0,1,2],'sop'));assert.throws(()=>M.groupFromRows(Array(16).fill('X'),[0,1],'sop'));assert.throws(()=>M.groupFromRows(corners,[0,1],'sop'));
const v=Array.from({length:16},(_,r)=>[1,3,7,11,15].includes(r)?1:[5,9,13].includes(r)?'X':0);assert.equal(M.minimize(v,'sop').source,'D');
for(const constant of [0,1,'X'])for(const form of ['sop','pos']){const v=Array(16).fill(constant),s=M.minimize(v,form),a=evalAll(s.source,4);if(constant!=='X')assert(a.every(x=>x===constant));}
assert(M.manualStatus(corners,[M.groupFromRows(corners,[0,2,8,10],'sop')],'sop').optimal);
assert.equal(M.manualStatus(corners,[],'sop').complete,false);
for(let n=2;n<=4;n++){const cells=M.layout(n).rows.flat();assert.equal(new Set(cells).size,1<<n);assert.deepEqual([...cells].sort((a,b)=>a-b),Array.from({length:1<<n},(_,i)=>i));}
console.log('Logica: parser, costruzioni, 272 tabelle esaustive, 80 casi a 4 variabili, minimi esatti e gruppi manuali verificati.');
