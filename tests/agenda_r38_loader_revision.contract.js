'use strict';
const fs=require('fs');
const assert=require('assert');
const {revisao}=require('./helpers/revisao_ativo.cjs');
const loader=fs.readFileSync('src/ui/screen_loader-1.25.0.js','utf8');
assert.match(loader,/ASSET_REVISION=['"]\d{8}-[\w-]+['"]/);
revisao(loader,'styles/agenda_mobile_order-1.0.0.css');
revisao(loader,'src/agenda/agenda_lifecycle-1.0.0.js');
console.log('Agenda loader revision contract OK.');
