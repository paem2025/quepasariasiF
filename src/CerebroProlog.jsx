import React,{useEffect,useId,useRef,useState} from 'react';
import './cerebro.css';
import {repartirVaquita,MAX_VAQUITA} from './vaquita.js';

const dinero=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2}).format(Number(n)||0);
const cantidad=n=>new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(Number(n)||0);
const prioridades={satisfaccion:'Primero se priorizan las primeras preferencias. En un empate, se cambian menos productos y luego se gasta menos.',cambios:'Primero se cambian menos productos. En un empate, se priorizan las primeras preferencias y luego el menor costo.',costo:'Primero se busca el menor costo. En un empate, se priorizan las primeras preferencias y luego se cambian menos productos.'};
const criterioTexto=tra=>(tra.invitados||[]).length?prioridades[tra.criterio]||'Se aplica el criterio elegido para esta consulta.':tra.criterio==='costo'?'Se prioriza el menor costo y, en un empate, cambiar menos productos.':'Se prioriza cambiar menos productos y, en un empate, gastar menos. Sin gustos individuales no se comparan primeras preferencias.';
const invitadosDe=tra=>tra.invitados||[];
const textoClaro=texto=>String(texto??'').replace(/\$(-?\d+\.\d{2})(?!\d)/g,(_,n)=>dinero(Number(n)));

// Es una explicación breve de los datos devueltos, no una cronología inventada
// de los intentos internos. Las compras candidatas y las cotas quedan en el registro técnico.
export function prepararRecorrido(traza){
 const guardados=traza?.pasos||[],original=guardados.find(p=>p.tipo==='original'),conclusion=guardados.find(p=>p.tipo==='conclusion');
 const pasos=[];
 if(original)pasos.push(original);
 if(original&&(traza.condiciones||[]).length)pasos.push({tipo:'condiciones',condiciones:traza.condiciones});
 if(conclusion)pasos.push(conclusion);
 for(const tipo of ['cobertura','ampliacion']){const p=guardados.find(x=>x.tipo===tipo);if(p)pasos.push(p)}
 return pasos;
}

export function contarPaso(p,tra){
 if(p.tipo==='original')return {titulo:'Este era el punto de partida',texto:`La compra original costaba ${dinero(p.plan?.costo)}. Se revisó si podía cubrir a las ${tra.personas} personas con la vaquita y las condiciones de la consulta.`,tono:'referencia',etiqueta:'Lo que habían acordado'};
 if(p.tipo==='condiciones')return {titulo:'Qué debía cumplir una opción',texto:`La compra debía cubrir comida y bebida para ${tra.personas} personas y respetar las condiciones que cargaste.${invitadosDe(tra).length?' También debía asignar a cada persona una comida aceptada y compatible con su alimentación.':''}`,tono:'referencia',etiqueta:'Reglas de esta consulta'};
 if(p.tipo==='cota'){
  const meta=p.metrica==='costo'?`gastar como máximo ${dinero(p.valor)}`:p.metrica==='preferencias'?`satisfacer al menos ${p.valor} primeras preferencias`:`cambiar como máximo ${p.valor} productos`;
  return {titulo:`¿Se puede ${meta}?`,texto:p.estado==='viable'?'Sí, en esta etapa existió una compra que cumplía ese límite y los objetivos ya fijados.':'No, ese límite no funcionó en esta etapa con los objetivos ya fijados. Esto no descarta las compras de otras consultas.',tono:p.estado==='viable'?'viable':'descartada',etiqueta:'Comprobación registrada'};
 }
 if(p.tipo==='candidato'||p.tipo==='comparacion')return {titulo:'Una opción comprobada',texto:criterioTexto(tra),tono:'viable',etiqueta:'Compra válida para esta consulta'};
 if(p.tipo==='cobertura')return {titulo:`Con la misma vaquita se cubre a ${p.plan.personasCubiertas} de ${tra.personas}`,texto:`Es un escenario distinto: ${p.plan.personasSinCubrir} ${p.plan.personasSinCubrir===1?'persona queda':'personas quedan'} fuera de la cobertura. Conserva la vaquita total; no elimina invitados de tu juntada.`,tono:'parcial',etiqueta:'Otra posibilidad · menos asistentes'};
 if(p.tipo==='ampliacion'){const reparto=repartirVaquita(p.plan.presupuestoNecesario,tra.personas);return {titulo:`Otra posibilidad poniendo ${dinero(reparto.aporte)} cada uno`,texto:`Así reúnen ${dinero(reparto.total)}: ${dinero(reparto.total-tra.presupuesto)} más que la vaquita consultada. Esta compra conserva las demás condiciones y usa otro presupuesto.`,tono:'parcial',etiqueta:'Otra posibilidad · más presupuesto'}}
 if(p.estado==='sin_acuerdo')return {titulo:'Por qué no hay una opción para todos',texto:'No se encontró una compra que cumpla juntas todas las condiciones. El conflicto puede ser de presupuesto, productos fijos o cobertura; no significa que sumar dinero siempre lo resuelva.',tono:'descartada',etiqueta:'Resultado comprobado'};
 return {titulo:'Por qué se eligió esta compra',texto:criterioTexto(tra),tono:'viable',etiqueta:'La opción recomendada'};
}

function Cerebro({activo=false}){
 const id=useId();
 return <svg className={'cerebro-icono '+(activo?'pensando':'')} viewBox="0 0 160 160" aria-hidden="true"><defs><radialGradient id={id}><stop stopColor="#e9d5ff"/><stop offset="1" stopColor="#8c5cc4"/></radialGradient></defs><circle cx="80" cy="80" r="69" className="cerebro-orbita"/><path d="M77 32 C65 20 48 28 46 40 C27 40 24 57 29 67 C14 78 20 95 30 100 C24 117 41 132 54 127 C57 143 76 141 80 130 C84 141 103 143 106 127 C119 132 136 117 130 100 C140 95 146 78 131 67 C136 57 133 40 114 40 C112 28 95 20 83 32 Z" fill={'url(#'+id+')'} stroke="#ead6ff" strokeWidth="2"/><g fill="none" stroke="#4c286f" strokeWidth="3" strokeLinecap="round"><path d="M80 34 V127 M46 42 Q63 40 64 56 L56 67 Q38 62 35 78 M29 94 Q43 82 54 91 L63 105 Q49 111 54 126 M114 42 Q97 40 96 56 L104 67 Q122 62 125 78 M131 94 Q117 82 106 91 L97 105 Q111 111 106 126"/></g></svg>;
}

export function CerebroCalculando(){
 return <section className="cerebro-prolog cerebro-espera" role="status"><Cerebro activo/><div><h3>Buscando opciones para tu juntada…</h3><p>Prolog está comprobando el presupuesto, las cantidades y las condiciones del grupo.</p><p>Cuando termine, vas a ver el resultado.</p></div></section>;
}

function Pagina({items,pagina,setPagina,renderItem,nombre='elementos'}){
 const paginas=Math.max(1,Math.ceil(items.length/4)),hoja=Math.min(pagina,paginas-1);
 return <><div className="cerebro-lista">{items.slice(hoja*4,hoja*4+4).map((item,i)=>renderItem(item,hoja*4+i))}</div>{paginas>1&&<nav className="cerebro-paginas" aria-label={'Páginas de '+nombre}><button type="button" disabled={!hoja} onClick={()=>setPagina(hoja-1)} aria-label={'Ver '+nombre+' anteriores'}>← Anteriores</button><span>{hoja*4+1}–{Math.min((hoja+1)*4,items.length)} de {items.length}</span><button type="button" disabled={hoja===paginas-1} onClick={()=>setPagina(hoja+1)} aria-label={'Ver más '+nombre}>Más {nombre} →</button></nav>}</>;
}

export default function CerebroProlog({traza,verPlan,verTecnico,autoReproducir=false,onFinalizar}){
 const [paso,setPaso]=useState(0),[reproduciendo,setReproduciendo]=useState(false),[velocidad,setVelocidad]=useState(5000),[pagina,setPagina]=useState(0),[vista,setVista]=useState('resumen');
 const [reducido,setReducido]=useState(()=>typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const id=useId(),panel=useRef(null);
 useEffect(()=>{const m=window.matchMedia?.('(prefers-reduced-motion: reduce)');if(!m)return;const cambio=e=>{setReducido(e.matches);if(e.matches)setReproduciendo(false)};m.addEventListener?.('change',cambio);return()=>m.removeEventListener?.('change',cambio)},[]);
 useEffect(()=>{setPaso(0);setPagina(0);setVista('resumen');setReproduciendo(autoReproducir&&!reducido)},[traza,autoReproducir]);
 const pasos=prepararRecorrido(traza),indice=Math.min(paso,Math.max(0,pasos.length-1)),p=pasos[indice];
 useEffect(()=>{if(!reproduciendo||!pasos.length)return;const t=setTimeout(()=>{if(indice>=pasos.length-1){setReproduciendo(false);onFinalizar?.()}else {setPaso(n=>n+1);setPagina(0);setVista('resumen')}},velocidad);return()=>clearTimeout(t)},[reproduciendo,indice,pasos.length,velocidad,onFinalizar]);
 useEffect(()=>{const body=panel.current?.closest('.modal-body');if(body)body.scrollTop=0},[traza,indice,vista,pagina]);
 if(!p)return <p>Este resultado no tiene una explicación guardada. Volvé a consultar para generarla.</p>;
 const relato=contarPaso(p,traza),plan=p.plan,productos=plan?.productos||[],asignados=plan?.asignaciones||[],invitados=invitadosDe(traza),original=p.tipo==='original',parcial=p.tipo==='cobertura',ampliacion=p.tipo==='ampliacion';
 const personas=asignados.length?[...asignados.map(g=>({...g,estado:g.preferencia==='prefiere'?'preferida':'aceptada'})),...(plan.sinCubrir||[]).map(nombre=>({nombre,estado:'fuera'}))]:invitados.map(g=>({...g,estado:'sin_asignar'}));
 const problemas=original?p.problemas||[]:p.estado==='sin_acuerdo'?(p.diagnostico?.causas||p.diagnostico?.condiciones?.map(c=>c.descripcion)||[]):[];
 const condiciones=p.tipo==='condiciones'?p.condiciones||[]:[];
 const cambios=original?[]:plan?.explicaciones||[];
 const tabs=[['resumen','Resumen'],...(productos.length?[['compra',`Compra (${productos.length})`]]:[]),...(personas.length?[['personas','Personas']]:[]),...(cambios.length?[['cambios',`Cambios (${cambios.length})`]]:[]),...(problemas.length?[['problemas',`Qué no se cumple (${problemas.length})`]]:[]),...(condiciones.length?[['condiciones',`Condiciones (${condiciones.length})`]]:[])];
 const vistaActual=tabs.some(t=>t[0]===vista)?vista:'resumen';
 const elegirVista=nombre=>{setVista(nombre);setPagina(0);setReproduciendo(false)};
 const cambiar=n=>{setReproduciendo(false);setPaso(n);setPagina(0);setVista('resumen')};
 const tecladoTabs=(e,valor)=>{const actual=tabs.findIndex(t=>t[0]===valor);let siguiente;if(e.key==='ArrowRight')siguiente=(actual+1)%tabs.length;else if(e.key==='ArrowLeft')siguiente=(actual+tabs.length-1)%tabs.length;else if(e.key==='Home')siguiente=0;else if(e.key==='End')siguiente=tabs.length-1;else return;e.preventDefault();elegirVista(tabs[siguiente][0]);e.currentTarget.parentElement.querySelectorAll('[role=tab]')[siguiente]?.focus()};
 const repartoExtra=ampliacion?repartirVaquita(plan.presupuestoNecesario,traza.personas):null;
 const presupuesto=ampliacion?repartoExtra.total:traza.presupuesto;
 const poblacion=parcial?`${plan.personasCubiertas} de ${traza.personas} personas`:`${traza.personas} personas`;
 const entrar=()=>verPlan?.(plan,0);
 return <section ref={panel} className={'cerebro-prolog '+(reducido?'movimiento-reducido':'')}>
  <header className="cerebro-intro"><Cerebro activo={reproduciendo&&!reducido}/><div><strong>La decisión, paso a paso</strong><p>Resumen de comprobaciones guardadas. El cálculo ya terminó.</p></div><span className="cerebro-contador">{indice+1} / {pasos.length}</span></header>
  <div className={'cerebro-contexto '+(ampliacion||parcial?'otro-escenario':'')}><span>{poblacion}</span><span>{ampliacion?'Presupuesto de este escenario':'Vaquita consultada'} <strong>{dinero(presupuesto)}</strong></span>{ampliacion&&<span>Consulta original: {dinero(traza.presupuesto)}</span>}</div>
  <div className={'cerebro-relato '+relato.tono} aria-live={reproduciendo?'off':'polite'}><span className="badge">{relato.etiqueta}</span><h3>{relato.titulo}</h3><p>{relato.texto}</p></div>
  <div className="cerebro-tabs" role="tablist" aria-label="Detalle del paso">{tabs.map(([valor,texto])=><button type="button" role="tab" key={valor} id={`${id}-${valor}-tab`} aria-controls={`${id}-panel`} aria-selected={vistaActual===valor} tabIndex={vistaActual===valor?0:-1} onKeyDown={e=>tecladoTabs(e,valor)} onClick={()=>elegirVista(valor)}>{texto}</button>)}</div>
  <div className="cerebro-panel" role="tabpanel" tabIndex={0} id={`${id}-panel`} aria-labelledby={`${id}-${vistaActual}-tab`}>
   {vistaActual==='resumen'&&<div className="cerebro-resumen">
    {plan&&<div className="cerebro-precio"><span>{original?'Costo del plan original':'Costo de esta compra'}</span><strong>{dinero(plan.costo)}</strong><span>{original?(plan.costo>presupuesto?`Supera la vaquita por ${dinero(plan.costo-presupuesto)}`:`Quedarían ${dinero(presupuesto-plan.costo)} antes de revisar las demás condiciones`):`${ampliacion?'Con ese presupuesto, sobran':'Sobran'} ${dinero(presupuesto-plan.costo)}`}</span></div>}
    {ampliacion&&<p className="cerebro-ayuda">Mínimo requerido para esta opción: <strong>{dinero(plan.presupuestoNecesario)}</strong>.{presupuesto>plan.presupuestoNecesario&&<> Al repartir en pesos enteros reúnen {dinero(presupuesto-plan.presupuestoNecesario)} adicionales.</>}{repartoExtra.superaLimite&&<> El reparto supera el límite de {dinero(MAX_VAQUITA)} de la aplicación.</>}</p>}
    {original&&<p>{problemas.length?`${problemas.length} ${problemas.length===1?'condición necesita':'condiciones necesitan'} revisión. Podés ver cuáles en «Qué no se cumple».`:'El plan original cumple las condiciones comprobadas; después se compara con otras compras.'}</p>}
    {p.tipo==='condiciones'&&<><p><strong>{condiciones.length} condiciones registradas</strong>, además de la cobertura de comida y bebida.</p><p>{condiciones.filter(c=>c.tipo==='fijo').length?`${condiciones.filter(c=>c.tipo==='fijo').length} productos deben conservar su cantidad original.`:'No hay productos fijados con «No se toca».'} Revisá el detalle en «Condiciones».</p></>}
    {plan&&!original&&<><p>{parcial?<><strong>{plan.personasCubiertas} personas cubiertas.</strong> {plan.personasSinCubrir} fuera de este escenario.</>:<strong>La compra cubre al grupo de {traza.personas} personas.</strong>}</p>{asignados.length>0&&<p>{Number(plan.preferenciasCumplidas)||0} de {parcial?plan.personasCubiertas:traza.personas} reciben una primera opción. El resto de las personas cubiertas recibe una comida que acepta.</p>}{Number.isFinite(plan.cambios)&&<p>{plan.cambios===0?'Se conservan los productos y cantidades del plan original.':`${plan.cambios} productos cambian de cantidad respecto del plan original. Podés revisar cuáles en «Cambios».`}</p>}</>}
    {plan&&!invitados.length&&!asignados.length&&<p className="cerebro-grupo">Sin gustos individuales: se comprueban porciones para el grupo. No se asigna una comida por nombre.</p>}
    {p.estado==='sin_acuerdo'&&<><p>{problemas.length?'Las condiciones en conflicto están en «Qué no se cumple».':'El resultado no incluye un detalle de las causas de este conflicto.'}</p>{pasos.some(x=>x.tipo==='cobertura'||x.tipo==='ampliacion')&&<p>En los pasos siguientes podés revisar los otros escenarios que sí se comprobaron.</p>}</>}
   </div>}
   {vistaActual==='compra'&&<Pagina items={productos} pagina={pagina} setPagina={setPagina} nombre="productos" renderItem={(x,i)=><div className="cerebro-producto" key={i}><div><strong>{x.nombre}</strong><span>{cantidad(x.cantidad)} {x.unidad}</span></div><strong>{dinero(x.subtotal)}</strong></div>}/>}
   {vistaActual==='personas'&&<><p className="cerebro-ayuda">{asignados.length?'Este es el reparto comprobado para esta compra.':'Este paso todavía no incluye un reparto por persona.'}</p><Pagina items={personas} pagina={pagina} setPagina={setPagina} nombre="invitados" renderItem={(g,i)=><article className={'cerebro-invitado '+g.estado} key={i}><strong>{g.nombre}</strong><p>{g.estado==='fuera'?'Sin cobertura en este escenario':g.comida||'Sin comida asignada en este paso'}</p><small>{g.estado==='preferida'?'Primera opción':g.estado==='aceptada'?'Una opción que acepta':g.estado==='fuera'?'No se elimina de la juntada':''}</small></article>}/></>}
   {vistaActual==='cambios'&&<Pagina items={cambios} pagina={pagina} setPagina={setPagina} nombre="cambios" renderItem={(texto,i)=><p className="cerebro-linea" key={i}>{textoClaro(texto)}</p>}/>}
   {vistaActual==='problemas'&&<><p className="cerebro-ayuda">{original?'Estas observaciones corresponden al plan original.':'Estas condiciones juntas impiden un acuerdo. No significa que cada una lo impida por separado.'}</p><Pagina items={problemas} pagina={pagina} setPagina={setPagina} nombre="condiciones" renderItem={(texto,i)=><p className="cerebro-linea" key={i}>{textoClaro(texto)}</p>}/></>}
   {vistaActual==='condiciones'&&<Pagina items={condiciones} pagina={pagina} setPagina={setPagina} nombre="condiciones" renderItem={(condicion,i)=><p className="cerebro-linea" key={i}>{textoClaro(condicion.descripcion)}</p>}/>}
   {plan&&!original&&<button type="button" className="cerebro-ver-plan" onClick={entrar}>{p.tipo==='conclusion'?'Ver el acuerdo recomendado':'Ver esta compra'}</button>}
  </div>
  <div className="cerebro-reproductor"><label className="cerebro-progreso">Paso {indice+1} de {pasos.length}<input aria-label="Paso de la búsqueda" type="range" min="0" max={Math.max(0,pasos.length-1)} value={indice} disabled={pasos.length<2} onChange={e=>cambiar(Number(e.target.value))}/></label><div className="cerebro-controles"><button type="button" disabled={indice===0} onClick={()=>cambiar(indice-1)}>← Anterior</button><button type="button" onClick={()=>{if(!reproduciendo&&indice===pasos.length-1){setPaso(0);setPagina(0);setVista('resumen')}setReproduciendo(v=>!v)}}>{reproduciendo?'Pausar':indice===pasos.length-1?'Repetir':'Reproducir'}</button><button type="button" disabled={indice===pasos.length-1} onClick={()=>cambiar(indice+1)}>Siguiente →</button><label>Ritmo<select value={velocidad} onChange={e=>setVelocidad(Number(e.target.value))}><option value={8000}>Tranquilo</option><option value={5000}>Normal</option><option value={1200}>Rápido</option></select></label></div></div>
  <div className="cerebro-nota"><span>Este resumen no enumera cada intento interno ni reproduce su orden de ejecución.</span>{verTecnico&&<button type="button" onClick={verTecnico}>Registro técnico</button>}</div>
 </section>;
}