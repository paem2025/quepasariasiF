import React,{useEffect,useMemo,useRef,useState} from 'react';

// Reproduce eventos instrumentados recibidos con la respuesta, no una búsqueda en vivo.
const velocidades={lento:700,normal:280,rapido:70};
const marcas={exito:'✓',falla:'✗',error:'!',info:''};
const pesos=n=>Number(n).toLocaleString('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2});
const criterios={ninguno:'Comprobar si existe algún plan válido',satisfaccion:'Priorizar primeras preferencias',costo:'Buscar el menor costo',cambios:'Buscar menos productos modificados'};

function pilaHasta(eventos,indice){
 const pila=[];
 for(let i=0;i<=indice&&i<eventos.length;i++){const e=eventos[i];if(e.tipo==='inicio')pila.push(e);else if(e.tipo==='fin')pila.pop();}
 return pila;
}

function explicar(e){
 if(e.resultado==='error')return 'Esta comprobación se interrumpió. Eso no demuestra que sea imposible encontrar un plan.';
 if(e.tipo==='consulta'&&e.resultado==='falla')return 'Esta consulta no tiene solución con las condiciones probadas.';
 if(e.tipo==='consulta'&&e.resultado==='exito')return 'Se encontró al menos una solución para esta consulta; puede corresponder a un escenario alternativo.';
 if(e.contexto){
  if(e.tipo==='fin')return e.resultado==='exito'?'Se encontró un plan para este grupo con las condiciones probadas.':'No se encontró un plan que cumpla todos los requisitos de esta prueba. Esto no descarta los planes obtenidos en otras comprobaciones.';
  return 'Se comprueba si este grupo puede tener comida y bebida respetando sus gustos y las condiciones de esta prueba.';
 }
 if(e.tipo==='inicio')return 'Comienzo de esta fase de la búsqueda.';
 if(e.tipo==='fin')return e.resultado==='exito'?'La fase terminó con éxito.':'La fase no encontró una solución bajo las condiciones probadas.';
 return 'Información registrada durante la ejecución.';
}

function Cierre({conclusion,recortada}){
 return <div className="traza-actual traza-cierre">
  <strong>Reproducción terminada</strong>
  {recortada&&<p>Terminó el fragmento conservado. La última llamada visible no representa el estado final del motor.</p>}
  {conclusion?<>
   <p>{conclusion.hayAcuerdo?`${conclusion.alternativas===1?'Se encontró':'Se encontraron'} ${conclusion.alternativas} ${conclusion.alternativas===1?'opción':'opciones'} para las ${conclusion.personas} personas con la vaquita consultada.`:'No se encontró un acuerdo para todo el grupo con las condiciones de esta consulta.'}</p>
   {conclusion.coberturaEstado==='completa'&&<p>Con la misma vaquita se comprobó una opción para {conclusion.personasCubiertas} de {conclusion.personas} personas. Podés ver el reparto en el resultado.</p>}
   {conclusion.coberturaEstado==='limite_tiempo'&&<p>La búsqueda con menos asistentes llegó al límite de tiempo. No se pudo determinar cuántas personas podrían cubrirse.</p>}
   {conclusion.coberturaEstado==='sin_cobertura'&&<p>Tampoco se encontró un grupo más pequeño que cumpla las condiciones manteniendo la misma vaquita.</p>}
   {conclusion.mejoraPresupuestoEstado==='limite_tiempo'&&<p>La búsqueda de una mejora con más dinero llegó al límite de tiempo; esa mejora quedó sin determinar.</p>}
  </>:<p>La consulta ya terminó. Volvé al resultado para ver su conclusión; este registro no incluye un resumen final.</p>}
 </div>;
}

export default function Traza({traza}){
 const eventos=traza?.eventos||[];
 const [visibles,setVisibles]=useState(0);
 const [corriendo,setCorriendo]=useState(()=>!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
 const [velocidad,setVelocidad]=useState('normal');
 const lista=useRef(null);

 useEffect(()=>{
  const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const cambio=e=>{if(e.matches)setCorriendo(false)};
  media?.addEventListener?.('change',cambio);
  return()=>media?.removeEventListener?.('change',cambio);
 },[]);
 useEffect(()=>{setVisibles(0);setCorriendo(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)},[traza]);

 useEffect(()=>{
  if(!corriendo)return;
  if(visibles>=eventos.length){setCorriendo(false);return;}
  const t=setTimeout(()=>setVisibles(v=>v+1),visibles===0?150:velocidades[velocidad]);
  return()=>clearTimeout(t);
 },[corriendo,visibles,velocidad,eventos.length]);

 useEffect(()=>{const ul=lista.current;if(ul)ul.scrollTop=ul.scrollHeight;},[visibles]);

 const resumen=useMemo(()=>{
  const consultas=eventos.filter(e=>e.tipo==='consulta');
  return {
   motor:eventos.find(e=>e.motor)?.motor,
   exitos:consultas.filter(e=>e.resultado==='exito').length,
   fallas:consultas.filter(e=>e.resultado==='falla').length,
   errores:consultas.filter(e=>e.resultado==='error').length,
  };
 },[eventos]);

 if(!eventos.length)return <p className="vacio">Esta respuesta no trae registro de ejecución. Reiniciá el backend para usar la versión con traza.</p>;

 const actual=visibles>0?eventos[visibles-1]:null;
 const terminado=visibles>=eventos.length;
 const recortada=traza.omitidos>0;
 const pila=terminado?[]:pilaHasta(eventos,visibles-1);
 const contexto=actual?.contexto||[...pila].reverse().find(e=>e.contexto)?.contexto;
 const c=traza.contadores||{};
 const consultas=traza.consultas||resumen;
 const hayCierre=terminado&&(recortada||traza.conclusion);

 return <section className="traza">
  <p className="traza-intro">La consulta ya terminó. Acá podés reproducir sus fases y comprobaciones registradas; no son todas las combinaciones ni cada paso interno de Prolog.</p>
  {recortada&&<p className="traza-nota traza-recorte"><strong>Registro recortado:</strong> se conservaron los primeros {eventos.length} de {traza.total} eventos. Los {traza.omitidos} restantes no se guardaron. El resultado final se calculó por separado de esta reproducción.</p>}

  <div className="traza-resumen">
   <div><small>Eventos generados</small><strong>{traza.total}</strong><span>{eventos.length} disponibles para reproducir</span></div>
   <div><small>{traza.consultas?'Consultas · ejecución completa':'Consultas · fragmento conservado'}</small><strong><span className="ok">✓ {consultas.exitos}</span> · <span className="ko">✗ {consultas.fallas}</span>{consultas.errores>0&&<span> · ! {consultas.errores}</span>}</strong><span>Con solución / sin solución{consultas.errores>0?' / interrumpidas':''}</span></div>
   <div><small>Tiempo de la consulta</small><strong>{Number(traza.duracionMs/1000).toLocaleString('es-AR',{maximumFractionDigits:2})} s</strong><span>La animación tiene su propio ritmo</span></div>
   {c.cotas_fd>0&&<div><small>Límites probados · CLP(FD)</small><strong>{c.cotas_fd}</strong><span>En toda la ejecución</span></div>}
   {c.candidatos>0&&<div><small>Combinaciones generadas</small><strong>{c.candidatos} → {c.validos} válidas</strong></div>}
   {c.estados_dp>0&&<div><small>Estados por categoría</small><strong>{c.estados_dp}</strong></div>}
  </div>

  <div className="traza-controles" role="group" aria-label="Controles de reproducción">
   <button type="button" onClick={()=>{if(terminado)setVisibles(0);setCorriendo(r=>!r||terminado)}}>{corriendo?'⏸ Pausar':terminado?'↺ Repetir':'▶ Reproducir'}</button>
   <button type="button" className="secundario" disabled={terminado} onClick={()=>{setCorriendo(false);setVisibles(v=>Math.min(eventos.length,v+1))}}>Paso siguiente</button>
   <button type="button" className="secundario" disabled={terminado} onClick={()=>{setCorriendo(false);setVisibles(eventos.length)}}>⏭ Ir al cierre</button>
   <label>Velocidad <select value={velocidad} onChange={e=>setVelocidad(e.target.value)}><option value="lento">Lenta</option><option value="normal">Normal</option><option value="rapido">Rápida</option></select></label>
   <span className="traza-progreso" aria-hidden="true"><span style={{width:`${eventos.length?100*visibles/eventos.length:0}%`}}/></span>
   <span className="traza-contador">{visibles}/{eventos.length} eventos</span>
  </div>

  <div className={`traza-ahora${hayCierre?' traza-final':''}`} aria-live="polite">
   <div className="traza-pila">
    <small>{terminado?'Estado de la reproducción':'Fases de este evento'}</small>
    {pila.length?pila.map(p=><code key={p.n}>{p.pred}</code>):<span className="traza-vacia">{terminado?(recortada?'Fin del registro visible':'Reproducción terminada'):'Esperando el primer evento'}</span>}
   </div>
   {hayCierre?<Cierre conclusion={traza.conclusion} recortada={recortada}/>:actual?<div className={'traza-actual '+actual.resultado}>
    {contexto?<>
     <strong>{contexto.personas} personas · {contexto.presupuestoActivo===false?'sin aplicar el límite de la vaquita':`vaquita ${pesos(contexto.presupuesto)}`}</strong>
     <p>{criterios[contexto.criterio]||actual.texto}</p>
     {actual.tipo!=='inicio'&&actual.tipo!=='fin'&&<p>{actual.texto}</p>}
     {contexto.invitados?.length>0&&<p className="traza-grupo"><b>Grupo probado:</b> {contexto.invitados.join(', ')}</p>}
     <small>{explicar(actual)}</small>
     <details className="traza-contexto"><summary>Condiciones y predicado</summary><code>{actual.pred}</code><p>{actual.texto}</p><p>Condiciones negociables activas: {contexto.condiciones?.join(', ')||'ninguna'}. Los gustos y las restricciones alimentarias siguen vigentes.</p><p>Compras anteriores excluidas en esta prueba: {contexto.comprasExcluidas??'sin dato'}. Máximo de productos modificados: {contexto.maxCambios??'sin dato'}. Mínimo de primeras opciones: {contexto.minPrimerasOpciones??'sin dato'}.</p></details>
    </>:<><code>{actual.pred}</code><p>{actual.texto}</p><small>{explicar(actual)}</small></>}
   </div>:<div className="traza-actual"><p>Usá «Paso siguiente» para recorrer las comprobaciones o «Ir al cierre» para ver cómo terminó.</p></div>}
  </div>

  <details className="traza-registro"><summary>Ver eventos técnicos ({eventos.length} conservados)</summary>
   <ol className="traza-lista" ref={lista}>
    {eventos.slice(0,visibles).map((e,i)=><li key={e.n} className={`traza-ev ${e.tipo} ${e.resultado}${i===visibles-1?' actual':''}`} style={{paddingLeft:12+Math.min(e.nivel,6)*18}}>
     <span className="traza-t">{e.t} ms</span>
     <span className="traza-marca" aria-label={e.resultado}>{e.tipo==='inicio'?'→':e.tipo==='fin'?'←':marcas[e.resultado]}</span>
     <code>{e.pred}</code>
     <span className="traza-texto">{e.tipo==='fin'?`terminó (${e.resultado==='exito'?'éxito':e.resultado}) en ${e.ms} ms`:e.texto}</span>
    </li>)}
   </ol>
  </details>

  <details className="traza-leyenda"><summary>Cómo leer esta vista</summary>
   {resumen.motor&&<p><b>Motor utilizado:</b> {resumen.motor}</p>}
   <p><b>→ / ←</b> entrada y salida de una fase instrumentada, con su duración. La sangría indica su anidación. El recorte puede dejar una entrada sin su salida en el fragmento visible.</p>
   <p><b className="ok">✓</b> consulta con solución bajo las condiciones probadas. <b className="ko">✗</b> consulta sin solución: es una respuesta lógica, no un error del programa. <b>!</b> comprobación interrumpida. Estos contadores no son cantidades de acuerdos finales.</p>
   <p><b>factible/2</b> pregunta si existe algún plan con ciertas condiciones. Sobre esa pregunta se arman el diagnóstico del conflicto, la revisión de condiciones y la búsqueda del presupuesto mínimo.</p>
   <p><b>probar_cota_fd/5</b> comprueba si existe una solución al imponer un límite de costo, cambios o primeras preferencias. No cuenta combinaciones individuales.</p>
  </details>
 </section>;
}
