import React,{useEffect,useId,useRef,useState} from 'react';
import {repartirVaquita} from './vaquita.js';
import './resultado.css';

const dinero=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2,minimumFractionDigits:0}).format(n);
const cantidad=n=>new Intl.NumberFormat('es-AR',{maximumFractionDigits:4}).format(n);
const plural=(n,uno,varios)=>n===1?uno:varios;
const categorias=[['comida','Comida'],['bebida','Bebida'],['postre','Postre'],['extra','Extras']];

function cambiosDelPlan(plan,originales){
 if(!Array.isArray(originales))return plan.explicaciones||[];
 const antes=new Map(originales.map(p=>[p.producto,p]));
 const despues=new Map((plan.productos||[]).map(p=>[p.producto,p]));
 return [...new Set([...antes.keys(),...despues.keys()])].flatMap(id=>{
  const previo=antes.get(id),nuevo=despues.get(id);
  if(previo&&nuevo&&Number(previo.cantidad)===Number(nuevo.cantidad))return [];
  if(!nuevo)return ['Quitamos '+previo.nombre+'.'];
  if(!previo)return ['Agregamos '+cantidad(nuevo.cantidad)+' '+nuevo.unidad+' de '+nuevo.nombre+'.'];
  return [nuevo.nombre+': de '+cantidad(previo.cantidad)+' a '+cantidad(nuevo.cantidad)+' '+nuevo.unidad+'.'];
 });
}

function CompraResumen({plan}){
 const productos=plan.productos||[];
 const grupos=categorias.map(([id,nombre])=>({id,nombre,items:productos.filter(p=>p.categoria===id)})).filter(g=>g.items.length);
 const otros=productos.filter(p=>!categorias.some(([id])=>id===p.categoria));
 if(otros.length)grupos.push({id:'otros',nombre:'Productos',items:otros});
 return <div className="qpsi-compra-resumen"><h3>Qué compran <span>{productos.length} {plural(productos.length,'producto','productos')}</span></h3>
  {grupos.length?<dl>{grupos.map(g=><div key={g.id}><dt>{g.nombre}</dt><dd>{g.items.slice(0,2).map(p=>cantidad(p.cantidad)+' '+p.unidad+' de '+p.nombre).join(' · ')}{g.items.length>2&&<span className="qpsi-mas"> y {g.items.length-2} más</span>}</dd></div>)}</dl>:<p>El detalle de esta compra está disponible en el acuerdo.</p>}
 </div>;
}

function Cifras({plan,presupuesto}){
 const saldo=Math.round((presupuesto-plan.costo)*100)/100;
 return <dl className="qpsi-cifras"><div><dt>La compra cuesta</dt><dd>{dinero(plan.costo)}</dd></div><div className={saldo<0?"qpsi-faltante":"qpsi-saldo"}><dt>{saldo<0?"Faltan para esta compra":"Después de comprar sobran"}</dt><dd>{dinero(Math.abs(saldo))}</dd></div></dl>;
}

function ResumenPlan({plan,originales,personas,gustos}){
 const cambios=cambiosDelPlan(plan,originales);
 return <div className="qpsi-resumen-plan"><CompraResumen plan={plan}/><div className="qpsi-cambios"><h3>Qué cambia</h3>
  {plan.cambios===0?<p>Conservan toda la compra original.</p>:<><p>{plan.cambios} {plural(plan.cambios,'producto cambia','productos cambian')} respecto del acuerdo original.</p><ul>{cambios.slice(0,2).map((t,i)=><li key={i}>{t}</li>)}</ul>{cambios.length>2&&<p className="qpsi-mas">Hay {cambios.length-2} cambios más en el detalle.</p>}</>}
  {gustos&&Number.isFinite(plan.preferenciasCumplidas)&&<p className="qpsi-preferencias"><strong>{plan.preferenciasCumplidas} de {personas}</strong> comen una de sus primeras opciones. {plan.preferenciasCumplidas<personas?'Los demás reciben una comida que aceptan.':''}</p>}
 </div></div>;
}

function CondicionesBreves({datos,originales,sinAcuerdo}){
 const condiciones=datos.diagnostico?.condiciones||[];
 const nombres=new Map((originales||[]).map(p=>[p.producto,p.nombre]));
 const fijos=condiciones.filter(c=>c.tipo==='fijo');
 const partes=[];
 if(fijos.length)partes.push('Mantener sin cambios: '+fijos.slice(0,3).map(c=>nombres.get(c.producto)||c.descripcion?.replace(/^Conservar /,'').replace(/ y su cantidad original\.$/,'')||c.producto).join(', ')+(fijos.length>3?' y '+(fijos.length-3)+' productos más.':'.'));
 if(condiciones.some(c=>c.tipo==='opcionales'))partes.push('Conservar los postres y extras acordados.');
 const maximo=condiciones.find(c=>c.tipo==='maxCambios');
 if(maximo)partes.push(maximo.descripcion);
 const obligatorias=datos.diagnostico?.estado==='restricciones_obligatorias';
 if(obligatorias)partes.push(...(datos.diagnostico?.causas?.length?datos.diagnostico.causas:sinAcuerdo?.detalle||[]));
 return <div className="qpsi-causa"><strong>{obligatorias?'Hay requisitos que revisar':condiciones.some(c=>c.tipo==='presupuesto')?'Qué choca con la vaquita':'Qué impide el acuerdo'}</strong>
  {partes.length?<p>{partes.slice(0,2).join(' ')}{partes.length>2?' Hay más condiciones en el diagnóstico.':''}</p>:<p>{datos.ampliacion?'La compra necesaria supera la vaquita disponible.':'Revisá las condiciones y los productos disponibles en el diagnóstico.'}</p>}
  {obligatorias&&<p>Revisá los productos disponibles y los requisitos del grupo. Sumar dinero puede no resolverlo.</p>}
 </div>;
}

export default function ResultadoSimple({datos,presupuesto,personas,gustos,sinAcuerdo,verPlan,verAnalisis,preparar,verBusqueda,verTecnico,originales,seleccion,onSeleccion}){
 const [local,setLocal]=useState({seccion:'actual',indice:0});
 const id=useId(),panel=useRef(null);
 const alternativas=datos.alternativas||[],mejor=alternativas[0];
 const extra=datos.siguienteOpcion||(!mejor?datos.ampliacion:null);
 const reparto=extra?repartirVaquita(extra.presupuestoNecesario,personas):null;
 const parcial=!mejor?datos.coberturaParcial:null;
 const tabs=[['actual','Con tu vaquita'],...(extra?[['aporte','Sumando más']]:[]),...(parcial?[['parcial','Si fueran menos']]:[])];
 const valor=seleccion||local;
 const seccion=tabs.some(([key])=>key===valor.seccion)?valor.seccion:'actual';
 const indice=Math.max(0,Math.min(valor.indice||0,alternativas.length-1));
 const activa=alternativas[indice];
 useEffect(()=>{const contenedor=panel.current?.closest('.modal-body');if(contenedor)contenedor.scrollTop=0},[seccion,indice]);
 const motivo=datos.criterioSeleccion==='costo'?'Prioridad: gastar menos.':datos.criterioSeleccion==='cambios'?'Prioridad: cambiar menos productos.':gustos?'Prioridad: más primeras opciones; después menos cambios y menor costo.':'Prioridad: menos cambios; después menor costo.';
 function elegir(s,i=indice){const siguiente={seccion:s,indice:i};setLocal(siguiente);onSeleccion?.(siguiente)}
 function teclas(e,pos,total,elegirIndice){let siguiente;if(e.key==='ArrowRight'||e.key==='ArrowDown')siguiente=(pos+1)%total;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')siguiente=(pos+total-1)%total;else if(e.key==='Home')siguiente=0;else if(e.key==='End')siguiente=total-1;else return;e.preventDefault();elegirIndice(siguiente)}
 function seleccionarTab(i){elegir(tabs[i][0]);document.getElementById(id+'-'+tabs[i][0])?.focus()}
 function seleccionarOpcion(i){elegir('actual',i);document.getElementById(id+'-opcion-'+i)?.focus()}
 const verExtra=()=>verPlan(extra,0,'Compra con '+dinero(reparto.total)+' de vaquita');
 const botonPreparar=<button type="button" className="qpsi-principal" disabled={reparto?.superaLimite} onClick={()=>preparar(String(extra.presupuestoNecesario))}>Preparar esa vaquita</button>;
 const avisoTope=reparto?.superaLimite&&<p className="qpsi-limite">Con aportes iguales en pesos enteros, esta opción supera el máximo de $1.000.000 admitido por consulta.</p>;
 return <section className="resultado resultado-simple resultado-claro" ref={panel}>
  <div className="vaquita-disponible"><span>Juntaron</span><strong>{dinero(presupuesto)}</strong><span>{personas} invitados · {dinero(presupuesto/personas)} cada uno</span></div>
  {tabs.length>1&&<nav className="qpsi-escenarios" role="tablist" aria-label="Escenarios de la juntada">{tabs.map(([key,label],i)=><button type="button" role="tab" key={key} id={id+'-'+key} aria-selected={seccion===key} aria-controls={id+'-panel'} tabIndex={seccion===key?0:-1} onKeyDown={e=>teclas(e,i,tabs.length,seleccionarTab)} onClick={()=>elegir(key)}>{label}</button>)}</nav>}
  <div className="qpsi-panel" id={id+'-panel'} {...(tabs.length>1?{role:'tabpanel',tabIndex:0,'aria-labelledby':id+'-'+seccion}:{})}>
   {seccion==='actual'&&(activa?<>
    <div className="qpsi-conclusion"><h2>{activa.costo<=presupuesto?'Sí, alcanza para '+(personas===1?'una persona':'los '+personas):'Esta opción supera la vaquita'}</h2><p>{activa.costo<=presupuesto?motivo:'El costo supera el dinero disponible. Volvé a consultar antes de elegir esta compra.'}</p></div>
    {alternativas.length>1&&<div className="qpsi-opciones" role="radiogroup" aria-label="Opciones con tu vaquita">{alternativas.map((a,i)=><button type="button" role="radio" key={i} id={id+'-opcion-'+i} aria-checked={indice===i} tabIndex={indice===i?0:-1} onKeyDown={e=>teclas(e,i,alternativas.length,seleccionarOpcion)} onClick={()=>elegir('actual',i)}><span>{i===0?'Recomendada':'Opción '+(i+1)}</span><strong>{dinero(a.costo)}</strong><small>{a.cambios} {plural(a.cambios,'cambio','cambios')}{gustos&&Number.isFinite(a.preferenciasCumplidas)?' · '+a.preferenciasCumplidas+'/'+personas+' primeras opciones':''}</small></button>)}</div>}
    <Cifras plan={activa} presupuesto={presupuesto}/>
    <ResumenPlan plan={activa} originales={originales} personas={personas} gustos={gustos}/>
    <div className="qpsi-acciones"><button type="button" className="qpsi-principal" onClick={()=>verPlan(activa,indice,indice===0?'Opción recomendada':'Opción '+(indice+1))}>Ver compra y reparto</button>{!gustos&&<p>Sin gustos cargados: cantidades para el grupo, sin reparto por nombre.</p>}</div>
   </>:<>
    <div className="qpsi-conclusion qpsi-sin-acuerdo"><span className="qpsi-estado">No hay una opción para todos</span><h2>{extra?'Con esta vaquita no alcanza para todos':'Con estas condiciones no hay una opción para todos'}</h2></div>
    {extra&&<aside className="opcion-extra qpsi-siguiente-accion"><span className="qpsi-etiqueta">Una forma de resolverlo</span><h3>Poniendo {dinero(reparto.aporte)} cada uno</h3><p><strong>{dinero(reparto.aporte-presupuesto/personas)} más por persona</strong> · Nueva vaquita: {dinero(reparto.total)}</p><p>Esta compra cubre a los {personas} y respeta las condiciones actuales.</p><div className="qpsi-acciones">{botonPreparar}<button type="button" onClick={()=>elegir('aporte')}>Ver qué podrían comprar</button></div>{avisoTope}</aside>}
    <CondicionesBreves datos={datos} originales={originales} sinAcuerdo={sinAcuerdo}/>
    {!extra&&<div className="qpsi-acciones"><button type="button" className="qpsi-principal" onClick={verAnalisis}>Revisar qué se puede cambiar</button><p>No se modifica ninguna condición automáticamente.</p></div>}
    {parcial&&<p className="qpsi-pista">También hay un escenario para {parcial.personasCubiertas} de los {personas}, conservando toda la vaquita. Podés verlo en «Si fueran menos».</p>}
    {!parcial&&datos.coberturaEstado==='sin_cobertura'&&<p className="qpsi-pista">Conservar las condiciones actuales tampoco permite cubrir a un grupo más pequeño con esta vaquita.</p>}
    {datos.coberturaEstado==='limite_tiempo'&&<p className="qpsi-pista">El cálculo con menos asistentes no terminó. No sabemos cuántos se podrían cubrir.</p>}
   </>)}
   {seccion==='aporte'&&extra&&<>
    <div className="qpsi-conclusion"><span className="qpsi-estado">Otro presupuesto · siguen los {personas}</span><h2>Poniendo {dinero(reparto.aporte)} cada uno</h2><p><strong>{dinero(reparto.aporte-presupuesto/personas)} más por persona</strong> · Nueva vaquita: <strong>{dinero(reparto.total)}</strong></p></div>
    <p className="qpsi-beneficio">{mejor?extra.tipoMejora==='preferencias'?extra.preferenciasCumplidas+' de '+personas+' podrían comer una de sus primeras opciones, en vez de '+extra.preferenciasAntes+'.':'Se modificarían '+extra.cambios+' productos en vez de '+extra.cambiosAntes+(gustos?', sin reducir las primeras opciones.':'.'):'Esta compra cubre comida y bebida para todos y respeta las condiciones actuales.'}</p>
    <Cifras plan={extra} presupuesto={reparto.total}/>
    <ResumenPlan plan={extra} originales={originales} personas={personas} gustos={gustos}/>
    <div className="qpsi-acciones">{botonPreparar}<button type="button" onClick={verExtra}>Ver esta compra</button></div>
    <p className="qpsi-nota">La vaquita necesaria para esta opción es {dinero(extra.presupuestoNecesario)}.{reparto.total>extra.presupuestoNecesario?' Al repartir en pesos enteros se juntan '+dinero(reparto.total-extra.presupuestoNecesario)+' adicionales.':''} Preparar la vaquita cambia el aporte para la próxima consulta.</p>{avisoTope}
   </>}
   {seccion==='parcial'&&parcial&&<>
    <div className="qpsi-conclusion qpsi-sin-acuerdo"><span className="qpsi-estado">Mismo dinero · menos personas</span><h2>Alcanza para {parcial.personasCubiertas} de los {personas}</h2><p><strong>{parcial.personasSinCubrir} {plural(parcial.personasSinCubrir,'persona queda','personas quedan')} sin cubrir.</strong> Este escenario no resuelve la juntada de todos.</p></div>
    <p className="qpsi-beneficio">Se conservan los {dinero(presupuesto)} de la vaquita total aunque participen menos personas.</p>
    <Cifras plan={parcial} presupuesto={presupuesto}/>
    <CompraResumen plan={parcial}/>
    {parcial.asignaciones?.length>0&&<div className="qpsi-reparto-parcial"><p><strong>Con comida asignada:</strong> {parcial.asignaciones.map(a=>a.nombre).join(', ')}.</p><p><strong>Sin cubrir:</strong> {(parcial.sinCubrir||[]).join(', ')}.</p></div>}
    <div className="qpsi-acciones"><button type="button" className="qpsi-principal" onClick={()=>verPlan(parcial,0,'Escenario con menos asistentes')}>Ver compra y reparto</button></div>
    <p className="qpsi-nota">Es la mayor cantidad comprobada con esta vaquita y estas condiciones. El reparto es un ejemplo: no decide a quién dejar afuera ni modifica tus invitados.</p>
   </>}
  </div>
  <div className="qpsi-mas-informacion">
   {datos.traza&&verBusqueda&&<button type="button" className="secundario" onClick={verBusqueda}>Cómo llegamos a este resultado</button>}
   <details><summary>Más detalles y diagnóstico</summary><div className="qpsi-acciones"><button type="button" className="secundario" onClick={verAnalisis}>Ver diagnóstico y otras condiciones</button>{verTecnico&&<button type="button" className="secundario" onClick={verTecnico}>Registro técnico de Prolog</button>}</div><p>{datos.criterio}</p>{datos.minimoCambios!=null&&<p>El menor número de productos que se pueden cambiar es {datos.minimoCambios}. La opción recomendada sigue la prioridad que elegiste.</p>}{datos.problemas?.length>0&&<><h3>Qué pasaba con la compra original</h3>{datos.problemas.map((p,i)=><p key={i}>{p}</p>)}</>}</details>
  </div>
  {datos.mejoraPresupuestoEstado==='limite_tiempo'&&<p className="qpsi-nota">La búsqueda con un aporte mayor no terminó. Las opciones calculadas con tu vaquita siguen siendo válidas.</p>}
 </section>;
}
