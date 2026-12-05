// Compara el optimizador con enumeración independiente de compras y repartos pequeños.
// Catálogos sintéticos por stdin: no toca precios, borradores ni servidores del usuario.
const assert=require('node:assert/strict'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const swipl=process.env.PROLOG_EXECUTABLE||(process.platform==='win32'?'C:/Program Files/swipl/bin/swipl.exe':'swipl');
let seed=20261204;function azar(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n}
const compatible=(g,f)=>g.dieta==='sin_restriccion'||f.dieta==='vegano'||g.dieta==='vegetariano'&&f.dieta==='vegetariano';
function caso(k){
 const foods=Array.from({length:3},(_,i)=>({id:'f'+i,nombre:'Comida '+i,categoria:'comida',precio:1+azar(800),porciones:1+azar(4),paso:[.25,.5,1][azar(3)],unidad:'unidad',sinGluten:i!==0,alcohol:false,dieta:['con_carne','vegetariano','vegano'][i]}));
 const agua={id:'agua',nombre:'Agua',categoria:'bebida',precio:1+azar(150),porciones:1+azar(4),paso:1,unidad:'botella',sinGluten:true,alcohol:false,dieta:'vegano'};
 const personas=1+azar(4),invitados=Array.from({length:personas},(_,i)=>{const dieta=['sin_restriccion','vegetariano','vegano'][azar(3)];return{nombre:'Persona '+i,dieta,gustos:Object.fromEntries(foods.map(f=>[f.id,f.id==='f2'?'acepta':['acepta','prefiere','rechaza'][azar(3)]]))}});
 const items=foods.filter((f,i)=>i===k%3||azar(2)).map(f=>({producto:f.id,cantidad:f.paso*(1+azar(3)),fijo:k%4===0&&f.id===foods[k%3].id}));
 items.push({producto:'agua',cantidad:1+azar(2),fijo:k%5===0});
 return{catalogo:[...foods,agua],personas,presupuesto:100+azar(2200),sinGluten:k%3===0,permitirQuitar:true,invitados,items,maxCambios:k%4===1?azar(4):null};
}
function enumerar(p){
 const foods=p.catalogo.filter(f=>f.categoria==='comida'),agua=p.catalogo.at(-1),original=new Map(p.items.map(i=>[i.producto,i.cantidad]));
 const dominios=foods.map(f=>p.invitados.some(g=>compatible(g,f)&&g.gustos[f.id]!=='rechaza')?[...new Set([original.get(f.id)||0,...Array.from({length:p.personas+1},(_,i)=>Math.ceil(i/(f.porciones*f.paso))*f.paso)])].filter(q=>q<=30):[...new Set([0,original.get(f.id)||0])]);
 const aguaOriginal=original.get('agua'),aguaOpciones=[...new Set([aguaOriginal,...Array.from({length:p.personas+1},(_,n)=>Math.ceil(n/agua.porciones))])];
 const todos=[];
 function repartir(caps,i=0){if(i===p.invitados.length)return 0;const g=p.invitados[i];let mejor=-Infinity;for(let f=0;f<foods.length;f++){if(caps[f]<1||!compatible(g,foods[f])||g.gustos[foods[f].id]==='rechaza')continue;caps[f]--;const siguientes=repartir(caps,i+1);caps[f]++;mejor=Math.max(mejor,siguientes+(g.gustos[foods[f].id]==='prefiere'?1:0))}return mejor}
 for(const a of dominios[0])for(const b of dominios[1])for(const c of dominios[2])for(const w of aguaOpciones){
  const qs=[a,b,c,w];if(w*agua.porciones<p.personas)continue;
  if(p.sinGluten&&p.catalogo.some((f,i)=>qs[i]>0&&!f.sinGluten))continue;
  if(p.items.some(l=>l.fijo&&qs[p.catalogo.findIndex(f=>f.id===l.producto)]!==l.cantidad))continue;
  const cambios=p.catalogo.filter((f,i)=>(original.get(f.id)||0)!==qs[i]).length;
  if(p.maxCambios!==null&&cambios>p.maxCambios)continue;

  const preferencias=repartir(foods.map((f,i)=>Math.floor(qs[i]*f.porciones)));
  if(!Number.isFinite(preferencias))continue;
  const centavos=p.catalogo.reduce((s,f,i)=>s+qs[i]*f.precio*100,0);
  todos.push({centavos,cambios,preferencias});
 }
 return todos;
}
const clave=(a,m)=>m==='costo'?[a.centavos,-a.preferencias,a.cambios]:m==='cambios'?[a.cambios,-a.preferencias,a.centavos]:[-a.preferencias,a.cambios,a.centavos];
function comparar(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0}
let checks=0;
for(let k=0;k<24;k++){
 const p=caso(k),todos=enumerar(p),dentro=todos.filter(a=>a.centavos<=p.presupuesto*100);
 for(const criterio of ['satisfaccion','costo','cambios']){
  const request={...p,criterio};
  const r=spawnSync(swipl,['-q','-s',path.join(root,'prolog/principal.pl'),'--','evaluar'],{input:JSON.stringify(request),encoding:'utf8',timeout:55000,maxBuffer:8*1024*1024,windowsHide:true});
  assert.equal(r.status,0,'Caso '+k+': '+(r.stderr||r.error));const d=JSON.parse(r.stdout);
  const esperado=dentro.map(a=>clave(a,criterio)).sort(comparar).slice(0,3);
  const obtenido=d.alternativas.map(a=>clave({centavos:Math.round(a.costo*100),cambios:a.cambios,preferencias:a.preferenciasCumplidas},criterio));
  assert.deepEqual(obtenido,esperado,'Óptimos diferentes al enumerar caso '+k+' / '+criterio+' '+JSON.stringify(request));
  for(const a of d.alternativas){
   const porciones=new Map(a.productos.map(i=>[i.producto,i.porciones]));let fav=0;
   for(const [i,g] of a.asignaciones.entries()){const f=p.catalogo.find(f=>f.id===g.producto),persona=p.invitados[i];assert.equal(g.nombre,persona.nombre);assert.ok(compatible(persona,f));assert.notEqual(persona.gustos[f.id],'rechaza');porciones.set(f.id,porciones.get(f.id)-1);assert.ok(porciones.get(f.id)>=0);if(g.preferencia==='prefiere')fav++}
   assert.equal(fav,a.preferenciasCumplidas);assert.equal(a.asignaciones.length,p.personas);
  }
  if(!dentro.length){if(todos.length){const min=Math.min(...todos.map(a=>a.centavos))/100;assert.equal(d.ampliacion?.costo,min);assert.equal(d.ampliacion?.presupuestoNecesario,Math.ceil(min))}else assert.equal(d.ampliacion,null)}
  checks++;
 }
}
console.log('OK: '+checks+' optimizaciones coinciden con enumeración independiente de compras y repartos, incluidos kilos, dietas, fijos, límites de cambios y presupuesto mínimo.');
