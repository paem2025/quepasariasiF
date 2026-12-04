import React,{useEffect,useId,useRef,useState} from 'react';
import Modal from './Modal.jsx';
const dinero=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:2}).format(n);
export default function CantidadCompra({producto,item,onGuardar,onVolver}){
 const[cantidad,setCantidad]=useState(item?.cantidad??''),[error,setError]=useState('');
 const formId=useId(),ayudaId=useId(),campo=useRef(null),paso=producto.paso||1;
 useEffect(()=>{campo.current?.focus();campo.current?.select()},[]);
 function guardar(e){
  e.preventDefault();
  if(!Number.isFinite(cantidad)||cantidad<=0||cantidad>30||!Number.isInteger(cantidad/paso)){setError('Ingresá una cantidad mayor que cero y hasta 30, en incrementos de '+paso+'.');campo.current?.focus();return}
  onGuardar(cantidad);
 }
 return <Modal titulo="Cantidad para tu juntada" onCerrar={onVolver} cerrarTexto="Volver a la lista" acciones={<button type="submit" form={formId} className="principal">{item?'Guardar cantidad':'Agregar a la lista'}</button>}>
  <form id={formId} className="cantidad-compra" onSubmit={guardar}>
   <h3>{producto.nombre}</h3><p>{dinero(producto.precio)} por {producto.unidad}</p>
   <label>Cantidad a comprar ({producto.unidad})<input ref={campo} type="number" required min={paso} max="30" step={paso} value={cantidad} aria-describedby={ayudaId} aria-invalid={Boolean(error)} onChange={e=>{setCantidad(e.target.value===''?'':Number(e.target.value));setError('')}}/></label>
   <p id={ayudaId}>Esta cantidad se guarda en la lista de compras de tu juntada.</p>
   <div className="cantidad-subtotal" aria-live="polite"><span>Subtotal</span><strong>{Number.isFinite(cantidad)&&cantidad>0?dinero(cantidad*producto.precio):'—'}</strong></div>
   {error&&<p role="alert">{error}</p>}
  </form>
 </Modal>
}
