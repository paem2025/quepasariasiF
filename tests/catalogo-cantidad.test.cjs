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
 let catalogo,version,fallo=null,peticiones=[];
 global.fetch=async(url,options={})=>{
  assert.equal(String(url),'/api/catalogo','No se consultan servidores ni se ejecuta Prolog');
  if(options.method==='PUT'){
   const payload=JSON.parse(options.body);peticiones.push(payload);assert.equal(payload.version,version);
   assert.ok(payload.productos.every(p=>!Object.hasOwn(p,'cantidad')),'El catálogo compartido no guarda cantidades de esta juntada');
   if(fallo)return new Response(JSON.stringify({message:'Rechazo de prueba '+fallo}),{status:fallo});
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
 async function preparar(plan=inicial){await render(null);catalogo=structuredClone(catalogoBase);version='v1';fallo=null;peticiones=[];localStorage.clear();localStorage.setItem('whatif-borrador-v4',JSON.stringify(plan));await render(React.createElement(App))}
 async function guardar(){
  const b=button('Guardar productos y compra');assert.ok(b,'Falta acción de guardado conjunta');assert.equal(b.closest('.modal-footer')!==null,true);assert.equal(b.disabled,false);
  await submit(document.getElementById(b.getAttribute('form')),b);
 }
 const cerrar=async()=>{await act(async()=>document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));assert.equal(dialog(),null)};
 function linea(id,cantidad,fijo=false){assert.equal(borrador().items.filter(i=>i.producto===id).length,1,'Una línea por producto '+id);assert.deepEqual(borrador().items.find(i=>i.producto===id),{producto:id,cantidad,fijo})}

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
 await puntero('pointerdown',fondoCatalogo);await puntero('pointerup',fondoCatalogo);await clickFondo();assert.equal(dialog(),null,'Un clic completo e intencional en el fondo sí cierra');
 assert.equal(peticiones.length,0,'Cerrar descarta la edición sin guardar');assert.equal(catalogo.find(p=>p.id==='asado').porciones,2);

 // Cantidad visible junto al precio; conserva ediciones al cambiar producto y categoría.
 await preparar();await submit(document.querySelector('#root form'));assert.ok(document.querySelector('.laboratorio'));
 await click('Productos y precios');assert.equal(titulo(),'Productos y precios');assert.equal(cantidad().value,'1');assert.match(cantidad().closest('label').textContent,/Cantidad a comprar.*kg/);assert.match(dialog().textContent,/cuántas personas.*1 kg/);
 await input(cantidad(),2);assert.match(dialog().textContent,/15\.400/,'2 kg por $7700 deben mostrar $15400');
 await elegir('mollejas');assert.equal(cantidad().value,'');await input(cantidad(),.5);assert.match(dialog().textContent,/3\.850/);
 await click('Bebida (');assert.equal(cantidad().value,'1');assert.match(cantidad().closest('label').textContent,/botella/);await input(cantidad(),3);
 assert.match(dialog().textContent,/25\.250/,'La compra total reúne $15400 + $3850 + $6000 de todas las categorías');
 await click('Comida (');assert.equal(cantidad().value,'2');await elegir('mollejas');assert.equal(cantidad().value,'0.5');await elegir('asado');
 assert.deepEqual(borrador().items,inicial.items,'El borrador no cambia antes de guardar');assert.equal(peticiones.length,0);
 await guardar();assert.equal(titulo(),'Lista de compras');assert.equal(document.querySelectorAll('[role=dialog]').length,1);assert.equal(peticiones.length,1,'Todos los cambios se guardan en una operación');
 assert.equal(document.querySelector('.laboratorio'),null,'Un catálogo actualizado invalida el plan anterior');linea('asado',2,true);linea('agua',3);linea('mollejas',.5);assert.equal(borrador().items.length,3);await cerrar();

 // Cancelar descarta precio y cantidades locales, incluso las editadas fuera de la categoría visible.
 const antes=structuredClone(borrador().items),numeroPuts=peticiones.length;
 await click('Productos y precios');await input(campo('Precio por unidad'),8800);await input(cantidad(),4);await elegir('mollejas');await input(cantidad(),'');await click('Volver sin guardar');
 assert.equal(dialog(),null);assert.equal(peticiones.length,numeroPuts);assert.equal(catalogo.find(p=>p.id==='asado').precio,7700);assert.deepEqual(borrador().items,antes);
 await click('Productos y precios');assert.equal(cantidad().value,'2');assert.equal(campo('Precio por unidad').value,'7700');await elegir('mollejas');assert.equal(cantidad().value,'0.5');

 // Vacío excluye el producto al guardar; no equivale a una cantidad cero enviada al motor.
 await elegir('asado');await input(cantidad(),'');await guardar();assert.equal(titulo(),'Lista de compras');assert.equal(borrador().items.some(i=>i.producto==='asado'),false);linea('mollejas',.5);linea('agua',3);await cerrar();

 // Se revisan todas las cantidades antes del PUT, aunque el producto inválido esté oculto.
 await preparar();await click('Productos y precios');
 for(const valor of [0,-.25,.1,.24999999,.2500001,31]){
  await input(cantidad(),valor);await click('Bebida (');await guardar();
  assert.equal(peticiones.length,0,'No debe enviar el catálogo con una cantidad inválida: '+valor);assert.equal(titulo(),'Productos y precios');assert.equal(document.querySelector('.catalogo-selector select').value,'asado','Debe volver al producto que necesita corrección');assert.equal(Number(cantidad().value),valor);assert.ok(dialog().querySelector('[role=alert]'),'Debe explicar la cantidad inválida');assert.deepEqual(borrador().items,inicial.items);
 }
 await input(cantidad(),.5);await input(campo('Incremento permitido'),1);await click('Bebida (');await guardar();assert.equal(peticiones.length,0,'Cambiar el incremento también invalida cantidades anteriores');assert.equal(document.querySelector('.catalogo-selector select').value,'asado');assert.equal(cantidad().value,'0.5');assert.ok(dialog().querySelector('[role=alert]'));
 await input(cantidad(),1);await guardar();assert.equal(titulo(),'Lista de compras');linea('asado',1,true);await cerrar();

 // Alta de varios productos y cambios de categorías antes de un único guardado.
 await preparar();await click('3 · Lista de compras');await click('+ Crear un producto nuevo');assert.equal(titulo(),'Productos y precios');assert.equal(cantidad().value,'');
 async function completarNuevo(nombre,precio,cant){await input(campo('Nombre'),nombre);await input(campo('Unidad de venta'),'kg');await input(campo('Precio por unidad'),precio);const rendimiento=[...document.querySelectorAll('.edicion-producto label')].find(l=>/cuántas personas/.test(l.textContent))?.querySelector('input');await input(rendimiento,2);await input(campo('Incremento permitido'),.25);await input(cantidad(),cant)}
 await completarNuevo('Mollejas nuevas',7700,2);await click('+ Agregar producto');await completarNuevo('Queso nuevo',4000,.5);
 await click('Bebida (');await input(cantidad(),2);await click('Comida (');
 const selector=document.querySelector('.catalogo-selector select'),primero=[...selector.options].find(o=>o.textContent.startsWith('Mollejas nuevas')).value;await elegir(primero);assert.equal(cantidad().value,'2');
 assert.equal(peticiones.length,0);assert.deepEqual(borrador().items,inicial.items);await guardar();assert.equal(peticiones.length,1);assert.equal(titulo(),'Lista de compras');
 const nuevo1=catalogo.find(p=>p.nombre==='Mollejas nuevas'),nuevo2=catalogo.find(p=>p.nombre==='Queso nuevo');assert.ok(nuevo1&&nuevo2);linea(nuevo1.id,2);linea(nuevo2.id,.5);linea('asado',1,true);linea('agua',2);assert.equal(borrador().items.length,4);await cerrar();

 // Los rechazos HTTP no aplican parcialmente precios ni compra, y permiten reintentar.
 for(const status of [400,409]){
  await preparar();await click('Productos y precios');await input(campo('Precio por unidad'),8800);await input(cantidad(),2);fallo=status;await guardar();
  assert.equal(titulo(),'Productos y precios');assert.match(dialog().querySelector('[role=alert]').textContent,new RegExp('Rechazo de prueba '+status));assert.equal(campo('Precio por unidad').value,'8800');assert.equal(cantidad().value,'2');assert.deepEqual(borrador().items,inicial.items);assert.equal(catalogo.find(p=>p.id==='asado').precio,7700);assert.equal(button('Guardar productos y compra').disabled,false);
  fallo=null;await guardar();assert.equal(titulo(),'Lista de compras');linea('asado',2,true);assert.equal(catalogo.find(p=>p.id==='asado').precio,8800);await cerrar();
 }

 // Guardar precios sin comprar nada sigue siendo válido: todos los campos cantidad quedan vacíos.
 await preparar({...inicial,items:[]});await click('Productos y precios');assert.equal(cantidad().value,'');await input(campo('Precio por unidad'),8100);await guardar();
 assert.equal(titulo(),'Lista de compras');assert.equal(catalogo.find(p=>p.id==='asado').precio,8100);assert.deepEqual(borrador().items,[]);assert.equal(peticiones.length,1);
 await act(async()=>root.unmount());dom.window.close();console.log('OK: catálogo y compra conjuntos, múltiples productos/categorías/altas, subtotal y total, vacío excluye, cancelación, fijo sin duplicados, validación oculta y paso, errores 400/409 y precios sin cantidad.');
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
