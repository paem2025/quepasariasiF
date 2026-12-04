// Los rechazos de validación incluyen una explicación breve del backend.
export async function mensajeErrorApi(response,fallback){
 if(response.status>=500)return fallback;
 try{const data=await response.json();return typeof data.message==='string'&&data.message.trim()?data.message:fallback}catch{return fallback}
}
