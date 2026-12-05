// Los rechazos de validación incluyen una explicación breve del backend.
export async function mensajeErrorApi(response,fallback){
 if(response.status>=500)return fallback;
 try{const data=await response.json();return typeof data.message==='string'&&data.message.trim()?data.message:fallback}catch{return fallback}
}

// Validar la forma antes de llevar datos de red al estado evita perder el borrador
// o desmontar la pantalla ante una respuesta incompleta de otro servidor/proxy.
export function validarCatalogoApi(productos){
 const ids=new Set();
 if(!Array.isArray(productos)||!productos.length||productos.some(p=>!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||!ids.add(p.id)||typeof p.nombre!=='string'||typeof p.unidad!=='string'||!['comida','bebida','postre','extra'].includes(p.categoria)||!Number.isFinite(p.precio)||p.precio<1||!Number.isFinite(p.porciones)||p.porciones<0)||!['comida','bebida'].every(cat=>productos.some(p=>p.categoria===cat)))throw new Error('El servidor devolvió un catálogo con formato inválido. Reintentá cargarlo; tu juntada se conserva.');
 return productos;
}
const objeto=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const texto=v=>typeof v==='string';
const numero=v=>Number.isFinite(v)&&v>=0;
const lista=(v,p)=>Array.isArray(v)&&v.every(p);
const listaOpcional=(v,p)=>v==null||lista(v,p);
const condicion=c=>objeto(c)&&texto(c.id)&&texto(c.descripcion);
const producto=p=>objeto(p)&&texto(p.producto)&&texto(p.nombre)&&texto(p.unidad)&&texto(p.categoria)&&numero(p.cantidad)&&p.cantidad>0&&numero(p.subtotal);
const asignacion=a=>objeto(a)&&texto(a.nombre)&&texto(a.comida);
const compra=c=>objeto(c)&&numero(c.costo)&&lista(c.productos,producto)&&listaOpcional(c.asignaciones,asignacion)&&listaOpcional(c.explicaciones,texto)&&listaOpcional(c.sinCubrir,texto);
function diagnostico(d){
 return d==null||objeto(d)&&listaOpcional(d.condiciones,condicion)&&listaOpcional(d.causas,texto)&&listaOpcional(d.testigos,t=>objeto(t)&&texto(t.sin)&&compra(t.plan))&&(!d.testigos?.length||Array.isArray(d.condiciones));
}
export function validarResultadoApi(datos){
 const valido=objeto(datos)&&lista(datos.alternativas,compra)&&listaOpcional(datos.pareto,compra)&&listaOpcional(datos.problemas,texto)
  &&diagnostico(datos.diagnostico)
  &&listaOpcional(datos.reparaciones,r=>objeto(r)&&lista(r.condiciones,condicion)&&compra(r.plan))
  &&['ampliacion','siguienteOpcion'].every(k=>datos[k]==null||compra(datos[k])&&numero(datos[k].presupuestoNecesario)&&datos[k].presupuestoNecesario>0)
  &&(datos.coberturaParcial==null||compra(datos.coberturaParcial));
 if(!valido)throw new Error('El servidor devolvió una respuesta de cálculo con formato inválido. Volvé a consultar.');
 return datos;
}
