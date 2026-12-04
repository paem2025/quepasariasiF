const baseUrl=process.env.WHATIF_URL||'http://127.0.0.1:8080';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const {ejemplosRapidos,prepararEjemplo,vaquitaEjemplo}=await import(pathToFileURL(path.resolve(__dirname,'../src/ejemplos.js')).href);
 assert.ok(vaquitaEjemplo(1.25,1.15)>=1.25,'La vaquita holgada no debe quedar por debajo del costo por redondeo');
 const response=await fetch(baseUrl+'/api/catalogo');assert.equal(response.status,200);
 const catalogo=await response.json(),version=response.headers.get('X-Catalogo-Version'),original=JSON.stringify(catalogo);
 for(const e of ejemplosRapidos){
  const base=prepararEjemplo(e,catalogo);assert.equal(base.invitados.length,e.personas);
  assert.ok(base.items.every(i=>i.cantidad>0&&i.cantidad<=30));
  for(const factor of [.35,.7,1.15])assert.ok(vaquitaEjemplo(base.total,factor)>0);
  const pedido={...base,versionCatalogo:version,presupuesto:vaquitaEjemplo(base.total,1.15),criterio:'satisfaccion',maxCambios:null};
  const r=await fetch(baseUrl+'/api/pedidos/evaluar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pedido)});
  assert.equal(r.status,200,e.id);const data=await r.json();assert.ok(data.alternativas.length,e.id+' debe poder resolverse con vaquita holgada');
  assert.ok(data.alternativas[0].costo<=pedido.presupuesto);assert.equal(data.alternativas[0].asignaciones.length,e.personas);assert.ok(data.traza);
  if(e.fijo){const r2=await fetch(baseUrl+'/api/pedidos/evaluar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...pedido,presupuesto:vaquitaEjemplo(base.total,.35)})});assert.equal(r2.status,200);assert.equal((await r2.json()).alternativas.length,0)}
  console.log('OK ejemplo '+e.id+' con API real');
 }
 assert.equal(JSON.stringify(catalogo),original,'No se modifica el catálogo');
 assert.throws(()=>prepararEjemplo(ejemplosRapidos[0],catalogo.filter(p=>p.id!=='asado')),/necesita productos/);
 const copia=prepararEjemplo(ejemplosRapidos[0],catalogo);copia.invitados[0].nombre='Editado';assert.equal(prepararEjemplo(ejemplosRapidos[0],catalogo).invitados[0].nombre,'Paul');
 console.log('OK: ejemplos independientes, catálogo intacto y productos faltantes.');
})().catch(e=>{console.error(e);process.exitCode=1});