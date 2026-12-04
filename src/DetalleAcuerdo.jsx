import React,{useEffect,useId,useRef,useState} from 'react';
import {repartirVaquita} from './vaquita.js';
import './detalle.css';
const dinero=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2,minimumFractionDigits:0}).format(n);
const cantidad=n=>new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(n);
const categorias={comida:'Comida',bebida:'Bebida',postre:'Postre',extra:'Extra'};
function cambiosDe(a,originales){
 if(!originales)return(a.explicaciones||[]).map((texto,i)=>({id:i,texto}));
 const antes=new Map(originales.map(p=>[p.producto,p])),ahora=new Map(a.productos.map(p=>[p.producto,p]));
 return [...new Set([...antes.keys(),...ahora.keys()])].flatMap(id=>{
  const previo=antes.get(id),actual=ahora.get(id),q0=previo?.cantidad||0,q1=actual?.cantidad||0,p=actual||previo;
  if(q0===q1)return[];
  const texto=q1===0?'Quitamos '+p.nombre+' ('+cantidad(q0)+' '+p.unidad+').':q0===0?'Agregamos '+p.nombre+': '+cantidad(q1)+' '+p.unidad+'.':p.nombre+': de '+cantidad(q0)+' a '+cantidad(q1)+' '+p.unidad+'.';
  return[{id,texto}];
 });
}
export default function DetalleAcuerdo({acuerdo:a,personas,gustos,originales,totalOriginal,presupuesto,mostrarSaldo,etiqueta,ampliacion=false}){
 const [tab,setTab]=useState('compra'),[pagina,setPagina]=useState(0),id=useId(),panel=useRef(null);
 const cubiertas=a.personasCubiertas||personas,parcial=a.personasSinCubrir>0,conReparto=(a.asignaciones?.length||0)>0;
 const repartoExtra=a.presupuestoNecesario?repartirVaquita(a.presupuestoNecesario,personas):null;
 const personasAcuerdo=[...(a.asignaciones||[]).map(g=>({...g,cubierto:true})),...(a.sinCubrir||[]).map(nombre=>({nombre,cubierto:false}))];
 const tabs=[['compra','Qué compramos'],...(conReparto||personasAcuerdo.length?[['reparto','Qué come cada uno']]:[]),['cambios','Qué cambia']];
 const cambios=cambiosDe(a,originales),filas=tab==='compra'?a.productos:tab==='reparto'?personasAcuerdo:cambios;
 const paginas=Math.max(1,Math.ceil(filas.length/5)),hoja=Math.min(pagina,paginas-1),visibles=filas.slice(hoja*5,hoja*5+5);
 useEffect(()=>{setTab('compra');setPagina(0)},[a]);
 useEffect(()=>{const body=panel.current?.closest('.modal-body');if(body)body.scrollTop=0},[tab,pagina]);
 function elegir(valor){setTab(valor);setPagina(0)}
 function teclado(e,index){let i;if(e.key==='ArrowRight')i=(index+1)%tabs.length;else if(e.key==='ArrowLeft')i=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=tabs.length-1;else return;e.preventDefault();elegir(tabs[i][0]);document.getElementById(id+'-'+tabs[i][0])?.focus()}
 return <article className="detalle-claro" ref={panel}>
  <header className="detalle-claro-cabecera"><div><span className="detalle-etiqueta">{etiqueta||'Compra elegida'}</span><h3>{dinero(a.costo)}</h3><p>{parcial?'Cubre a '+cubiertas+' de '+personas+' personas':'Comida y bebida para '+cubiertas+' personas'}</p></div><div className="detalle-saldo">{repartoExtra?<><span>Aporte necesario por persona</span><strong>{dinero(repartoExtra.aporte)}</strong><small>Vaquita: {dinero(repartoExtra.total)}</small></>:mostrarSaldo&&Number.isFinite(presupuesto)?<><span>{presupuesto>=a.costo?'Después de comprar':'Para esta compra'}</span><strong>{presupuesto>=a.costo?'Sobran '+dinero(presupuesto-a.costo):'Faltan '+dinero(a.costo-presupuesto)}</strong></>:<><span>Costo por persona cubierta</span><strong>{dinero(a.costo/cubiertas)}</strong></>}</div></header>
  {parcial&&<p className="detalle-aviso">No alcanza para todos: {a.personasSinCubrir} quedan sin cubrir. Este escenario mantiene la misma vaquita total y no cambia la lista de invitados.</p>}
  {repartoExtra&&<p className="detalle-aviso">Esta compra requiere otro aporte. La vaquita consultada era de {dinero(presupuesto)}.{repartoExtra.total>a.costo?' Al juntar aportes iguales sobran '+dinero(repartoExtra.total-a.costo)+'.':''}</p>}
  {!conReparto&&<p className="detalle-aclaracion">No se cargaron gustos individuales. Las cantidades se calcularon para el grupo; no hay reparto por nombre.</p>}
  <nav className="detalle-navegacion" role="tablist" aria-label="Secciones del acuerdo">{tabs.map(([key,label],i)=><button key={key} type="button" role="tab" id={id+'-'+key} aria-selected={tab===key} aria-controls={id+'-panel'} tabIndex={tab===key?0:-1} onKeyDown={e=>teclado(e,i)} onClick={()=>elegir(key)}>{label}{key==='cambios'&&' ('+cambios.length+')'}</button>)}</nav>
  <div className="detalle-claro-contenido" role="tabpanel" tabIndex={0} id={id+'-panel'} aria-labelledby={id+'-'+tab}>
   {tab==='compra'&&<><div className="detalle-seccion-titulo"><h4>Lista para comprar</h4><span>{a.productos.length} productos</span></div><ul className="detalle-lista-compra">{visibles.map(p=><li key={p.producto}><div><strong>{p.nombre}</strong><span>{cantidad(p.cantidad)} {p.unidad}<small>{categorias[p.categoria]||''}</small></span></div><strong>{dinero(p.subtotal)}</strong></li>)}</ul></>}
   {tab==='reparto'&&<><div className="detalle-seccion-titulo"><h4>Así queda la juntada</h4>{gustos&&<span>{a.preferenciasCumplidas} de {cubiertas} comen su primera opción</span>}</div><ul className="acuerdo-por-persona">{visibles.map((g,i)=><li key={hoja*5+i} className={!g.cubierto?'sin-cubrir':g.preferencia==='prefiere'?'primera-opcion':'opcion-aceptada'}><strong>{g.nombre}</strong><span>{!g.cubierto?'Queda fuera de este reparto. No se prevé comida ni bebida para esta persona.':g.preferencia==='prefiere'?'Come '+g.comida+': es una de sus primeras opciones.':'Come '+g.comida+': lo acepta, aunque no es su primera opción.'}</span></li>)}</ul><p className="detalle-aclaracion">La comida se asigna por persona; la bebida y el postre, si corresponde, se calculan para el grupo cubierto.{parcial?' Es un ejemplo posible, no una decisión de a quién dejar afuera.':''}</p></>}
   {tab==='cambios'&&<><div className="detalle-seccion-titulo"><h4>Respecto de lo que acordaron</h4></div>{cambios.length?<ul className="detalle-lista-cambios">{visibles.map(c=><li key={c.id}>{c.texto}</li>)}</ul>:<p>La compra conserva todos los productos y cantidades originales.</p>}{totalOriginal>a.costo&&<p className="detalle-aclaracion">La compra original costaba {dinero(totalOriginal)}. Esta cuesta {dinero(totalOriginal-a.costo)} menos.</p>}</>}
   {filas.length>5&&<div className="paginacion-analisis"><button type="button" disabled={hoja===0} onClick={()=>setPagina(p=>p-1)}>Anterior</button><span role="status">Página {hoja+1} de {paginas} · {filas.length} {tab==='reparto'?'invitados':tab==='compra'?'productos':'cambios'}</span><button type="button" disabled={hoja+1>=paginas} onClick={()=>setPagina(p=>p+1)}>Siguiente</button></div>}
  </div>
 </article>
}
