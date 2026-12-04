// Contratos de lectura del resultado: una decisión visible y escenarios separados.
// Usa React/jsdom con datos sintéticos; no depende del catálogo ni modifica la API.
const assert=require('node:assert/strict'),path=require('node:path'),Module=require('node:module');
const {createRequire}=require('node:module'),{JSDOM}=require('jsdom');
const esbuild=createRequire(require.resolve('vite/package.json'))('esbuild');
async function main(){
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
 global.window=dom.window;global.document=dom.window.document;global.HTMLElement=dom.window.HTMLElement;
 Object.defineProperty(global,'navigator',{value:dom.window.navigator,configurable:true});global.IS_REACT_ACT_ENVIRONMENT=true;
 const bundle=esbuild.buildSync({stdin:{contents:"import React,{act,useState} from 'react';import{createRoot}from'react-dom/client';import R from './src/ResultadoSimple.jsx';function Harness(props){const[seleccion,onSeleccion]=useState({seccion:'actual',indice:0});return <R {...props} seleccion={seleccion} onSeleccion={onSeleccion}/>};globalThis.resultadosHarness={React,act,createRoot,Harness};",resolveDir:path.resolve(__dirname,'..'),loader:'jsx'},bundle:true,write:false,platform:'node',format:'cjs',loader:{'.css':'empty'}});
 const mod=new Module(path.join(__dirname,'resultados-claros-bundle.cjs'));mod.paths=module.paths;mod._compile(bundle.outputFiles[0].text,mod.id);
 const {React,act,createRoot,Harness}=global.resultadosHarness,root=createRoot(document.getElementById('root'));
 const producto=(id,nombre,cantidad,precio,categoria='comida')=>({producto:id,nombre,cantidad,precio,subtotal:precio*cantidad,unidad:categoria==='comida'?'kg':'botella',categoria,porciones:6});
 const pollo=producto('pollo','Pollo',3,6000),agua=producto('agua','Agua',2,2000,'bebida'),asado=producto('asado','Asado',3,12000);
 const comunes=producto('comunes','Otros productos acordados',1,19400,'extra');
 const originales=[asado,agua,comunes];
 const uno={costo:41400,cambios:2,preferenciasCumplidas:4,productos:[pollo,agua,comunes],explicaciones:['Asado: de 3 a 0 kg.','Pollo: de 0 a 3 kg.'],asignaciones:[{nombre:'Paul',comida:'Pollo',preferencia:'prefiere'}]};
 const dos={costo:27601,cambios:3,preferenciasCumplidas:2,productos:[producto('arroz','Arroz de prueba',2,2100),agua,comunes,producto('extra_uno','Extra de prueba',1,1,'extra')],explicaciones:['Se modificaron tres productos.'],asignaciones:[]};
 const extra={costo:62101,presupuestoNecesario:62101,cambios:1,cambiosAntes:2,preferenciasCumplidas:6,preferenciasAntes:4,tipoMejora:'preferencias',productos:[producto('especial','Plato de presupuesto ampliado',1,62101)],asignaciones:[],minimoPresupuesto:true};
 const parcial={costo:14000,cambios:3,personasCubiertas:2,personasSinCubrir:4,preferenciasCumplidas:1,productos:[producto('parcial','Comida del escenario parcial',1,14000)],asignaciones:[{nombre:'Paul',comida:'Pollo',preferencia:'prefiere'},{nombre:'Tiziano',comida:'Pollo',preferencia:'acepta'}],sinCubrir:['Juan','Ana','Luis','Eva']};
 const datos={alternativas:[uno,dos],problemas:[],criterio:'Satisfacer primeras preferencias y luego cambiar menos.',criterioSeleccion:'satisfaccion',minimoCambios:1,siguienteOpcion:extra,traza:{pasos:[]}};
 let llamada,preparado,tecnico=0,explicacion=0,analisis=0,clave=0;
 const props={datos,presupuesto:60000,personas:6,gustos:true,originales,sinAcuerdo:{titulo:'No hay acuerdo',detalle:['El presupuesto y las condiciones fijas no permiten una compra para todos.'],accion:'Revisá las condiciones.'},verPlan:(...args)=>{llamada=args},verBusqueda:()=>explicacion++,verAnalisis:()=>analisis++,verTecnico:()=>tecnico++,preparar:v=>{preparado=v}};
 const render=async overrides=>{llamada=undefined;preparado=undefined;await act(async()=>root.render(React.createElement(Harness,{...props,...overrides,key:++clave})))};
 const buttons=()=>[...document.querySelectorAll('button')];
 const button=t=>buttons().find(b=>b.textContent.trim()===t||b.getAttribute('aria-label')===t||b.textContent.includes(t));
 const click=async t=>{const b=button(t);assert.ok(b,'Falta botón '+t);assert.equal(b.disabled,false);await act(async()=>b.click())};
 const tab=t=>[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent===t);
 const keyboard=async(el,key)=>{assert.ok(el);await act(async()=>el.dispatchEvent(new window.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true})))};
 const panel=()=>document.querySelector('.qpsi-panel');
 const compra=()=>document.querySelector('.qpsi-compra-resumen');
 function unaCompra(){assert.equal(document.querySelectorAll('.qpsi-compra-resumen').length,1,'Debe verse una sola compra, correspondiente al escenario seleccionado')}
 await render();assert.match(document.querySelector('.vaquita-disponible').textContent,/60.000/);assert.match(document.querySelector('.resultado h2').textContent,/alcanza.*6/i);unaCompra();
 assert.match(compra().textContent,/Pollo/);assert.doesNotMatch(compra().textContent,/Arroz de prueba|Plato de presupuesto ampliado|Comida del escenario parcial/);
 assert.match(document.querySelector('.qpsi-cifras').textContent,/41.400/);assert.match(document.querySelector('.qpsi-cifras').textContent,/18.600/);assert.doesNotMatch(panel().textContent,/es la más barata|es el menor costo|mínimo.*producto/i,'La recomendación por preferencias no debe prometer mínimo costo ni mínimos cambios');
 await click('Ver compra y reparto');assert.equal(llamada[0],uno,'Conserva la identidad de la opción elegida');assert.equal(llamada[1],0);
 const radios=[...document.querySelectorAll('[role=radio]')];assert.equal(radios.length,2);assert.equal(radios[0].getAttribute('aria-checked'),'true');
 await act(async()=>radios[1].click());unaCompra();assert.match(compra().textContent,/Arroz de prueba/);assert.doesNotMatch(compra().textContent,/Pollo/);assert.match(document.querySelector('.qpsi-cifras').textContent,/32.399/);await click('Ver compra y reparto');assert.equal(llamada[0],dos);assert.equal(llamada[1],1);
 await keyboard(radios[1],'ArrowLeft');assert.equal(document.querySelector('[role=radio][aria-checked=true]'),radios[0]);
 await keyboard(tab('Con tu vaquita'),'ArrowRight');assert.equal(tab('Sumando más').getAttribute('aria-selected'),'true');assert.equal(document.activeElement,tab('Sumando más'));unaCompra();assert.match(compra().textContent,/Plato de presupuesto ampliado/);assert.doesNotMatch(compra().textContent,/Arroz de prueba/);
 assert.match(panel().textContent,/10.351/);assert.match(panel().textContent,/62.106/);assert.match(panel().textContent,/62.101/);assert.match(panel().textContent,/351/);assert.doesNotMatch(panel().textContent,/Sobran[^0-9-]*-2.101/,'No mezcla el presupuesto actual con la compra de ampliación');
 await click('Ver esta compra');assert.equal(llamada[0],extra);await click('Preparar esa vaquita');assert.equal(preparado,'62101','Preparar usa el presupuesto objetivo real; el contenedor redondea los aportes');
 await keyboard(tab('Sumando más'),'Home');assert.equal(tab('Con tu vaquita').getAttribute('aria-selected'),'true');unaCompra();assert.match(compra().textContent,/Pollo/);
 await click('Cómo llegamos a este resultado');assert.equal(explicacion,1);await click('Registro técnico');assert.equal(tecnico,1);await click('Ver diagnóstico');assert.equal(analisis,1);

 await render({gustos:false,datos:{...datos,alternativas:[{...uno,asignaciones:[],preferenciasCumplidas:0}],siguienteOpcion:null}});assert.match(panel().textContent,/6/);assert.doesNotMatch(panel().textContent,/comen lo que prefieren|primera opción|primeras opciones|a cada uno le gusta/i,'Sin perfiles no inventa preferencias');assert.equal(document.querySelectorAll('[role=radio]').length<=1,true);assert.equal(tab('Sumando más'),undefined);
 await render({datos:{...datos,alternativas:[{...uno,cambios:0,productos:originales,explicaciones:[]}],siguienteOpcion:null}});assert.match(panel().textContent,/sin cambios|conserva/i);

 // La imposibilidad actual no se confunde con una compra para todos que exige más dinero.
 await render({datos:{...datos,alternativas:[],siguienteOpcion:null,ampliacion:extra,coberturaParcial:parcial,coberturaEstado:'completa'}});assert.match(document.querySelector('.resultado h2').textContent,/no alcanza|no hay/i);assert.equal(document.querySelector('.qpsi-compra-resumen'),null,'La pestaña actual no muestra una compra de otro escenario como viable');assert.equal(tab('Con tu vaquita').getAttribute('aria-selected'),'true');
 await click('Si fueran menos');unaCompra();assert.match(panel().textContent,/2 de 6|2.*6/);assert.match(panel().textContent,/4.*sin cubrir|4.*fuera/);assert.match(panel().textContent,/60.000/,'Reducir asistentes conserva el presupuesto total explícitamente');assert.match(panel().textContent,/no decide|no modifica|ejemplo/i);assert.match(compra().textContent,/Comida del escenario parcial/);await click('Ver compra y reparto');assert.equal(llamada[0],parcial);
 await keyboard(tab('Si fueran menos'),'Home');assert.equal(tab('Con tu vaquita').getAttribute('aria-selected'),'true');await keyboard(tab('Con tu vaquita'),'End');assert.equal(tab('Si fueran menos').getAttribute('aria-selected'),'true');

 await render({datos:{...datos,alternativas:[],siguienteOpcion:null,ampliacion:null,coberturaEstado:'limite_tiempo',mejoraPresupuestoEstado:'limite_tiempo'}});assert.equal(tab('Si fueran menos'),undefined);assert.equal(tab('Sumando más'),undefined);assert.match(panel().textContent,/no se completó|no se pudo|tiempo|no terminó/i);assert.doesNotMatch(panel().textContent,/tampoco[^.]*una persona|no existe[^.]*mejora|no hay (?:una )?opción con menos asistentes/i,'Una búsqueda incompleta no demuestra imposibilidad');
 await render({datos:{...datos,alternativas:[],siguienteOpcion:null,ampliacion:null,coberturaEstado:'sin_cobertura'}});assert.match(panel().textContent,/una persona|nadie|menor|más pequeño/i);assert.equal(document.querySelector('.qpsi-compra-resumen'),null);
 await render({personas:3,presupuesto:15000,datos:{...datos,alternativas:[],siguienteOpcion:null,ampliacion:{...extra,costo:1000000,presupuestoNecesario:1000000}}});assert.equal(button('Preparar esa vaquita').disabled,true,'El reparto entero de $1m entre tres supera el límite');await click('Sumando más');assert.equal(button('Preparar esa vaquita').disabled,true);assert.match(panel().textContent,/1.000.002/);assert.match(panel().textContent,/máximo|límite/i);
 await render({datos:{...datos,alternativas:[{...uno,costo:60001}],siguienteOpcion:null}});assert.match(document.querySelector('.qpsi-conclusion h2').textContent,/supera la vaquita/);assert.match(document.querySelector('.qpsi-cifras').textContent,/Faltan/);assert.doesNotMatch(document.querySelector('.qpsi-cifras').textContent,/sobran/i,'Una compra fuera del presupuesto no debe mostrar saldo cero ficticio');
 const muchos=Array.from({length:20},(_,i)=>producto('producto_'+i,'Comida '+i,1,100));await render({datos:{...datos,alternativas:[{...uno,costo:2000,productos:muchos}],siguienteOpcion:null}});assert.match(compra().textContent,/y 18 más/);assert.equal(compra().querySelectorAll('dd').length,1);assert.doesNotMatch(compra().textContent,/Comida 19/,'El catálogo grande no expande todos sus productos en el resumen');
 await act(async()=>root.unmount());dom.window.close();console.log('OK: una compra visible, escenarios separados, selección por teclado, callbacks exactos, costos/saldos, redondeos, cobertura parcial y límites sin conclusiones inventadas.');
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
