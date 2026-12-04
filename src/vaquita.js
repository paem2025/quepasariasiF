export const MAX_VAQUITA=1000000;

// Aportes iguales en pesos enteros: redondear hacia arriba evita preparar una vaquita insuficiente.
export function repartirVaquita(objetivo,personas){
 const aporte=Math.ceil(Number(objetivo)/personas),total=aporte*personas;
 return{aporte,total,superaLimite:total>MAX_VAQUITA};
}
