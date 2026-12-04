// Aportes iguales: React con respuestas simuladas; no usa ni modifica el catálogo real.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {createRequire}=require('node:module'),{JSDOM}=require('jsdom');
const esbuild=createRequire(require.resolve('vite/package.json'))('esbuild');
async function main(){
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
 global.window=dom.window;global.document=dom.window.document;global.localStorage=dom.window.localStorage;global.HTMLElement=dom.window.HTMLElement;
 Object.defineProperty(global,'navigator',{value:dom.window.navigator,configurable:true});global.IS_REACT_ACT_ENVIRONMENT=true;
 window.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
 const src=path.resolve(__dirname,'../src');
 const app=fs.readFileSync(path.join(src,'main.jsx'),'utf8').replace("createRoot(document.getElementById('root')).render(<App/>);",'');
 const out=esbuild.buildSync({stdin:{contents:app+"\nimport {act} from 'react';import {repartirVaquita as repartir,MAX_VAQUITA as maximo} from './vaquita.js';globalThis.aportesHarness={React,act,createRoot,App,repartir,maximo,prepararEjemplo,ejemplosRapidos,vaquitaEjemplo};",resolveDir:src,loader:'jsx'},bundle:true,write:false,platform:'node',format:'cjs',loader:{'.css':'empty'}});
 const mod=new Module(path.join(__dirname,'aportes-bundle.cjs'));mod.paths=module.paths;mod._compile(out.outputFiles[0].text,mod.id);
 const {React,act,createRoot,App,repartir,maximo,prepararEjemplo,ejemplosRapidos,vaquitaEjemplo}=global.aportesHarness,root=createRoot(document.getElementById('root'));
 const comida=(id,nombre,precio,dieta='con_carne')=>({id,nombre,categoria:'comida',precio,unidad:'kg',porciones:2,dieta,paso:.25,sinGluten:true,alcohol:false});
 const catalogo=[comida('asado','Asado',12000),comida('pollo','Pollo',6000),comida('choripan','Chorizos',8000),comida('provoleta','Provoleta',7000,'vegetariano'),comida('hamburguesa_vegetal','Hamburguesas vegetales',5000,'vegano'),{id:'agua',nombre:'Agua',categoria:'bebida',precio:2000,unidad:'botella',porciones:4,dieta:'sin_clasificar',paso:1,sinGluten:true,alcohol:false}];
 const compra={costo:10000,cambios:1,productos:[],asignaciones:[],preferenciasCumplidas:0};
 let pedidos=[],modo='normal',objetivo=19000;
 global.fetch=async(url,options={})=>{
  if(String(url)==='/api/catalogo'){assert.notEqual(options.method,'PUT','Esta prueba no cambia el catálogo');return new Response(JSON.stringify(catalogo),{status:200,headers:{'X-Catalogo-Version':'v1'}})}
  assert.equal(String(url),'/api/pedidos/evaluar');assert.equal(options.method,'POST');const pedido=JSON.parse(options.body);pedidos.push(pedido);
  assert.ok(Number.isInteger(pedido.presupuesto)&&pedido.presupuesto>=1&&pedido.presupuesto<=1000000,'La API debe recibir un total entero admitido');
  const datos={alternativas:modo==='normal'?[{...compra,costo:Math.min(10000,pedido.presupuesto)}]:[],problemas:[],criterio:'Criterio de prueba',minimoCambios:null,pareto:[],reparaciones:[]};
  if(modo==='ampliacion')datos.ampliacion={...compra,costo:objetivo,presupuestoNecesario:objetivo,minimoPresupuesto:true};
  return new Response(JSON.stringify(datos),{status:200,headers:{'Content-Type':'application/json'}});
 };
 const render=child=>act(async()=>root.render(child));
 const button=(text,scope=document)=>[...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===text||b.getAttribute('aria-label')===text||b.textContent.trim().includes(text));
 async function click(text){const b=button(text);assert.ok(b,'Falta botón: '+text);assert.equal(b.disabled,false,'Botón deshabilitado: '+text);await act(async()=>b.click())}
 async function input(n,value){assert.ok(n);await act(async()=>{Object.getOwnPropertyDescriptor(n.tagName==='SELECT'?window.HTMLSelectElement.prototype:window.HTMLInputElement.prototype,'value').set.call(n,String(value));n.dispatchEvent(new window.Event(n.tagName==='SELECT'?'change':'input',{bubbles:true}))})}
 const submit=form=>act(async()=>{assert.ok(form);form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}))});
 const campo=()=>document.querySelector('.pregunta-presupuesto input');
 const consultar=()=>submit(document.querySelector('.laboratorio form'));
 const cerrar=()=>act(async()=>document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));
 async function preparar(personas){await render(null);pedidos=[];modo='normal';objetivo=19000;localStorage.clear();localStorage.setItem('whatif-borrador-v4',JSON.stringify({nombre:'Prueba de aportes',personas,sinGluten:false,permitirQuitar:true,gustos:false,invitados:[],items:[{producto:'asado',cantidad:1,fijo:false},{producto:'agua',cantidad:1,fijo:false}]}));await render(React.createElement(App));await submit(document.querySelector('#root form'));assert.ok(campo());assert.equal(campo().value,'')}
 function totalEnviado(total,personas){assert.equal(pedidos.at(-1).presupuesto,total);assert.equal(pedidos.at(-1).personas,personas);assert.match(document.querySelector('.vaquita-disponible strong').textContent,new RegExp(total.toLocaleString('es-AR').replaceAll('.','\\.')))}

 assert.equal(maximo,1000000);assert.deepEqual(repartir(19000,6),{aporte:3167,total:19002,superaLimite:false});assert.deepEqual(repartir(1000000,3),{aporte:333334,total:1000002,superaLimite:true});
 await preparar(6);assert.match(campo().closest('label').textContent,/cada uno|persona/i);assert.equal(campo().min,'1');assert.equal(campo().step,'1');assert.equal(campo().max,'166666');
 await input(campo(),12500);assert.match(document.querySelector('.balance').textContent,/75\.000/);await consultar();totalEnviado(75000,6);await cerrar();
 await input(campo(),10000);assert.equal(button('Volver a ver el resultado'),undefined,'Editar el aporte invalida el resultado anterior');await consultar();totalEnviado(60000,6);await cerrar();
 await click('Ver escenarios anteriores');const filas=[...document.querySelectorAll('.historial tbody tr')];assert.equal(filas.length,2);const anterior=filas.find(f=>f.textContent.includes('75.000'));assert.ok(anterior);const antesRecordar=pedidos.length;await act(async()=>anterior.querySelector('button').click());
 assert.equal(pedidos.length,antesRecordar,'Restaurar un escenario no consulta nuevamente');assert.equal(campo().value,'12500','Restaura el aporte por persona, no el total');assert.match(document.querySelector('.vaquita-disponible strong').textContent,/75\.000/);await cerrar();await consultar();totalEnviado(75000,6);await cerrar();

 // Editar personas en el borrador no cambia silenciosamente la juntada cargada.
 await click('Mi juntada');await input(document.querySelector('.config input[type=number]'),3);await cerrar();await click('Volver a la juntada cargada');assert.equal(campo().value,'12500');await consultar();totalEnviado(75000,6);await cerrar();
 await click('Mi juntada');await cerrar();await submit(document.querySelector('#root form'));assert.equal(campo().value,'','Cargar las tres personas reinicia el aporte');assert.equal(campo().max,'333333');assert.equal(button('Ver escenarios anteriores'),undefined);await input(campo(),5000);await consultar();totalEnviado(15000,3);await cerrar();
 await click('Mi juntada');await input(document.querySelector('.config input[type=number]'),6);await cerrar();await submit(document.querySelector('#root form'));assert.equal(campo().value,'');assert.equal(campo().max,'166666');

 // El slider y los atajos también expresan aportes; un total objetivo se redondea hacia arriba.
 await click('el plan completo');assert.equal(campo().value,'2334','El plan de $14000 se cubre con seis aportes enteros');
 await input(document.querySelector('.rango input'),2500);assert.equal(campo().value,'2500');await consultar();totalEnviado(15000,6);await cerrar();
 await preparar(20);assert.equal(campo().max,'50000');await input(campo(),5000);await consultar();totalEnviado(100000,20);await cerrar();
 const validos=pedidos.length;
 for(const invalido of ['',0,-1,.5,50001,1000000000]){await input(campo(),invalido);assert.equal(campo().checkValidity(),false,'Entrada inválida: '+invalido);await consultar();assert.equal(pedidos.length,validos,'No envía el aporte inválido '+invalido);assert.equal(document.querySelector('[role=dialog]'),null);assert.ok(document.querySelector('#root [role=alert]'))}
 assert.equal(campo().value,'1000000000');await input(campo(),'');assert.equal(campo().value,'','Se puede borrar el campo completo');await input(campo(),50000);await consultar();totalEnviado(1000000,20);await cerrar();

 // Preparar la ampliación no afirma que un reparto truncado alcanza.
 await preparar(6);modo='ampliacion';await input(campo(),1000);await consultar();await click('Preparar esa vaquita');assert.equal(document.querySelector('[role=dialog]'),null);assert.equal(campo().value,'3167');assert.match(document.querySelector('.balance').textContent,/19\.002/);await consultar();totalEnviado(19002,6);await cerrar();
 await input(campo(),1000);await consultar();await click('Ver diagnóstico');await click('Negociación');const prepararDesdeAnalisis=button('Preparar',document.querySelector('.presupuesto-minimo'));assert.ok(prepararDesdeAnalisis);assert.equal(prepararDesdeAnalisis.disabled,false);await act(async()=>prepararDesdeAnalisis.click());assert.equal(campo().value,'3167');await consultar();totalEnviado(19002,6);await cerrar();
 await preparar(3);modo='ampliacion';objetivo=1000000;await input(campo(),5000);await consultar();assert.equal(button('Preparar esa vaquita').disabled,true,'Tres aportes de $333334 excederían el máximo aunque el objetivo sea $1m');const antesTope=pedidos.length;await act(async()=>button('Preparar esa vaquita').click());assert.equal(pedidos.length,antesTope);assert.ok(document.querySelector('.resultado'));await click('Ver diagnóstico');await click('Negociación');assert.equal(button('Preparar',document.querySelector('.presupuesto-minimo')).disabled,true);await cerrar();

 // Los ejemplos precargados usan el mismo reparto y envían el total mostrado.
 await preparar(6);await click('Ejemplos listos para probar');const baseEjemplo=prepararEjemplo(ejemplosRapidos[0],catalogo),repartoEjemplo=repartir(vaquitaEjemplo(baseEjemplo.total,.7),3);await click('Tres amigos, distintos gustos: vaquita media');assert.equal(campo().value,String(repartoEjemplo.aporte));await consultar();totalEnviado(repartoEjemplo.total,3);
 await act(async()=>root.unmount());dom.window.close();console.log('OK: aportes por persona, totales exactos, historial, cambio de grupo, vaciado y límites, atajos, slider, ejemplos y ampliaciones con redondeo explícito.');
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
