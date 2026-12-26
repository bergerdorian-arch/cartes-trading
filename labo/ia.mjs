/* L'IA qui invente : un modèle libre (Qwen3.5, 4 milliards de paramètres), lancé sur le serveur GitHub, sans clé ni abonnement.
   Elle ne voit que les notes d'entraînement des idées déjà essayées, jamais les résultats de la période de contrôle.
   Les idées de Claude ne lui sont pas montrées, pour que la comparaison entre les deux reste juste.
   node labo/ia.mjs <état> <sortie> <minutes>   (serveur llama.cpp attendu sur 127.0.0.1:8099) */
import fs from 'fs';import{BRIQUES,DUREES,FORCES,valide,cle}from'./briques.mjs';
const [,,ETAT,SORTIE,MIN='4']=process.argv,FIN=Date.now()+MIN*6e4;let E={};try{E=JSON.parse(fs.readFileSync(ETAT,'utf8'))}catch{}
const ID=Object.values(E.idees||{}),vues=new Set([...ID.map(x=>cle(x.c)),...(E.jetees||[])]),neuves=[];
const STYLE=['le swing (bougies de 4 heures et d’un jour)','le trading dans la journée (bougies de 15 minutes et d’une heure)','le scalping (bougies de 1 et 5 minutes)','l’ultra-rapide (bougies de 5 et 15 secondes : chaque ordre vise 1 € net environ, avec beaucoup d’ordres, et les frais pèsent très lourd)'];
const ANGLES=['le retour au calme après un excès','la tendance qui repart après une pause','les traders piégés et les mouvements ratés','le passage d’un marché calme à un marché agité','une séance précise de la journée','un volume qui contredit le prix','les niveaux de la veille','le VWAP du jour','le silence avant un mouvement','l’élan confirmé de plusieurs façons'];
const liste=Object.entries(BRIQUES).map(([k,b])=>`${k}: ${b.p}`).join('\n'),dit=x=>x.c.map(([k,d,f])=>`${k}(${DUREES[d]},${FORCES[f]})`).join(' + ');
const schema={type:'object',properties:{idees:{type:'array',minItems:2,maxItems:2,items:{type:'object',properties:{nom:{type:'string',maxLength:40},pourquoi:{type:'string',maxLength:140},conditions:{type:'array',minItems:2,maxItems:3,items:{type:'object',properties:{brique:{enum:Object.keys(BRIQUES)},duree:{enum:DUREES},force:{enum:FORCES}},required:['brique','duree','force']}}},required:['nom','pourquoi','conditions']}}},required:['idees']};
let n=Math.floor(Date.now()/36e5),appels=0,ms=0,jet=0,rates=0;
while(Date.now()<FIN-25e3){n++;const s=[1,2,0,1,2,0,1,2,3][n%9],a=ANGLES[(n*7+appels)%ANGLES.length],nt=ID.filter(x=>x.o!=='c'&&x.no?.[s]!=null).sort((x,y)=>y.no[s]-x.no[s]),ex=nt.slice(0,5),mv=nt.slice(-5).filter(x=>!ex.includes(x));
 const q=`Tu inventes des règles d’entrée pour un laboratoire de trading. Un programme testera chaque idée sur 19 marchés (indices, or, métaux, pétrole, gaz, devises, cryptos), frais compris. Tu décris l’achat ; la vente est exactement l’inverse. Le stop et l’objectif sont gérés ailleurs.

Briques disponibles (n’utilise que ces noms) :
${liste}

Chaque brique a une durée (courte, moyenne, longue : nombre de bougies regardées) et une force (faible, moyenne, forte : exigence). Varie-les, ne mets pas « moyenne » partout.
${ex.length?`\nMeilleures idées jusqu’ici à l’entraînement (plus la note est haute, mieux c’est) :\n${ex.map(x=>`${x.no[s].toFixed(2)}  ${dit(x)}`).join('\n')}\n`:''}${mv.length?`\nMoins bonnes idées :\n${mv.map(x=>`${x.no[s].toFixed(2)}  ${dit(x)}`).join('\n')}\n`:''}
Invente 2 idées neuves pour ${STYLE[s]}. Thème : ${a}. Assemble 2 ou 3 briques qui peuvent être vraies en même temps, sur la même bougie, avec une vraie raison de marché : qui est obligé d’acheter ou de vendre, et pourquoi à ce moment-là ? N’exige pas trop : le signal doit apparaître au moins une fois par semaine. Ne répète pas les idées ci-dessus.
« nom » : 2 à 5 mots en français courant. « pourquoi » : une seule phrase de 15 mots au plus, simple, en français uniquement. Ne parle que des briques choisies. Réponds en JSON compact, sur une seule ligne.`;
 try{const t=Date.now(),r=await fetch('http://127.0.0.1:8099/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(Math.max(2e4,FIN-Date.now())),body:JSON.stringify({messages:[{role:'user',content:q}],temperature:.9,top_p:.95,max_tokens:600,chat_template_kwargs:{enable_thinking:false},response_format:{type:'json_schema',json_schema:{name:'idees',strict:true,schema}}})});if(!r.ok)throw Error(r.status+' '+(await r.text()).slice(0,200));
  const j=await r.json();ms+=Date.now()-t;appels++;jet+=j.usage?.completion_tokens||0;
  for(const x of JSON.parse(j.choices[0].message.content).idees){const v=valide(x);if(!v||vues.has(cle(v.c))){rates++;continue}vues.add(cle(v.c));neuves.push({...v,st:s,t:Date.now()})}
  fs.writeFileSync(SORTIE,JSON.stringify(neuves))}catch(e){console.log('IA :',String(e).slice(0,250));if(!appels&&Date.now()<FIN-6e4){await new Promise(r=>setTimeout(r,5e3));continue}break}}
fs.writeFileSync(SORTIE,JSON.stringify(neuves));
console.log(`IA : ${neuves.length} idées neuves en ${appels} appels, ${rates} écartées, ${(jet/(ms/1e3||1)).toFixed(1)} jetons/s`);for(const x of neuves)console.log(' -',x.st,x.nom,'|',x.pq,'|',dit(x));
