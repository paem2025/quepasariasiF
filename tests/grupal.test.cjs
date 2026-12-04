// Compras grupales sin gustos: oráculo independiente y catálogos sintéticos por stdin.
// No lee ni escribe el catálogo, precios o borradores del usuario.
const assert=require('node:assert/strict'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const swipl=process.env.PROLOG_EXECUTABLE||(process.platform==='win32'?'C:/Program Files/swipl/bin/swipl.exe':'swipl');
const producto=(id,categoria,precio,porciones,paso=1,otros={})=>({id,nombre:id,categoria,precio,porciones,paso,unidad:'unidad',sinGluten:true,alcohol:false,dieta:'sin_clasificar',...otros});
const linea=(producto,cantidad,fijo=false)=>({producto,cantidad,fijo});
function ejecutar(p){const inicio=Date.now(),r=spawnSync(swipl,['-q','-s',path.join(root,'prolog/principal.pl'),'--','evaluar'],{input:JSON.stringify(p),encoding:'utf8',timeout:55000,maxBuffer:12*1024*1024,windowsHide:true});assert.equal(r.status,0,(r.stderr||String(r.error))+'\n'+JSON.stringify(p));return{datos:JSON.parse(r.stdout),ms:Date.now()-inicio}}
function pedido(catalogo,items,personas=3,resto={}){return{catalogo,items,personas,presupuesto:300,sinGluten:false,permitirQuitar:true,invitados:[],maxCambios:null,criterio:'satisfaccion',...resto}}
function verificar(p,a,{limitarPresupuesto=true,personas=p.personas}={}){
 const cantidades=new Map(a.productos.map(i=>[i.producto,i.cantidad]));assert.equal(cantidades.size,a.productos.length,'Una línea por producto');
 let centavos=0;const porciones={comida:0,bebida:0,postre:0,extra:0};
 for(const i of a.productos){const f=p.catalogo.find(f=>f.id===i.producto);assert.ok(f);assert.ok(i.cantidad>0&&i.cantidad<=30);assert.ok(Number.isInteger(i.cantidad/f.paso));assert.equal(i.subtotal,f.precio*i.cantidad);assert.equal(i.porciones,Math.floor(i.cantidad*f.porciones));assert.equal(i.categoria,f.categoria);if(p.sinGluten)assert.equal(f.sinGluten,true);centavos+=Math.round(i.subtotal*100);porciones[i.categoria]+=i.porciones}
 assert.equal(Math.round(a.costo*100),centavos);if(limitarPresupuesto)assert.ok(a.costo<=p.presupuesto);assert.ok(porciones.comida>=personas,'Comida insuficiente');assert.ok(porciones.bebida>=personas,'Bebida insuficiente');
 for(const l of p.items.filter(l=>l.fijo))assert.equal(cantidades.get(l.producto),l.cantidad,'Se modificó un fijo');
 const originales=new Map(p.items.map(l=>[l.producto,l.cantidad]));let cambios=0;for(const id of new Set([...originales.keys(),...cantidades.keys()]))if((originales.get(id)||0)!==(cantidades.get(id)||0))cambios++;
 assert.equal(a.cambios,cambios);if(p.maxCambios!==null)assert.ok(cambios<=p.maxCambios);assert.deepEqual(a.asignaciones,[],'Sin perfiles no inventa un reparto por nombres');assert.equal(a.preferenciasCumplidas,0);
}
// Cada candidato compra lo mínimo para un número entero de porciones o conserva la cantidad original.
// La bebida fija simplifica el oráculo: aquí se audita todo el espacio de comidas, no sustituciones de bebida.
function enumerar(p,personas=p.personas){
 const foods=p.catalogo.filter(f=>f.categoria==='comida'),bebida=p.catalogo.find(f=>f.categoria==='bebida'),original=new Map(p.items.map(l=>[l.producto,l.cantidad]));
 const bebidaCantidad=original.get(bebida.id),bebidaCosto=bebida.precio*bebidaCantidad*100;
 if(Math.floor(bebidaCantidad*bebida.porciones)<personas||p.sinGluten&&!bebida.sinGluten)return[];
 const dominios=foods.map(f=>{
  const previo=original.get(f.id)||0,opciones=new Set([0,previo]);for(let n=1;n<=personas;n++)opciones.add(Math.ceil(n/(f.porciones*f.paso))*f.paso);
  return[...opciones].filter(q=>q<=30&&(!p.sinGluten||f.sinGluten||q===0)&&(!p.items.some(l=>l.producto===f.id&&l.fijo)||q===previo));
 });
 const todas=[];function recorrer(i,qs,cap,costo,cambios){if(i===foods.length){if(cap>=personas&&(p.maxCambios===null||cambios<=p.maxCambios))todas.push({centavos:costo+bebidaCosto,cambios,qs:[...qs]});return}const f=foods[i];for(const q of dominios[i])recorrer(i+1,[...qs,q],cap+Math.floor(q*f.porciones),costo+Math.round(q*f.precio*100),cambios+(q!==(original.get(f.id)||0)?1:0))}recorrer(0,[],0,0,0);return todas;
}
const clave=(a,criterio)=>criterio==='costo'?[a.centavos,a.cambios]:[a.cambios,a.centavos];
const comparar=(a,b)=>a[0]-b[0]||a[1]-b[1];
const clavePlan=(a,criterio)=>clave({centavos:Math.round(a.costo*100),cambios:a.cambios},criterio);
let comprobaciones=0;
const casos=[];
for(let k=0;k<9;k++){
 const foods=[producto('a','comida',13+k,2,.25,{sinGluten:k%3!==0}),producto('b','comida',19+k,3,.5),producto('c','comida',23+k,1,1)];
 const catalogo=[...foods,producto('agua','bebida',7,20)];
 const items=[linea('a',k%2?2:1,k===7),...(k%3?[linea('b',.5)]:[]),linea('agua',1,true)];
 casos.push(pedido(catalogo,items,1+k%4,{presupuesto:[1,16,40,100][k%4],sinGluten:k%3===0,maxCambios:k===4?0:k===5?1:null}));
}
// Dos comidas originales sobredimensionadas: reducirlas es válido incluso con menos de seis líneas.
casos.push(pedido([producto('a','comida',20,2,.25),producto('b','comida',10,2,.5),producto('agua','bebida',7,20)],[linea('a',4),linea('b',3),linea('agua',1,true)],3,{presupuesto:30}));
for(const [indice,p]of casos.entries()){
 const posibles=enumerar(p),dentro=posibles.filter(a=>a.centavos<=p.presupuesto*100);
 for(const criterio of ['satisfaccion','costo','cambios']){
  const q={...p,criterio},d=ejecutar(q).datos,esperadas=dentro.map(a=>clave(a,criterio)).sort(comparar).slice(0,3);
  assert.deepEqual(d.alternativas.map(a=>clavePlan(a,criterio)),esperadas,'Top 3 contra enumeración, caso '+indice+' / '+criterio);
  assert.equal(new Set(d.alternativas.map(a=>JSON.stringify(a.productos.map(i=>[i.producto,i.cantidad]).sort()))).size,d.alternativas.length,'Las alternativas no repiten la compra');
  for(const a of d.alternativas)verificar(q,a);
  if(!dentro.length){
   if(posibles.length){const minimo=Math.min(...posibles.map(a=>a.centavos))/100;assert.equal(d.ampliacion?.costo,minimo,'Presupuesto mínimo independiente');assert.equal(d.ampliacion.presupuestoNecesario,Math.ceil(minimo));verificar(q,d.ampliacion,{limitarPresupuesto:false})}else assert.equal(d.ampliacion,null);
   let cubiertas=0;for(let n=1;n<p.personas;n++)if(enumerar(p,n).some(a=>a.centavos<=p.presupuesto*100))cubiertas=n;
   if(cubiertas){assert.equal(d.coberturaEstado,'completa');assert.equal(d.coberturaParcial.personasCubiertas,cubiertas,'La máxima cobertura usa las cantidades del subgrupo');assert.equal(d.coberturaParcial.personasSinCubrir,p.personas-cubiertas);verificar(q,d.coberturaParcial,{personas:cubiertas})}else{assert.equal(d.coberturaParcial,null);assert.equal(d.coberturaEstado,'sin_cobertura')}
  }
  comprobaciones++;
 }
}

// Sin gustos y con perfiles que aceptan todo deben compartir el mismo espacio de compras.
for(const p of [casos[2],casos[9]]){
 const perfil={...p,invitados:Array.from({length:p.personas},(_,i)=>({nombre:'Persona '+i,dieta:'sin_restriccion',gustos:Object.fromEntries(p.catalogo.filter(f=>f.categoria==='comida').map(f=>[f.id,'acepta']))}))};
 for(const criterio of ['satisfaccion','costo','cambios']){
  const grupo=ejecutar({...p,criterio}).datos,conPerfiles=ejecutar({...perfil,criterio}).datos;
  assert.deepEqual(grupo.alternativas.map(a=>clavePlan(a,criterio)),conPerfiles.alternativas.map(a=>clavePlan(a,criterio)),'Activar gustos que aceptan todo no cambia las métricas óptimas');
 }
}

// Reconstrucción explícita de la captura: compra original $65301 y mínimo anterior erróneo $62101.
// Los fijos dejan $13101 de bebidas/extras y las seis porciones mínimas cuestan $14500.
const capturaCatalogo=[producto('asado','comida',12000,5,1),producto('pollo','comida',6000,2,.25),producto('choripan','comida',10000,4,.25,{sinGluten:false}),producto('hamburguesa_vegetal','comida',5000,2,1,{sinGluten:false}),producto('provoleta','comida',7000,2),producto('agua','bebida',1600,4),producto('cerveza','bebida',2400,2,1,{alcohol:true,sinGluten:false}),producto('gaseosa','bebida',3000,4),producto('fernet','bebida',1,10,1,{alcohol:true}),producto('carbon','extra',4000,0),producto('hielo','extra',2000,0),producto('pan','extra',2500,0,.25,{sinGluten:false}),producto('ensalada','extra',3500,0),producto('helado','postre',8000,4,.25,{sinGluten:false}),producto('fruta','postre',3000,4,.25)];
const captura=pedido(capturaCatalogo,[linea('asado',2),linea('choripan',1),linea('hamburguesa_vegetal',3),linea('cerveza',2),linea('gaseosa',1,true),linea('carbon',1,true),linea('hielo',1,true),linea('pan',1,true),linea('fernet',1,true)],6,{presupuesto:60000,criterio:'costo'});
const capturada=ejecutar(captura).datos;assert.equal(capturada.costo,65301);assert.equal(capturada.alternativas[0].costo,27601,'No debe conservar las porciones sobrantes del plan original');for(const a of capturada.alternativas)verificar(captura,a);
const justa={...captura,presupuesto:27601},alcanza=ejecutar(justa).datos;assert.ok(alcanza.alternativas.length);verificar(justa,alcanza.alternativas[0]);
const falta={...captura,presupuesto:27600},insuficiente=ejecutar(falta).datos;assert.equal(insuficiente.alternativas.length,0);assert.equal(insuficiente.ampliacion.costo,27601);assert.equal(insuficiente.coberturaParcial.personasCubiertas,5);verificar(falta,insuficiente.coberturaParcial,{personas:5});

// Variedad amplia con veinte asistentes: la cota de costo se obtiene por precio mínimo por porción.
const foods=Array.from({length:20},(_,i)=>producto('comida_'+i,'comida',1000+i*200,2,.25));
const amplio=pedido([...foods,producto('agua','bebida',1000,20),...Array.from({length:10},(_,i)=>producto('bebida_'+i,'bebida',2000+i*100,20)),...Array.from({length:10},(_,i)=>producto('postre_'+i,'postre',1500+i*100,4)),...Array.from({length:20},(_,i)=>producto('extra_'+i,'extra',500+i*100,0))],[...foods.map(f=>linea(f.id,1)),linea('agua',1,true)],20,{presupuesto:11000,criterio:'costo'});
const grande=ejecutar(amplio);assert.equal(grande.datos.alternativas[0].costo,11000,'Veinte porciones a $500 más agua fija de $1000');for(const a of grande.datos.alternativas)verificar(amplio,a);assert.equal(grande.datos.alternativas[0].productos.find(p=>p.producto==='comida_0').cantidad,10);
const bajo={...amplio,presupuesto:10500},parcial=ejecutar(bajo);assert.equal(parcial.datos.alternativas.length,0);assert.equal(parcial.datos.ampliacion.costo,11000);assert.equal(parcial.datos.coberturaParcial.personasCubiertas,19);verificar(bajo,parcial.datos.coberturaParcial,{personas:19});
console.log('OK: '+comprobaciones+' óptimos grupales contra enumeración, top 3, kilos, fijos, gluten, cambios, presupuesto mínimo y cobertura; equivalencia sin gustos/todos aceptan y 20 personas con '+amplio.catalogo.length+' productos ('+grande.ms+' ms).');
