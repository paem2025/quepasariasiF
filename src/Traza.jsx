import React,{useEffect,useMemo,useRef,useState} from 'react';

// Reproduce paso a paso la ejecución real que registró Prolog (prolog/traza.pl).
// Los eventos llegan completos con la respuesta; acá solo se muestran en orden.
const velocidades={lento:700,normal:280,rapido:70};
const marcas={exito:'✓',falla:'✗',error:'!',info:''};

function pilaHasta(eventos,indice){
 const pila=[];
 for(let i=0;i<=indice&&i<eventos.length;i++){const e=eventos[i];if(e.tipo==='inicio')pila.push(e);else if(e.tipo==='fin')pila.pop();}
 return pila;
}

function explicar(e){
 if(e.tipo==='consulta'&&e.resultado==='falla')return 'Esta consulta no tiene solución con las condiciones probadas. Los siguientes eventos muestran cómo continúa la búsqueda.';
 if(e.tipo==='consulta'&&e.resultado==='exito')return 'La consulta tiene éxito: Prolog encontró al menos una solución.';
 if(e.resultado==='error')return 'La ejecución de esta fase se interrumpió; este evento no demuestra que el problema no tenga solución.';
 if(e.tipo==='inicio')return 'Se llama al predicado: entra en una nueva fase.';
 if(e.tipo==='fin')return e.resultado==='exito'?'El predicado terminó con éxito.':'El predicado falló.';
 return 'Información registrada durante la ejecución.';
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
  };
 },[eventos]);

 if(!eventos.length)return <p className="vacio">Esta respuesta no trae registro de ejecución. Reiniciá el backend para usar la versión con traza.</p>;

 const actual=visibles>0?eventos[visibles-1]:null;
 const pila=pilaHasta(eventos,visibles-1);
 const terminado=visibles>=eventos.length;
 const c=traza.contadores||{};

 return <section className="traza">
  <p className="traza-intro">Esta es la ejecución real que registró el motor Prolog para esta consulta. Cada línea es un predicado llamado, una pregunta de sí o no al motor, o un dato del razonamiento. La animación reproduce ese registro en orden.</p>

  <div className="traza-resumen">
   {resumen.motor&&<div><small>Motor usado</small><strong>{resumen.motor}</strong></div>}
   <div><small>Pasos registrados</small><strong>{traza.total}</strong></div>
   <div><small>Consultas</small><strong><span className="ok">✓ {resumen.exitos}</span> · <span className="ko">✗ {resumen.fallas}</span></strong></div>
   <div><small>Tiempo en Prolog</small><strong>{traza.duracionMs} ms</strong></div>
   {c.candidatos>0&&<div><small>Combinaciones generadas</small><strong>{c.candidatos} → {c.validos} válidas</strong></div>}
   {c.estados_dp>0&&<div><small>Estados por categoría</small><strong>{c.estados_dp}</strong></div>}
   {c.cotas_fd>0&&<div><small>Cotas probadas con CLP(FD)</small><strong>{c.cotas_fd}</strong></div>}
  </div>

  <div className="traza-controles" role="group" aria-label="Controles de reproducción">
   <button type="button" onClick={()=>{if(terminado)setVisibles(0);setCorriendo(r=>!r||terminado)}}>{corriendo?'⏸ Pausar':terminado?'↺ Repetir':'▶ Reproducir'}</button>
   <button type="button" className="secundario" disabled={terminado} onClick={()=>{setCorriendo(false);setVisibles(v=>Math.min(eventos.length,v+1))}}>Paso siguiente</button>
   <button type="button" className="secundario" disabled={terminado} onClick={()=>{setCorriendo(false);setVisibles(eventos.length)}}>⏭ Mostrar todo</button>
   <label>Velocidad <select value={velocidad} onChange={e=>setVelocidad(e.target.value)}><option value="lento">Lenta</option><option value="normal">Normal</option><option value="rapido">Rápida</option></select></label>
   <span className="traza-progreso" aria-hidden="true"><span style={{width:`${eventos.length?100*visibles/eventos.length:0}%`}}/></span>
   <span className="traza-contador">{visibles}/{eventos.length}</span>
  </div>

  <div className="traza-ahora" aria-live="polite">
   <div className="traza-pila">
    <small>Pila de llamadas</small>
    {pila.length?pila.map(p=><code key={p.n}>{p.pred}</code>):<span className="traza-vacia">{terminado?(traza.omitidos>0?'Fin del registro visible':'Ejecución terminada'):'—'}</span>}
   </div>
   {actual&&<div className={'traza-actual '+actual.resultado}>
    <code>{actual.pred}</code>
    <p>{actual.texto}</p>
    <small>{explicar(actual)}</small>
   </div>}
  </div>

  <ol className="traza-lista" ref={lista}>
   {eventos.slice(0,visibles).map((e,i)=><li key={e.n} className={`traza-ev ${e.tipo} ${e.resultado}${i===visibles-1?' actual':''}`} style={{paddingLeft:12+e.nivel*18}}>
    <span className="traza-t">{e.t} ms</span>
    <span className="traza-marca" aria-label={e.resultado}>{e.tipo==='inicio'?'→':e.tipo==='fin'?'←':marcas[e.resultado]}</span>
    <code>{e.pred}</code>
    <span className="traza-texto">{e.tipo==='fin'?`terminó (${e.resultado==='exito'?'éxito':e.resultado}) en ${e.ms} ms`:e.texto}</span>
   </li>)}
  </ol>
  {traza.omitidos>0&&terminado&&<p className="traza-nota">Se muestran los primeros {eventos.length} pasos; otros {traza.omitidos} se ejecutaron pero no se registraron, para que la respuesta no sea demasiado pesada.</p>}

  <details className="traza-leyenda"><summary>Cómo leer esta vista</summary>
   <p><b>→ / ←</b> entrada y salida de un predicado, con su duración. La sangría muestra qué predicado llamó a cuál.</p>
   <p><b className="ok">✓</b> la consulta tuvo solución. <b className="ko">✗</b> no tuvo solución bajo esas condiciones. Los eventos siguientes muestran qué consulta se probó después; este registro resume fases y consultas, no cada paso interno del backtracking.</p>
   <p><b>factible/2</b> pregunta si existe algún plan con ciertas condiciones. Sobre esa pregunta se arman el núcleo del conflicto (<code>reducir_conflicto/4</code>), la revisión mínima (<code>reparacion_k/5</code>) y la búsqueda binaria del presupuesto (<code>minimo_centavos/5</code>).</p>
   <p><b>probar_cota_fd/5</b> aparece con gustos por invitado: CLP(FD) optimiza cada objetivo probando cotas con <code>labeling/2</code>.</p>
  </details>
 </section>;
}
