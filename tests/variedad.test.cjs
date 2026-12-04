const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const swipl=process.env.PROLOG_EXECUTABLE||(process.platform==='win32'?'C:/Program Files/swipl/bin/swipl.exe':'swipl');
function producto(id,categoria,precio,porciones,dieta='sin_clasificar'){return{id,nombre:id,categoria,precio,porciones,unidad:'unidad',sinGluten:true,alcohol:false,dieta,paso:1}}
function fixture(n=12){
 const foods=Array.from({length:n},(_,i)=>producto('comida_'+i,'comida',2000+i*100,2,['con_carne','vegetariano','vegano'][i%3]));
 const catalogo=[...foods,producto('agua','bebida',1000,4),...Array.from({length:10},(_,i)=>producto('bebida_'+i,'bebida',1500+i*100,4)),...Array.from({length:8},(_,i)=>producto('postre_'+i,'postre',1000+i*100,4)),...Array.from({length:20},(_,i)=>producto('extra_'+i,'extra',500+i*10,0))];
 const invitados=Array.from({length:20},(_,i)=>{const preferido=i%n,dieta=preferido%3===2?'vegano':preferido%3===1?'vegetariano':'sin_restriccion';return{nombre:'Persona '+(i+1),dieta,gustos:Object.fromEntries(foods.map((f,k)=>[f.id,k===preferido?'prefiere':k===(preferido+3)%n&&f.dieta===foods[preferido].dieta?'acepta':'rechaza']))}});
 return{catalogo,personas:20,presupuesto:100000,sinGluten:false,permitirQuitar:true,criterio:'satisfaccion',maxCambios:null,invitados,items:[...foods.map(f=>({producto:f.id,cantidad:1,fijo:false})),{producto:'agua',cantidad:5,fijo:false},{producto:'extra_0',cantidad:1,fijo:false}]};
}
function ejecutar(p){const t=Date.now();const r=spawnSync(swipl,['-q','-s',path.join(root,'prolog/principal.pl'),'--','evaluar'],{input:JSON.stringify(p),encoding:'utf8',timeout:55000,maxBuffer:12*1024*1024,windowsHide:true});assert.equal(r.status,0,r.stderr||String(r.error));const datos=JSON.parse(r.stdout);return{datos,ms:Date.now()-t}}
function verificar(p,d){
 assert.ok(d.alternativas.length);
 const originales=new Map(p.items.map(i=>[i.producto,i.cantidad]));
 const firmas=new Set();
 for(const a of d.alternativas){
  assert.ok(a.costo<=p.presupuesto);
  assert.equal(a.asignaciones.length,p.personas);
  assert.ok(Math.abs(a.productos.reduce((s,i)=>s+p.catalogo.find(c=>c.id===i.producto).precio*i.cantidad,0)-a.costo)<.001);
  const compra=new Map(a.productos.map(i=>[i.producto,i]));
  for(const i of a.productos)assert.ok(i.cantidad>0&&i.cantidad<=30,"Cantidad de compra dentro del limite editable");
  assert.equal(compra.size,a.productos.length,'No puede repetir productos en la compra');
  const firma=JSON.stringify([...compra].map(([id,i])=>[id,i.cantidad]).sort());
  assert.ok(!firmas.has(firma),'Cada alternativa debe ser una compra distinta');firmas.add(firma);
  let cambios=0;for(const id of new Set([...originales.keys(),...compra.keys()]))if((originales.get(id)||0)!==(compra.get(id)?.cantidad||0))cambios++;
  assert.equal(a.cambios,cambios,'Conteo de cambios recalculado');
  for(const original of p.items.filter(i=>i.fijo))assert.equal(compra.get(original.producto)?.cantidad,original.cantidad);
  if(p.maxCambios!==null)assert.ok(cambios<=p.maxCambios);
  const asignados=new Map();let preferidas=0;
  for(const [j,g] of a.asignaciones.entries()){
   const f=p.catalogo.find(f=>f.nombre===g.comida);assert.ok(f);
   assert.equal(g.nombre,p.invitados[j].nombre);
   const gusto=p.invitados[j].gustos[f.id];assert.notEqual(gusto,'rechaza');
   if(gusto==='prefiere')preferidas++;
   if(p.invitados[j].dieta==='vegano')assert.equal(f.dieta,'vegano');
   if(p.invitados[j].dieta==='vegetariano')assert.ok(['vegano','vegetariano'].includes(f.dieta));
   if(p.sinGluten)assert.equal(f.sinGluten,true);
   asignados.set(f.id,(asignados.get(f.id)||0)+1);
  }
  assert.equal(a.preferenciasCumplidas,preferidas);
  for(const [id,n] of asignados){const f=p.catalogo.find(f=>f.id===id);assert.ok(n<=Math.floor((compra.get(id)?.cantidad||0)*f.porciones),'Cada porcion asignada tiene que estar comprada')}
  const bebidas=a.productos.filter(i=>i.categoria==='bebida').reduce((s,i)=>s+i.porciones,0);assert.ok(bebidas>=p.personas);
 }
}
if(require.main===module){const resultados=[];for(const n of [12,20]){const p=fixture(n);const {datos,ms}=ejecutar(p);verificar(p,datos);resultados.push({comidas:n,productos:p.catalogo.length,compra:p.items.length,ms});console.log('OK',resultados.at(-1))}const p=fixture(12);p.catalogo=[producto('comida_0','comida',1000,2,'con_carne'),producto('agua','bebida',1000,4),...Array.from({length:45},(_,i)=>producto('extra_'+i,'extra',1000000,0))];p.invitados=p.invitados.map(g=>({...g,dieta:'sin_restriccion',gustos:{comida_0:'prefiere'}}));p.items=[{producto:'comida_0',cantidad:10,fijo:false},{producto:'agua',cantidad:5,fijo:false},...Array.from({length:45},(_,i)=>({producto:'extra_'+i,cantidad:1,fijo:false}))];p.presupuesto=15000;const extra=ejecutar(p);verificar(p,extra.datos);assert.equal(extra.datos.alternativas[0].cambios,45);console.log('OK: 47 productos en la compra y 45 cambios, sin el tope interno anterior.');
const pequeno=fixture(12);pequeno.personas=3;pequeno.invitados=pequeno.invitados.slice(0,3);pequeno.items.find(i=>i.producto==='agua').cantidad=1;pequeno.criterio='costo';let minimo=Infinity;const counts=new Map();function enumerar(i){if(i===pequeno.invitados.length){let costo=1000;for(const [id,n] of counts){const f=pequeno.catalogo.find(f=>f.id===id);costo+=Math.ceil(n/f.porciones)*f.precio}minimo=Math.min(minimo,costo);return}for(const [id,g] of Object.entries(pequeno.invitados[i].gustos)){if(g==='rechaza')continue;counts.set(id,(counts.get(id)||0)+1);enumerar(i+1);counts.set(id,counts.get(id)-1)}}enumerar(0);const exacto=ejecutar(pequeno);verificar(pequeno,exacto.datos);assert.equal(exacto.datos.alternativas[0].costo,minimo);console.log('OK: costo con doce comidas coincide con enumeracion independiente: '+minimo);
fs.writeFileSync(path.join(os.tmpdir(),'whatif-variedad-resultados.json'),JSON.stringify(resultados,null,2));}
module.exports={fixture,ejecutar,verificar,producto};