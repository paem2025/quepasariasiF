const nombres=['Paul','Tiziano','Juan','Ana','Pedro','Cami','Lucas','Sofi','Mateo','Luz','Nico','Flor','Tomás','Valen','Bruno','Meli','Agus','Carla','Diego','Rocío'];
export const ejemplosRapidos=[
 {id:'tres',nombre:'Tres amigos, distintos gustos',descripcion:'Paul prefiere asado, Tiziano pollo y Juan chorizos. Pueden aceptar otras comidas.',personas:3,preferidos:['asado','pollo','choripan']},
 {id:'mezcla',nombre:'Una mesa para todos',descripcion:'Seis amigos: carne, vegetarianos y veganos. Hay que encontrar un reparto compatible.',personas:6,preferidos:['asado','pollo','choripan','hamburguesa_vegetal','provoleta','hamburguesa_vegetal']},
 {id:'fijos',nombre:'El asado no se toca',descripcion:'Seis invitados y una compra fija. Con poca plata se puede explorar qué condición impide el acuerdo.',personas:6,preferidos:['asado'],fijo:true},
 {id:'gluten',nombre:'Todo sin gluten',descripcion:'Cuatro amigos y una condición obligatoria para todos los productos.',personas:4,preferidos:['asado','pollo'],sinGluten:true},
 {id:'veinte',nombre:'La juntada de veinte',descripcion:'Veinte invitados con gustos variados, vegetarianos y veganos para recorrer el cerebro por grupos.',personas:20,preferidos:['asado','pollo','choripan','provoleta','hamburguesa_vegetal']}
];
export function prepararEjemplo(e,catalogo){
 const buscar=id=>catalogo.find(p=>p.id===id);
 const requeridos=[...new Set([...e.preferidos,'agua'])];
 const faltantes=requeridos.filter(id=>!buscar(id));
 if(faltantes.length)throw new Error('Este ejemplo necesita productos que ya no están en el catálogo: '+faltantes.join(', ')+'. Podés usar otro ejemplo.');
 const comida=catalogo.filter(p=>p.categoria==='comida');
 const invitados=Array.from({length:e.personas},(_,i)=>{
  const preferido=e.preferidos[i%e.preferidos.length];
  const dieta=preferido==='hamburguesa_vegetal'?'vegano':preferido==='provoleta'?'vegetariano':'sin_restriccion';
  const compatible=p=>(!e.sinGluten||p.sinGluten)&&(dieta==='sin_restriccion'||p.dieta==='vegano'||dieta==='vegetariano'&&p.dieta==='vegetariano');
  if(!comida.some(p=>p.id===preferido&&compatible(p)))throw new Error('La clasificación actual del catálogo no permite cargar este ejemplo. Revisá '+buscar(preferido).nombre+'.');
  return {nombre:nombres[i],dieta,gustos:Object.fromEntries(comida.map(p=>[p.id,p.id===preferido?'prefiere':compatible(p)?'acepta':'rechaza']))};
 });
 const cantidades=new Map();
 invitados.forEach((g,i)=>{const id=e.preferidos[i%e.preferidos.length];cantidades.set(id,(cantidades.get(id)||0)+1)});
 cantidades.set('agua',e.personas);
 const items=[...cantidades].map(([producto,porciones])=>{
  const p=buscar(producto),paso=p.paso||1;
  if(p.porciones<=0||p.categoria!==(producto==='agua'?'bebida':'comida')||e.sinGluten&&!p.sinGluten)throw new Error('Revisá el rendimiento y la clasificación de '+p.nombre+' para usar este ejemplo.');
  const cantidad=Number((Math.ceil((porciones/p.porciones)/paso-1e-9)*paso).toFixed(4));
  if(cantidad>30)throw new Error('El rendimiento actual de '+p.nombre+' requiere más cantidad que la admitida.');
  return {producto,cantidad,fijo:Boolean(e.fijo)};
 });
 const total=items.reduce((s,i)=>s+i.cantidad*buscar(i.producto).precio,0);
 return {nombre:e.nombre,personas:e.personas,sinGluten:Boolean(e.sinGluten),permitirQuitar:true,gustos:true,invitados,items,total};
}
export function vaquitaEjemplo(total,factor){return Math.min(1000000,Math.max(1,Math.round(total*factor)))}