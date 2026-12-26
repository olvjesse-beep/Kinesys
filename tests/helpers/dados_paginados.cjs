'use strict';
// Carrega num contexto de teste as funções reais de data de Brasília e de leitura por partes.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const texto=fs.readFileSync(path.join(__dirname,'../../src/core/kinesys_data_cache-1.0.0.js'),'utf8');
const inicio=texto.indexOf('function hojeBrasiliaISO('),fim=texto.indexOf('(function instalarKineSysDataCache');
if(inicio<0||fim<inicio)throw new Error('Funções de data e leitura por partes não encontradas');
module.exports=contexto=>vm.runInContext(texto.slice(inicio,fim),contexto);
