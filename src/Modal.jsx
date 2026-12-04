import React,{useEffect,useId,useRef} from 'react';
import {createPortal} from 'react-dom';

function controlesVisibles(panel){
 return [...panel.querySelectorAll('button,input,select,textarea,a[href],summary,[tabindex]')].filter(n=>{
  if(n.tabIndex<0||n.matches(':disabled')||n.matches('input[type="hidden"]')||n.closest('[hidden],[inert]'))return false;
  for(let padre=n;padre&&padre!==panel;padre=padre.parentElement){
   const estilo=window.getComputedStyle(padre);
   if(estilo.display==='none'||estilo.visibility==='hidden')return false;
   if(padre.tagName==='DETAILS'&&!padre.open){
    const resumen=[...padre.children].find(h=>h.tagName==='SUMMARY');
    if(!resumen?.contains(n))return false;
   }
  }
  return true;
 });
}
export default function Modal({titulo,onCerrar,children,acciones,busy=false,viewKey,cerrarTexto='Listo · volver'}){
 const id=useId(),panel=useRef(null),gestoFondo=useRef(null),cerrar=useRef(onCerrar),ocupado=useRef(busy);cerrar.current=onCerrar;ocupado.current=busy;
 useEffect(()=>{
  const antes=document.activeElement,root=document.getElementById('root'),overflow=document.body.style.overflow,prev=root?.getAttribute('aria-hidden'),inert=root?.hasAttribute('inert');
  document.body.style.overflow='hidden';root?.setAttribute('aria-hidden','true');root?.setAttribute('inert','');panel.current.focus();
  function teclado(e){
   if(e.key==='Escape'&&!ocupado.current){e.preventDefault();cerrar.current();}
   if(e.key==='Tab'){
    const nodos=controlesVisibles(panel.current),first=nodos[0],last=nodos.at(-1),actual=document.activeElement;
    if(!first){e.preventDefault();panel.current.focus();return}
    if(e.shiftKey&&(actual===first||!nodos.includes(actual))){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&(actual===last||!nodos.includes(actual))){e.preventDefault();first.focus()}
   }
  }
  document.addEventListener('keydown',teclado);
  return()=>{
   document.removeEventListener('keydown',teclado);document.body.style.overflow=overflow;
   if(prev==null)root?.removeAttribute('aria-hidden');else root?.setAttribute('aria-hidden',prev);
   if(!inert)root?.removeAttribute('inert');if(antes?.isConnected)antes.focus();
  };
 },[]);
 useEffect(()=>{if(viewKey!==undefined){const body=panel.current?.querySelector('.modal-body');if(body)body.scrollTop=0;panel.current?.focus()}},[viewKey]);
 return createPortal(<div className="modal-fondo"
  // Seleccionar texto y soltar fuera del panel también puede generar un click en el fondo.
  // Solo cerramos si tanto el inicio como el final del gesto fueron directamente en el fondo.
  onPointerDownCapture={e=>{gestoFondo.current=e.target===e.currentTarget&&e.button===0?{id:e.pointerId,completo:false}:null}}
  onPointerUpCapture={e=>{const gesto=gestoFondo.current;if(gesto)gesto.completo=e.pointerId===gesto.id&&e.target===e.currentTarget}}
  onPointerCancelCapture={()=>{gestoFondo.current=null}}
  onClick={e=>{const cerrarDesdeFondo=gestoFondo.current?.completo&&e.target===e.currentTarget;gestoFondo.current=null;if(cerrarDesdeFondo&&!busy)onCerrar()}}><div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex="-1" ref={panel}><header className="modal-header"><h2 id={id}>{titulo}</h2><button type="button" disabled={busy} aria-label="Cerrar ventana" onClick={onCerrar}>×</button></header><div className="modal-body">{children}</div><footer className="modal-footer">{acciones}<button type="button" disabled={busy} className="secundario" onClick={onCerrar}>{cerrarTexto}</button></footer></div></div>,document.body);
}
