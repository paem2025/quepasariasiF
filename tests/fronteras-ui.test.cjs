// Casos adversos de identificadores y estado: sin servidor ni catálogo del usuario.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {createRequire}=require('node:module'),{JSDOM}=require('jsdom');
const esbuild=createRequire(require.resolve('vite/package.json'))('esbuild');
async function main(){
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
 global.window=dom.window;global.document=dom.window.document;global.localStorage=dom.window.localStorage;global.HTMLElement=dom.window.HTMLElement;
 Object.defineProperty(global,'navigator',{value:dom.window.navigator,configurable:true});global.IS_REACT_ACT_ENVIRONMENT=true;
 window.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
 const src=path.resolve(__dirname,'../src'),app=fs.readFileSync(path.join(src,'main.jsx'),'utf8').replace("createRoot(document.getElementById('root')).render(<App/>);",'');
 const out=esbuild.buildSync({stdin:{contents:app+"\nimport {act} from 'react';globalThis.fronteras={React,act,createRoot,App,CatalogoEditor,InformeNegociacion,cargar,valorGusto};",resolveDir:src,loader:'jsx'},bundle:true,write:false,platform:'node',format:'cjs',loader:{'.css':'empty'}});
 const mod=new Module(path.join(__dirname,'fronteras-bundle.cjs'));mod.paths=module.paths;mod._compile(out.outputFiles[0].text,mod.id);
 const {React,act,createRoot,App,CatalogoEditor,InformeNegociacion,cargar,valorGusto}=global.fronteras,h=React.createElement,root=createRoot(document.getElementById('root'));
 const render=child=>act(async()=>root.render(child));
 const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(text)||b.getAttribute('aria-label')===text);
 const click=async text=>{const b=button(text);assert.ok(b,text);await act(async()=>b.click())};
 const input=async(n,v)=>{assert.ok(n);await act(async()=>{Object.getOwnPropertyDescriptor(n.tagName==='SELECT'?window.HTMLSelectElement.prototype:window.HTMLInputElement.prototype,'value').set.call(n,String(v));n.dispatchEvent(new window.Event(n.tagName==='SELECT'?'change':'input',{bubbles:true}))})};
 const submit=form=>act(async()=>form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
 const food=id=>({id,nombre:'Plato '+id,categoria:'comida',precio:100,unidad:'kg',porciones:2,dieta:'vegano',paso:.25,sinGluten:true,alcohol:false});
 const agua={...food('agua'),nombre:'Agua',categoria:'bebida',unidad:'botella',paso:1};
 const catalogo=['constructor','nombre','dieta','gustos','asado'].map(food).concat(agua);
 let guardado=null,put=null;
 global.fetch=async(url,opt={})=>{if(opt.method==='PUT'){put=JSON.parse(opt.body);return new Response(JSON.stringify(put.productos),{headers:{'X-Catalogo-Version':'v2'}})}return new Response(JSON.stringify(catalogo),{headers:{'X-Catalogo-Version':'v1'}})};
 await render(h(CatalogoEditor,{catalogo,version:'v1',items:[],onVolver:()=>{},onGuardado:(p,v,compra)=>{guardado=compra}}));
 assert.match(document.querySelector('.catalogo-total').textContent,/0 productos/,'Un producto constructor no se agrega por heredar Object.constructor');
 assert.equal(document.querySelector('.cantidad-en-catalogo input').value,'');assert.equal(button('Guardar productos y compra').disabled,true);await submit(document.querySelector('form'));assert.equal(guardado,null,'Guardar sin cambios no debe invocar la actualización');assert.equal(put,null,'Guardar sin cambios no debe enviar el catálogo');
 await click('Agregar Plato constructor a la compra');assert.equal(document.querySelector('.cantidad-en-catalogo input').value,'1','Agregar admite IDs que coinciden con propiedades heredadas');assert.equal(document.querySelectorAll('.catalogo-productos [data-producto="constructor"]').length,1);await click('Quitar Plato constructor de la compra');assert.equal(document.querySelector('.cantidad-en-catalogo input').value,'');
 await input(document.querySelector('.cantidad-en-catalogo input'),.25);await submit(document.querySelector('form'));assert.deepEqual(guardado,[{producto:'constructor',cantidad:.25,fijo:false}]);
 await render(null);await render(h(CatalogoEditor,{catalogo:put.productos,version:'v2',items:guardado,onVolver:()=>{},onGuardado:(p,v,compra)=>{guardado=compra}}));
 await input(document.querySelector('.cantidad-en-catalogo input'),'');await submit(document.querySelector('form'));assert.deepEqual(guardado,[],'Borrar una cantidad quita constructor normalmente');
 await render(null);
 for(const id of ['constructor','nombre','dieta','gustos'])assert.equal(valorGusto({nombre:'Paul',dieta:'vegano',gustos:{}},id),'rechaza','Un campo de perfil no es un gusto por un alimento: '+id);
 assert.equal(valorGusto({nombre:'Paul',gustos:{constructor:'prefiere'}},'constructor'),'prefiere');
 const borrador={nombre:'Prueba adversa',personas:1,sinGluten:false,permitirQuitar:true,gustos:true,invitados:[{nombre:'Paul',dieta:'vegano',gustos:{asado:'acepta'}}],items:[{producto:'asado',cantidad:1,fijo:false},{producto:'agua',cantidad:1,fijo:false}]};
 localStorage.setItem('whatif-borrador-v4',JSON.stringify(borrador));await render(h(App));await click('2 · Invitados');
 for(const id of ['nombre','dieta','gustos','constructor']){
  const gusto=document.querySelector('select[aria-label="Paul: Plato '+id+'"]');assert.equal(gusto.value,'rechaza');await input(gusto,'prefiere');
  const estado=JSON.parse(localStorage.getItem('whatif-borrador-v4'));assert.equal(estado.invitados[0].nombre,'Paul','Editar comida '+id+' no debe renombrar a la persona');assert.equal(estado.invitados[0].dieta,'vegano');assert.equal(estado.invitados[0].gustos[id],'prefiere');
 }
 await click('Listo');await submit(document.querySelector('#root form'));assert.ok(document.querySelector('.laboratorio'));
 await render(null);
 for(const json of ['null','{}','[]','false','{','{"items":null}',JSON.stringify({...borrador,personas:null,invitados:[null,{},42],items:[null,{},42,{producto:'agua',cantidad:1}]})]){localStorage.clear();localStorage.setItem('whatif-borrador-v4',json);const recuperado=cargar();assert.ok(Array.isArray(recuperado.items));assert.ok(Array.isArray(recuperado.invitados));await render(h(App));assert.ok(document.querySelector('main'));await render(null)}


 // Bajar temporalmente el grupo y editar a uno no destruye los perfiles que se conservan en el borrador.
 const trio={...borrador,personas:3,invitados:[borrador.invitados[0],{nombre:'Tiziano',dieta:'vegetariano',gustos:{asado:'prefiere'}},{nombre:'Juan',dieta:'sin_restriccion',gustos:{asado:'acepta'}}]};
 localStorage.setItem('whatif-borrador-v4',JSON.stringify(trio));await render(h(App));await click('Mi juntada');await input(document.querySelector('.config input[type=number]'),1);await click('Listo');await click('2 · Invitados');await input(document.querySelector('input[aria-label="Nombre del invitado 1"]'),'Paul editado');await click('Listo');await click('Mi juntada');await input(document.querySelector('.config input[type=number]'),3);await click('Listo');await click('2 · Invitados');assert.equal(document.querySelector('input[aria-label="Nombre del invitado 2"]').value,'Tiziano');assert.equal(document.querySelector('input[aria-label="Nombre del invitado 3"]').value,'Juan');assert.equal(document.querySelector('select[aria-label="Alimentación de Tiziano"]').value,'vegetariano');await render(null);
 // Una respuesta fallida no borra el borrador ni deja una pantalla sin controles.
 for(const respuesta of [null,[],{message:'un objeto de error en HTTP 200'},[null],[{id:'asado'}]]){
  localStorage.setItem('whatif-borrador-v4',JSON.stringify(borrador));global.fetch=async()=>new Response(JSON.stringify(respuesta),{headers:{'X-Catalogo-Version':'roto'}});
  await render(h(App));await click('3 · Lista');assert.ok(document.querySelector('[role=dialog] [role=alert]'),'Debe explicar un catálogo inválido');assert.deepEqual(JSON.parse(localStorage.getItem('whatif-borrador-v4')).items,borrador.items,'El catálogo inválido no borra cantidades guardadas');
  assert.equal(button('+ Crear un producto nuevo').disabled,true,'No permite crear sobre un catálogo que todavía no se pudo cargar');
  global.fetch=async()=>new Response(JSON.stringify(catalogo),{headers:{'X-Catalogo-Version':'recuperado'}});await click('Reintentar');assert.ok(document.querySelector('.catalogo .producto'));assert.equal(button('+ Crear un producto nuevo').disabled,false);await render(null);
 }
 localStorage.setItem('whatif-borrador-v4',JSON.stringify(borrador));let modo='roto',peticion=null;
 global.fetch=async(url,opt={})=>{if(opt.method!=='POST')return new Response(JSON.stringify(catalogo),{headers:{'X-Catalogo-Version':'actual'}});peticion=JSON.parse(opt.body);return modo==='roto'?new Response(JSON.stringify({alternativas:null})):modo==='conflicto'?new Response(JSON.stringify({message:'El catálogo cambió en otra ventana.'}),{status:409}):new Response(JSON.stringify({alternativas:[],problemas:[],criterio:'Prueba'}))};
 await render(h(App));await submit(document.querySelector('#root form'));await input(document.querySelector('.pregunta-presupuesto input'),100);await submit(document.querySelector('.laboratorio form'));assert.match(document.querySelector('#root [role=alert]').textContent,/respuesta|formato/i);assert.equal(document.querySelector('.laboratorio fieldset').disabled,false);assert.equal(button('Volver a ver el resultado'),undefined,'No archiva respuestas inválidas como resultados');

 const compraMinima={costo:100,productos:[]},baseIncompleta={alternativas:[],problemas:[],criterio:'Prueba'};
 for(const respuesta of [
  {...baseIncompleta,diagnostico:{condiciones:{}}},
  {...baseIncompleta,diagnostico:{causas:[null]}},
  {...baseIncompleta,reparaciones:[{condiciones:[],plan:null}]},
  {...baseIncompleta,reparaciones:[{condiciones:null,plan:compraMinima}]},
  {...baseIncompleta,pareto:[{...compraMinima,asignaciones:{}}]},
  {...baseIncompleta,alternativas:[{...compraMinima,productos:[null]}]},
  {...baseIncompleta,ampliacion:{...compraMinima,presupuestoNecesario:null}},
  {...baseIncompleta,siguienteOpcion:{...compraMinima,presupuestoNecesario:200,productos:[null]}},
  {...baseIncompleta,diagnostico:{condiciones:[],testigos:[{sin:'presupuesto',plan:null}]}}
 ]){
  const previo=global.fetch;global.fetch=async(url,opt={})=>opt.method==='POST'?new Response(JSON.stringify(respuesta)):previo(url,opt);
  await submit(document.querySelector('.laboratorio form'));assert.match(document.querySelector('#root [role=alert]').textContent,/respuesta|formato/i);assert.equal(document.querySelector('[role=dialog]'),null);assert.equal(button('Volver a ver el resultado'),undefined,'No guarda una respuesta incompleta en el historial');global.fetch=previo;
 }
 modo='conflicto';await submit(document.querySelector('.laboratorio form'));assert.match(document.querySelector('#root [role=alert]').textContent,/catálogo cambió/);assert.equal(document.querySelector('[role=dialog]'),null);
 modo='correcto';await submit(document.querySelector('.laboratorio form'));assert.equal(peticion.versionCatalogo,'actual');assert.match(document.querySelector('[role=dialog]').textContent,/no hay una opción para todos/);await render(null);

 // El contrato permite compras sin asignaciones: comparación muestra el caso grupal.
 await render(h(InformeNegociacion,{datos:{alternativas:[compraMinima],pareto:[compraMinima]},personas:1,renderPlan:()=>null}));await click('Comparación');assert.match(document.querySelector('.comparacion tbody').textContent,/Sin gustos/);await render(null);
 localStorage.clear();await act(async()=>root.unmount());dom.window.close();console.log('OK: IDs válidos sin colisiones, perfiles preservados al reducir/ampliar, borradores corruptos, catálogo/respuesta inválidos, reintento y error 409 sin perder la juntada.');
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
