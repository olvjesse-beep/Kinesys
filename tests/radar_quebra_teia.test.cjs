'use strict';
// 4ª bateria de quebra do Radar (19/12/2026): alertas que NÃO devem disparar com critério incompleto e que devem com
// escrita variada; condições/vocabulário novos com negação e terceiros; teia sob ataque (sim a tudo, lixo, contradição,
// voltar atrás sem resposta órfã pontuando, idades extremas, arterite por critérios de regiões diferentes) e desempenho.
const {carregarMotor}=require('../tools/auditoria-radar/motor.cjs');const m=carregarMotor();
const R=x=>new RegExp('^('+x+')$');let ruins=0,tot=0;
const seg=p=>(p.exame.seguranca||[]).map(s=>s.titulo).join(' | ');
// ---------- A) QP: falsos positivos de alerta e vocabulário novo ----------
const C=[
// alertas que NÃO podem disparar (critério incompleto)
['alertaFalso','Criança de 8 anos com dor no joelho depois de cair de bicicleta, anda normal',{idade:8},{semAlerta:/mancando|epifis/i}],
['alertaFalso','Paciente de 40 anos mancando por entorse de tornozelo',{idade:40},{semAlerta:/epifis|perthes/i}],
['alertaFalso','Dor no punho, sem queda, dor na tabaqueira ao digitar',{idade:30},{semAlerta:/escafoide/i}],
['alertaFalso','Dor no ombro direito, operou a vesícula há 5 anos, dor ao levantar o braço',{idade:50},{semAlerta:/vesicula|visceral/i}],
['alertaFalso','Dor lombar, nega febre, fez tratamento de câncer de pele há 10 anos',{idade:60},{}],
['alertaFalso','Dor lombar. Mãe teve câncer de mama.',{idade:45},{semAlerta:/c[aâ]ncer|metást|metast/i}],
['alertaFalso','Dor lombar, perdeu peso fazendo dieta',{idade:40},{semAlerta:/perda de peso/i}],
['alertaFalso','Dor no quadril, nega câncer',{idade:70},{semAlerta:/c[aâ]ncer|metást|metast/i}],
['alertaFalso','Dor no pescoço após dormir de mau jeito, tontura ao levantar da cama de manhã',{idade:60},{semAlerta:/subaracn/i}],
['alertaFalso','Dor de cabeça que melhora com dipirona, igual às outras',{idade:30},{semAlerta:/subaracn|arterite/i}],
['alertaFalso','Dor lombar em usuário de drogas injetáveis, sem febre',{idade:35},{semAlerta:/infec/i}],
// alertas que DEVEM disparar (variações de escrita)
['alertaReal','Menina de 6 anos mancando há 2 semanas, dor na coxa',{idade:6,sexo:'feminino'},{alerta:/epifis|perthes/i}],
['alertaReal','Adolescente 13a, obeso, manca e dói o joelho esquerdo',{idade:13},{alerta:/epifis|perthes/i}],
['alertaReal','Levou um tombo de bike, apoiou na mão, dor na tabaqueira anatômica',{idade:22},{alerta:/escafoide/i}],
['alertaReal','Dor nas costas, ex-usuário de drogas injetáveis, febre há 3 dias',{idade:38},{alerta:/infec/i}],
['alertaReal','Dor no ombro direito e náusea depois do almoço, tem pedra na vesícula',{idade:52,sexo:'feminino'},{alerta:/vesicula|visceral/i}],
['alertaReal','Dor no quadril. Teve câncer de mama há 3 anos.',{idade:63,sexo:'feminino'},{alerta:/c[aâ]ncer|metást|metast/i}],
['alertaReal','Dor lombar, emagreceu 8 kg sem querer',{idade:66},{alerta:/peso|sist[eê]m|neopl/i}],
// vocabulário/condições novas
['novas','Fez reconstrução do LCA há 3 semanas',{idade:24},{reg:'joelho',top:'pos_operatorio_lca'}],
['novas','Colocou prótese de joelho há 1 mês',{idade:70},{reg:'joelho',top:'pos_operatorio_artroplastia_joelho',nao:'osteoartrite_joelho'}],
['novas','Operou o manguito há 6 semanas, ainda de tipoia',{idade:58},{reg:'ombro',top:'pos_operatorio_reparo_manguito'}],
['novas','Prótese de quadril há 20 dias, anda de andador',{idade:76},{reg:'quadril',top:'pos_operatorio_artroplastia_quadril',nao:'osteoartrite_quadril'}],
['novas','Corredora com canelite',{idade:25,sexo:'feminino'},{reg:'tornozelo_pe',top:'sindrome_estresse_tibial_medial'}],
['novas','Dor atrás do calcanhar onde o sapato aperta, tem um caroço',{idade:35},{reg:'tornozelo_pe',top:'haglund_bursite_retrocalcanea|tendinopatia_aquiles'}],
['novas','Criança de 10 anos, joga futebol, dor no calcanhar',{idade:10},{reg:'tornozelo_pe',top:'apofisite_calcaneo_sever|dor_plantar_calcanhar'}],
['novas','Torceu o pé e dói na base do quinto metatarso',{idade:30},{reg:'tornozelo_pe',top:'fratura_quinto_metatarso|entorse_lateral_tornozelo'}],
['novas','Bateu o carro, efeito chicote, dor no pescoço',{idade:33},{reg:'cervical',top:'whiplash_wad|dor_cervical_mecanica'}],
['novas','Escoliose, dor no meio das costas',{idade:15,sexo:'feminino'},{reg:'coluna_toracica',top:'escoliose_idiopatica'}],
['novas','Ciclista com formigamento no mindinho e anelar, apoia muito no guidão',{idade:40},{reg:'punho_mao',top:'punho_ulnar_guyon|tunel_cubital'}],
['novas','Rigidez matinal nas mãos por mais de 1 hora, punhos inchados',{idade:45,sexo:'feminino'},{reg:'punho_mao',alerta:/inflamat|reumat/i}],
// vocabulário: negação e terceiros com termos novos
['negacao','Nega canelite, dor no joelho ao correr',{idade:25},{reg:'joelho',semRegiao:'tornozelo_pe'}],
['negacao','Marido tem prótese de quadril. Eu tenho dor no joelho.',{idade:60},{reg:'joelho',semRegiao:'quadril'}],
['negacao','Sem Neer positivo, dor no cotovelo lateral',{idade:45},{reg:'cotovelo',semRegiao:'ombro'}],
['negacao','O que mais incomoda é o joelho, mas também dói o tornozelo',{idade:50},{reg:'joelho'}],
['negacao','Jogador de tênis com dor no ombro',{idade:35},{reg:'ombro',semRegiao:'cotovelo'}],
['negacao','Nao sinto dor so dormencia na mao',{idade:50},{reg:'punho_mao'}],
['negacao','Paciente com histórico de dor lombar, hoje dor no ombro',{idade:50},{reg:'ombro'}],
];
for(const [cat,qp,cad,e] of C){tot++;const p=m.plano(qp,cad,[]);const regs=p.regioes.map(r=>r.id),top2=p.hipoteses.map(h=>h.id).slice(0,2),s=seg(p);const pr=[];
 if(e.reg&&!regs.some(r=>R(e.reg).test(r)))pr.push('região '+e.reg);if(e.semRegiao&&regs.includes(e.semRegiao))pr.push('região indevida '+e.semRegiao);
 if(e.top&&!top2.some(h=>R(e.top).test(h)))pr.push('top '+e.top);if(e.nao&&top2.includes(e.nao))pr.push('indevida '+e.nao);
 if(e.alerta&&!e.alerta.test(s))pr.push('SEM ALERTA');if(e.semAlerta&&e.semAlerta.test(s))pr.push('ALERTA FALSO');
 if(pr.length){ruins++;console.log(`FALHA [${cat}] ${qp}\n      regs=[${regs}] top=[${top2}] seg=[${s.slice(0,120)}] !! ${pr.join('; ')}`);}}
// ---------- B) Teia sob ataque ----------
const Q=m.ambiente.KineSysPerguntasCheck;const QP={joelho:'Dor no joelho.',lombar:'Dor lombar.',ombro:'Dor no ombro.',quadril:'Dor no quadril.',tornozelo_pe:'Dor no tornozelo.',cervical:'Dor cervical.',cefaleia:'Dor de cabeça.',atm:'Dor na mandíbula.',punho_mao:'Dor no punho.',cotovelo:'Dor no cotovelo.',coluna_toracica:'Dor na coluna torácica.'};
const falhaT=(msg)=>{ruins++;console.log('FALHA [teia] '+msg);};
const rodar=(reg,escolher,cad={idade:45})=>{const resp=[];let t,n=0;try{while(n<14){t=m.teia(m.plano(QP[reg],cad,resp)).find(x=>x.regiaoId===reg);if(!t||t.estado==='fechada'||!t.atual)break;resp.push({id:t.atual.id,opcoes:escolher(t.atual)});n++;}}catch(e){return {erro:e.message,n};}return {t,n,resp};};
for(const reg of Object.keys(QP)){
 // B1 marcar TODAS as opções não exclusivas (paciente que diz sim a tudo): não pode travar e não pode fechar com principal "destacado" absurdo sem diferenciais
 tot++;let r=rodar(reg,q=>{const ne=q.opcoes.filter(o=>!o.exclusiva);return (q.tipo==='multipla'?ne:ne.slice(0,1)).map(o=>o.id);});
 if(r.erro)falhaT(reg+' sim-a-tudo: erro '+r.erro);else if(r.n>10)falhaT(reg+' sim-a-tudo: '+r.n+' passos');else if(!r.t||r.t.estado!=='fechada')falhaT(reg+' sim-a-tudo: não fechou');
 // B2 opção inexistente / id lixo: não pode quebrar
 tot++;try{const p=m.plano(QP[reg],{idade:45},[{id:'check:'+reg+':inexistente',opcoes:['x']},{id:'check:'+reg+':'+Q[reg][0].id,opcoes:['lixo','<script>']}]);m.teia(p);}catch(e){falhaT(reg+' resposta lixo: '+e.message);}
 // B3 contradição: responde a opção mais forte e depois a "nenhum/não" em perguntas seguintes — deve fechar ≤10
 tot++;r=rodar(reg,q=>{const ex=q.opcoes.find(o=>o.exclusiva);return [(ex||q.opcoes[0]).id];});if(r.erro||r.n>10||r.t?.estado!=='fechada')falhaT(reg+' contraditório/negativo: '+(r.erro||r.n+' passos '+r.t?.estado));
 // B4 voltar atrás: responde, depois troca a 1ª resposta — caminho deve refletir a troca e não duplicar
 tot++;r=rodar(reg,q=>[q.opcoes[0].id]);if(r.resp&&r.resp.length>=2){const resp=r.resp.slice();const q0=Q[reg].find(q=>'check:'+reg+':'+q.id===resp[0].id);const alt=q0.opcoes.find(o=>o.id!==resp[0].opcoes[0]&&!o.exclusiva);
   if(alt){resp[0]={id:resp[0].id,opcoes:[alt.id]};const t2=m.teia(m.plano(QP[reg],{idade:45},resp)).find(x=>x.regiaoId===reg);const ids=t2.caminho.map(c=>c.id);
     if(new Set(ids).size!==ids.length)falhaT(reg+' voltar atrás: caminho duplicado');
     const passo=t2.caminho.find(c=>c.id===resp[0].id);if(!passo||!passo.respostas.includes(alt.rotulo))falhaT(reg+' voltar atrás: troca não refletida');
     // respostas de ramos que se fecharam com a troca não podem continuar pontuando
     const orfas=resp.slice(1).filter(x=>!t2.caminho.some(c=>c.id===x.id)&&!(t2.outras||[]).some(c=>c.id===x.id)&&t2.atual?.id!==x.id);
     if(orfas.length){const semOrfas=resp.filter(x=>!orfas.includes(x));const t3=m.teia(m.plano(QP[reg],{idade:45},semOrfas)).find(x=>x.regiaoId===reg);
       const sc=t=>t.ranking.map(h=>h.id+':'+h.score.toFixed(3)).join();if(sc(t2)!==sc(t3))falhaT(reg+' voltar atrás: resposta de ramo fechado ainda pontua');}
   }}
 // B5 cadastro extremo: idade 3 e 105, sem sexo
 for(const idade of [3,105,undefined]){tot++;r=rodar(reg,q=>[q.opcoes[0].id],{idade});if(r.erro)falhaT(reg+' idade '+idade+': '+r.erro);}
}
// B6 arterite: critérios espalhados em perguntas de regiões diferentes (cefaleia nova_50 + atm claudicação) com idade 70 → deve alertar; idade 70 só cefaleia nova → não
tot++;{const p=m.plano('Dor de cabeça e dor na mandíbula',{idade:70},[{id:'check:atm:ramo_atm_mastigar',opcoes:['apos_minutos_cansa']},{id:'check:cefaleia:ramo_cefaleia_seguranca',opcoes:['nova_50']}]);if(!/arterite/i.test(seg(p)))falhaT('arterite: claudicação + cefaleia nova >50 sem alerta');}
tot++;{const p=m.plano('Dor de cabeça',{idade:70},[{id:'check:cefaleia:ramo_cefaleia_seguranca',opcoes:['nova_50']}]);if(/arterite/i.test(seg(p)))falhaT('arterite: só cefaleia nova >50 já alerta');}
// B7 HMA enorme e repetida
tot++;{const t0=Date.now();try{const p=m.plano('Dor no joelho ao agachar. '.repeat(100),{idade:40},[]);m.teia(p);}catch(e){falhaT('HMA longa: '+e.message);}const dt=Date.now()-t0;if(dt>3000)falhaT('HMA 2600 caracteres lenta: '+dt+'ms');}
console.log(`\n${tot-ruins}/${tot}`);
if(ruins){console.error(ruins+' falha(s)');process.exitCode=1;}
