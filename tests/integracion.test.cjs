// Recorrido completo con servidor y catálogo aislados. Requiere mvn package.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn,spawnSync}=require('node:child_process');
async function main(){
 const root=path.resolve(__dirname,'../..'),frontend=path.join(root,'frontend');
 const swipl=process.env.PROLOG_EXECUTABLE||(process.platform==='win32'?'C:/Program Files/swipl/bin/swipl.exe':'swipl');
 const javaPath=process.env.JAVA_EXECUTABLE||(process.env.JAVA_HOME?path.join(process.env.JAVA_HOME,'bin',process.platform==='win32'?'java.exe':'java'):process.platform==='win32'?'C:/Program Files/Java/jdk-21/bin/java.exe':'java');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'whatif-integracion-'));
 const catalogo=path.join(dir,'catalogo.json'),jar=path.join(dir,'runtime.jar');
 let java,stopped,logs='';
 try{
  const referencia=spawnSync(swipl,['-q','-s',path.join(root,'prolog/principal.pl'),'--','catalogo'],{encoding:'utf8',windowsHide:true,timeout:10000});
  assert.equal(referencia.status,0,referencia.stderr||String(referencia.error));JSON.parse(referencia.stdout);fs.writeFileSync(catalogo,referencia.stdout);
  fs.copyFileSync(path.join(root,'backend/target/whatif-0.1.0.jar'),jar);
  const listener=net.createServer();await new Promise((ok,no)=>{listener.once('error',no);listener.listen(0,'127.0.0.1',ok)});const port=listener.address().port;await new Promise(ok=>listener.close(ok));
  java=spawn(javaPath,['-jar',jar,'--server.address=127.0.0.1','--server.port='+port,'--logging.level.root=WARN'],{cwd:path.join(root,'backend'),windowsHide:true,env:{...process.env,CATALOGO_PATH:catalogo,PROLOG_SCRIPT:path.join(root,'prolog/principal.pl'),PROLOG_EXECUTABLE:swipl},stdio:['ignore','pipe','pipe']});
  let spawnError;java.on('error',e=>{spawnError=e});stopped=new Promise(ok=>java.once('close',ok));java.stdout.on('data',d=>{logs=(logs+d).slice(-12000)});java.stderr.on('data',d=>{logs=(logs+d).slice(-12000)});
  const base='http://127.0.0.1:'+port;let ready=false;
  for(let i=0;i<150;i++){if(spawnError)throw spawnError;if(java.exitCode!==null)throw Error(logs);try{ready=(await fetch(base+'/api/salud')).ok}catch{}if(ready)break;await new Promise(ok=>setTimeout(ok,100))}assert.ok(ready,'No inició backend de prueba: '+logs);
  const reporte=process.env.WHATIF_REPORT||path.join(os.tmpdir(),'whatif-20-'+Date.now()+'.json');
  const disponibles=['ui-regresiones.test.cjs','catalogo-cantidad.test.cjs','fronteras-ui.test.cjs','resultados-claros.test.cjs','aportes.test.cjs','detalle-acuerdo.test.cjs','negociacion.test.cjs','cerebro.test.cjs','ejemplos.test.cjs','diagnostico.test.cjs','veinte-personas.test.cjs','grupal.test.cjs'];
  const solicitadas=process.argv.slice(2);
  assert.ok(solicitadas.every(s=>disponibles.includes(s)),'Suite desconocida. Indicá un nombre de archivo de las suites integradas.');
  const suites=solicitadas.length?solicitadas:disponibles;
  for(const suite of suites){
   console.log('Prueba aislada: '+suite);
   await new Promise((ok,no)=>{const child=spawn(process.execPath,[path.join(__dirname,suite)],{cwd:frontend,windowsHide:true,env:{...process.env,WHATIF_URL:base,WHATIF_REPORT:reporte},stdio:'inherit'});const timer=setTimeout(()=>{child.kill();no(Error('La suite excedió 240 segundos: '+suite))},240000);child.once('error',e=>{clearTimeout(timer);no(e)});child.once('close',code=>{clearTimeout(timer);code===0?ok():no(Error(suite+' terminó con código '+code))})});
  }
  assert.equal(fs.readFileSync(catalogo,'utf8'),referencia.stdout,'Las pruebas alteraron el catálogo de referencia');
  console.log('OK: '+suites.length+' suites integradas; catálogo intacto. Informe 20 personas: '+reporte);
 }catch(e){
  if(logs.trim())console.error('Logs del backend aislado:\n'+logs);
  throw e;
 }finally{
  if(java){if(java.exitCode===null)java.kill();await stopped}
  const resolved=path.resolve(dir);assert.ok(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('whatif-integracion-'));
  fs.rmSync(resolved,{recursive:true,force:true});
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
