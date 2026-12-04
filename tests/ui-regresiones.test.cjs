// Regresiones de edición, accesibilidad y reproducción: no usa la API ni cambia datos.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {createRequire}=require('node:module'),{JSDOM}=require('jsdom');
const esbuild=createRequire(require.resolve('vite/package.json'))('esbuild');
async function main(){
 const dom=new JSDOM('<button id="entrada">Abrir</button><div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
 global.window=dom.window;global.document=dom.window.document;global.localStorage=dom.window.localStorage;global.HTMLElement=dom.window.HTMLElement;
 Object.defineProperty(global,'navigator',{value:dom.window.navigator,configurable:true});global.IS_REACT_ACT_ENVIRONMENT=true;
 window.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
 const src=path.resolve(__dirname,'../src');
 const app=fs.readFileSync(path.join(src,'main.jsx'),'utf8').replace("createRoot(document.getElementById('root')).render(<App/>);",'');
 const out=esbuild.buildSync({stdin:{contents:app+"\nimport {act} from 'react';import {mensajeErrorApi as errorApi} from './api.js';globalThis.h={React,act,createRoot,App,cargar,Modal,CatalogoEditor,Traza,CerebroProlog,ResultadoSimple,errorApi};",resolveDir:src,loader:'jsx'},bundle:true,write:false,platform:'node',format:'cjs',loader:{'.css':'empty'}});
 const mod=new Module(path.join(__dirname,'ui-bundle.cjs'));mod.paths=module.paths;mod._compile(out.outputFiles[0].text,mod.id);
 const {React,act,createRoot,App,cargar,Modal,CatalogoEditor,Traza,CerebroProlog,ResultadoSimple,errorApi}=global.h,h=React.createElement;
 const root=createRoot(document.getElementById('root'));
 const render=child=>act(async()=>root.render(child));
 const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(text)||b.getAttribute('aria-label')===text);
 const click=async text=>{const b=button(text);assert.ok(b,text);await act(async()=>b.click())};
 const input=async(n,v)=>{assert.ok(n);await act(async()=>{Object.getOwnPropertyDescriptor(n.tagName==='SELECT'?window.HTMLSelectElement.prototype:window.HTMLInputElement.prototype,'value').set.call(n,String(v));n.dispatchEvent(new window.Event(n.tagName==='SELECT'?'change':'input',{bubbles:true}))})};
 const submit=form=>act(async()=>form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
 const key=(key,shiftKey=false)=>act(async()=>document.dispatchEvent(new window.KeyboardEvent('keydown',{key,shiftKey,bubbles:true,cancelable:true})));
 let cerrados=0;
 document.getElementById('entrada').focus();
 const modal=busy=>h(Modal,{titulo:'Prueba',onCerrar:()=>cerrados++,busy},h('details',null,h('summary',{id:'resumen'},'Más información'),h('button',{id:'oculto'},'Botón oculto')),h('button',{tabIndex:-1,id:'no-tab'},'Fuera de tabulación'));
 await render(modal(false));await key('Tab');assert.equal(document.activeElement.getAttribute('aria-label'),'Cerrar ventana');
 await key('Tab',true);assert.match(document.activeElement.textContent,/Listo/);
 await render(modal(true));document.querySelector('.modal-panel').focus();await key('Tab');assert.equal(document.activeElement.id,'resumen','Debe enfocar summary y excluir controles ocultos o tabIndex negativo');
 await key('Escape');assert.equal(cerrados,0);await render(modal(false));await key('Escape');assert.equal(cerrados,1);
 await render(null);assert.equal(document.activeElement.id,'entrada','Debe restaurar foco al abrir original');assert.equal(document.body.style.overflow,'');
 const catalogo=[{id:'asado',nombre:'Asado',categoria:'comida',precio:12000,unidad:'kg',porciones:2,dieta:'con_carne',paso:0.25,sinGluten:true,alcohol:false},{id:'agua',nombre:'Agua',categoria:'bebida',precio:2000,unidad:'botella',porciones:4,dieta:'sin_clasificar',paso:1,sinGluten:true,alcohol:false}];

 // Recargar mientras se edita no debe borrar la juntada ni romper perfiles heredados.
 const guardado={nombre:'Mi juntada guardada',personas:0,gustos:true,items:[{producto:'asado',cantidad:0,fijo:true},{producto:'agua',cantidad:1,fijo:false}],invitados:[{nombre:'Paul',asado:'prefiere',dieta:'vegetariano'},null]};
 localStorage.setItem('whatif-borrador-v4',JSON.stringify(guardado));
 let recuperado=cargar();assert.equal(recuperado.nombre,guardado.nombre);assert.equal(recuperado.personas,0);assert.equal(recuperado.items.length,2);assert.equal(recuperado.items[0].cantidad,0);assert.equal(recuperado.invitados[0].gustos.asado,'prefiere');assert.equal(recuperado.invitados[1].nombre,'Invitado 2');
 localStorage.setItem('whatif-borrador-v4',JSON.stringify({...guardado,personas:'',invitados:null,items:[...guardado.items,{producto:'asado',cantidad:9,fijo:false},null]}));recuperado=cargar();assert.equal(recuperado.personas,'');assert.deepEqual(recuperado.invitados,[]);assert.equal(recuperado.items.length,2,'No duplica un producto ni conserva registros inválidos');
 localStorage.removeItem('whatif-borrador-v4');localStorage.setItem('whatif-borrador-v3',JSON.stringify({...guardado,personas:3,items:[{producto:'choripan',cantidad:2,fijo:false}]}));assert.equal(cargar().items[0].cantidad,1,'Conserva la migración de la unidad anterior de chorizos');localStorage.clear();
 let guardados=0;
 global.fetch=async()=>{guardados++;return new Response(JSON.stringify({message:'La unidad no es válida.'}),{status:400})};
 await render(h(CatalogoEditor,{catalogo,version:'v1',onGuardado:()=>{},onVolver:()=>{}}));
 const numeros=document.querySelectorAll('.edicion-producto input[type=number]');
 await input(numeros[0],'');assert.equal(numeros[0].value,'');await submit(document.querySelector('form'));assert.equal(guardados,0);assert.match(document.querySelector('[role=alert]').textContent,/Revisá/);
 await input(numeros[0],14000);await input(numeros[1],'');assert.equal(numeros[1].value,'');await submit(document.querySelector('form'));assert.equal(guardados,0);
 await input(numeros[1],2);await submit(document.querySelector('form'));assert.equal(guardados,1);assert.match(document.querySelector('[role=alert]').textContent,/La unidad no es válida/);
 await render(null);
 const trace={eventos:[{n:1,t:0,nivel:0,tipo:'consulta',pred:'factible/2',texto:'Consulta comprobada',resultado:'falla'}],total:1,omitidos:0,duracionMs:1};
 await render(h(Traza,{traza:trace}));assert.ok(button('Reproducir'));assert.equal(document.querySelectorAll('.traza-ev').length,0,'No reproduce automáticamente con movimiento reducido');
 await click('Paso siguiente');assert.match(document.querySelector('.traza-actual').textContent,/no tiene solución con las condiciones probadas/);assert.doesNotMatch(document.querySelector('.traza-actual').textContent,/hace backtracking/);
 await render(h(Traza,{traza:{...trace,total:3,omitidos:1,eventos:[{...trace.eventos[0],resultado:'error'},{...trace.eventos[0],n:2,tipo:'info',resultado:'info'}]}}));assert.equal(document.querySelectorAll('.traza-ev').length,0,'Reinicia al recibir otro registro');
 assert.match(document.querySelector('.traza-recorte').textContent,/1 restantes/,'Avisa el recorte antes de reproducir');
 assert.match(document.querySelector('.traza-resumen').textContent,/Consultas · fragmento conservado/,'Las respuestas anteriores no deben aparentar consultas globales');
 await click('Paso siguiente');assert.match(document.querySelector('.traza-actual').textContent,/se interrumpió/);
 await click('Ir al cierre');assert.match(document.querySelector('.traza-cierre').textContent,/no incluye un resumen final/);assert.match(document.querySelector('.traza-pila').textContent,/Fin del registro visible/);
 const contexto={personas:19,presupuesto:15000,presupuestoActivo:true,invitados:['Paul','Tiziano','Juan',...Array.from({length:16},(_,i)=>'Invitado '+(i+4))],criterio:'ninguno',condiciones:['presupuesto']};
 const inicio={n:1,t:0,nivel:0,tipo:'inicio',pred:'resolver_personal_fd_/7',texto:'Modelo del grupo probado',resultado:'info',contexto};
 const recortada={total:1754,omitidos:1154,duracionMs:4139.4,contadores:{cotas_fd:24},consultas:{exitos:10,fallas:33,errores:1},conclusion:{hayAcuerdo:false,alternativas:0,personas:20,presupuesto:15000,coberturaEstado:'limite_tiempo',personasCubiertas:null,mejoraPresupuestoEstado:'completa'},eventos:[inicio,...Array.from({length:598},(_,i)=>({...trace.eventos[0],n:i+2,t:i,tipo:'info',resultado:'info'})),{...inicio,n:600,t:1600,contexto:{...contexto,personas:18,invitados:['Paul','Juan']}}]};
 await render(h(Traza,{traza:recortada}));assert.match(document.querySelector('.traza-recorte').textContent,/primeros 600 de 1754/);assert.match(document.querySelector('.traza-recorte').textContent,/1154 restantes/);
 assert.match(document.querySelector('.traza-resumen').textContent,/Consultas · ejecución completa/);assert.match(document.querySelector('.traza-resumen').textContent,/✓ 10 · ✗ 33 · ! 1/,'Los contadores globales no se calculan a partir del fragmento');
 await click('Paso siguiente');assert.match(document.querySelector('.traza-actual').textContent,/19 personas/);assert.match(document.querySelector('.traza-grupo').textContent,/Paul, Tiziano, Juan/);assert.match(document.querySelector('.traza-actual').textContent,/Comprobar si existe algún plan válido/);
 await click('Ir al cierre');assert.equal(document.querySelectorAll('.traza-pila code').length,0,'No deja una pila aparentemente en ejecución al terminar el fragmento');assert.match(document.querySelector('.traza-cierre').textContent,/Reproducción terminada/);assert.match(document.querySelector('.traza-cierre').textContent,/límite de tiempo/);assert.match(document.querySelector('.traza-cierre').textContent,/No se pudo determinar cuántas personas/);assert.doesNotMatch(document.querySelector('.traza-cierre').textContent,/no encontró un grupo más pequeño/);
 assert.equal(document.querySelector('.traza-registro').open,false,'El registro técnico extenso queda plegado');assert.equal(document.querySelectorAll('.traza-ev').length,600);
 await render(h(Traza,{traza:{...trace,eventos:[{...inicio,contexto:{...contexto,presupuestoActivo:false}},{...trace.eventos[0],n:2}],total:2}}));await click('Paso siguiente');assert.match(document.querySelector('.traza-actual').textContent,/sin aplicar el límite de la vaquita/);
 await render(h(Traza,{traza:{...trace,conclusion:{hayAcuerdo:true,alternativas:1,personas:3,coberturaEstado:'no_necesaria',mejoraPresupuestoEstado:'completa'}}}));await click('Ir al cierre');assert.match(document.querySelector('.traza-cierre').textContent,/1 opción para las 3 personas/);assert.doesNotMatch(document.querySelector('.traza-cierre').textContent,/No se encontró un acuerdo/);
 await render(h(Traza,{traza:{...trace,eventos:[{...inicio,tipo:'fin',resultado:'falla',contexto:{...contexto,comprasExcluidas:2,maxCambios:3,minPrimerasOpciones:1}}]}}));await click('Paso siguiente');assert.match(document.querySelector('.traza-actual').textContent,/Esto no descarta los planes obtenidos/);assert.doesNotMatch(document.querySelector('.traza-actual').textContent,/Este grupo no tiene un plan/);assert.match(document.querySelector('.traza-contexto').textContent,/Compras anteriores excluidas en esta prueba: 2/);
 await render(h(CerebroProlog,{traza:{personas:2,presupuesto:1,invitados:[],criterio:'satisfaccion',pasos:[{tipo:'conclusion',estado:'sin_acuerdo',diagnostico:{mensaje:'Sin acuerdo',condiciones:[]}}]},verPlan:()=>{}}));assert.match(document.querySelector('.cerebro-relato').textContent,/no hay una opción para todos/);assert.doesNotMatch(document.querySelector('.cerebro-relato').textContent,/Probando un límite/);

 const parcial={costo:10,cambios:1,productos:[],asignaciones:[],personasCubiertas:2,personasSinCubrir:1,sinCubrir:[]};
 await render(h(CerebroProlog,{traza:{personas:3,presupuesto:10,invitados:[],criterio:'satisfaccion',pasos:[{tipo:'cobertura',plan:parcial}]},verPlan:()=>{}}));assert.match(document.querySelector('.cerebro-contexto').textContent,/2 de 3 personas/,'La escena debe representar la cobertura del paso, no el grupo original');
 await render(h(CerebroProlog,{traza:{personas:3,presupuesto:10,invitados:[],criterio:'satisfaccion',pasos:[{tipo:'cobertura',plan:{...parcial,asignaciones:[{nombre:'Juan',comida:'Pollo',preferencia:'prefiere'},{nombre:'Paul',comida:'Asado',preferencia:'acepta'}],sinCubrir:['Juan']}}]},verPlan:()=>{}}));await click('Personas');assert.equal(document.querySelectorAll('.cerebro-invitado.fuera').length,1,'Los homónimos no deben convertir al Juan cubierto en excluido');assert.equal(document.querySelectorAll('.cerebro-invitado.preferida').length,1);
 const resultadoSinAcuerdo={alternativas:[],problemas:[],criterio:'Costo',minimoCambios:null,ampliacion:{presupuestoNecesario:1000001,costo:1000001,productos:[]}};
 await render(h(ResultadoSimple,{datos:resultadoSinAcuerdo,presupuesto:10,personas:2,sinAcuerdo:{titulo:'No hay acuerdo',detalle:[],accion:'Revisar'},verPlan:()=>{},verAnalisis:()=>{},preparar:()=>{throw new Error('No debe permitir esa vaquita')}}));assert.equal(button('Preparar esa vaquita').disabled,true);assert.match(document.querySelector('.opcion-extra').textContent,/supera el máximo/);
 await render(null);
 localStorage.setItem('whatif-borrador-v4',JSON.stringify({nombre:'Prueba',personas:2,sinGluten:false,permitirQuitar:true,gustos:false,invitados:[],items:[{producto:'asado',cantidad:1,fijo:false},{producto:'agua',cantidad:1,fijo:false}]}));
 let consultas=0;const pedidosEnviados=[];
 global.fetch=async(url,options)=>{if(options?.method==='POST'){consultas++;pedidosEnviados.push(JSON.parse(options.body));return new Response(JSON.stringify({message:'El catálogo cambió; cargá nuevamente la juntada.'}),{status:409})}return new Response(JSON.stringify(catalogo),{status:200,headers:{'X-Catalogo-Version':'v1'}})};
 await render(h(App));
 const borradorAntesDeNavegar=JSON.parse(localStorage.getItem('whatif-borrador-v4'));
 await click('Mi juntada');assert.ok(document.querySelector('[role=dialog] .config'),'Mi juntada debe abrir sus datos aunque ya estemos en la pantalla inicial');assert.equal(document.querySelectorAll('[role=dialog]').length,1);assert.equal(document.querySelector('.config input[type=number]').value,'2');assert.equal(document.getElementById('root').hasAttribute('inert'),true);await click('Listo');assert.equal(document.querySelector('[role=dialog]'),null);assert.deepEqual(JSON.parse(localStorage.getItem('whatif-borrador-v4')),borradorAntesDeNavegar,'Navegar no borra la juntada');
 await click('3 · Lista');const cantidad=document.querySelector('.cantidad input');await input(cantidad,'');assert.equal(cantidad.value,'');
 await click('Listo');await submit(document.querySelector('#root form'));assert.ok(document.querySelector('[role=dialog] .catalogo'));assert.match(document.querySelector('.modal-error').textContent,/cantidades/);assert.equal(document.querySelector('.modal-error').closest('[aria-hidden=true]'),null,'La alerta debe poder ser anunciada');
 for(const aproximada of [1e-8,0.2500001,0.24999999]){await input(document.querySelector('.cantidad input'),aproximada);await click('Listo');await submit(document.querySelector('#root form'));assert.ok(document.querySelector('[role=dialog] .catalogo'),'Debe rechazar una cantidad que no es múltiplo exacto: '+aproximada);assert.match(document.querySelector('.modal-error').textContent,/incrementos permitidos/);assert.equal(document.querySelector('.laboratorio'),null);assert.equal(consultas,0,'No envía cantidades aproximadas al motor');}
 await input(document.querySelector('.cantidad input'),1);await click('Listo');await submit(document.querySelector('#root form'));assert.ok(document.querySelector('.laboratorio'));
 await input(document.querySelector('.pregunta-presupuesto input'),21000);const originalAntesDeNavegar=document.querySelector('.plan-cargado').textContent;
 await click('Mi juntada');assert.ok(document.querySelector('[role=dialog] .config'),'Mi juntada debe abrir los datos también con un plan cargado');assert.equal(document.querySelector('.laboratorio'),null);assert.equal(document.querySelector('.config input[type=text]').value,'Prueba');await input(document.querySelector('.config input[type=text]'),'Nombre editado');await click('Listo');assert.ok(document.querySelector('.paneles-carga'));assert.equal(JSON.parse(localStorage.getItem('whatif-borrador-v4')).nombre,'Nombre editado');await click('Volver a la juntada cargada');assert.equal(document.querySelector('.plan-cargado').textContent,originalAntesDeNavegar,'Abrir o editar el borrador no reemplaza el acuerdo cargado');assert.equal(document.querySelector('.pregunta-presupuesto input').value,'21000');assert.equal(consultas,0,'Navegar no ejecuta consultas');

 await input(document.querySelector('.pregunta-presupuesto input'),25000);await click('Condiciones');await input(document.querySelector('input[placeholder="Sin límite"]'),1.5);await click('Listo');await submit(document.querySelector('.laboratorio form'));assert.equal(consultas,0);assert.match(document.querySelector('.modal-error').textContent,/entero desde 0/);
 await input(document.querySelector('input[placeholder="Sin límite"]'),0);await click('Listo');await submit(document.querySelector('.laboratorio form'));assert.equal(consultas,1);assert.equal(pedidosEnviados[0].presupuesto,50000,'La API recibe el total de los dos aportes');assert.match(document.querySelector('#root [role=alert]').textContent,/El catálogo cambió/);
 global.fetch=async()=>new Response(JSON.stringify({message:'El motor está resolviendo otra consulta. Esperá a que termine y volvé a intentar.'}),{status:429});await submit(document.querySelector('.laboratorio form'));assert.match(document.querySelector('#root [role=alert]').textContent,/resolviendo otra consulta/);assert.equal(document.querySelector('[role=dialog]'),null);assert.equal(document.querySelector('.laboratorio fieldset').disabled,false,'Tras un rechazo por concurrencia permite volver a consultar');
 assert.equal(await errorApi(new Response('no json',{status:400}),'Fallback'),'Fallback');assert.equal(await errorApi(new Response(JSON.stringify({message:'stack interno'}),{status:500}),'Fallback'),'Fallback');

 await render(null);
 const caro=catalogo.map(p=>({...p,precio:p.id==='asado'?1000000:2000}));
 const cargarPresupuesto=async(productos,cantidad)=>{
  await render(null);localStorage.setItem('whatif-borrador-v4',JSON.stringify({nombre:'Presupuesto de prueba',personas:1,sinGluten:false,permitirQuitar:true,gustos:false,invitados:[],items:[{producto:'asado',cantidad,fijo:false},{producto:'agua',cantidad:1,fijo:false}]}));
  global.fetch=async()=>new Response(JSON.stringify(productos),{status:200,headers:{'X-Catalogo-Version':'v1'}});await render(h(App));await submit(document.querySelector('#root form'));assert.ok(document.querySelector('.laboratorio'));
 };
 await cargarPresupuesto(caro,2);assert.equal(document.querySelectorAll('.atajos button').length,1,'Se agrupan los atajos que superan el máximo');assert.doesNotMatch(document.querySelector('.atajos').textContent,/el plan completo|50%|75%/);await click('máximo por consulta');assert.equal(document.querySelector('.pregunta-presupuesto input').value,'1000000');
 await click('Ejemplos listos para probar');const ejemploFijo=[...document.querySelectorAll('.ejemplos-rapidos article')].find(a=>a.textContent.includes('El asado no se toca'));assert.ok(ejemploFijo);assert.equal(ejemploFijo.querySelectorAll('button').length,1);assert.match(ejemploFijo.textContent,/Máxima admitida/);assert.doesNotMatch(ejemploFijo.textContent,/Holgada/,'No promete holgura al truncar el presupuesto');await click('Listo');
 await cargarPresupuesto(catalogo.map(p=>({...p,precio:1,porciones:4})),0.25);await click('el plan completo');assert.equal(document.querySelector('.pregunta-presupuesto input').value,'2','El presupuesto entero debe cubrir el total original de $1,25');assert.doesNotMatch(document.querySelector('.balance').textContent,/Faltan/);
 await act(async()=>root.unmount());dom.window.close();console.log('OK: edición/restauración, presupuestos enteros y máximo, cobertura/homónimos, rechazo 429, validación, foco, alertas, movimiento reducido y traza exacta.');
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
