(function (root) {
  'use strict';
  const NAMES = ['A', 'B', 'C', 'D'];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function countVars(n) { if (!Number.isInteger(n) || n < 2 || n > 4) throw Error('Scegli da 2 a 4 variabili.'); }
  function inputs(n, row) { countVars(n); return NAMES.slice(0,n).map((_,i) => (row >> (n-i-1)) & 1); }
  function tokenize(source, n) {
    countVars(n);
    if (typeof source !== 'string' || source.length > 700) throw Error('Scrivi una funzione di al massimo 700 caratteri.');
    const text = source.replace(/^\s*(?:Y|F)\s*=\s*/i,'').replace(/([a-d])\u0305/gi,'!$1').replace(/\bNOT\b/gi,'!').replace(/\bAND\b/gi,'*').replace(/\bOR\b/gi,'+').toUpperCase();
    const tokens = [];
    for (let i=0;i<text.length;i++) {
      const c=text[i];
      if (/\s/.test(c)) continue;
      if (/[A-D]/.test(c)) { if (!NAMES.slice(0,n).includes(c)) throw Error('La variabile '+c+' richiede un numero maggiore di variabili.'); tokens.push(c); }
      else if (/[01()+*]/.test(c)) tokens.push(c);
      else if ('!~¬'.includes(c)) tokens.push('!');
      else if ("'′".includes(c)) tokens.push("'");
      else if ('&·.∧'.includes(c)) tokens.push('*');
      else if ('|∨'.includes(c)) tokens.push('+');
      else throw Error('Simbolo non riconosciuto: '+c+'. Usa +, *, !, apostrofo e parentesi.');
    }
    if (!tokens.length) throw Error('Inserisci una funzione.');
    return tokens;
  }
  function parse(source,n) {
    const ts=tokenize(source,n);let p=0,depth=0;
    function atom() {
      if (++depth>40) throw Error('Troppe parentesi o negazioni annidate.');
      let a;
      if (ts[p]==='!') {p++;a={op:'not',a:atom()};}
      else if (ts[p]==='(') {p++;a=or();if(ts[p++]!==')')throw Error('Manca una parentesi di chiusura.');}
      else if (/^[A-D]$/.test(ts[p]||'')) a={op:'var',name:ts[p++]};
      else if (ts[p]==='0'||ts[p]==='1') a={op:'const',value:Number(ts[p++])};
      else throw Error('Manca una variabile o un operando vicino a '+(ts[p]||'fine formula')+'.');
      while(ts[p]==="'"){p++;a={op:'not',a};}
      depth--;return a;
    }
    function and() {
      let a=atom();
      while(p<ts.length && (ts[p]==='*'||ts[p]==='!'||ts[p]==='('||/^[A-D01]$/.test(ts[p]))) {
        if(ts[p]==='*')p++;
        a={op:'and',a,b:atom()};
      }
      return a;
    }
    function or(){let a=and();while(ts[p]==='+'){p++;a={op:'or',a,b:and()};}return a;}
    const ast=or();if(p!==ts.length)throw Error('Controlla parentesi e operatori vicino a '+ts[p]+'.');return ast;
  }
  function evaluate(ast,bits) {
    switch(ast.op){
      case 'const':return ast.value;
      case 'var':return bits[NAMES.indexOf(ast.name)];
      case 'not':return 1-evaluate(ast.a,bits);
      case 'and':return evaluate(ast.a,bits)&evaluate(ast.b,bits);
      case 'or':return evaluate(ast.a,bits)|evaluate(ast.b,bits);
      default:throw Error('Operazione non valida.');
    }
  }
  // Solo ordine di presentazione: nessun termine viene eliminato o semplificato.
  function orderKey(ast) {
    if(ast.op==='var')return ast.name;
    if(ast.op==='const')return '~'+ast.value;
    if(ast.op==='not')return orderKey(ast.a)+'~';
    return factors(ast,ast.op).map(orderKey).sort().join('')+':'+ast.op;
  }
  function ordered(ast) {
    if(ast.op==='not')return {...ast,a:ordered(ast.a)};
    if(ast.op!=='and'&&ast.op!=='or')return ast;
    return factors(ast,ast.op).map(ordered).sort((a,b)=>{
      const x=orderKey(a),y=orderKey(b);return x<y?-1:x>y?1:0;
    }).reduce((a,b)=>({op:ast.op,a,b}));
  }
  function plain(ast) {
    ast=ordered(ast);
    if(ast.op==='var')return ast.name;
    if(ast.op==='const')return String(ast.value);
    if(ast.op==='not')return '!'+(ast.a.op==='var'||ast.a.op==='const'?plain(ast.a):'('+plain(ast.a)+')');
    return '('+plain(ast.a)+(ast.op==='or'?' + ':' · ')+plain(ast.b)+')';
  }
  function math(ast) {
    ast=ordered(ast);
    if(ast.op==='var')return esc(ast.name);
    if(ast.op==='const')return String(ast.value);
    if(ast.op==='not')return '<span class="bl-not">'+math(ast.a)+'</span>';
    if(ast.op==='or')return math(ast.a)+' + '+math(ast.b);
    const child=a=>a.op==='or'?'('+math(a)+')':math(a);
    return child(ast.a)+' · '+child(ast.b);
  }
  function term(source,n,form) {
    const ast=parse(source,n), kind=form==='sop'?'and':'or';
    function valid(a){return a.op==='var'||a.op==='const'||(a.op==='not'&&(a.a.op==='var'||a.a.op==='const'))||(a.op===kind&&valid(a.a)&&valid(a.b));}
    if(!valid(ast))throw Error(form==='sop'?'Inserisci un solo prodotto di letterali, per esempio A*!B oppure AB.':'Inserisci una sola somma di letterali, per esempio A+!B.');
    return {ast,source:plain(ast),values:Array.from({length:1<<n},(_,r)=>evaluate(ast,inputs(n,r)))};
  }
  function completeTerm(n,row,form) {
    return inputs(n,row).map((v,i)=>((form==='sop'?v:1-v)?'':'!')+NAMES[i]).join(form==='sop'?'*':'+');
  }
  function construction(n,form,terms,applied,dc=[]) {
    countVars(n);const values=Array(1<<n).fill(form==='sop'?0:1);
    terms.slice(0,applied).forEach(t=>t.values.forEach((v,r)=>{values[r]=form==='sop'?values[r]|v:values[r]&v;}));
    dc.forEach(r=>{if(r>=0&&r<values.length)values[r]='X';});return values;
  }
  function validateValues(values){
    const n=Math.log2(values.length);countVars(n);
    if(values.some(v=>v!==0&&v!==1&&v!=='X'))throw Error('Usa solo 0, 1 oppure X.');return n;
  }
  function cubeRows(pattern) {
    const n=pattern.length;countVars(n);
    return Array.from({length:1<<n},(_,r)=>r).filter(r=>pattern.every((v,i)=>v===-1||v===((r>>(n-i-1))&1)));
  }
  function cubeTerm(pattern,form) {
    const literals=pattern.flatMap((v,i)=>v===-1?[]:[((form==='sop'?v:1-v)?'':'!')+NAMES[i]]);
    return literals.length?literals.join(form==='sop'?'*':'+'):(form==='sop'?'1':'0');
  }
  function groupFromRows(values,rows,form) {
    const n=validateValues(values), selected=[...new Set(rows)].sort((a,b)=>a-b),target=form==='sop'?1:0;
    if(!selected.length)throw Error('Seleziona le celle del gruppo.');
    if(selected.some(r=>!Number.isInteger(r)||r<0||r>=values.length))throw Error('Cella non valida.');
    if(selected.length&(selected.length-1))throw Error('Il gruppo deve contenere 1, 2, 4, 8 o 16 celle.');
    if(selected.some(r=>values[r]!==target&&values[r]!=='X'))throw Error('Un gruppo '+(target?'di 1':'di 0')+' non può includere '+(target?'zeri':'uni')+'.');
    if(!selected.some(r=>values[r]===target))throw Error('Il gruppo deve includere almeno un '+target+': le sole X non richiedono un gruppo.');
    const pattern=inputs(n,selected[0]).map((v,i)=>selected.every(r=>inputs(n,r)[i]===v)?v:-1),actual=cubeRows(pattern);
    if(actual.length!==selected.length||actual.some(r=>!selected.includes(r)))throw Error('Le celle devono formare un rettangolo valido in codice Gray, anche attraverso i bordi.');
    return {pattern,rows:selected,source:cubeTerm(pattern,form),literals:pattern.filter(v=>v!==-1).length};
  }
  function minimize(values,form) {
    const n=validateValues(values),target=form==='sop'?1:0;
    const required=values.reduce((mask,v,r)=>v===target?mask|(1<<r):mask,0);
    if(!required)return {form,groups:[],terms:0,literals:0,source:form==='sop'?'0':'1'};
    const valid=[];
    for(let code=0;code<3**n;code++){
      let c=code;const pattern=Array.from({length:n},()=>{const v=c%3;c=Math.floor(c/3);return v-1;});
      const rows=cubeRows(pattern);
      if(rows.every(r=>values[r]===target||values[r]==='X')&&rows.some(r=>values[r]===target)){
        const cover=rows.reduce((mask,r)=>values[r]===target?mask|(1<<r):mask,0);
        valid.push({pattern,rows,cover,source:cubeTerm(pattern,form),literals:pattern.filter(v=>v!==-1).length});
      }
    }
    const primes=valid.filter(g=>!valid.some(h=>h.rows.length>g.rows.length&&g.rows.every(r=>h.rows.includes(r)))).sort((a,b)=>a.source.localeCompare(b.source,'en'));
    const memo=new Map();
    function better(a,b){
      if(!b)return true;
      if(a.length!==b.length)return a.length<b.length;
      const la=a.reduce((s,i)=>s+primes[i].literals,0),lb=b.reduce((s,i)=>s+primes[i].literals,0);
      return la!==lb?la<lb:a.join(',')<b.join(',');
    }
    function solve(left){
      if(!left)return [];
      if(memo.has(left))return memo.get(left);
      let options=null;
      for(let r=0;r<values.length;r++)if(left&(1<<r)){
        const available=primes.map((_,i)=>i).filter(i=>primes[i].cover&(1<<r));
        if(options===null||available.length<options.length)options=available;
      }
      let best=null;
      for(const i of options){
        const candidate=[i,...solve(left&~primes[i].cover)].sort((a,b)=>a-b);
        if(better(candidate,best))best=candidate;
      }
      memo.set(left,best);return best;
    }
    const groups=solve(required).map(i=>primes[i]);
    return solution(groups,form);
  }
  function solution(groups,form){
    return {form,groups,terms:groups.length,literals:groups.reduce((s,g)=>s+g.literals,0),source:groups.length?groups.map(g=>form==='pos'?'('+g.source+')':g.source).join(form==='sop'?' + ':'*'):(form==='sop'?'0':'1')};
  }
  function canonical(values,form){
    const n=validateValues(values),target=form==='sop'?1:0;
    const rows=values.flatMap((v,r)=>v===target?[r]:[]);
    return {form,rows,source:rows.length?rows.map(r=>form==='pos'?'('+completeTerm(n,r,form)+')':completeTerm(n,r,form)).join(form==='sop'?' + ':'*'):(form==='sop'?'0':'1')};
  }
  function compare(a,b){return a.terms-b.terms||a.literals-b.literals;}
  function layout(n){
    countVars(n);const nr=Math.floor(n/2),nc=n-nr,gray=k=>Array.from({length:1<<k},(_,i)=>i^(i>>1));
    return {rowNames:NAMES.slice(0,nr).join(''),colNames:NAMES.slice(nr,n).join(''),rowCodes:gray(nr).map(v=>v.toString(2).padStart(nr,'0')),colCodes:gray(nc).map(v=>v.toString(2).padStart(nc,'0')),rows:gray(nr).map(r=>gray(nc).map(c=>(r<<nc)|c))};
  }
  function manualStatus(values,groups,form){
    const target=form==='sop'?1:0,covered=new Set(groups.flatMap(g=>g.rows));
    const missing=values.flatMap((v,r)=>v===target&&!covered.has(r)?[r]:[]);
    const answer=solution(groups,form),optimum=minimize(values,form);
    return {...answer,missing,complete:!missing.length,optimal:!missing.length&&compare(answer,optimum)===0};
  }
  function factors(ast,op){return ast.op===op?[...factors(ast.a,op),...factors(ast.b,op)]:[ast];}
  const API={NAMES,esc,inputs,parse,evaluate,plain,math,orderKey,term,completeTerm,construction,validateValues,cubeRows,cubeTerm,groupFromRows,minimize,canonical,compare,solution,layout,manualStatus,factors};
  if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.BooleanLab=API;
})(typeof globalThis!=='undefined'?globalThis:this);
