// Servidor y catalogo temporales: nunca escribe los productos del usuario.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net');
const {spawn}=require('node:child_process');const {fixture,verificar}=require('./variedad.test.cjs');
(async()=>{
 const root=path.resolve(__dirname,'../..'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'whatif-api-variedad-')),file=path.join(dir,'catalogo.json');
 const p=fixture(12);fs.writeFileSync(file,JSON.stringify(p.catalogo.slice(0,2).concat(p.catalogo.find(c=>c.id==='agua'))));
 const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));const base='http://127.0.0.1:'+port;
 const java=spawn('C:/Program Files/Java/jdk-21/bin/java.exe',['-jar',path.join(root,'backend/target/whatif-0.1.0.jar'),'--server.port='+port,'--logging.level.root=WARN'],{cwd:path.join(root,'backend'),windowsHide:true,env:{...process.env,CATALOGO_PATH:file,PROLOG_EXECUTABLE:'C:/Program Files/swipl/bin/swipl.exe',PROLOG_SCRIPT:path.join(root,'prolog/principal.pl')},stdio:['ignore','pipe','pipe']});let logs='';java.stdout.on('data',d=>logs+=d);java.stderr.on('data',d=>logs+=d);
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/salud')).ok}catch{}if(ready)break;await new Promise(r=>setTimeout(r,150))}assert.ok(ready,logs);
  let r=await fetch(base+'/api/catalogo');const version=r.headers.get('X-Catalogo-Version');
  r=await fetch(base+'/api/catalogo',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({productos:p.catalogo,version})});assert.equal(r.status,200,'Debe guardar 51 productos y 12 comidas');assert.equal((await r.json()).length,51);
  const body={...p,versionCatalogo:r.headers.get('X-Catalogo-Version'),maxCambios:55};delete body.catalogo;
  r=await fetch(base+'/api/pedidos/evaluar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,200);verificar(p,await r.json());
  r=await fetch(base+'/api/pedidos/evaluar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,personas:21})});assert.equal(r.status,400,'21 personas debe seguir rechazado');
  r=await fetch(base+'/api/catalogo',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({productos:p.catalogo,version})});assert.equal(r.status,409,'Conservar control de version');
  console.log('OK API aislada: 51 productos, 12 comidas, 14 items, maxCambios 55, 20 admitidos y 21 rechazados.');
 }finally{java.kill();await new Promise(r=>java.once('exit',r));}
})().catch(e=>{console.error(e);process.exitCode=1});