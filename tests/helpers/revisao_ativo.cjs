'use strict';
// Confere que um arquivo é carregado uma única vez e com revisão explícita, sem congelar qual revisão é.
const assert=require('assert');
function referencias(texto,caminho){
  const re=new RegExp('(?<![\\w./-])'+caminho.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(\\?[^"\'`\\s]*)?(?=["\'`])','g');
  return [...String(texto).matchAll(re)].map(m=>({url:m[0],parametros:new URLSearchParams(m[1]||'')}));
}
function revisao(texto,caminho,mensagem=''){
  const achadas=referencias(texto,caminho);
  assert.equal(achadas.length,1,`${caminho} deve ser carregado exatamente uma vez (encontrado ${achadas.length}). ${mensagem}`);
  assert.ok(achadas[0].parametros.get('v'),`${caminho} deve ter revisão explícita (?v=). ${mensagem}`);
  return achadas[0];
}
module.exports={referencias,revisao};
