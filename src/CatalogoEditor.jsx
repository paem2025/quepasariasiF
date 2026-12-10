import React,{useEffect,useId,useRef,useState} from 'react';
import Modal from './Modal.jsx';
import CatalogoResumen from './CatalogoResumen.jsx';
import {mensajeErrorApi,validarCatalogoApi} from './api.js';
const dinero=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2}).format(n);
const categorias={comida:'Comida',bebida:'Bebida',postre:'Postre',extra:'Extra'};
function crearProducto(categoria){return{id:'p_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6),nombre:'',categoria,precio:'',porciones:categoria==='extra'?0:'',unidad:'unidad',sinGluten:false,alcohol:false,dieta:'sin_clasificar',paso:1}}
const firmaProducto=p=>JSON.stringify([p.nombre.trim(),p.categoria,p.precio,p.porciones,p.unidad.trim(),Boolean(p.sinGluten),Boolean(p.alcohol),p.dieta||'sin_clasificar',p.paso||1]);
const cantidadComparable=n=>n===undefined||n===''?null:n;
const productoValido=p=>Boolean(p.nombre.trim()&&p.nombre.trim().length<=60&&p.unidad.trim()&&p.unidad.trim().length<=80&&Number.isInteger(p.precio)&&p.precio>=1&&p.precio<=1000000&&Number.isInteger(p.porciones)&&(p.categoria==='extra'?p.porciones===0:p.porciones>=1&&p.porciones<=30));
export default function CatalogoEditor({catalogo,version,onGuardado,onVolver,nuevaCategoria=null,items=[]}){
 const inicial=useRef(nuevaCategoria?crearProducto(nuevaCategoria):null).current;
 const[lista,setLista]=useState(()=>[...catalogo.map(p=>({...p})),...(inicial?[inicial]:[])]),[error,setError]=useState(''),[guardando,setGuardando]=useState(false);
 const[cantidades,setCantidades]=useState(()=>Object.fromEntries(items.map(i=>[i.producto,i.cantidad])));
 const formId=useId(),editor=useRef(null);
 const[confirmarSalida,setConfirmarSalida]=useState(false);
 const[verResumen,setVerResumen]=useState(false),enfocarDesdeLista=useRef(false);
 const altaProgramada=useRef(false);
 useEffect(()=>{altaProgramada.current=false},[lista]);
 const cantidadDe=id=>Object.hasOwn(cantidades,id)?cantidades[id]:undefined;
 const cantidadValida=(n,p)=>Number.isFinite(n)&&n>0&&n<=30&&Number.isInteger(n/(p.paso||1));
 const compra=lista.filter(p=>cantidadDe(p.id)!==undefined&&cantidadDe(p.id)!=='').map(p=>({producto:p.id,cantidad:cantidadDe(p.id),fijo:items.find(i=>i.producto===p.id)?.fijo===true}));
 const compraValida=compra.every(i=>{const p=lista.find(p=>p.id===i.producto);return cantidadValida(i.cantidad,p)&&Number.isInteger(p.precio)&&p.precio>=1&&p.precio<=1000000});
 const totalCompra=compraValida?compra.reduce((s,i)=>s+i.cantidad*lista.find(p=>p.id===i.producto).precio,0):null;
 const[categoria,setCategoria]=useState(inicial?.categoria||catalogo[0]?.categoria||'comida'),[seleccionado,setSeleccionado]=useState(inicial?.id||catalogo[0]?.id||'');
 const originales=new Map(catalogo.map(p=>[p.id,p]));
 const originalDe=id=>originales.get(id);
 const productoCambiado=p=>!originalDe(p.id)||firmaProducto(p)!==firmaProducto(originalDe(p.id));
 const cantidadCambiada=id=>cantidadComparable(cantidadDe(id))!==cantidadComparable(items.find(i=>i.producto===id)?.cantidad);
 const idsCambiados=new Set([...lista.filter(p=>productoCambiado(p)||cantidadCambiada(p.id)).map(p=>p.id),...catalogo.filter(p=>!lista.some(x=>x.id===p.id)).map(p=>p.id)]);
 const hayCambios=idsCambiados.size>0;
 const precioValido=p=>Number.isInteger(p.precio)&&p.precio>=1&&p.precio<=1000000;
 const filasCatalogo=lista.filter(p=>originalDe(p.id)||productoValido(p)).map(p=>({id:p.id,nombre:p.nombre.trim()||'Sin nombre',categoria:categorias[p.categoria],unidad:p.unidad.trim()||'unidad',paso:p.paso||1,precio:precioValido(p)?dinero(p.precio):'Revisá el precio',valido:productoValido(p),incluido:cantidadComparable(cantidadDe(p.id))!==null,cantidad:cantidadDe(p.id)??'',pendiente:productoCambiado(p)||cantidadCambiada(p.id),subtotal:cantidadValida(cantidadDe(p.id),p)&&precioValido(p)?dinero(cantidadDe(p.id)*p.precio):'—',error:cantidadComparable(cantidadDe(p.id))!==null&&!cantidadValida(cantidadDe(p.id),p)?'Revisá la cantidad':!precioValido(p)?'Revisá el precio':''}));
 function editarDesdeLista(id){const p=lista.find(p=>p.id===id);if(!p)return;enfocarDesdeLista.current=true;setCategoria(p.categoria);setSeleccionado(id);setVerResumen(false);if(id===seleccionado&&!verResumen){editor.current?.querySelector('[name="nombre-producto"]')?.focus();enfocarDesdeLista.current=false}}
 function quitarDeCompra(id){setCantidades(xs=>({...xs,[id]:''}));setError('')}
 function cambiarCantidad(id,valor){setCantidades(xs=>({...xs,[id]:valor===''?'':Number(valor)}));setError('')}
 function agregarACompra(id){const p=lista.find(p=>p.id===id);if(!p)return;if(!productoValido(p)){editarDesdeLista(id);setError('Completá los datos de '+(p.nombre||'este producto')+' antes de agregarlo a la compra.');return}setCantidades(xs=>cantidadComparable(Object.hasOwn(xs,id)?xs[id]:undefined)!==null?xs:{...xs,[id]:1});setError('')}
 function estadoProducto(p){return !originalDe(p.id)?'Nuevo · sin guardar':productoCambiado(p)?'Cambios sin guardar':'Guardado en catálogo'}
 function estadoCompra(p){
  const n=cantidadDe(p.id),cambio=cantidadCambiada(p.id);
  if(cantidadComparable(n)===null)return cambio?'Se quitará de la compra':'No incluido en la compra';
  if(!cantidadValida(n,p))return 'Revisá la cantidad para comprar';
  const prefijo=!cambio?'En tu compra':items.some(i=>i.producto===p.id)?'Compra al guardar':'Se agregará a la compra';
  return `${prefijo}: ${new Intl.NumberFormat('es-AR').format(n)} ${p.unidad.trim()||'unidad'}`;
 }
 function cerrar(){if(guardando)return;if(confirmarSalida)setConfirmarSalida(false);else if(hayCambios)setConfirmarSalida(true);else onVolver()}
 useEffect(()=>{if(confirmarSalida)editor.current?.closest('.modal-panel')?.querySelector('.modal-footer>button')?.focus()},[confirmarSalida]);
 useEffect(()=>{const body=editor.current?.closest('.modal-body');if(body)body.scrollTop=0;if(!verResumen&&(enfocarDesdeLista.current||!catalogo.some(p=>p.id===seleccionado))){editor.current?.querySelector('[name="nombre-producto"]')?.focus();enfocarDesdeLista.current=false}},[seleccionado,verResumen]);
 function elegirCategoria(cat){setCategoria(cat);setSeleccionado(lista.find(p=>p.categoria===cat)?.id||'')}
 function cambiar(id,campo,valor){if(campo==='categoria')setCategoria(valor);setLista(xs=>xs.map(p=>p.id!==id?p:{...p,[campo]:valor,...(campo==='categoria'?{porciones:valor==='extra'?0:p.porciones===''?'':Math.max(1,p.porciones),alcohol:valor==='bebida'?p.alcohol:false}:{})}));setError('')}
 function nuevo(){
  if(altaProgramada.current)return;
  const pendiente=lista.find(p=>!originalDe(p.id)&&(!productoValido(p)||(cantidadComparable(cantidadDe(p.id))!==null&&!cantidadValida(cantidadDe(p.id),p))));
  if(pendiente){editarDesdeLista(pendiente.id);setError(`Completá ${pendiente.nombre.trim()?`«${pendiente.nombre.trim()}»`:'el producto nuevo'} antes de agregar otro. Podés descartarlo si no lo necesitás.`);return}
  const producto=crearProducto(categoria);altaProgramada.current=true;setLista(xs=>[...xs,producto]);setSeleccionado(producto.id);setVerResumen(false);setError('');
 }
 function quitar(id){const restantes=lista.filter(p=>p.id!==id);setLista(restantes);setSeleccionado(restantes.find(p=>p.categoria===categoria)?.id||'');setError('')}
 async function guardar(e){e.preventDefault();if(guardando||confirmarSalida||!hayCambios)return;setError('');const invalido=lista.find(p=>!productoValido(p));if(invalido){editarDesdeLista(invalido.id);setError('Revisá nombre, precio, unidad y rendimiento de '+(invalido.nombre||'el producto nuevo')+'.');return}
 const cantidadInvalida=lista.find(p=>cantidadDe(p.id)!==undefined&&cantidadDe(p.id)!==''&&!cantidadValida(cantidadDe(p.id),p));
 if(cantidadInvalida){editarDesdeLista(cantidadInvalida.id);setError('Revisá la cantidad de '+cantidadInvalida.nombre+': debe ser mayor que cero y hasta 30, en incrementos de '+(cantidadInvalida.paso||1)+'. Dejala vacía para no incluir el producto en la compra.');return}
 setGuardando(true);try{
 const response=await fetch('/api/catalogo',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({productos:lista.map(p=>({...p,nombre:p.nombre.trim(),unidad:p.unidad.trim()})),version})});
 if(!response.ok)throw new Error(await mensajeErrorApi(response,response.status===409?'El catálogo cambió en otra ventana. Volvé y recargá la página antes de editar.':'No se pudo guardar. Mantené al menos una comida y una bebida; revisá precios y porciones.'));
 const productos=validarCatalogoApi(await response.json());onGuardado(productos,response.headers.get('X-Catalogo-Version'),compra,categoria);
 }catch(e){setError(e.message)}finally{setGuardando(false)}}
 return <Modal titulo="Productos y precios" busy={guardando} onCerrar={cerrar} cerrarTexto={confirmarSalida?'Seguir editando':hayCambios?'Volver sin guardar':'Volver'} acciones={confirmarSalida?<div className="catalogo-salida" role="alert"><p><strong>Tenés cambios sin guardar.</strong><br/>Si salís, se descartan los productos y las cantidades que editaste.</p><button type="button" onClick={onVolver}>Descartar cambios</button></div>:<div className="catalogo-guardar"><div className="catalogo-total"><small>{hayCambios?'Compra al guardar':'Compra actual'} · {compra.length} productos</small><strong>{totalCompra===null?'Revisá precios y cantidades':dinero(totalCompra)}</strong></div><div className="catalogo-confirmar"><span className="catalogo-pendientes" role="status">{guardando?'Guardando tus cambios…':hayCambios?`${idsCambiados.size} ${idsCambiados.size===1?'producto con cambios sin guardar':'productos con cambios sin guardar'}`:'Sin cambios pendientes'}</span><button className="principal" type="submit" form={formId} disabled={guardando||!hayCambios}>{guardando?'Guardando…':'Guardar productos y compra'}</button></div></div>}>
 <form id={formId} onSubmit={guardar} ref={editor} noValidate={verResumen}><fieldset disabled={guardando||confirmarSalida}><section className={'catalogo-compacto'+(verResumen?' mostrando-resumen':'')}><p>Elegí productos del catálogo y agregalos a tu compra. Ajustá la cantidad en la misma lista.</p>
 <div className="catalogo-herramientas"><button type="button" className="agregar" onClick={nuevo}>+ Nuevo producto</button><button type="button" className="catalogo-ver-resumen" aria-expanded={verResumen} aria-controls={formId+'-resumen'} onClick={()=>setVerResumen(v=>!v)}>{verResumen?'← Volver a editar':`Ver catálogo y compra (${compra.length})`}</button></div>
 {error&&<p role="alert">{error}</p>}
 <div className="catalogo-carga"><div className="catalogo-formulario">
 <div className="tabs-categorias" role="group" aria-label="Categorías del catálogo">{Object.entries(categorias).map(([id,nombre])=><button type="button" key={id} aria-pressed={categoria===id} onClick={()=>elegirCategoria(id)}>{nombre} ({lista.filter(p=>p.categoria===id).length})</button>)}</div>
 <div className="catalogo-selector"><label>Producto a editar<select value={seleccionado} onChange={e=>setSeleccionado(e.target.value)} disabled={!lista.some(p=>p.categoria===categoria)}>{!seleccionado&&<option value="">No hay productos en esta categoría</option>}{lista.filter(p=>p.categoria===categoria).map(p=><option value={p.id} key={p.id}>{p.nombre.trim()||'Producto nuevo'}{!originalDe(p.id)?' · Nuevo sin guardar':productoCambiado(p)?' · Cambios sin guardar':cantidadCambiada(p.id)?' · Compra sin guardar':` · ${dinero(p.precio)} / ${p.unidad}`}</option>)}</select></label></div>
 <div className="catalogo-editor">{lista.filter(p=>p.id===seleccionado).map(p=><article key={p.id} className="edicion-producto"><div className="producto-estados"><span className={'producto-estado '+(productoCambiado(p)?'pendiente':'guardado')}>{estadoProducto(p)}</span><span className="producto-compra-estado">{estadoCompra(p)}</span></div><div className="campos"><label>Nombre<input name="nombre-producto" required type="text" maxLength="60" placeholder="Ej.: Mollejas" value={p.nombre} onChange={e=>cambiar(p.id,'nombre',e.target.value)}/></label><label>Categoría<select value={p.categoria} onChange={e=>cambiar(p.id,'categoria',e.target.value)}>{Object.entries(categorias).map(([id,n])=><option key={id} value={id}>{n}</option>)}</select></label></div>
 <div className="campos"><label>Precio por unidad de venta ($)<input required type="number" min="1" max="1000000" step="1" value={p.precio} onChange={e=>cambiar(p.id,'precio',e.target.value===''?'':Number(e.target.value))}/></label><label>Unidad de venta (kg, litro, botella, unidad…)<input required type="text" maxLength="80" value={p.unidad} onChange={e=>cambiar(p.id,'unidad',e.target.value)}/></label><label>{p.categoria==='extra'?'Este extra no cubre porciones':`¿Para cuántas personas alcanza 1 ${p.unidad.trim()||'unidad'}?`}<input required type="number" min={p.categoria==='extra'?0:1} max={p.categoria==='extra'?0:30} step="1" disabled={p.categoria==='extra'} value={p.porciones} onChange={e=>cambiar(p.id,'porciones',e.target.value===''?'':Number(e.target.value))}/></label><label className="cantidad-en-catalogo">Cantidad a comprar ({p.unidad.trim()||'unidad'})<input type="number" min={p.paso||1} max="30" step={p.paso||1} value={cantidadDe(p.id)??''} placeholder="Sin incluir" aria-describedby={formId+'-cantidad-ayuda'} onChange={e=>{const valor=e.target.value;setCantidades(xs=>({...xs,[p.id]:valor===''?'':Number(valor)}));setError('')}}/><small>Subtotal: <strong>{cantidadValida(cantidadDe(p.id),p)&&Number.isInteger(p.precio)&&p.precio>=1&&p.precio<=1000000?dinero(cantidadDe(p.id)*p.precio):'—'}</strong></small></label></div><p className="cantidad-ayuda" id={formId+'-cantidad-ayuda'}>Dejá la cantidad vacía si no vas a comprar este producto. Las cantidades se guardan en la lista de tu juntada.</p>
 {p.categoria==='comida'&&<label className="clasificacion">Tipo de comida<select required value={p.dieta||'sin_clasificar'} onChange={e=>cambiar(p.id,'dieta',e.target.value)}><option value="sin_clasificar">Sin clasificar (no apto para dietas restringidas)</option><option value="con_carne">Con carne</option><option value="vegetariano">Vegetariano (puede contener huevo o lácteos)</option><option value="vegano">Vegano (sin ingredientes animales)</option></select></label>}
 <label className="clasificacion">Incremento permitido en la cantidad<select value={p.paso||1} onChange={e=>cambiar(p.id,'paso',Number(e.target.value))}><option value="0.25">0,25 (por ejemplo, 250 g si la unidad es kg)</option><option value="0.5">0,5 (por ejemplo, medio kilo)</option><option value="1">1 (unidades enteras)</option></select></label>
 <div className="acciones"><label className="check"><input type="checkbox" checked={p.sinGluten} onChange={e=>cambiar(p.id,'sinGluten',e.target.checked)}/> Sin gluten (dato del producto)</label>{p.categoria==='bebida'&&<label className="check"><input type="checkbox" checked={p.alcohol} onChange={e=>cambiar(p.id,'alcohol',e.target.checked)}/> Contiene alcohol</label>}<button type="button" className="quitar" onClick={()=>quitar(p.id)}>{originalDe(p.id)?'Quitar del catálogo':'Descartar producto nuevo'}</button></div></article>)}</div>
 {!seleccionado&&<p>No hay productos en esta categoría. Podés agregar uno nuevo.</p>}
 </div><CatalogoResumen id={formId+'-resumen'} productos={filasCatalogo} seleccionado={seleccionado} total={totalCompra===null?'Revisá precios y cantidades':dinero(totalCompra)} pendiente={hayCambios} onEditar={editarDesdeLista} onQuitar={quitarDeCompra} onAgregar={agregarACompra} onCantidad={cambiarCantidad}/></div>
 </section></fieldset></form></Modal>
}
