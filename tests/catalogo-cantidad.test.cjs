// Edición conjunta de catálogo y compra: React con API simulada, sin datos reales.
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
 const out=esbuild.buildSync({stdin:{contents:app+"\nimport {act} from 'react';globalThis.cantidadHarness={React,act,createRoot,App};",resolveDir:src,loader:'jsx'},bundle:true,write:false,platform:'node',format:'cjs',loader:{'.css':'empty'}});
 const mod=new Module(path.join(__dirname,'cantidad-bundle.cjs'));mod.paths=module.paths;mod._compile(out.outputFiles[0].text,mod.id);
 const {React,act,createRoot,App}=global.cantidadHarness,root=createRoot(document.getElementById('root'));
 const catalogoBase=[
  {id:'asado',nombre:'Asado',categoria:'comida',precio:7700,unidad:'kg',porciones:2,dieta:'con_carne',paso:.25,sinGluten:true,alcohol:false},
  {id:'mollejas',nombre:'Mollejas',categoria:'comida',precio:7700,unidad:'kg',porciones:2,dieta:'con_carne',paso:.25,sinGluten:true,alcohol:false},
  {id:'agua',nombre:'Agua',categoria:'bebida',precio:2000,unidad:'botella',porciones:4,dieta:'sin_clasificar',paso:1,sinGluten:true,alcohol:false}
 ];
 const inicial={nombre:'La juntada de prueba',personas:2,sinGluten:false,permitirQuitar:true,gustos:false,invitados:[],items:[{producto:'asado',cantidad:1,fijo:true},{producto:'agua',cantidad:1,fijo:false}]};
 let catalogo,version,fallo=null,peticiones=[],liberarPeticion=null;
 global.fetch=async(url,options={})=>{
  assert.equal(String(url),'/api/catalogo','No se consultan servidores ni se ejecuta Prolog');
  if(options.method==='PUT'){
   const payload=JSON.parse(options.body);peticiones.push(payload);assert.equal(payload.version,version);
   assert.ok(payload.productos.every(p=>!Object.hasOwn(p,'cantidad')),'El catálogo compartido no guarda cantidades de esta juntada');
   if(fallo==='red')throw new TypeError('Fallo de conexión de prueba');
   if(fallo==='malformado')return new Response(JSON.stringify({productos:null}),{status:200});
   if(fallo==='espera')await new Promise(resolve=>{liberarPeticion=resolve});
   else if(fallo)return new Response(JSON.stringify({message:'Rechazo de prueba '+fallo}),{status:fallo});
   catalogo=structuredClone(payload.productos);version='v'+(peticiones.length+1);
  }
  return new Response(JSON.stringify(catalogo),{status:200,headers:{'Content-Type':'application/json','X-Catalogo-Version':version}});
 };
 const render=child=>act(async()=>root.render(child));
 const button=(text,scope=document)=>[...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===text||b.getAttribute('aria-label')===text||b.textContent.trim().startsWith(text));
 async function click(text){const b=button(text);assert.ok(b,'Falta botón: '+text);assert.equal(b.disabled,false);await act(async()=>b.click())}
 async function input(n,value){assert.ok(n,'Falta entrada');await act(async()=>{Object.getOwnPropertyDescriptor(n.tagName==='SELECT'?window.HTMLSelectElement.prototype:window.HTMLInputElement.prototype,'value').set.call(n,String(value));n.dispatchEvent(new window.Event(n.tagName==='SELECT'?'change':'input',{bubbles:true}))})}
 async function submit(form,submitter){assert.ok(form,'Falta formulario');await act(async()=>form.dispatchEvent(new window.SubmitEvent('submit',{bubbles:true,cancelable:true,submitter:submitter||null})))}
 const dialog=()=>document.querySelector('[role=dialog]');
 const titulo=()=>dialog()?.querySelector('.modal-header h2')?.textContent;
 const borrador=()=>JSON.parse(localStorage.getItem('whatif-borrador-v4'));
 const campo=texto=>[...dialog().querySelectorAll('label')].find(l=>l.textContent.trim().startsWith(texto))?.querySelector('input,select');
 const cantidad=()=>campo('Cantidad a comprar');
 const elegir=id=>input(document.querySelector('.catalogo-selector select'),id);
 async function preparar(plan=inicial){await render(null);catalogo=structuredClone(catalogoBase);version='v1';fallo=null;peticiones=[];liberarPeticion=null;localStorage.clear();localStorage.setItem('whatif-borrador-v4',JSON.stringify(plan));await render(React.createElement(App))}
 async function guardar(){
  const b=button('Guardar productos y compra');assert.ok(b,'Falta acción de guardado conjunta');assert.equal(b.closest('.modal-footer')!==null,true);assert.equal(b.disabled,false);
  await submit(document.getElementById(b.getAttribute('form')),b);
 }
 const cerrar=async()=>{await act(async()=>document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));assert.equal(dialog(),null)};
 function linea(id,cantidad,fijo=false){assert.equal(borrador().items.filter(i=>i.producto===id).length,1,'Una línea por producto '+id);assert.deepEqual(borrador().items.find(i=>i.producto===id),{producto:id,cantidad,fijo})}
 const estadoProducto=()=>dialog().querySelector('.producto-estado')?.textContent;
 const estadoCompra=()=>dialog().querySelector('.producto-compra-estado')?.textContent;
 const pendientes=()=>dialog().querySelector('.catalogo-pendientes')?.textContent;
 const confirmacion=()=>dialog()?.querySelector('.catalogo-confirmacion');
 function salidaPendiente(){assert.ok(dialog().querySelector('.catalogo-salida[role=alert]'),'Debe pedir confirmar el descarte de los cambios');assert.equal(peticiones.length,0,'Salir no debe guardar implícitamente')}

 // Abrir, seleccionar, editar y revertir no altera un acuerdo previamente cargado.
 await preparar();await submit(document.querySelector('#root form'));const planPrevio=document.querySelector('.plan-cargado').textContent;
 await click('Productos y precios');assert.match(estadoProducto(),/Guardado en catálogo/);assert.match(estadoCompra(),/En tu compra:.*1.*kg/);assert.match(pendientes(),/Sin cambios pendientes/);assert.equal(button('Guardar productos y compra').disabled,true);
 await submit(dialog().querySelector('form'));assert.equal(peticiones.length,0,'La protección contra no-op también se aplica al submit programático');
 await input(campo('Precio por unidad'),8800);assert.match(estadoProducto(),/Cambios sin guardar/);assert.match(pendientes(),/1 producto/);await input(campo('Precio por unidad'),7700);assert.match(estadoProducto(),/Guardado en catálogo/);assert.equal(button('Guardar productos y compra').disabled,true);
 await input(campo('Nombre'),' Asado ');assert.match(pendientes(),/Sin cambios pendientes/,'Los espacios que se recortan al guardar no son cambios efectivos');
 await click('+ Nuevo producto');assert.match(estadoProducto(),/Nuevo.*sin guardar/);assert.equal(campo('Precio por unidad').value,'','El precio de una nueva comida requiere carga explícita');assert.equal(campo('¿Para cuántas personas alcanza').value,'','El rendimiento de una nueva comida requiere carga explícita');assert.match(estadoCompra(),/No incluido en la compra/);
 await click('Descartar producto nuevo');assert.match(pendientes(),/Sin cambios pendientes/,'Crear y quitar un producto sin guardar revierte los cambios');await cerrar();
 assert.equal(document.querySelector('.plan-cargado').textContent,planPrevio,'No-op y navegación conservan el acuerdo');assert.ok(document.querySelector('.laboratorio'));assert.equal(peticiones.length,0);assert.deepEqual(borrador().items,inicial.items);

 // Seleccionar el rendimiento y soltar fuera conserva la edición del catálogo.
 // jsdom verifica la secuencia de eventos; no reproduce selección ni distribución visual nativas.
 await preparar();await click('Productos y precios');
 const rendimiento=campo('¿Para cuántas personas alcanza'),panelCatalogo=dialog(),cuerpoCatalogo=panelCatalogo.querySelector('.modal-body'),fondoCatalogo=panelCatalogo.parentElement;
 assert.ok(rendimiento);rendimiento.focus();cuerpoCatalogo.scrollTop=180;
 await act(async()=>rendimiento.click());
 await input(rendimiento,'');assert.equal(campo('¿Para cuántas personas alcanza'),rendimiento,'Vaciar rendimiento no debe reemplazar su input');
 assert.equal(document.activeElement,rendimiento,'Vaciar rendimiento debe conservar el foco');assert.equal(cuerpoCatalogo.scrollTop,180);
 await input(rendimiento,3);assert.equal(campo('¿Para cuántas personas alcanza'),rendimiento,'Escribir rendimiento conserva el mismo input');
 assert.equal(document.activeElement,rendimiento,'Escribir rendimiento conserva el foco');assert.equal(cuerpoCatalogo.scrollTop,180,'Editar rendimiento no reinicia el scroll');
 async function puntero(tipo,destino,id=1){await act(async()=>{const e=new window.MouseEvent(tipo,{bubbles:true,cancelable:true,button:0});Object.defineProperty(e,'pointerId',{value:id});destino.dispatchEvent(e)})}
 async function clickFondo(){await act(async()=>fondoCatalogo.dispatchEvent(new window.MouseEvent('click',{bubbles:true,cancelable:true,button:0})))}
 function edicionConservada(){assert.equal(dialog(),panelCatalogo,'Seleccionar texto no debe cerrar el catálogo');assert.equal(rendimiento.value,'3','La edición local no debe perderse');assert.equal(peticiones.length,0);assert.deepEqual(borrador().items,inicial.items)}
 await puntero('pointerdown',rendimiento);await puntero('pointerup',fondoCatalogo);await clickFondo();edicionConservada();
 await puntero('pointerdown',fondoCatalogo);await puntero('pointerup',rendimiento);await clickFondo();edicionConservada();
 await puntero('pointerdown',fondoCatalogo);await puntero('pointercancel',fondoCatalogo);await puntero('pointerup',fondoCatalogo);await clickFondo();edicionConservada();
 await puntero('pointerdown',fondoCatalogo,1);await puntero('pointerup',fondoCatalogo,2);await clickFondo();edicionConservada();
 await puntero('pointerdown',fondoCatalogo);await puntero('pointerup',fondoCatalogo);await clickFondo();salidaPendiente();edicionConservada();await click('Seguir editando');assert.equal(dialog().querySelector('.catalogo-salida'),null);edicionConservada();
 await act(async()=>document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));salidaPendiente();await click('Seguir editando');
 await click('Cerrar ventana');salidaPendiente();await click('Descartar cambios');assert.equal(dialog(),null,'El descarte confirmado cierra el editor');
 assert.equal(peticiones.length,0,'Cerrar descarta la edición sin guardar');assert.equal(catalogo.find(p=>p.id==='asado').porciones,2);

 // Cantidad visible junto al precio; conserva ediciones al cambiar producto y categoría.
 await preparar();await submit(document.querySelector('#root form'));assert.ok(document.querySelector('.laboratorio'));
 await click('Productos y precios');assert.equal(titulo(),'Productos y precios');assert.equal(cantidad().value,'1');assert.match(cantidad().closest('label').textContent,/Cantidad a comprar.*kg/);assert.match(dialog().textContent,/cuántas personas.*1 kg/);
 await input(cantidad(),2);assert.match(dialog().textContent,/15\.400/,'2 kg por $7700 deben mostrar $15400');assert.match(estadoProducto(),/Guardado en catálogo/,'Cambiar cantidad no modifica el producto guardado');assert.match(estadoCompra(),/Compra al guardar:.*2.*kg/);
 await elegir('mollejas');assert.equal(cantidad().value,'');assert.match(estadoCompra(),/No incluido en la compra/);await input(cantidad(),.5);assert.match(dialog().textContent,/3\.850/);assert.match(estadoCompra(),/Se agregará a la compra/);
 await click('Bebida (');assert.equal(cantidad().value,'1');assert.match(cantidad().closest('label').textContent,/botella/);await input(cantidad(),3);
 assert.match(dialog().textContent,/25\.250/,'La compra total reúne $15400 + $3850 + $6000 de todas las categorías');
 await click('Comida (');assert.equal(cantidad().value,'2');await elegir('mollejas');assert.equal(cantidad().value,'0.5');await elegir('asado');
 assert.deepEqual(borrador().items,inicial.items,'El borrador no cambia antes de guardar');assert.equal(peticiones.length,0);
 await guardar();assert.equal(titulo(),'Lista de compras');assert.equal(document.querySelectorAll('[role=dialog]').length,1);assert.equal(peticiones.length,1,'Todos los cambios se guardan en una operación');
 assert.equal(confirmacion()?.getAttribute('role'),'status');assert.match(confirmacion().textContent,/Guardado/,'El éxito se anuncia en la pantalla de destino');
 assert.equal(document.querySelector('.laboratorio'),null,'Un catálogo actualizado invalida el plan anterior');linea('asado',2,true);linea('agua',3);linea('mollejas',.5);assert.equal(borrador().items.length,3);await cerrar();

 // Cancelar descarta precio y cantidades locales, incluso las editadas fuera de la categoría visible.
 const antes=structuredClone(borrador().items),numeroPuts=peticiones.length;
 await click('Productos y precios');await input(campo('Precio por unidad'),8800);await input(cantidad(),4);await elegir('mollejas');await input(cantidad(),'');await click('Volver sin guardar');assert.ok(dialog().querySelector('.catalogo-salida[role=alert]'));await click('Seguir editando');assert.equal(cantidad().value,'');await click('Volver sin guardar');await click('Descartar cambios');
 assert.equal(dialog(),null);assert.equal(peticiones.length,numeroPuts);assert.equal(catalogo.find(p=>p.id==='asado').precio,7700);assert.deepEqual(borrador().items,antes);
 await click('Productos y precios');assert.equal(cantidad().value,'2');assert.equal(campo('Precio por unidad').value,'7700');await elegir('mollejas');assert.equal(cantidad().value,'0.5');

 // Vacío excluye el producto al guardar; no equivale a una cantidad cero enviada al motor.
 await elegir('asado');await input(cantidad(),'');assert.match(estadoCompra(),/Se quitará de la compra/);assert.match(estadoProducto(),/Guardado en catálogo/);await guardar();assert.equal(titulo(),'Lista de compras');assert.equal(borrador().items.some(i=>i.producto==='asado'),false);linea('mollejas',.5);linea('agua',3);await cerrar();

 // Se revisan todas las cantidades antes del PUT, aunque el producto inválido esté oculto.
 await preparar();await click('Productos y precios');
 for(const valor of [0,-.25,.1,.24999999,.2500001,31]){
  await input(cantidad(),valor);assert.match(estadoCompra(),/revis|inválid/i,'Una cantidad inválida no se presenta como producto incluido');await click('Bebida (');await guardar();
  assert.equal(peticiones.length,0,'No debe enviar el catálogo con una cantidad inválida: '+valor);assert.equal(titulo(),'Productos y precios');assert.equal(document.querySelector('.catalogo-selector select').value,'asado','Debe volver al producto que necesita corrección');assert.equal(Number(cantidad().value),valor);assert.ok(dialog().querySelector('[role=alert]'),'Debe explicar la cantidad inválida');assert.deepEqual(borrador().items,inicial.items);
 }
 await input(cantidad(),.5);await input(campo('Incremento permitido'),1);await click('Bebida (');await guardar();assert.equal(peticiones.length,0,'Cambiar el incremento también invalida cantidades anteriores');assert.equal(document.querySelector('.catalogo-selector select').value,'asado');assert.equal(cantidad().value,'0.5');assert.ok(dialog().querySelector('[role=alert]'));
 await input(cantidad(),1);await guardar();assert.equal(titulo(),'Lista de compras');linea('asado',1,true);await cerrar();

 // Alta de varios productos y cambios de categorías antes de un único guardado.
 await preparar();await click('3 · Lista de compras');await click('+ Crear un producto nuevo');assert.equal(titulo(),'Productos y precios');assert.equal(cantidad().value,'');
 async function completarNuevo(nombre,precio,cant){await input(campo('Nombre'),nombre);await input(campo('Unidad de venta'),'kg');await input(campo('Precio por unidad'),precio);const rendimiento=[...document.querySelectorAll('.edicion-producto label')].find(l=>/cuántas personas/.test(l.textContent))?.querySelector('input');await input(rendimiento,2);await input(campo('Incremento permitido'),.25);await input(cantidad(),cant)}
 await completarNuevo('Mollejas nuevas',7700,2);await click('+ Nuevo producto');await completarNuevo('Queso nuevo',4000,.5);
 await click('Bebida (');await input(cantidad(),2);await click('Comida (');
 const selector=document.querySelector('.catalogo-selector select'),primero=[...selector.options].find(o=>o.textContent.startsWith('Mollejas nuevas')).value;await elegir(primero);assert.equal(cantidad().value,'2');
 assert.equal(peticiones.length,0);assert.deepEqual(borrador().items,inicial.items);await guardar();assert.equal(peticiones.length,1);assert.equal(titulo(),'Lista de compras');
 const nuevo1=catalogo.find(p=>p.nombre==='Mollejas nuevas'),nuevo2=catalogo.find(p=>p.nombre==='Queso nuevo');assert.ok(nuevo1&&nuevo2);linea(nuevo1.id,2);linea(nuevo2.id,.5);linea('asado',1,true);linea('agua',2);assert.equal(borrador().items.length,4);await cerrar();

 // Repetir Agregar retoma el alta incompleta; nunca acumula formularios vacíos.
 const idSeleccionado=()=>document.querySelector('.catalogo-selector select').value;
 const idsNuevos=()=>[...new Set([...dialog().querySelectorAll('.catalogo-resumen [data-producto]')].map(n=>n.dataset.producto).concat([...document.querySelector('.catalogo-selector select').options].map(o=>o.value)))].filter(id=>id&&!catalogo.some(p=>p.id===id)).sort();
 await preparar();await click('Productos y precios');
 const agregar=button('+ Nuevo producto');
 await act(async()=>{for(let n=0;n<8;n++)agregar.click()});
 const altaPendiente=idSeleccionado();assert.deepEqual(idsNuevos(),[altaPendiente],'Varios clics antes de renderizar crean una sola alta vacía');
 for(let n=0;n<3;n++)await click('+ Nuevo producto');
 assert.deepEqual(idsNuevos(),[altaPendiente],'Los clics sucesivos tampoco agregan vacíos');assert.equal(campo('Nombre').value,'');
 await input(campo('Nombre'),'Mollejas en preparación');await input(campo('Precio por unidad'),7700);
 await click('Bebida (');assert.equal(idSeleccionado(),'agua');await click('+ Nuevo producto');
 assert.equal(idSeleccionado(),altaPendiente,'Desde otra categoría se retoma la primera alta incompleta');assert.equal(campo('Categoría').value,'comida');
 assert.equal(campo('Nombre').value,'Mollejas en preparación');assert.equal(campo('Precio por unidad').value,'7700','Retomar conserva los datos ya escritos');
 assert.deepEqual(idsNuevos(),[altaPendiente]);assert.equal(campo('¿Para cuántas personas alcanza').value,'');
 await completarNuevo('Mollejas en preparación',7700,'');await click('+ Nuevo producto');
 const segundaAlta=idSeleccionado();assert.notEqual(segundaAlta,altaPendiente);assert.equal(idsNuevos().length,2,'Un producto válido sin cantidad permite crear el siguiente');
 await act(async()=>{const b=button('+ Nuevo producto');for(let n=0;n<6;n++)b.click()});
 assert.equal(idSeleccionado(),segundaAlta);assert.equal(idsNuevos().length,2,'El segundo borrador vacío también se reutiliza');
 await click('Descartar producto nuevo');assert.deepEqual(idsNuevos(),[altaPendiente]);
 await click('Bebida (');await click('+ Nuevo producto');
 const terceraAlta=idSeleccionado();assert.notEqual(terceraAlta,segundaAlta);assert.equal(campo('Categoría').value,'bebida','Descartar libera la creación en la categoría elegida');
 assert.equal(idsNuevos().length,2);await completarNuevo('Jugo nuevo',1500,1);
 await click('Comida (');await elegir(altaPendiente);await input(cantidad(),.1);await click('Bebida (');await click('+ Nuevo producto');
 assert.equal(idSeleccionado(),altaPendiente,'Una cantidad incompatible también debe corregirse antes de otra alta');assert.equal(cantidad().value,'0.1');assert.equal(idsNuevos().length,2);
 await input(cantidad(),.5);await click('+ Nuevo producto');assert.equal(idsNuevos().length,3,'Corregir la cantidad vuelve a permitir otra alta');await click('Descartar producto nuevo');
 assert.equal(peticiones.length,0,'Crear y retomar altas nunca guarda implícitamente');assert.deepEqual(borrador().items,inicial.items);
 await guardar();assert.equal(peticiones.length,1);assert.equal(titulo(),'Lista de compras');
 assert.equal(catalogo.filter(p=>p.nombre==='Mollejas en preparación').length,1);assert.equal(catalogo.filter(p=>p.nombre==='Jugo nuevo').length,1);linea(altaPendiente,.5);linea(terceraAlta,1);await cerrar();

 // Crear un producto sin cantidad lo guarda solo en el catálogo y explica esa diferencia.
 await preparar();await click('Productos y precios');await click('+ Nuevo producto');await completarNuevo('Mollejas para otra juntada',7700,'');
 assert.match(estadoProducto(),/Nuevo.*sin guardar/);assert.match(estadoCompra(),/No incluido en la compra/);await click('Bebida (');await click('Comida (');
 const idSoloCatalogo=[...document.querySelector('.catalogo-selector select').options].find(o=>o.textContent.startsWith('Mollejas para otra juntada')).value;
 await elegir(idSoloCatalogo);assert.equal(cantidad().value,'');assert.equal(peticiones.length,0);await guardar();assert.equal(titulo(),'Lista de compras');assert.ok(catalogo.some(p=>p.id===idSoloCatalogo));assert.deepEqual(borrador().items,inicial.items);assert.match(confirmacion().textContent,/Guardado/);assert.match(confirmacion().textContent,/catálogo/,'La confirmación explica los nuevos productos que quedaron solo en el catálogo');
 await cerrar();await click('Productos y precios');await elegir(idSoloCatalogo);assert.match(estadoProducto(),/Guardado en catálogo/);assert.match(estadoCompra(),/No incluido en la compra/);assert.equal(cantidad().value,'');assert.equal(button('Guardar productos y compra').disabled,true);
 await click('Extra (');await click('+ Nuevo producto');assert.match(estadoProducto(),/Nuevo.*sin guardar/);assert.equal(campo('Precio por unidad').value,'');assert.equal(campo('Este extra no cubre porciones').value,'0','El rendimiento de un extra se mantiene en cero');await click('Descartar producto nuevo');assert.match(pendientes(),/Sin cambios pendientes/);await cerrar();

 // Los rechazos HTTP no aplican parcialmente precios ni compra, y permiten reintentar.
 for(const status of [400,409]){
  await preparar();await click('Productos y precios');await input(campo('Precio por unidad'),8800);await input(cantidad(),2);fallo=status;await guardar();
  assert.equal(titulo(),'Productos y precios');assert.match(dialog().querySelector('[role=alert]').textContent,new RegExp('Rechazo de prueba '+status));assert.equal(campo('Precio por unidad').value,'8800');assert.equal(cantidad().value,'2');assert.deepEqual(borrador().items,inicial.items);assert.equal(catalogo.find(p=>p.id==='asado').precio,7700);assert.equal(button('Guardar productos y compra').disabled,false);
  assert.match(estadoProducto(),/Cambios sin guardar/);assert.equal(document.querySelector('.catalogo-confirmacion'),null,'Un error HTTP no anuncia éxito');
  fallo=null;await guardar();assert.equal(titulo(),'Lista de compras');linea('asado',2,true);assert.equal(catalogo.find(p=>p.id==='asado').precio,8800);await cerrar();
 }

 // Red y HTTP 200 malformado tampoco confirman ni aplican parcialmente la edición.
 for(const modo of ['red','malformado']){
  await preparar();await click('Productos y precios');await input(campo('Precio por unidad'),8800);await input(cantidad(),2);fallo=modo;await guardar();
  assert.equal(titulo(),'Productos y precios');assert.ok(dialog().querySelector('[role=alert]'));assert.equal(campo('Precio por unidad').value,'8800');assert.equal(cantidad().value,'2');assert.deepEqual(borrador().items,inicial.items);assert.equal(catalogo.find(p=>p.id==='asado').precio,7700);assert.match(estadoProducto(),/Cambios sin guardar/);assert.equal(document.querySelector('.catalogo-confirmacion'),null);assert.equal(button('Guardar productos y compra').disabled,false);
  fallo=null;await guardar();assert.equal(titulo(),'Lista de compras');linea('asado',2,true);assert.match(confirmacion().textContent,/Guardado/);await cerrar();
 }

 // El guardado pendiente bloquea el cierre y evita enviar la misma edición dos veces.
 await preparar();await click('Productos y precios');await input(cantidad(),2);fallo='espera';await guardar();
 assert.equal(peticiones.length,1);assert.equal(typeof liberarPeticion,'function');assert.ok(dialog().querySelector('fieldset').disabled);assert.equal(button('Cerrar ventana').disabled,true);assert.equal(button('Volver sin guardar').disabled,true);assert.equal(button('Guardando').disabled,true);
 await act(async()=>document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));assert.equal(titulo(),'Productos y precios');assert.equal(dialog().querySelector('.catalogo-salida'),null,'No se ofrece descartar mientras se guarda');
 await submit(dialog().querySelector('form'));assert.equal(peticiones.length,1,'La protección de ocupado evita un segundo PUT aun ante submit programático');assert.deepEqual(borrador().items,inicial.items);
 await act(async()=>liberarPeticion());assert.equal(titulo(),'Lista de compras');linea('asado',2,true);assert.match(confirmacion().textContent,/Guardado/);await cerrar();

 // Guardar precios sin comprar nada sigue siendo válido: todos los campos cantidad quedan vacíos.
 await preparar({...inicial,items:[]});await click('Productos y precios');assert.equal(cantidad().value,'');await input(campo('Precio por unidad'),8100);await guardar();
 assert.equal(titulo(),'Lista de compras');assert.equal(catalogo.find(p=>p.id==='asado').precio,8100);assert.deepEqual(borrador().items,[]);assert.equal(peticiones.length,1);
 // El resumen reúne lo cargado en vivo, aunque pertenezca a otra categoría.
 const resumen=()=>dialog().querySelector('.catalogo-resumen');
 const filaProducto=id=>resumen()?.querySelector(`.catalogo-productos [data-producto="${id}"]`);
 const filaCompra=id=>filaProducto(id)?.matches('.en-compra')?filaProducto(id):null;
 const filaCatalogo=id=>filaProducto(id)?.matches('.disponible')?filaProducto(id):null;
 const idsCompra=()=>[...resumen().querySelectorAll('.catalogo-productos [data-producto].en-compra')].map(n=>n.dataset.producto).sort();
 const cantidadLateral=id=>filaProducto(id)?.querySelector('input[type=number]');
 function comprobarTotal(esperado){
  const total=resumen().querySelector('.catalogo-resumen-total');assert.ok(total,'El resumen debe mostrar el total de la compra');
  assert.equal(total.textContent.trim(),dialog().querySelector('.catalogo-total strong').textContent.trim(),'Resumen y pie deben mostrar el mismo total, incluso cuando es inválido');
  if(esperado!==undefined)assert.match(total.textContent,esperado);
 }
 await preparar();await click('Productos y precios');assert.ok(resumen(),'El catálogo necesita un apartado con lo cargado');assert.match(resumen().querySelector('h3').textContent,/Catálogo/);assert.equal(resumen().querySelector('details'),null,'El catálogo está a la vista sin acordeón');
 assert.deepEqual(idsCompra(),['agua','asado']);assert.ok(filaCatalogo('mollejas'),'El catálogo sin cantidad también permite encontrar productos');
 assert.ok(button('Agregar Mollejas a la compra'));assert.match(filaCatalogo('mollejas').textContent,/7\.700.*kg/);assert.equal(cantidadLateral('asado').value,'1');comprobarTotal(/9\.700/);
 await input(cantidad(),2);await input(campo('Precio por unidad'),8800);assert.equal(cantidadLateral('asado').value,'2');assert.match(filaCompra('asado').textContent,/17\.600/);comprobarTotal(/19\.600/);
 await click('Editar Agua de la compra');assert.equal(document.querySelector('.catalogo-selector select').value,'agua');assert.equal(campo('Categoría').value,'bebida');assert.equal(cantidad().value,'1');await input(cantidad(),3);
 await click('Editar Asado de la compra');assert.equal(campo('Categoría').value,'comida');assert.equal(cantidad().value,'2');assert.equal(campo('Precio por unidad').value,'8800');comprobarTotal(/23\.600/);
 await click('Editar Mollejas del catálogo');assert.equal(cantidad().value,'');await input(cantidad(),.5);assert.ok(filaCompra('mollejas'));assert.equal(filaCatalogo('mollejas'),null);comprobarTotal(/27\.450/);
 assert.equal(peticiones.length,0,'Ver y editar el resumen nunca guarda de manera implícita');assert.deepEqual(borrador().items,inicial.items);

 // Quitar de la compra conserva el producto y vuelve accesible su cantidad vacía.
 await click('Quitar Asado de la compra');assert.equal(filaCompra('asado'),null);assert.ok(filaCatalogo('asado'));assert.ok(button('Agregar Asado a la compra'),'Quitar vuelve a ofrecer agregar el mismo producto');comprobarTotal(/9\.850/);
 await click('Editar Asado del catálogo');assert.equal(cantidad().value,'');assert.equal(campo('Precio por unidad').value,'8800');assert.ok([...document.querySelector('.catalogo-selector select').options].some(o=>o.value==='asado'));
 await input(cantidad(),1);comprobarTotal(/18\.650/);await guardar();assert.equal(titulo(),'Lista de compras');assert.equal(peticiones.length,1);assert.ok(catalogo.some(p=>p.id==='asado'));linea('asado',1,true);linea('agua',3);linea('mollejas',.5);await cerrar();

 // El catálogo funciona como carrito: agregar compra el producto existente y no abre un alta.
 await preparar();await click('Productos y precios');
 const idsCatalogo=()=>[...resumen().querySelectorAll('.catalogo-productos [data-producto]')].map(n=>n.dataset.producto).sort();
 const idsAntes=idsCatalogo(),mollejasAntes=filaProducto('mollejas'),selectorAntes=idSeleccionado();
 assert.deepEqual(idsAntes,catalogoBase.map(p=>p.id).sort(),'Todas las categorías están disponibles en el catálogo lateral');
 assert.equal([...dialog().querySelectorAll('button')].filter(b=>b.textContent.trim()==='+ Nuevo producto').length,1,'Crear productos tiene un único botón distinto del agregado a compra');
 const agregarMollejas=button('Agregar Mollejas a la compra');assert.ok(agregarMollejas);
 await act(async()=>{for(let n=0;n<5;n++)agregarMollejas.click()});
 assert.equal(cantidadLateral('mollejas').value,'1','Agregar empieza con una unidad de venta y no acumula clics');
 assert.equal(filaProducto('mollejas'),mollejasAntes,'La fila se mantiene en su lugar al agregar');assert.equal(idSeleccionado(),selectorAntes,'Agregar no obliga a cambiar de formulario');
 assert.equal(button('Agregar Mollejas a la compra'),undefined,'Un producto incluido ofrece cantidad y quitar, no otra alta');
 assert.equal(cantidadLateral('mollejas').getAttribute('aria-label'),'Cantidad de Mollejas (kg)');
 assert.deepEqual(idsCatalogo(),idsAntes,'Agregar conserva IDs y número de productos del catálogo');comprobarTotal(/17\.400/);
 await input(cantidadLateral('mollejas'),.5);assert.equal(idSeleccionado(),selectorAntes);comprobarTotal(/13\.550/);
 await click('Editar Mollejas de la compra');assert.equal(cantidad().value,'0.5');await input(cantidad(),2);assert.equal(cantidadLateral('mollejas').value,'2','Editor y carrito comparten cantidad');
 await input(cantidadLateral('mollejas'),.5);assert.equal(cantidad().value,'0.5');
 const editandoCantidad=cantidadLateral('mollejas');await act(async()=>editandoCantidad.focus());await input(editandoCantidad,'');
 assert.equal(editandoCantidad.isConnected,true,'Borrar el número para reemplazarlo no debe desmontar el campo');assert.equal(document.activeElement,editandoCantidad);assert.equal(cantidadLateral('mollejas'),editandoCantidad);
 await input(editandoCantidad,.5);assert.equal(cantidad().value,'0.5');assert.equal(document.activeElement,editandoCantidad,'Escribir la nueva cantidad conserva foco');comprobarTotal(/13\.550/);
 const buscar=resumen().querySelector('input[type=search]');assert.ok(buscar);assert.match(buscar.closest('label').textContent,/Buscar producto/);await input(buscar,'Molle');
 assert.ok(filaProducto('mollejas'));assert.equal(filaProducto('agua'),null);comprobarTotal(/13\.550/);assert.equal(idSeleccionado(),'mollejas','Buscar no modifica el editor ni la compra');
 await input(buscar,'');assert.deepEqual(idsCatalogo(),idsAntes);assert.equal(cantidadLateral('mollejas').value,'0.5');
 await click('Quitar Agua de la compra');assert.ok(filaCatalogo('agua'));await click('Agregar Agua a la compra');assert.equal(cantidadLateral('agua').value,'1','Las bebidas también inician con una unidad');assert.equal(idSeleccionado(),'mollejas');
 await click('Quitar Asado de la compra');assert.ok(filaCatalogo('asado'));await click('Agregar Asado a la compra');assert.equal(cantidadLateral('asado').value,'1');
 assert.deepEqual(idsCatalogo(),idsAntes);assert.equal(peticiones.length,0);assert.deepEqual(borrador().items,inicial.items);
 await guardar();assert.equal(peticiones.length,1);assert.deepEqual(catalogo.map(p=>p.id).sort(),idsAntes,'Comprar productos existentes no crea productos');linea('asado',1,true);linea('mollejas',.5);linea('agua',1);await cerrar();

 // El alta separada también permite comprar extras, con cero porciones y cantidades locales.
 await preparar({...inicial,items:[]});await click('Productos y precios');await click('Extra (');await click('+ Nuevo producto');
 const idExtra=idSeleccionado();assert.equal(filaProducto(idExtra),null);await input(campo('Nombre'),'Carbón nuevo');await input(campo('Precio por unidad'),1500);await input(campo('Unidad de venta'),'bolsa');
 assert.ok(filaCatalogo(idExtra),'Un extra con datos válidos queda disponible para agregar');assert.equal(campo('Este extra no cubre porciones').value,'0');
 await click('Agregar Carbón nuevo a la compra');assert.equal(cantidadLateral(idExtra).value,'1');assert.equal(cantidad().value,'1');comprobarTotal(/1\.500/);assert.equal(peticiones.length,0);
 await guardar();linea(idExtra,1);assert.equal(catalogo.find(p=>p.id===idExtra).porciones,0);await cerrar();

 // Los errores escritos directamente en el carrito se validan sin modificar el borrador.
 await preparar();await click('Productos y precios');
 for(const valor of [0,-.25,.1,31]){
  await input(cantidadLateral('asado'),valor);assert.equal(Number(cantidad().value),valor,'La cantidad inválida permanece editable en ambos lugares');comprobarTotal(/Revis/);
  await click('Editar Agua de la compra');await guardar();assert.equal(peticiones.length,0,'No se guarda una cantidad inválida desde el carrito');assert.equal(idSeleccionado(),'asado');assert.equal(Number(cantidadLateral('asado').value),valor);assert.deepEqual(borrador().items,inicial.items);
 }
 await input(cantidadLateral('asado'),1);assert.equal(button('Guardar productos y compra').disabled,true,'Volver a las cantidades originales revierte el cambio');await cerrar();

 // Una alta incompleta se edita aparte; el catálogo muestra el producto cuando sus datos ya son válidos.
 await preparar();await click('Productos y precios');await click('+ Nuevo producto');
 const idNuevo=document.querySelector('.catalogo-selector select').value;assert.equal(filaProducto(idNuevo),null,'Un borrador vacío no debe aparecer como producto disponible');assert.equal(campo('Nombre').value,'');assert.match(estadoProducto(),/Nuevo.*sin guardar/);
 await input(campo('Nombre'),'Queso nuevo');assert.equal(filaProducto(idNuevo),null,'Escribir solo el nombre no crea una opción de compra incompleta');
 await completarNuevo('Queso nuevo',4000,'');assert.match(filaCatalogo(idNuevo).textContent,/Queso nuevo/);await click('Editar Agua de la compra');await click('Editar Queso nuevo del catálogo');assert.equal(campo('Nombre').value,'Queso nuevo');assert.equal(cantidad().value,'');
 await input(campo('Categoría'),'postre');await click('Editar Agua de la compra');await click('Editar Queso nuevo del catálogo');assert.equal(campo('Categoría').value,'postre','Elegir desde el resumen sigue la categoría actual del producto');
 await input(cantidad(),.5);assert.ok(filaCompra(idNuevo));assert.equal(filaCatalogo(idNuevo),null);assert.match(filaCompra(idNuevo).textContent,/2\.000/);assert.equal(peticiones.length,0);
 await click('Quitar Queso nuevo de la compra');assert.ok(filaCatalogo(idNuevo));await click('Editar Queso nuevo del catálogo');await click('Descartar producto nuevo');assert.equal(filaCatalogo(idNuevo),null);assert.equal(filaCompra(idNuevo),null);assert.match(pendientes(),/Sin cambios pendientes/);await cerrar();

 // Un dato inválido queda localizable y nunca se presenta como un subtotal válido.
 await preparar();await click('Productos y precios');
 for(const valor of [0,-.25,.1,31]){
  await input(cantidad(),valor);const fila=filaCompra('asado');assert.ok(fila,'Una cantidad inválida también debe poder corregirse desde la lista');assert.match(fila.textContent,/revis|inválid/i);
  const subtotal=fila.querySelector('.catalogo-linea-subtotal');assert.ok(subtotal,'Cada fila identifica su subtotal');assert.doesNotMatch(subtotal.textContent,/\$/,'No se muestra un importe para una cantidad inválida');comprobarTotal(/Revis/);
  await click('Editar Agua de la compra');await click('Editar Asado de la compra');assert.equal(Number(cantidad().value),valor);
 }
 await input(cantidad(),1);await input(campo('Precio por unidad'),'');assert.ok(filaCompra('asado'));assert.doesNotMatch(filaCompra('asado').querySelector('.catalogo-linea-subtotal').textContent,/\$/,'Un precio vacío tampoco equivale a un subtotal cero');comprobarTotal(/Revis/);
 await input(campo('Precio por unidad'),7700);comprobarTotal(/9\.700/);assert.equal(peticiones.length,0);await cerrar();

 // El acceso compacto permite revisar y seleccionar sin perder la edición pendiente.
 await preparar();await click('Productos y precios');await input(cantidad(),2);const acceso=button('Ver catálogo y compra (');assert.ok(acceso,'En pantallas compactas debe existir un acceso claro al listado');await click('Ver catálogo y compra (');assert.ok(resumen());
 await click('Editar Agua de la compra');assert.equal(cantidad().value,'1');await input(cantidad(),2);await click('Ver catálogo y compra (');await click('Editar Asado de la compra');assert.equal(cantidad().value,'2');comprobarTotal(/19\.400/);assert.equal(peticiones.length,0);assert.deepEqual(borrador().items,inicial.items);
 await guardar();linea('asado',2,true);linea('agua',2);assert.equal(peticiones.length,1);await cerrar();

 // Guardar desde el resumen vuelve a la edición del dato inválido sin perderlo.
 for(const invalido of ['cantidad','precio']){
  await preparar();await click('Productos y precios');
  await input(invalido==='cantidad'?cantidad():campo('Precio por unidad'),invalido==='cantidad'?.1:'');
  await click('Editar Agua de la compra');await click('Ver catálogo y compra (');
  const acceso=dialog().querySelector('.catalogo-ver-resumen');assert.equal(acceso.getAttribute('aria-expanded'),'true');assert.equal(document.getElementById(acceso.getAttribute('aria-controls')),resumen());
  assert.equal(dialog().querySelector('form').noValidate,true,'La validación propia debe poder revisar controles del editor oculto');
  await guardar();assert.equal(peticiones.length,0);assert.equal(titulo(),'Productos y precios');assert.equal(acceso.getAttribute('aria-expanded'),'false','El formulario inválido debe volver a mostrarse');
  assert.equal(document.querySelector('.catalogo-selector select').value,'asado');assert.equal(campo('Categoría').value,'comida');assert.equal(document.activeElement,campo('Nombre'),'El foco vuelve al editor visible');
  assert.equal((invalido==='cantidad'?cantidad():campo('Precio por unidad')).value,invalido==='cantidad'?'0.1':'');
  const aviso=dialog().querySelector('[role=alert]');assert.ok(aviso);assert.match(aviso.textContent,/Revisá/);assert.equal(aviso.closest('.catalogo-formulario'),null,'El error debe estar fuera de las vistas que se ocultan');assert.deepEqual(borrador().items,inicial.items);
  await input(invalido==='cantidad'?cantidad():campo('Precio por unidad'),invalido==='cantidad'?2:8100);await click('Ver catálogo y compra (');await guardar();assert.equal(peticiones.length,1);assert.equal(titulo(),'Lista de compras');await cerrar();
 }

 // Un fallo HTTP en el resumen muestra el error, conserva los datos y permite reintentar.
 await preparar();await click('Productos y precios');await input(cantidad(),2);await click('Ver catálogo y compra (');fallo=409;await guardar();
 assert.equal(titulo(),'Productos y precios');assert.equal(dialog().querySelector('.catalogo-ver-resumen').getAttribute('aria-expanded'),'true');
 const errorResumen=dialog().querySelector('[role=alert]');assert.match(errorResumen.textContent,/Rechazo de prueba 409/);assert.equal(errorResumen.closest('.catalogo-formulario'),null,'Un fallo debe ser visible también cuando se muestra el resumen');
 assert.equal(cantidadLateral('asado').value,'2');assert.deepEqual(borrador().items,inicial.items);assert.equal(document.querySelector('.catalogo-confirmacion'),null);assert.equal(button('Guardar productos y compra').disabled,false);
 fallo=null;await guardar();assert.equal(peticiones.length,2);assert.equal(titulo(),'Lista de compras');linea('asado',2,true);await cerrar();

 // Los controles del resumen quedan bloqueados durante el PUT y ante el descarte pendiente.
 await preparar();await click('Productos y precios');await input(cantidad(),2);await click('Ver catálogo y compra (');fallo='espera';await guardar();
 for(const nombre of ['Editar Asado de la compra','Quitar Asado de la compra','Editar Mollejas del catálogo','Agregar Mollejas a la compra'])assert.equal(button(nombre).matches(':disabled'),true,'Debe bloquear '+nombre+' mientras se guarda');
 assert.equal(dialog().querySelector('.catalogo-ver-resumen').matches(':disabled'),true);assert.equal(peticiones.length,1);await act(async()=>liberarPeticion());assert.equal(titulo(),'Lista de compras');await cerrar();
 await click('Productos y precios');await input(cantidad(),3);await click('Ver catálogo y compra (');await click('Volver sin guardar');
 for(const nombre of ['Editar Asado de la compra','Quitar Asado de la compra','Editar Mollejas del catálogo','Agregar Mollejas a la compra'])assert.equal(button(nombre).matches(':disabled'),true,'Debe bloquear '+nombre+' mientras se decide el descarte');
 await click('Seguir editando');assert.equal(button('Editar Asado de la compra').matches(':disabled'),false);assert.equal(cantidadLateral('asado').value,'3');await click('Volver sin guardar');await click('Descartar cambios');assert.equal(dialog(),null);
 await act(async()=>root.unmount());dom.window.close();console.log('OK: estados guardado/nuevo/pendiente e inclusión en compra, no-op conserva plan, alta sin cantidad, descarte confirmado, múltiples categorías, subtotal y total, fijo sin duplicados, validación oculta y paso, 400/409/red/200 inválido, guardado pendiente sin doble envío, confirmación de éxito y resumen vivo de compra y catálogo.');
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
