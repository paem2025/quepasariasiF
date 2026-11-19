export function explicarSinAcuerdo(resultado){
 const d=resultado?.diagnostico;
 if(d?.estado==='restricciones_obligatorias')return {titulo:'No hay una compra compatible con las restricciones alimentarias o las condiciones obligatorias.',detalle:d.causas?.length?d.causas:[d.mensaje],accion:'Revisá los gustos, las restricciones y los productos disponibles. Si falta una comida apta, agregala en Productos y precios con sus datos reales. Aumentar la vaquita no resuelve una incompatibilidad alimentaria.'};
 if(d?.estado==='conflicto_minimo')return {titulo:'No hay un acuerdo que cumpla todas las condiciones de esta consulta.',detalle:d.condiciones?.map(c=>c.descripcion)||[],accion:'El diagnóstico muestra las condiciones que chocan. Revisá las propuestas de negociación; no se cambia ninguna condición sin tu autorización.'};
 return {titulo:'No encontramos un acuerdo con las condiciones de esta consulta.',detalle:[],accion:'Revisá el diagnóstico para saber qué condición impide resolver la juntada.'};
}
