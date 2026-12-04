// Catálogo -> cantidad de compra: DOM real de React y API simulada, sin datos del usuario.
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
  assert.equal(String(url),'/api/catalogo','La prueba no debe consultar servidores ni ejecutar Prolog');
  if(options.method==='PUT'){
   const payload=JSON.parse(options.body);peticiones.push(payload);assert.equal(payload.version,version);
   assert.ok(payload.productos.every(p=>!Object.hasOwn(p,'cantidad')),'La cantidad de compra no pertenece al catálogo');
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
 const cantidad=()=>dialog()?.querySelector('input[type=number]');
 async function preparar(){await render(null);catalogo=structuredClone(catalogoBase);version='v1';fallo=null;peticiones=[];localStorage.clear();localStorage.setItem('whatif-borrador-v4',JSON.stringify(inicial));await render(React.createElement(App))}
 async function guardarCatalogo(text='Guardar y elegir cantidad'){
  const b=button(text);assert.ok(b,'Falta acción persistente: '+text);assert.equal(b.closest('.modal-footer')!==null,true);assert.equal(b.disabled,false);
  const form=document.getElementById(b.getAttribute('form'));await submit(form,b);
 }
 async function guardarCantidad(){const b=button('Guardar cantidad')||button('Agregar a la lista');assert.ok(b);const form=b.form||dialog().querySelector('form');await submit(form,b)}
 const cerrar=async()=>{await act(async()=>document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));assert.equal(dialog(),null)};

 // Ruta global sobre un producto que ya forma parte de una juntada cargada.
 await preparar();await submit(document.querySelector('#root form'));assert.ok(document.querySelector('.laboratorio'));
 await click('Productos y precios');assert.match(dialog().textContent,/cuántas personas.*1 kg/);
 await guardarCatalogo();assert.equal(titulo(),'Cantidad para tu juntada');assert.equal(document.querySelectorAll('[role=dialog]').length,1);
 assert.match(cantidad().closest('label').textContent,/Cantidad a comprar.*kg/);assert.equal(cantidad().value,'1');assert.equal(document.activeElement,cantidad(),'La nueva ventana debe enfocar cantidad, no el panel');
 assert.equal(document.querySelector('.laboratorio'),null,'El nuevo catálogo invalida el plan anterior');assert.deepEqual(borrador().items,inicial.items,'Guardar catálogo no cambia cantidades');
 await input(cantidad(),2);assert.match(dialog().textContent,/15\.400/,'2 kg a $7700 deben mostrar $15400');await guardarCantidad();assert.equal(titulo(),'Lista de compras');
 assert.equal(borrador().items.filter(i=>i.producto==='asado').length,1);assert.deepEqual(borrador().items.find(i=>i.producto==='asado'),{producto:'asado',cantidad:2,fijo:true});await cerrar();

 // Producto existente en catálogo pero todavía fuera de la compra: cancelar no lo agrega.
 await click('Productos y precios');await input(document.querySelector('.catalogo-selector select'),'mollejas');const antes=structuredClone(borrador().items);
 await guardarCatalogo();assert.equal(titulo(),'Cantidad para tu juntada');assert.equal(cantidad().value,'');assert.deepEqual(borrador().items,antes);
 await click('Volver a la lista');assert.equal(titulo(),'Lista de compras');assert.deepEqual(borrador().items,antes);await cerrar();

 // Alta por cantidad explícita; fracciones exactas y errores locales sin peticiones extra.
 await click('Productos y precios');await input(document.querySelector('.catalogo-selector select'),'mollejas');await guardarCatalogo();const guardados=peticiones.length;
 for(const valor of ['',0,-.25,.1,.24999999,.2500001,31]){
  await input(cantidad(),valor);await guardarCantidad();assert.equal(titulo(),'Cantidad para tu juntada','No debe aceptar '+valor);assert.ok(dialog().querySelector('[role=alert]'),'Debe explicar cantidad inválida '+valor);assert.equal(borrador().items.some(i=>i.producto==='mollejas'),false);assert.equal(peticiones.length,guardados,'La cantidad se guarda en la juntada, no en el catálogo');
 }
 await input(cantidad(),.5);assert.match(dialog().textContent,/3\.850/);await guardarCantidad();assert.equal(titulo(),'Lista de compras');assert.deepEqual(borrador().items.find(i=>i.producto==='mollejas'),{producto:'mollejas',cantidad:.5,fijo:false});await cerrar();

 // Ruta Crear producto desde la lista, guardando y eligiendo cantidad para el producto seleccionado.
 await click('3 · Lista de compras');await click('+ Crear un producto nuevo');assert.equal(titulo(),'Productos y precios');
 const textos=document.querySelectorAll('.edicion-producto input[type=text]'),numeros=document.querySelectorAll('.edicion-producto input[type=number]');
 await input(textos[0],'Mollejas nuevas');await input(textos[1],'kg');await input(numeros[0],7700);await input(numeros[1],2);
 const incremento=[...document.querySelectorAll('.edicion-producto label')].find(l=>l.textContent.includes('Incremento permitido')).querySelector('select');await input(incremento,.25);
 await guardarCatalogo();const nuevo=catalogo.find(p=>p.nombre==='Mollejas nuevas');assert.ok(nuevo);assert.equal(titulo(),'Cantidad para tu juntada');assert.match(dialog().textContent,/Mollejas nuevas/);assert.equal(cantidad().value,'');assert.equal(borrador().items.some(i=>i.producto===nuevo.id),false);
 await click('Volver a la lista');assert.equal(titulo(),'Lista de compras');assert.equal(borrador().items.some(i=>i.producto===nuevo.id),false,'Cancelar cantidad de un producto recién creado no debe agregarlo a la compra');assert.ok(catalogo.some(p=>p.id===nuevo.id),'El producto sí permanece guardado en el catálogo');await cerrar();
 await click('Productos y precios');await input(document.querySelector('.catalogo-selector select'),nuevo.id);await guardarCatalogo();assert.equal(cantidad().value,'');
 await input(cantidad(),2);await guardarCantidad();assert.equal(titulo(),'Lista de compras');assert.deepEqual(borrador().items.find(i=>i.producto===nuevo.id),{producto:nuevo.id,cantidad:2,fijo:false});await cerrar();

 // Los rechazos de guardado conservan el editor, sus datos y la compra anterior.
 for(const status of [400,409]){
  await preparar();await click('Productos y precios');await input(document.querySelector('.edicion-producto input[type=number]'),8000);fallo=status;await guardarCatalogo();
  assert.equal(titulo(),'Productos y precios');assert.match(dialog().querySelector('[role=alert]').textContent,new RegExp('Rechazo de prueba '+status));assert.equal(document.querySelector('.edicion-producto input[type=number]').value,'8000');assert.deepEqual(borrador().items,inicial.items);assert.equal(document.querySelectorAll('[role=dialog]').length,1);assert.equal(button('Guardar y elegir cantidad').disabled,false);await cerrar();
 }

 // El guardado convencional continúa disponible y no abre una compra ni cambia cantidades.
 await preparar();await click('Productos y precios');await input(document.querySelector('.edicion-producto input[type=number]'),8100);await guardarCatalogo('Guardar productos y precios');
 assert.equal(dialog(),null);assert.equal(catalogo.find(p=>p.id==='asado').precio,8100);assert.deepEqual(borrador().items,inicial.items);
 await act(async()=>root.unmount());dom.window.close();console.log('OK: catálogo/cantidad, rutas global y crear, foco, subtotal, cancelación, fracciones exactas, fijo sin duplicados, rechazos 400/409 y guardado convencional.');
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
