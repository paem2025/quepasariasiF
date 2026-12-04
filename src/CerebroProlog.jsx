import React,{useEffect,useId,useState} from 'react';
import './cerebro.css';

const dinero=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2}).format(n);
const prioridades={satisfaccion:'Más primeras preferencias → menos cambios → menor costo',cambios:'Menos cambios → más primeras preferencias → menor costo',costo:'Menor costo → más primeras preferencias → menos cambios'};
export function contarPaso(p,tra){
 if(p.tipo==='original')return {titulo:'Recuerdo lo que acordaron',texto:p.problemas.length?'El plan original tiene condiciones por resolver. Voy a buscar alternativas.':'El plan original cumple la cobertura y el presupuesto. Ahora comparo las alternativas.',tono:'referencia',etiqueta:'Punto de partida'};
 if(p.tipo==='cota'){
  const meta=p.metrica==='costo'?`gastar como máximo ${dinero(p.valor)}`:p.metrica==='preferencias'?`satisfacer al menos ${p.valor} primeras preferencias`:`cambiar como máximo ${p.valor} productos`;
  return {titulo:`¿Se puede ${meta}?`,texto:p.estado==='viable'?'Sí. Existe una combinación en esta etapa de la búsqueda, respetando los objetivos ya fijados.':'No. Ese límite no funciona en esta etapa, con los objetivos ya fijados y las compras que todavía se están explorando.',tono:p.estado==='viable'?'viable':'descartada',etiqueta:p.estado==='viable'?'Hipótesis posible':'Hipótesis descartada'};
 }
 if(p.tipo==='candidato')return {titulo:'Una combinación que cumple las condiciones',texto:(tra.invitados.length?p.plan.preferenciasCumplidas+' de '+tra.personas+' reciben una primera opción. ':'Cubre las porciones requeridas para el grupo. ')+'Cambia '+p.plan.cambios+' productos respecto del plan original. Sobran '+dinero(tra.presupuesto-p.plan.costo)+'.',tono:'viable',etiqueta:'Alternativa verificada'};
 if(p.tipo==='comparacion')return {titulo:'Esta opción llega a la comparación final',texto:prioridades[tra.criterio]+'. La compra respeta las condiciones de esta consulta.',tono:'viable',etiqueta:'Comparando opciones'};
 if(p.tipo==='cobertura')return {titulo:`¿Y si fueran ${p.plan.personasCubiertas}?`,texto:`Con la misma vaquita, este ejemplo cubre a ${p.plan.personasCubiertas} de ${tra.personas}. ${p.plan.personasSinCubrir} quedan fuera del reparto. No modifica los invitados.`,tono:'parcial',etiqueta:'Escenario con menos asistentes'};
 if(p.tipo==='ampliacion')return {titulo:`Con ${dinero(p.plan.presupuestoNecesario-tra.presupuesto)} más aparece esta opción`,texto:`Requiere una vaquita de ${dinero(p.plan.presupuestoNecesario)}. Este escenario usa otro presupuesto y conserva las demás condiciones.`,tono:'parcial',etiqueta:'Escenario con más dinero'};
 if(p.estado==='sin_acuerdo')return {titulo:'Con estas condiciones no hay acuerdo',texto:'La búsqueda no encontró un plan para todos. El diagnóstico explica qué condiciones impiden resolverlo.',tono:'descartada',etiqueta:'Conclusión de la consulta'};
 return {titulo:'Este es el acuerdo recomendado',texto:prioridades[tra.criterio]+'. Podés ver qué recibe cada persona y revisar la compra.',tono:'viable',etiqueta:'Conclusión de la consulta'};
}

function Cerebro({activo,tono}){
 const id=useId();
 return <div className={'cerebro-nucleo '+(activo?'pensando':'')}><svg viewBox="0 0 160 180" role="img" aria-label="Representación visual del motor Prolog"><defs><radialGradient id={id}><stop stopColor="#e9d5ff"/><stop offset=".65" stopColor="#b086f4"/><stop offset="1" stopColor="#7042ba"/></radialGradient></defs><circle cx="80" cy="80" r="69" className="cerebro-orbita"/><circle cx="80" cy="80" r="60" className="cerebro-orbita interna"/><path d="M77 32 C65 20 48 28 46 40 C27 40 24 57 29 67 C14 78 20 95 30 100 C24 117 41 132 54 127 C57 143 76 141 80 130 C84 141 103 143 106 127 C119 132 136 117 130 100 C140 95 146 78 131 67 C136 57 133 40 114 40 C112 28 95 20 83 32 Z" fill={'url(#'+id+')'} stroke="#ead6ff" strokeWidth="2"/><g fill="none" stroke="#4c286f" strokeWidth="3" strokeLinecap="round"><path d="M80 34 V127 M46 42 Q63 40 64 56 L56 67 Q38 62 35 78 M29 94 Q43 82 54 91 L63 105 Q49 111 54 126 M31 111 Q42 113 45 102 M65 57 Q78 59 78 70 M62 105 Q72 100 78 112 M114 42 Q97 40 96 56 L104 67 Q122 62 125 78 M131 94 Q117 82 106 91 L97 105 Q111 111 106 126 M129 111 Q118 113 115 102 M95 57 Q82 59 82 70 M98 105 Q88 100 82 112"/></g><g fill="#fff5ff" className="cerebro-neuronas"><circle cx="56" cy="67" r="4"/><circle cx="106" cy="91" r="4"/><circle cx="63" cy="105" r="4"/><circle cx="96" cy="56" r="4"/></g><text x="80" y="170" textAnchor="middle" fill="#ead6ff" fontSize="12" letterSpacing="3">PROLOG</text></svg><span className={'cerebro-estado '+tono}>{activo?'Reproduciendo':'Paso a paso'}</span></div>;
}

export function CerebroCalculando(){
 return <section className="cerebro-prolog cerebro-espera" aria-live="polite"><Cerebro activo={true} tono="referencia"/><h3>Prolog está buscando combinaciones</h3><p>Está comprobando la vaquita, los gustos y las condiciones del grupo.</p><p>En cuanto termine el cálculo, vas a ver las combinaciones verificadas y después el resultado.</p></section>;
}

export default function CerebroProlog({traza,verPlan,autoReproducir=false,onFinalizar}){
 const [paso,setPaso]=useState(0),[reproduciendo,setReproduciendo]=useState(false),[velocidad,setVelocidad]=useState(2800),[pagina,setPagina]=useState(0);
 const [reducido,setReducido]=useState(()=>typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{const m=window.matchMedia?.('(prefers-reduced-motion: reduce)');if(!m)return;const cambio=e=>{setReducido(e.matches);if(e.matches)setReproduciendo(false)};m.addEventListener?.('change',cambio);return()=>m.removeEventListener?.('change',cambio)},[]);
 useEffect(()=>{setPaso(0);setPagina(0);setReproduciendo(autoReproducir&&!reducido)},[traza,autoReproducir]);
 const pasos=traza?.pasos||[],p=pasos[paso];
 useEffect(()=>{if(!reproduciendo||!pasos.length)return;const t=setTimeout(()=>{if(paso>=pasos.length-1){setReproduciendo(false);onFinalizar?.()}else setPaso(n=>n+1)},velocidad);return()=>clearTimeout(t)},[reproduciendo,paso,pasos.length,velocidad,onFinalizar]);

 if(!p)return <p>Este resultado no tiene un recorrido guardado. Volvé a consultar para generarlo.</p>;
 const relato=contarPaso(p,traza),plan=p.plan,asignados=plan?.asignaciones||[];
 // Los índices preservan identidades aunque se repitan nombres. Los planes
 // completos siguen el orden de invitados; los parciales incluyen su propia lista.
 const personas=asignados.length?[...asignados.map(g=>({...g,estado:g.preferencia==='prefiere'?'preferida':'aceptada'})),...(plan.sinCubrir||[]).map(nombre=>({nombre,estado:'fuera'}))]:traza.invitados.map(g=>({...g,estado:'sin_asignar'}));
 const paginas=Math.max(1,Math.ceil(personas.length/4)),hoja=Math.min(pagina,paginas-1),visibles=personas.slice(hoja*4,hoja*4+4);
 const cambiar=n=>{setReproduciendo(false);setPaso(n)};
 return <section className={'cerebro-prolog '+(reducido?'movimiento-reducido':'')}>
  <div className="cerebro-intro"><span className="badge">DENTRO DE LA BÚSQUEDA</span><span>Combinaciones verificadas · cálculo ya finalizado</span></div>
  <div className="cerebro-metricas"><div><span>Vaquita de la consulta</span><strong>{dinero(traza.presupuesto)}</strong></div><div><span>{plan?'Costo de esta compra':'Estado de la búsqueda'}</span><strong>{plan?dinero(plan.costo):p.tipo==='cota'?'Probando un límite':p.estado==='sin_acuerdo'?'Sin compra para todos':'Sin compra en este paso'}</strong></div><div><span>Personas del escenario</span><strong>{plan?.personasCubiertas||traza.personas}{plan?.personasCubiertas?' de '+traza.personas:''}</strong></div></div>
  <div className={'cerebro-relato '+relato.tono} aria-live={reproduciendo?'off':'polite'}><span className="badge">{relato.etiqueta}</span><h3>{relato.titulo}</h3><p>{relato.texto}</p></div>
  {plan&&<div className="cerebro-compra-visible"><strong>{p.tipo==='original'?'Compra original':p.tipo==='ampliacion'?'Compra con más presupuesto':p.tipo==='cobertura'?'Compra para una parte del grupo':'Esta combinación contiene'}</strong><p>{plan.productos.map(x=>`${x.cantidad} ${x.unidad} de ${x.nombre}`).join(' · ')}</p>{p.tipo!=='original'&&plan.explicaciones?.length>0&&<details><summary>Qué cambia respecto del plan original</summary>{plan.explicaciones.map((t,i)=><p key={i}>{t}</p>)}</details>}</div>}
  {p.tipo==='original'&&p.problemas.length>0&&<div className="cerebro-problemas"><strong>Por qué hay que buscar alternativas</strong><ul>{p.problemas.map((t,i)=><li key={i}>{t}</li>)}</ul></div>}
  <div className="cerebro-escena">
   <svg className="cerebro-conexiones" viewBox="0 0 900 250" preserveAspectRatio="none" aria-hidden="true"><path d="M450 125 C350 125 350 60 220 60 M450 125 C550 125 550 60 680 60 M450 125 C350 125 350 190 220 190 M450 125 C550 125 550 190 680 190"/></svg>
   <Cerebro activo={reproduciendo&&!reducido} tono={relato.tono}/>
   {visibles.map((g,i)=><article className={'cerebro-invitado puesto-'+i+' '+g.estado} key={hoja*4+i}><div><span className="cerebro-avatar" aria-hidden="true">{g.nombre.slice(0,1).toUpperCase()}</span><strong>{g.nombre}</strong></div><p>{g.estado==='fuera'?'Sin asignación en este escenario':g.comida||(g.opciones?.length?g.opciones.map(o=>o.comida+(o.preferencia==='prefiere'?' (prefiere)':' (acepta)')).join(' · '):'Sin asignación en este paso')}</p><small>{g.estado==='preferida'?'★ Una de sus primeras opciones':g.estado==='aceptada'?'✓ Una comida que acepta':g.estado==='fuera'?'Queda fuera de este reparto':p.tipo==='original'?'Gustos compatibles; aún sin reparto':'Se comprueba el grupo completo'}</small></article>)}
   {!personas.length&&<div className="cerebro-grupo"><strong>{plan?.personasCubiertas||traza.personas} invitados{plan?.personasCubiertas?` de ${traza.personas}`:''}</strong><p>Sin perfiles individuales. Se comparan compras y porciones para el grupo.</p>{plan&&<span>{plan.productos.filter(x=>x.categoria==='comida').reduce((s,x)=>s+x.porciones,0)} porciones de comida en esta compra</span>}</div>}
  </div>
  {paginas>1&&<div className="cerebro-paginas"><button type="button" disabled={hoja===0} onClick={()=>setPagina(hoja-1)}>Invitados anteriores</button><span>{hoja*4+1}–{Math.min((hoja+1)*4,personas.length)} de {personas.length}</span><button type="button" disabled={hoja===paginas-1} onClick={()=>setPagina(hoja+1)}>Más invitados</button></div>}
  <div className="cerebro-evidencia">
   {p.tipo==='original'&&p.problemas.length>0&&<details><summary>Qué impide conservar el plan original ({p.problemas.length})</summary>{p.problemas.map((t,i)=><p key={i}>{t}</p>)}</details>}
   {plan&&<details><summary>Ver la compra de este paso · {plan.productos.length} productos</summary><ul>{plan.productos.map(x=><li key={x.producto}>{x.cantidad} {x.unidad} de {x.nombre} <strong>{dinero(x.subtotal)}</strong></li>)}</ul></details>}
   {p.tipo==='conclusion'&&p.estado==='sin_acuerdo'&&<details><summary>Ver las condiciones en conflicto</summary><p>{p.diagnostico.mensaje}</p>{(p.diagnostico.causas||p.diagnostico.condiciones.map(c=>c.descripcion)).map((t,i)=><p key={i}>{t}</p>)}</details>}
   {p.tipo==='conclusion'&&plan&&<button type="button" onClick={()=>verPlan(plan,0)}>Ver el acuerdo recomendado</button>}
  </div>
  <div className="cerebro-reproductor"><label className="cerebro-progreso">Paso {paso+1} de {pasos.length}<input aria-label="Paso de la búsqueda" type="range" min="0" max={pasos.length-1} value={paso} onChange={e=>cambiar(Number(e.target.value))}/></label><div className="cerebro-controles"><button type="button" disabled={paso===0} onClick={()=>cambiar(paso-1)}>← Anterior</button><button type="button" className="principal" onClick={()=>{if(paso===pasos.length-1)setPaso(0);setReproduciendo(v=>!v)}}>{reproduciendo?'Pausar':paso===pasos.length-1?'Repetir':'▶ Reproducir'}</button><button type="button" disabled={paso===pasos.length-1} onClick={()=>cambiar(paso+1)}>Siguiente →</button><label>Ritmo<select value={velocidad} onChange={e=>setVelocidad(Number(e.target.value))}><option value={5000}>Tranquilo</option><option value={2800}>Normal</option><option value={1200}>Rápido</option></select></label></div></div>
  <p className="cerebro-nota">Se muestra una selección de compras comprobadas por Prolog, sin repetir alternativas. El orden explica las opciones; no reproduce cada intento interno. La compra original es una referencia, y los escenarios con más dinero o menos asistentes se identifican por separado. </p>
 </section>;
}
