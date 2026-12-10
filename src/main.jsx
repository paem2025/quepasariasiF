import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';
import './styles.css';
import {mensajeErrorApi,validarCatalogoApi,validarResultadoApi} from './api.js';
import {explicarSinAcuerdo} from './diagnostico.js';
import DetalleAcuerdo from './DetalleAcuerdo.jsx';
import CerebroProlog,{CerebroCalculando} from './CerebroProlog.jsx';
import {ejemplosRapidos,prepararEjemplo,vaquitaEjemplo} from './ejemplos.js';
import ResultadoSimple from './ResultadoSimple.jsx';
import Modal from './Modal.jsx';
import CatalogoEditor from './CatalogoEditor.jsx';
import Traza from './Traza.jsx';
import {MAX_VAQUITA,repartirVaquita} from './vaquita.js';
import {ControlesNegociacion,InformeNegociacion,configuracionInicial,nombresCriterio} from './Negociacion.jsx';
const dinero=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2,minimumFractionDigits:0}).format(n);
const vacio={nombre:'La juntada del grupo',personas:6,sinGluten:false,permitirQuitar:true,gustos:false,invitados:[],items:[]};
const ejemplo={...vacio,nombre:'El asado del sábado',items:[{producto:'asado',cantidad:2,fijo:true},{producto:'choripan',cantidad:0.5,fijo:false},{producto:'cerveza',cantidad:2,fijo:false},{producto:'gaseosa',cantidad:1,fijo:false},{producto:'helado',cantidad:2,fijo:false},{producto:'carbon',cantidad:1,fijo:true},{producto:'hielo',cantidad:1,fijo:false}]};
function valorGusto(g,id){const valor=Object.hasOwn(g.gustos||{},id)?g.gustos[id]:['asado','pollo','choripan'].includes(id)?g[id]:undefined;return ['prefiere','acepta','rechaza'].includes(valor)?valor:'rechaza'}
function perfiles(n,anteriores=[]){const cantidad=Number(n);return Array.from({length:Number.isInteger(cantidad)&&cantidad>=1&&cantidad<=20?cantidad:0},(_,i)=>anteriores[i]||{nombre:`Invitado ${i+1}`,asado:'acepta',pollo:'acepta',choripan:'acepta'})}
// Los perfiles fuera de la cantidad activa quedan en el borrador para poder ampliar el grupo sin perder nombres ni dietas.
function perfilesDelBorrador(p){const n=Number(p.personas),activo=Number.isInteger(n)&&n>=1&&n<=20?n:0;return perfiles(Math.max(activo,p.invitados.length),p.invitados)}
const ejemploGustos={...ejemplo,gustos:true,invitados:[
 {nombre:'Juan',asado:'rechaza',pollo:'prefiere',choripan:'acepta'},
 {nombre:'Pedro',asado:'prefiere',pollo:'rechaza',choripan:'acepta'},
 {nombre:'Ana',asado:'prefiere',pollo:'acepta',choripan:'acepta'},
 {nombre:'Lucas',asado:'rechaza',pollo:'prefiere',choripan:'acepta'},
 {nombre:'Cami',asado:'acepta',pollo:'acepta',choripan:'prefiere'},
 {nombre:'Beto',asado:'acepta',pollo:'acepta',choripan:'prefiere'}]};
function dietaCompatible(g,p){const d=g.dieta||'sin_restriccion';return d==='sin_restriccion'||(d==='vegetariano'&&['vegetariano','vegano'].includes(p.dieta))||(d==='vegano'&&p.dieta==='vegano')}
ejemploGustos.invitados[3]={...ejemploGustos.invitados[3],dieta:'vegano',gustos:{asado:'rechaza',pollo:'rechaza',choripan:'rechaza',provoleta:'rechaza',hamburguesa_vegetal:'prefiere'}};
ejemploGustos.invitados[4]={...ejemploGustos.invitados[4],dieta:'vegetariano',gustos:{asado:'rechaza',pollo:'rechaza',choripan:'rechaza',provoleta:'prefiere',hamburguesa_vegetal:'acepta'}};
function cargar(){
 try{
  const moderno=localStorage.getItem('whatif-borrador-v4');
  const p=JSON.parse(moderno||localStorage.getItem('whatif-borrador-v3')||localStorage.getItem('whatif-plan-v2'));
  if(!p||!Array.isArray(p.items))return vacio;
  const vistos=new Set(),valores=['prefiere','acepta','rechaza'];
  const items=p.items.filter(i=>i&&typeof i.producto==='string'&&i.producto&&!vistos.has(i.producto)&&vistos.add(i.producto)).map(i=>{
   const cantidad=Number.isFinite(i.cantidad)?(!moderno&&i.producto==='choripan'?i.cantidad/2:i.cantidad):'';
   return{producto:i.producto,cantidad,fijo:i.fijo===true};
  });
  const invitados=(Array.isArray(p.invitados)?p.invitados:[]).slice(0,20).map((g,i)=>{
   const perfil=g&&typeof g==='object'?g:{};
   const gustos=perfil.gustos&&typeof perfil.gustos==='object'&&!Array.isArray(perfil.gustos)?perfil.gustos:{};
   return{nombre:typeof perfil.nombre==='string'?perfil.nombre.slice(0,60):`Invitado ${i+1}`,dieta:['sin_restriccion','vegetariano','vegano'].includes(perfil.dieta)?perfil.dieta:'sin_restriccion',gustos:Object.fromEntries(Object.entries({...Object.fromEntries(['asado','pollo','choripan'].filter(id=>valores.includes(perfil[id])).map(id=>[id,perfil[id]])),...gustos}).map(([id,v])=>[id,valores.includes(v)?v:'rechaza']))};
  });
  // Los números en edición se conservan para corregirlos: no deben borrar toda la juntada al recargar.
  return{...vacio,nombre:typeof p.nombre==='string'?p.nombre.slice(0,80):vacio.nombre,personas:p.personas===''||Number.isFinite(p.personas)?p.personas:'',sinGluten:p.sinGluten===true,permitirQuitar:p.permitirQuitar!==false,gustos:p.gustos===true,invitados,items};
 }catch{return vacio}
}
function Productos({items}){return <ul>{items.map(i=><li key={i.producto}><span>{i.cantidad} × {i.nombre}<small>{i.unidad}{i.fijo?' · No se toca':''}</small></span><strong>{dinero(i.subtotal)}</strong></li>)}</ul>}
function App(){
 const[borrador,setBorrador]=useState(cargar),[plan,setPlan]=useState(null),[vista,setVista]=useState('armar');
 const[catalogo,setCatalogo]=useState([]),[versionCatalogo,setVersionCatalogo]=useState(null),[aporte,setAporte]=useState(''),[consulta,setConsulta]=useState(null),[historial,setHistorial]=useState([]);
 const[error,setError]=useState(''),[cargando,setCargando]=useState(false),[catalogoError,setCatalogoError]=useState(''),[revision,setRevision]=useState(0);
 const laboratorio=useRef(null),editor=useRef(null);
 const [popup,setPopup]=useState(null),[categoriaActiva,setCategoriaActiva]=useState('comida');
 const [seleccionResultado,setSeleccionResultado]=useState({seccion:'actual',indice:0});
 const [mensajeCatalogo,setMensajeCatalogo]=useState('');
 useEffect(()=>{setSeleccionResultado({seccion:'actual',indice:0})},[consulta]);
 const abrir=(tipo)=>{setError('');setMensajeCatalogo('');setPopup(tipo)};
 const[negociacion,setNegociacion]=useState({criterio:'satisfaccion',maxCambios:'',permitirQuitar:true,fijos:{}});
 useEffect(()=>{let activo=true;setCatalogoError('');fetch('/api/catalogo').then(async r=>{if(!r.ok)throw new Error('No pudimos cargar el catálogo. Revisá el backend y Prolog.');const c=validarCatalogoApi(await r.json());return {productos:c,version:r.headers.get("X-Catalogo-Version")}}).then(({productos:c,version})=>{if(activo){setVersionCatalogo(version);setCatalogo(c);setBorrador(p=>({...p,items:p.items.filter(i=>c.some(x=>x.id===i.producto))}))}}).catch(e=>{if(activo)setCatalogoError(e.message)});return()=>{activo=false}},[revision]);
 useEffect(()=>{try{localStorage.setItem('whatif-borrador-v4',JSON.stringify(borrador))}catch{}},[borrador]);
 useEffect(()=>{if(vista==='simular'&&plan)laboratorio.current?.focus();else if(vista==='armar')editor.current?.focus()},[vista,plan]);
 function cambiar(c,v){setMensajeCatalogo('');setBorrador(p=>{if(c!=='personas')return{...p,[c]:v};const cantidad=v===''?'':Number(v);const valida=Number.isInteger(cantidad)&&cantidad>=1&&cantidad<=20;return{...p,personas:cantidad,invitados:valida?perfiles(Math.max(cantidad,p.invitados.length),p.invitados):p.invitados}});setError('')}
 function activarGustos(valor){setBorrador(p=>({...p,gustos:valor,invitados:perfilesDelBorrador(p)}));setError('')}
 const comidas=catalogo.filter(p=>p.categoria==='comida');
 function catalogoGuardado(productos,version,compra){
  const nuevos=productos.filter(p=>!catalogo.some(anterior=>anterior.id===p.id));
  const soloCatalogo=nuevos.filter(p=>!compra?.some(i=>i.producto===p.id));
  setMensajeCatalogo(`Tu compra tiene ${(compra??borrador.items).length} productos.`+(soloCatalogo.length?` ${soloCatalogo.length===1?soloCatalogo[0].nombre+' quedó':soloCatalogo.length+' productos nuevos quedaron'} en el catálogo, sin incluir en la compra.`:'')+(borrador.gustos&&nuevos.some(p=>p.categoria==='comida')?' Revisá los gustos de los invitados para las comidas nuevas.':''));
  setCatalogo(productos);setVersionCatalogo(version);setPlan(null);setConsulta(null);setHistorial([]);setAporte('');setError('');setVista('armar');setPopup(null);
  const foods=productos.filter(p=>p.categoria==='comida');
  setBorrador(p=>({...p,items:(compra??p.items).filter(i=>productos.some(c=>c.id===i.producto)),invitados:perfilesDelBorrador(p).map(g=>({...g,gustos:Object.fromEntries(foods.map(f=>[f.id,comidas.some(c=>c.id===f.id)?valorGusto(g,f.id):'rechaza']))}))}));
 }
 function cambiarInvitado(index,campo,valor,esGusto=false){setBorrador(p=>({...p,invitados:perfilesDelBorrador(p).map((g,i)=>i===index?(!esGusto?{...g,[campo]:valor}:{...g,gustos:{...Object.fromEntries(comidas.map(c=>[c.id,valorGusto(g,c.id)])),[campo]:valor}}):g)}));setError('')}
 function actualizar(id,c,v){cambiar('items',borrador.items.map(i=>i.producto===id?{...i,[c]:v}:i))}
 function agregar(id){cambiar('items',[...borrador.items,{producto:id,cantidad:1,fijo:false}])}
 function quitar(id){cambiar('items',borrador.items.filter(i=>i.producto!==id))}
 const detalle=items=>items.map(i=>{const p=catalogo.find(p=>p.id===i.producto);return{...i,nombre:p?.nombre||i.producto,unidad:p?.unidad||'',categoria:p?.categoria,subtotal:(p?.precio||0)*i.cantidad}});
 const seleccion=detalle(borrador.items),total=seleccion.reduce((s,i)=>s+i.subtotal,0);
 function usarEjemplo(e,factor){
  try{
   const base=prepararEjemplo(e,catalogo),{total,...borradorNuevo}=base;
   const copia={...borradorNuevo,total,versionCatalogo,productos:detalle(base.items)};
   setBorrador(borradorNuevo);setPlan(copia);setNegociacion(configuracionInicial(copia));
   setAporte(String(Math.min(Math.floor(MAX_VAQUITA/copia.personas),repartirVaquita(vaquitaEjemplo(total,factor),copia.personas).aporte)));setConsulta(null);setHistorial([]);setError('');setVista('simular');setPopup(null);
  }catch(err){setError(err.message)}
 }
 function cargarJuntada(e){e.preventDefault();

  if(borrador.items.some(i=>{const p=catalogo.find(p=>p.id===i.producto);return !Number.isFinite(i.cantidad)||i.cantidad<=0||i.cantidad>30||p&&!Number.isInteger(i.cantidad/(p.paso||1))})){setPopup('productos');setError('Revisá las cantidades y los incrementos permitidos de cada producto.');return}
  if(!Number.isInteger(borrador.personas)||borrador.personas<1||borrador.personas>20){setPopup('datos');setError('Ingresá una cantidad entera de personas entre 1 y 20.');return}
  if(borrador.items.some(i=>!catalogo.some(p=>p.id===i.producto))){setError('Hay un producto fuera del catálogo. Quitalo antes de cargar.');return}
  if(!['comida','bebida'].every(cat=>seleccion.some(i=>i.categoria===cat))){setError('Agregá al menos una comida y una bebida para poder explorar la juntada.');return}
  const invitados=borrador.gustos?perfiles(borrador.personas,borrador.invitados).map(g=>({nombre:g.nombre.trim(),dieta:g.dieta||'sin_restriccion',gustos:Object.fromEntries(comidas.map(c=>[c.id,valorGusto(g,c.id)]))})):[];
  if(invitados.some(g=>!g.nombre||comidas.every(c=>g.gustos[c.id]==='rechaza'))){setPopup('invitados');setError('Cada invitado necesita un nombre y al menos una comida que acepte.');return}
  const copia={...borrador,invitados,versionCatalogo,nombre:borrador.nombre.trim()||vacio.nombre,items:borrador.items.map(i=>({...i})),productos:seleccion,total};
  setPlan(copia);setNegociacion(configuracionInicial(copia));setAporte('');setConsulta(null);setHistorial([]);setError('');setVista('simular');setPopup(null);
 }
 function cambiarNegociacion(c,v){setNegociacion(n=>({...n,[c]:v}));setConsulta(null);setError('')}
 function autorizarReparacion(r){setNegociacion(n=>{const nuevo={...n,fijos:{...n.fijos}};for(const c of r.condiciones){if(c.tipo==='fijo')nuevo.fijos[c.producto]=false;if(c.tipo==='opcionales')nuevo.permitirQuitar=true;if(c.tipo==='maxCambios')nuevo.maxCambios=''}return nuevo});setConsulta(null);setError('')}
 function cambiarAporte(v){setAporte(v);setConsulta(null);setError('')}
 function cambiarPresupuesto(v){const reparto=repartirVaquita(v,plan.personas);if(reparto.superaLimite){setError('Ese total requiere un aporte que supera el máximo admitido para este grupo.');return}cambiarAporte(String(reparto.aporte))}
 async function evaluar(e){e.preventDefault();if(!plan)return;const monto=Number(aporte)*plan.personas;
  if(!Number.isInteger(Number(aporte))||Number(aporte)<1||monto>MAX_VAQUITA){setError(`Ingresá un aporte por persona en pesos enteros entre $1 y ${dinero(Math.floor(MAX_VAQUITA/plan.personas))}.`);return}
  if(negociacion.maxCambios!==''&&(!Number.isInteger(Number(negociacion.maxCambios))||Number(negociacion.maxCambios)<0)){setPopup('negociacion');setError('El máximo de productos a modificar debe ser un entero desde 0, o quedar vacío para no limitarlo.');return}
  setCargando(true);setConsulta(null);setError('');setPopup('busqueda');try{
   const ajuste={...negociacion,fijos:{...negociacion.fijos}};
   const pedido={personas:plan.personas,presupuesto:monto,sinGluten:plan.sinGluten,permitirQuitar:ajuste.permitirQuitar,items:plan.items.map(i=>({...i,fijo:Boolean(ajuste.fijos[i.producto])})),invitados:plan.invitados||[],versionCatalogo:plan.versionCatalogo,criterio:ajuste.criterio,maxCambios:ajuste.maxCambios===''?null:Number(ajuste.maxCambios)};
   const r=await fetch('/api/pedidos/evaluar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pedido)});
   if(!r.ok)throw new Error(await mensajeErrorApi(r,r.status===409?'Los productos o precios cambiaron. Recargá la página y volvé a cargar la juntada.':r.status===504?'La búsqueda tardó demasiado. Probá con menos productos.':r.status===503?'Revisá que SWI-Prolog esté disponible.':r.status===400?'Revisá cantidades, personas, presupuesto y perfiles de invitados.':'No pudimos analizar el plan. Revisá el backend.'));
   const datos=validarResultadoApi(await r.json());const escenario={id:JSON.stringify([monto,ajuste]),presupuesto:monto,datos,negociacion:ajuste};setConsulta(escenario);setPopup(actual=>actual==='busqueda'?'resultado':actual);setHistorial(h=>[escenario,...h.filter(x=>x.id!==escenario.id)].slice(0,6));
  }catch(e){setPopup(actual=>actual==='busqueda'?null:actual);setError(e instanceof TypeError?'No hay conexión con el backend.':e.message)}finally{setCargando(false)}
 }
 function recordar(h){setNegociacion(h.negociacion);setAporte(String(h.presupuesto/plan.personas));setConsulta(h);setError('');setPopup('resultado')}
 function editar(){setError('');setVista('armar')}
 const categorias={comida:'A la parrilla',bebida:'Para brindar',postre:'El final dulce',extra:'Que no falte'};
 const monto=plan?Number(aporte)*plan.personas:0,resultado=consulta?.datos;
 const maxAporte=plan?Math.floor(MAX_VAQUITA/plan.personas):MAX_VAQUITA;
 const sinAcuerdo=resultado&&!resultado.alternativas.length?explicarSinAcuerdo(resultado):null;
 const rangoMax=plan?Math.min(maxAporte,Math.max(1000,Math.ceil(plan.total*1.25/plan.personas/1000)*1000,Number(aporte)||0)):1000;
 const atajos=plan?[...new Map([0.5,0.75,1].map(f=>{const calculado=Math.max(1,repartirVaquita(plan.total*f,plan.personas).aporte),valor=Math.min(maxAporte,calculado);return[valor,{valor,etiqueta:calculado>maxAporte?'máximo por consulta':f===1?'el plan completo':`${f*100}% del plan`}] })).values()]:[];
 function tarjeta(a,index,ampliacion=false,etiqueta=null){return <DetalleAcuerdo acuerdo={a} personas={plan.personas} gustos={plan.gustos} originales={plan.productos} totalOriginal={plan.total} presupuesto={consulta?.presupuesto} mostrarSaldo={!ampliacion&&!a.presupuestoNecesario} ampliacion={ampliacion} etiqueta={etiqueta||(a.personasSinCubrir?'Escenario con menos asistentes':a.presupuestoNecesario||ampliacion?'Con otro aporte':index===0?'Opción recomendada':'Opción '+(index+1))}/>}
 return <main><header><div className="marca">LA JUNTADA ES UNA. LOS ESCENARIOS, MUCHOS.</div><h1>¿Qué pasaría <em>si…?</em></h1><p>Primero lo que soñaron en el grupo. Después, lo que realmente hay en la vaquita.</p></header>
 <div className="navegacion"><button type="button" disabled={cargando||!catalogo.length} onClick={()=>abrir('ejemplos')}>Ejemplos listos para probar</button><button type="button" disabled={cargando} aria-haspopup="dialog" onClick={()=>{setVista('armar');abrir('datos')}}>Mi juntada</button><button type="button" disabled={cargando||!catalogo.length} onClick={()=>{setError('');setPopup('catalogo')}}>Productos y precios</button></div>
 {popup==='ejemplos'&&<Modal titulo="Elegí una juntada de ejemplo" onCerrar={()=>setPopup(null)}><p>Incluyen nombres, gustos, dietas, cantidades y una vaquita. Al elegir uno se reemplaza la juntada actual; después podés editar todo. Se usan tus precios y rendimientos actuales.</p><div className="ejemplos-rapidos">{ejemplosRapidos.map(e=>{
 let base,motivo;try{base=prepararEjemplo(e,catalogo)}catch(err){motivo=err.message}
 const opciones=base?[...new Map([[.35,'Poca'],[.7,'Media'],[1.15,'Holgada']].map(([factor,label])=>{const reparto=repartirVaquita(vaquitaEjemplo(base.total,factor),e.personas),aporteEjemplo=Math.min(Math.floor(MAX_VAQUITA/e.personas),reparto.aporte),valor=aporteEjemplo*e.personas;return[valor,{factor,label:base.total*factor>MAX_VAQUITA||reparto.superaLimite?'Máxima admitida':label,valor,aporteEjemplo}]})).values()]:[];
 return <article key={e.id}><h3>{e.nombre}</h3><p>{e.descripcion}</p>{base?<><small>{e.personas} invitados · Compra inicial {dinero(base.total)}</small><div className="ejemplos-vaquita">{opciones.map(({factor,label,valor,aporteEjemplo})=><button type="button" key={valor} onClick={()=>usarEjemplo(e,factor)} aria-label={`${e.nombre}: vaquita ${label.toLowerCase()}`}><strong>{label}</strong><span>{dinero(aporteEjemplo)} cada uno</span><small>{dinero(valor)} en total</small></button>)}</div></>:<p>{motivo}</p>}</article>
 })}</div></Modal>}
 {popup==='busqueda'&&cargando&&<Modal titulo="Buscando opciones para la juntada" onCerrar={()=>setPopup(null)} cerrarTexto="Cerrar"><CerebroCalculando/></Modal>}
 <nav className="etapas" aria-label="Etapas de la juntada"><span aria-current={vista==='armar'?'step':undefined}>01 · Cargar la juntada</span><span aria-current={vista==='simular'?'step':undefined}>02 · Explorar qué pasaría</span></nav>
 {(popup==='catalogo'||popup==='crear-producto')&&<CatalogoEditor catalogo={catalogo} items={borrador.items} version={versionCatalogo} nuevaCategoria={popup==='crear-producto'?categoriaActiva:null} onGuardado={(productos,version,compra,categoria)=>{catalogoGuardado(productos,version,compra);setCategoriaActiva(categoria);setPopup('productos')}} onVolver={()=>setPopup(popup==='crear-producto'?'productos':null)}/>}
 {vista==='armar'?<form onSubmit={cargarJuntada}><fieldset disabled={cargando}><div className="paneles-carga"><button type="button" onClick={()=>abrir('datos')}><strong>1 · La juntada</strong><span>{borrador.personas||'—'} invitados · {borrador.nombre}</span></button><button type="button" onClick={()=>abrir('invitados')}><strong>2 · Invitados y gustos</strong><span>{borrador.gustos?'Preferencias individuales activas':'Configurar dietas y preferencias'}</span></button><button type="button" onClick={()=>abrir('productos')}><strong>3 · Lista de compras</strong><span>{borrador.items.length} productos · {dinero(total)}</span></button></div>{popup==='datos'&&<Modal titulo="La juntada" onCerrar={()=>setPopup(null)}><section className="config"><div className="titulo"><span className="paso">01</span><h2 ref={editor} tabIndex="-1">¿Qué acordaron en el grupo?</h2></div>
 <p>Cargá todo lo que dijeron que iban a comprar. Todavía no hace falta poner un presupuesto.</p>
 <div className="campos"><label>Nombre de la juntada<input type="text" maxLength="80" value={borrador.nombre} onChange={e=>cambiar('nombre',e.target.value)}/></label><label>¿Cuántos somos?<input type="number" required min="1" max="20" value={borrador.personas} onChange={e=>cambiar('personas',e.target.value)}/></label></div>
 <label className="check"><input type="checkbox" checked={borrador.sinGluten} onChange={e=>cambiar('sinGluten',e.target.checked)}/> Todo sin gluten: condición obligatoria</label>
 <label className="check"><input type="checkbox" checked={borrador.permitirQuitar} onChange={e=>cambiar('permitirQuitar',e.target.checked)}/> Se pueden quitar postres y extras que no estén fijos</label>
 </section></Modal> }
 {popup==='invitados'&&<Modal titulo="Invitados y gustos" onCerrar={()=>setPopup(null)}><section className="gustos"><h2>¿A todos les gusta lo mismo?</h2><p>Podés cargar qué prefiere cada uno. «No come» lo excluye para esa persona; «Acepta» permite negociar. Vegetariano y vegano son condiciones obligatorias por persona, aunque un producto figure como preferido.</p>
 <label className="check"><input type="checkbox" checked={Boolean(borrador.gustos)} onChange={e=>activarGustos(e.target.checked)}/> Buscar el mejor acuerdo según los gustos del grupo</label>
 {borrador.gustos&&<><p>Prolog puede combinar las comidas de tu catálogo en el mismo plan. Cada persona recibe una porción de una comida que acepta y que respeta su alimentación. Los productos sin clasificar no se asignan a vegetarianos ni veganos.</p><div className="tabla-scroll"><table className="perfiles"><thead><tr><th>Invitado</th><th>Alimentación</th>{comidas.map(c=><th key={c.id}>{c.nombre}</th>)}</tr></thead><tbody>{perfiles(borrador.personas,borrador.invitados).map((g,i)=><tr key={i}><td><input aria-label={`Nombre del invitado ${i+1}`} type="text" required maxLength="60" value={g.nombre} onChange={e=>cambiarInvitado(i,'nombre',e.target.value)}/></td><td><select aria-label={`Alimentación de ${g.nombre}`} value={g.dieta||'sin_restriccion'} onChange={e=>cambiarInvitado(i,'dieta',e.target.value)}><option value="sin_restriccion">Sin restricción</option><option value="vegetariano">Vegetariano</option><option value="vegano">Vegano</option></select></td>{comidas.map(c=><td key={c.id}>{dietaCompatible(g,c)?<select aria-label={`${g.nombre||`Invitado ${i+1}`}: ${c.nombre}`} value={valorGusto(g,c.id)} onChange={e=>cambiarInvitado(i,c.id,e.target.value,true)}><option value="prefiere">Prefiere</option><option value="acepta">Acepta</option><option value="rechaza">No come</option></select>:<span className="no-apto">No apto para su alimentación</span>}</td>)}</tr>)}</tbody></table></div><p className="nota-gustos">Primero, que todos tengan algo aceptable. Después, satisfacer más primeras opciones; entre empates, cambiar menos y gastar menos. La alimentación por invitado se aplica a la comida principal. Bebidas y postres siguen siendo grupales; todavía no se evalúa su compatibilidad vegetariana o vegana por persona.</p></>}
 </section></Modal>} {popup==='productos'&&<Modal titulo="Lista de compras" onCerrar={()=>setPopup(null)} acciones={<strong>{borrador.items.length} productos · {dinero(total)}</strong>}><section>{mensajeCatalogo&&<div className="catalogo-confirmacion" role="status"><span aria-hidden="true">✓</span><div><strong>Guardado correctamente</strong><p>{mensajeCatalogo}</p></div></div>}<h2>La lista del grupo</h2><div className="alta-desde-lista"><span>¿Falta algo, como mollejas u otra bebida?</span><button type="button" className="secundario" disabled={!catalogo.length||Boolean(catalogoError)} onClick={()=>abrir('crear-producto')}>+ Crear un producto nuevo</button></div><p>Podés mezclar productos. «No se toca» fija el producto y su cantidad.</p>
 {catalogoError?<p role="alert">{catalogoError} <button className="secundario" type="button" onClick={()=>setRevision(n=>n+1)}>Reintentar</button></p>:!catalogo.length&&<p>Cargando catálogo…</p>}
 <div className="tabs-categorias" role="group" aria-label="Categorías de productos">{Object.entries(categorias).map(([cat,nombre])=><button type="button" key={cat} aria-pressed={categoriaActiva===cat} onClick={()=>setCategoriaActiva(cat)}>{nombre}</button>)}</div>{Object.entries(categorias).filter(([cat])=>cat===categoriaActiva).map(([cat,nombre])=><div className="categoria" key={cat}><h3>{nombre}</h3><div className="catalogo">{catalogo.filter(p=>p.categoria===cat).map(p=>{const item=borrador.items.find(i=>i.producto===p.id);return <div className={`producto ${item?'elegido':''}`} key={p.id}><div className="producto-top"><h4>{p.nombre}</h4><strong>{dinero(p.precio)}</strong></div><p className="detalle">{p.unidad}{p.porciones>0?` · rinde ${p.porciones} por ${p.unidad}`:''}{p.alcohol?' · Solo mayores de edad':''}{p.categoria==='comida'?` · ${p.dieta==='vegano'?'Vegano':p.dieta==='vegetariano'?'Vegetariano':p.dieta==='con_carne'?'Con carne':'Sin clasificar'}`:''}</p>
 {item?<><label className="cantidad">Cantidad ({p.unidad})<input type="number" required min={p.paso||1} step={p.paso||1} max="30" value={item.cantidad} onChange={e=>actualizar(p.id,'cantidad',e.target.value===''?'':Number(e.target.value))}/></label><div className="acciones"><label className="check"><input type="checkbox" checked={item.fijo} onChange={e=>actualizar(p.id,'fijo',e.target.checked)}/> No se toca</label><button type="button" className="quitar" aria-label={`Quitar ${p.nombre}`} onClick={()=>quitar(p.id)}>Quitar</button></div></>:<button type="button" className="agregar" onClick={()=>agregar(p.id)}>+ Agregar al plan</button>}</div>})}</div></div>)}
 </section></Modal>}<section className="resumen"><div><span>Esto es lo que acordaron</span><h2>{dinero(total)}</h2><p>{borrador.items.length} productos · {borrador.personas>0?dinero(total/borrador.personas):'—'} por persona</p></div><span className="saldo">Ahora veamos si la vaquita acompaña.</span><button className="principal" disabled={!catalogo.length||!borrador.items.length}>Cargar juntada y explorar →</button></section>
 <div className="botones-borrador"><button type="button" className="secundario" onClick={()=>{setBorrador({...vacio,nombre:'El acuerdo imposible · probar con $3.167 cada uno',personas:6,items:[{producto:'asado',cantidad:3,fijo:true},{producto:'gaseosa',cantidad:2,fijo:true}].filter(i=>catalogo.some(c=>c.id===i.producto))});setError('')}}>Usar ejemplo de negociación</button><button type="button" className="secundario" onClick={()=>{setBorrador({...ejemploGustos,items:ejemploGustos.items.filter(i=>catalogo.some(c=>c.id===i.producto))});setError('')}}>Usar ejemplo con gustos distintos</button><button type="button" className="secundario" onClick={()=>{setBorrador(vacio);setError('')}}>Vaciar el borrador</button>{plan&&<button type="button" className="secundario" onClick={()=>{setError('');setVista('simular')}}>Volver a la juntada cargada</button>}</div>
 </fieldset></form>:plan&&<><section className="plan-cargado"><div className="titulo"><span className="paso">✓</span><h2>{plan.nombre}</h2></div><div className="plan-cifras"><div><small>PLAN ORIGINAL</small><strong>{dinero(plan.total)}</strong></div><div><small>INVITADOS</small><strong>{plan.personas}</strong></div><div><small>POR PERSONA</small><strong>{dinero(plan.total/plan.personas)}</strong></div></div>
 <button type="button" className="secundario" onClick={()=>abrir('original')}>Ver acuerdo original</button>{popup==='original'&&<Modal titulo="Acuerdo original" onCerrar={()=>setPopup(null)}><Productos items={plan.productos}/>{plan.gustos&&<div className="gustos-resumen"><h3>Los gustos que vamos a respetar</h3>{plan.invitados.map((g,i)=><p key={i}><strong>{g.nombre} ({g.dieta==='vegano'?'vegano':g.dieta==='vegetariano'?'vegetariano':'sin restricción'}):</strong> {comidas.map(c=>`${c.nombre}: ${valorGusto(g,c.id)==='prefiere'?'prefiere':valorGusto(g,c.id)==='acepta'?'acepta':'no come'}`).join(' · ')}</p>)}</div>}<p>{plan.sinGluten?'Todo sin gluten.':'Sin restricción global de gluten.'} {plan.permitirQuitar?'Se pueden quitar postres/extras negociables.':'Se conserva el postre y no se quitan extras.'}</p></Modal>}<button type="button" className="secundario" disabled={cargando} onClick={editar}>Editar lo que acordamos</button></section>
 <section className="laboratorio"><div className="titulo"><span className="paso">02</span><h2 ref={laboratorio} tabIndex="-1">¿Qué pasaría si cada uno pone…?</h2></div><p>El plan original queda como referencia. Cambiá el aporte por persona y abrí un escenario nuevo.</p>
 <form onSubmit={evaluar}><fieldset disabled={cargando}><label className="pregunta-presupuesto">¿Cuánto puede poner cada uno? ($)<input type="number" min="1" max={maxAporte} step="1" required placeholder="Ingresá el aporte por persona" value={aporte} aria-describedby="ayuda-aporte" onChange={e=>cambiarAporte(e.target.value)}/><small id="ayuda-aporte">El mismo aporte por persona, en pesos enteros.</small></label>
 <div className="atajos"><span>Probá con:</span>{atajos.map(({valor,etiqueta})=><button type="button" key={valor} onClick={()=>cambiarAporte(String(valor))}>{dinero(valor)} cada uno <small>{etiqueta}</small></button>)}</div>
 <button type="button" className="secundario" onClick={()=>abrir('negociacion')}>Condiciones · {nombresCriterio[negociacion.criterio]}</button>{popup==='negociacion'&&<Modal titulo="Condiciones de la consulta" onCerrar={()=>setPopup(null)}><ControlesNegociacion plan={plan} config={negociacion} cambiar={cambiarNegociacion}/></Modal>}<label className="rango">Mové el aporte por persona<input type="range" min="1" max={rangoMax} step="1" value={Math.max(1,Math.min(rangoMax,Number(aporte)||1))} onChange={e=>cambiarAporte(e.target.value)} /></label>
 {monto>0&&<div className="balance"><span>{dinero(Number(aporte))} × {plan.personas} personas = <b>{dinero(monto)} de vaquita total</b></span><strong>{monto<plan.total?`Faltan ${dinero(plan.total-monto)} para el plan original`:`Diferencia respecto del precio original: +${dinero(monto-plan.total)} (falta verificar restricciones)`}</strong></div>}
 <button className="principal">{cargando?'Prolog está explorando posibilidades…':'Ver qué pasaría →'}</button></fieldset></form>
 </section>
 {resultado&&<button type="button" className="secundario" onClick={()=>abrir('resultado')}>Volver a ver el resultado</button>}{historial.length>0&&<button type="button" className="secundario" onClick={()=>abrir('historial')}>Ver escenarios anteriores ({historial.length})</button>}{popup==='historial'&&<Modal titulo="Escenarios anteriores" onCerrar={()=>setPopup(null)}><section className="historial"><h2>Los escenarios que abriste</h2><p>Misma juntada, distintas vaquitas. Volvé a un resultado para compararlo.</p><div className="tabla-scroll"><table><thead><tr><th>Aporte y vaquita</th><th>Compra recomendada</th><th>Cambios</th>{plan.gustos&&<th>Primeras opciones</th>}<th>Resultado</th><th><span className="sr-only">Acción</span></th></tr></thead><tbody>{historial.map(h=>{const mejor=h.datos.alternativas[0];return <tr key={h.id} className={consulta?.id===h.id?'activo':''}><td>{dinero(h.presupuesto/plan.personas)} cada uno · {dinero(h.presupuesto)} total<small className="historia-condiciones">{nombresCriterio[h.negociacion.criterio]} · máximo {h.negociacion.maxCambios===''?'sin límite':h.negociacion.maxCambios} cambios · {Object.values(h.negociacion.fijos).filter(Boolean).length} fijos</small></td><td>{mejor?dinero(mejor.costo):'—'}</td><td>{mejor?.cambios??'—'}</td>{plan.gustos&&<td>{mejor?(mejor.preferenciasCumplidas+"/"+plan.personas):"—"}</td>}<td>{mejor?(mejor.cambios===0?'Sin cambios':'Hay alternativa'):'Sin acuerdo con estas condiciones'}</td><td><button type="button" disabled={cargando} className="quitar" onClick={()=>recordar(h)}>Ver</button></td></tr>})}</tbody></table></div></section></Modal>}
 </>}
 <div aria-live="polite" aria-busy={cargando}>{error&&<p role="alert">{error}</p>}{vista==='simular'&&resultado&&(popup==='resultado'||popup==='analisis'||popup==='cerebro'||popup==='traza'||popup?.plan)&&<Modal titulo={popup==='traza'?'Registro técnico de Prolog':popup==='cerebro'?'Cómo se eligió':popup==='analisis'?'Condiciones y comparación':popup?.plan?'La compra elegida':'Resultado de la juntada'} viewKey={popup?.plan?'detalle':popup} onCerrar={()=>setPopup(null)} acciones={popup!=='resultado'?<button type="button" className="secundario" onClick={()=>setPopup('resultado')}>Volver al resultado</button>:null}>
 {popup==='traza'?<Traza traza={resultado.trazaTecnica}/>:popup==='cerebro'?<CerebroProlog traza={resultado.traza} verTecnico={resultado.trazaTecnica?()=>setPopup('traza'):undefined} verPlan={(a,index)=>setPopup({plan:a,index})}/>:popup==='analisis'?<InformeNegociacion datos={resultado} personas={plan.personas} onAutorizar={r=>{autorizarReparacion(r);setPopup(null)}} onPresupuesto={v=>{cambiarPresupuesto(v);setPopup(null)}} disabled={cargando} renderPlan={tarjeta}/>:popup?.plan?tarjeta(popup.plan,popup.index,false,popup.etiqueta):<ResultadoSimple datos={resultado} presupuesto={consulta.presupuesto} personas={plan.personas} gustos={plan.gustos} originales={plan.productos} seleccion={seleccionResultado} onSeleccion={setSeleccionResultado} verTecnico={resultado.trazaTecnica?()=>abrir('traza'):undefined} sinAcuerdo={sinAcuerdo} verBusqueda={()=>abrir('cerebro')} verPlan={(a,index,etiqueta)=>setPopup({plan:a,index,etiqueta})} verAnalisis={()=>abrir('analisis')} preparar={v=>{cambiarPresupuesto(v);setPopup(null)}}/>}
 </Modal>}</div>
 {popup&&error&&createPortal(<div className="modal-error" role="alert">{error}</div>,document.body)}</main>
}
createRoot(document.getElementById('root')).render(<App/>);
