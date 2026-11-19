import React,{useEffect,useId,useRef,useState} from 'react';
const dinero=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2,minimumFractionDigits:0}).format(n);
export default function DetalleAcuerdo({acuerdo:a,personas,gustos,totalOriginal,presupuesto,mostrarSaldo,etiqueta,ampliacion=false}){
 personas=a.personasCubiertas||personas;
 const [tab,setTab]=useState('resumen'),[pagina,setPagina]=useState(0),id=useId(),panel=useRef(null);
 const tabs=[['resumen','Resumen'],['compra','Compra'],['reparto','Reparto'],['cambios','Cambios']];
 useEffect(()=>{setTab('resumen');setPagina(0)},[a]);
 useEffect(()=>{const body=panel.current?.closest('.modal-body');if(body)body.scrollTop=0},[tab,pagina]);
 function elegir(valor){setTab(valor);setPagina(0)}
 function teclado(e,index){let i;if(e.key==='ArrowRight')i=(index+1)%tabs.length;else if(e.key==='ArrowLeft')i=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=tabs.length-1;else return;e.preventDefault();elegir(tabs[i][0]);document.getElementById(id+'-'+tabs[i][0])?.focus()}
 const personasAcuerdo=[...(a.asignaciones||[]).map(g=>({...g,cubierto:true})),...(a.sinCubrir||[]).map(nombre=>({nombre,cubierto:false}))];
 const filas=tab==='resumen'?personasAcuerdo:tab==='compra'?a.productos:tab==='reparto'?(a.asignaciones||[]):tab==='cambios'?(a.explicaciones||[]):[],paginas=Math.max(1,Math.ceil(filas.length/5)),visibles=filas.slice(pagina*5,pagina*5+5);
 return <article className="detalle-compacto" ref={panel}>
 <div className="detalle-cabecera"><div><span className="badge">{etiqueta}</span><h3>{dinero(a.costo)}</h3></div><p>{dinero(a.costo/personas)} por persona</p></div>
 <nav className="analisis-tabs detalle-tabs" role="tablist" aria-label="Secciones del acuerdo">{tabs.map(([key,label],i)=><button key={key} type="button" role="tab" id={id+'-'+key} aria-selected={tab===key} aria-controls={id+'-panel'} tabIndex={tab===key?0:-1} onKeyDown={e=>teclado(e,i)} onClick={()=>elegir(key)}>{label}</button>)}</nav>
 <div className="detalle-contenido" role="tabpanel" id={id+'-panel'} aria-labelledby={id+'-'+tab}>
 {tab==='resumen'&&<>
 <div className="acuerdo-personas"><h4>Así queda la juntada</h4>
 {a.personasSinCubrir>0?<p className="acuerdo-alerta">Este escenario cubre a {personas} personas. {a.personasSinCubrir} quedan sin comida y bebida asignadas. No alcanza para todos.</p>:<p>Esta compra cubre comida y bebida para los {personas} invitados.</p>}
 {personasAcuerdo.length>0?<ul className="acuerdo-por-persona">{visibles.map((g,i)=><li key={pagina*5+i} className={!g.cubierto?'sin-cubrir':g.preferencia==='prefiere'?'primera-opcion':'opcion-aceptada'}><strong>{g.nombre}</strong><span>{!g.cubierto?'Queda fuera de este reparto: no tiene comida ni bebida asignadas.':g.preferencia==='prefiere'?'Come '+g.comida+': es una de sus primeras opciones.':'Come '+g.comida+': lo acepta, aunque no es su primera opción.'}</span></li>)}</ul>:<p>No se cargaron gustos individuales; se calculó la cantidad para el grupo, sin un reparto por nombre.</p>}
 {a.personasSinCubrir>0&&<p className="nota-gustos">Es un ejemplo posible con menos asistentes. No modifica la lista original ni decide a quién dejar afuera.</p>}
 <p className="nota-gustos">El reparto por persona corresponde a la comida principal. Bebida y postre, si corresponde, se calculan para el grupo cubierto.</p></div>
 <details><summary>Ver cifras del acuerdo</summary><div className="resumen-acuerdo"><div><span>Compra</span><strong>{a.productos.length} productos</strong></div><div><span>Respecto del plan original</span><strong>{a.cambios===0?'Sin cambios':a.cambios+' productos modificados'}</strong></div>{gustos&&<div><span>Comen su primera opción</span><strong>{a.preferenciasCumplidas} de {personas}</strong></div>}{mostrarSaldo&&presupuesto>=a.costo&&<div><span>Después de comprar</span><strong>Sobran {dinero(presupuesto-a.costo)}</strong></div>}{totalOriginal>a.costo&&<div><span>Ahorro respecto del original</span><strong>{dinero(totalOriginal-a.costo)}</strong></div>}</div>
 </details>
 {ampliacion&&<p>Hay que sumar {dinero(a.aumento)} en total: {dinero(a.aumento/personas)} por persona.</p>}
 <p className="nota-gustos">Elegí Compra para ver cantidades y precios; Reparto para saber qué come cada uno; Cambios para revisar qué se modificó.</p></>}
 {tab==='compra'&&<div className="compra-acuerdo"><h4>Qué hay que comprar</h4><ul>{visibles.map(p=><li key={p.producto}><span>{p.cantidad} × {p.nombre}<small>{p.unidad}</small></span><strong>{dinero(p.subtotal)}</strong></li>)}</ul></div>}
 {tab==='reparto'&&<div className="reparto"><h4>Qué come cada uno</h4>{filas.length?<div className="tabla-scroll"><table><thead><tr><th>Persona</th><th>Comida</th><th>Alimentación</th><th>Preferencia</th></tr></thead><tbody>{visibles.map((g,i)=><tr key={pagina*5+i}><td>{g.nombre}</td><td>{g.comida}</td><td>{g.dieta==='vegano'?'Vegano':g.dieta==='vegetariano'?'Vegetariano':'Sin restricción'}</td><td>{g.preferencia==='prefiere'?'Primera opción':'Opción aceptada'}</td></tr>)}</tbody></table></div>:<p>No se cargaron gustos individuales: la compra se calculó para el grupo.</p>}</div>}
 {tab==='cambios'&&<div className="cambios-acuerdo"><h4>Qué cambia respecto del acuerdo original</h4>{filas.length?<ul>{visibles.map((texto,i)=><li key={pagina*5+i}>{texto}</li>)}</ul>:<p>La compra conserva el acuerdo original.</p>}</div>}
 {filas.length>5&&<div className="paginacion-analisis"><button type="button" disabled={pagina===0} onClick={()=>setPagina(p=>p-1)}>Anterior</button><span role="status">Página {pagina+1} de {paginas} · {filas.length} {tab==='resumen'||tab==='reparto'?'invitados':tab==='compra'?'productos':'cambios'}</span><button type="button" disabled={pagina+1>=paginas} onClick={()=>setPagina(p=>p+1)}>Siguiente</button></div>}
 </div></article>
}