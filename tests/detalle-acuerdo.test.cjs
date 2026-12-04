
const assert=require('node:assert/strict');
const path=require('node:path');
const Module=require('node:module');
const {createRequire}=require('node:module');
const esbuild=createRequire(require.resolve('vite/package.json'))('esbuild');
const out=esbuild.buildSync({stdin:{loader:'jsx',contents:"import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import Detalle from './src/DetalleAcuerdo.jsx';module.exports=(a)=>renderToStaticMarkup(<Detalle acuerdo={a} personas={3} gustos={true} totalOriginal={20000} presupuesto={15000} mostrarSaldo={true} etiqueta='Acuerdo'/>);",resolveDir:path.resolve(__dirname,'..')},bundle:true,write:false,platform:'node',format:'cjs'});
const m=new Module(path.join(__dirname,'detalle-render.cjs'));m.paths=module.paths;m._compile(out.outputFiles[0].text,m.id);
const base={costo:10000,cambios:1,productos:[],preferenciasCumplidas:1,asignaciones:[{nombre:'Paul',comida:'Asado',preferencia:'prefiere'},{nombre:'Tiziano',comida:'Pollo',preferencia:'acepta'}],personasCubiertas:2,personasSinCubrir:1,sinCubrir:['Juan']};
let html=m.exports(base);
assert.match(html,/Así queda la juntada/);assert.match(html,/Paul/);assert.match(html,/Come Asado: es una de sus primeras opciones/);assert.match(html,/Come Pollo: lo acepta/);assert.match(html,/Juan/);assert.match(html,/Queda fuera de este reparto/);assert.match(html,/No alcanza para todos/);
html=m.exports({...base,asignaciones:[],personasCubiertas:undefined,personasSinCubrir:undefined,sinCubrir:[]});
assert.match(html,/No se cargaron gustos individuales/);assert.doesNotMatch(html,/Queda fuera/);
html=m.exports({...base,asignaciones:Array.from({length:20},(_,i)=>({nombre:'Persona '+i,comida:'Pollo',preferencia:'acepta'})),sinCubrir:[],personasCubiertas:20,personasSinCubrir:0});
assert.equal((html.match(/class="opcion-aceptada"/g)||[]).length,5);assert.match(html,/Página 1 de 4/);
html=m.exports({...base,asignaciones:[{nombre:'Juan',comida:'Asado',preferencia:'prefiere'},{nombre:'Paul',comida:'Pollo',preferencia:'acepta'}],sinCubrir:['Juan']});assert.equal((html.match(/class="sin-cubrir"/g)||[]).length,1);assert.equal((html.match(/<strong>Juan<\/strong>/g)||[]).length,2,'Mantiene separados los homónimos cubierto y sin cubrir');
console.log('OK: primeras opciones, aceptadas, sin cobertura, sin perfiles y paginación compacta.');
