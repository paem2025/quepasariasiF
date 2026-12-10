import React,{useEffect,useRef,useState} from 'react';

const normalizar=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export default function CatalogoResumen({id,productos,seleccionado,total,pendiente,onEditar,onQuitar,onAgregar,onCantidad}){
 const[busqueda,setBusqueda]=useState(''),[editando,setEditando]=useState(null);
 const panel=useRef(null),enfocarCantidad=useRef(null);
 const orden=productos.map(p=>p.id).join('|');
 const visibles=productos.filter(p=>normalizar(p.nombre+' '+p.categoria).includes(normalizar(busqueda.trim())));
 const incluidos=productos.filter(p=>p.incluido).length;
 function mostrarFila(fila){
  const scroll=panel.current?.querySelector('.catalogo-resumen-scroll');
  if(!scroll||!fila?.getClientRects().length||scroll.scrollHeight<=scroll.clientHeight)return;
  const area=scroll.getBoundingClientRect(),rect=fila.getBoundingClientRect();
  if(rect.top<area.top)scroll.scrollTop+=rect.top-area.top-6;
  else if(rect.bottom>area.bottom)scroll.scrollTop+=rect.bottom-area.bottom+6;
 }
 useEffect(()=>{
  if(productos.some(p=>p.id===seleccionado)&&!visibles.some(p=>p.id===seleccionado))setBusqueda('');
  mostrarFila([...panel.current?.querySelectorAll('[data-producto]')||[]].find(n=>n.dataset.producto===seleccionado));
 },[seleccionado,orden]);
 useEffect(()=>{
  if(!enfocarCantidad.current)return;
  const campo=[...panel.current?.querySelectorAll('[data-cantidad]')||[]].find(n=>n.dataset.cantidad===enfocarCantidad.current);
  if(campo){campo.focus({preventScroll:true});campo.select();mostrarFila(campo.closest('[data-producto]'));enfocarCantidad.current=null}
 },[productos]);
 return <aside ref={panel} id={id} className="catalogo-resumen" aria-labelledby={id+'-titulo'}>
  <div className="catalogo-resumen-cabecera"><h3 id={id+'-titulo'}>Catálogo</h3><p>{incluidos} {incluidos===1?'producto en tu compra':'productos en tu compra'}{pendiente?' · Sin guardar':''}</p>
   <label className="catalogo-buscar"><span className="sr-only">Buscar producto</span><input type="search" placeholder="Buscar producto…" value={busqueda} onChange={e=>setBusqueda(e.target.value)}/></label>
  </div>
  <div className="catalogo-resumen-scroll">
   <ul className="catalogo-productos">{visibles.map(p=><li key={p.id} data-producto={p.id} className={(p.incluido?'en-compra':'disponible')+(seleccionado===p.id?' en-edicion':'')}>
    <button type="button" className="catalogo-linea-editar" aria-label={`Editar ${p.nombre} ${p.incluido?'de la compra':'del catálogo'}`} aria-current={seleccionado===p.id?'true':undefined} onClick={()=>onEditar(p.id)}>
     <span className="catalogo-linea-nombre">{p.nombre}</span><span className="catalogo-linea-precio">{p.precio} / {p.unidad}</span>
    </button>
    {p.incluido||editando===p.id?<div className="catalogo-linea-compra">
     <div className="catalogo-linea-controles"><label>Cantidad<input type="number" data-cantidad={p.id} aria-label={`Cantidad de ${p.nombre} (${p.unidad})`} min={p.paso} max="30" step={p.paso} value={p.cantidad} placeholder="Cantidad" onFocus={()=>setEditando(p.id)} onBlur={()=>setEditando(null)} onChange={e=>onCantidad(p.id,e.target.value)}/></label><button type="button" className="catalogo-linea-quitar" aria-label={`Quitar ${p.nombre} de la compra`} title="Quitar de la compra" onClick={()=>{setEditando(null);onQuitar(p.id)}}>×</button></div>
     <div className="catalogo-linea-datos"><span>{p.error||'En tu compra'}</span><strong className="catalogo-linea-subtotal">{p.subtotal}</strong></div>
    </div>:<button type="button" className="catalogo-linea-agregar" aria-label={`${p.valido?'Agregar':'Completar'} ${p.nombre}${p.valido?' a la compra':''}`} onClick={()=>{if(!p.valido){onEditar(p.id);return}setEditando(p.id);enfocarCantidad.current=p.id;onAgregar(p.id)}}>{p.valido?'+ Agregar a la compra':'Completar datos'}</button>}
    {p.pendiente&&<small className="catalogo-linea-pendiente">Sin guardar</small>}
   </li>)}</ul>
   {!visibles.length&&<p className="catalogo-resumen-vacio">{busqueda?'No hay productos con ese nombre.':'Completá los datos del nuevo producto para que aparezca en el catálogo.'}</p>}
  </div>
  <div className="catalogo-resumen-pie"><span>Total de la compra</span><strong className="catalogo-resumen-total">{total}</strong></div>
 </aside>;
}
