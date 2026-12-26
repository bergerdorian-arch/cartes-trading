/* L'IA qui invente : un modèle libre (Qwen3), lancé sur le serveur GitHub, sans clé ni abonnement.
   Elle ne voit que les notes d'entraînement des idées déjà essayées, jamais les résultats de la période de contrôle.
   node labo/ia.mjs <état> <sortie> <minutes>   (serveur llama.cpp attendu sur 127.0.0.1:8099) */
import fs from 'fs';import{BRIQUES,DUREES,FORCES,valide,cle}from'./briques.mjs';
const [,,ETAT,SORTIE,MIN='4']=process.argv,FIN=Date.now()+MIN*6e4;let E={};try{E=JSON.parse(fs.readFileSync(ETAT,'utf8'))}catch{}
const ID=Object.values(E.idees||{}),vues=new Set([...ID.map(x=>cle(x.c)),...(E.jetees||[])]),neuves=[];
const STYLE=['swing trading (bars of 4 hours and 1 day)','day trading (bars of 15 minutes and 1 hour)','scalping (bars of 1 and 5 minutes)','very fast trading (bars of 5 to 15 seconds, costs are huge)'];
const ANGLES=['mean reversion after an excess','trend continuation after a pause','trapped traders and failed moves','volatility regime changes','a specific session of the day','volume telling a different story than price','behaviour around the previous day levels','the daily VWAP','quiet markets before a move','momentum confirmed on several horizons'];
const liste=Object.entries(BRIQUES).map(([k,b])=>`${k}: ${b.p}`).join('\n'),dit=x=>x.c.map(([k,d,f])=>`${k}(${DUREES[d]},${FORCES[f]})`).join(' + ');
const schema={type:'object',properties:{idees:{type:'array',minItems:3,maxItems:3,items:{type:'object',properties:{nom:{type:'string',maxLength:45},pourquoi:{type:'string',maxLength:170},conditions:{type:'array',minItems:2,maxItems:4,items:{type:'object',properties:{brique:{enum:Object.keys(BRIQUES)},duree:{enum:DUREES},force:{enum:FORCES}},required:['brique','duree','force']}}},required:['nom','pourquoi','conditions']}}},required:['idees']};
let n=Math.floor(Date.now()/36e5),appels=0,ms=0,jet=0,rates=0;
while(Date.now()<FIN-25e3){n++;const s=[1,2,0,1,2,0,1,2,3][n%9],a=ANGLES[(n*7+appels)%ANGLES.length],nt=ID.filter(x=>x.no?.[s]!=null).sort((x,y)=>y.no[s]-x.no[s]),ex=nt.slice(0,5),mv=nt.slice(-5).filter(x=>!ex.includes(x));
 const q=`You design entry rules for a trading research lab. A program will test each idea on 18 markets (indices, gold, metals, oil, gas, currencies, crypto) with real costs. The rules below describe a BUY; the SELL is the exact mirror. Stop and target are handled elsewhere.

Bricks (use only these names):
${liste}

Each brick takes duree (courte, moyenne, longue: lookback) and force (faible, moyenne, forte: strictness).
${ex.length?`\nBest ideas so far in training (score, higher is better):\n${ex.map(x=>`${x.no[s].toFixed(2)}  ${dit(x)}`).join('\n')}\n`:''}${mv.length?`\nWorst ideas so far:\n${mv.map(x=>`${x.no[s].toFixed(2)}  ${dit(x)}`).join('\n')}\n`:''}
Task: invent 3 NEW ideas for ${STYLE[s]}. Theme to explore: ${a}. Combine 2 to 4 bricks that make sense together and can happen on the same bar, with a real market reason (who is forced to buy or sell, and why now). Do not repeat the ideas above. Not too strict: the signal should appear at least once a week.
Write "nom" (short, 2 to 5 words) and "pourquoi" (one simple sentence) in correct French. Answer in JSON.`;
 try{const t=Date.now(),r=await fetch('http://127.0.0.1:8099/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(Math.max(2e4,FIN-Date.now())),body:JSON.stringify({messages:[{role:'user',content:q}],temperature:.9,top_p:.95,max_tokens:900,chat_template_kwargs:{enable_thinking:false},response_format:{type:'json_schema',json_schema:{name:'idees',strict:true,schema}}})});if(!r.ok)throw Error(r.status+' '+(await r.text()).slice(0,200));
  const j=await r.json();ms+=Date.now()-t;appels++;jet+=j.usage?.completion_tokens||0;
  for(const x of JSON.parse(j.choices[0].message.content).idees){const v=valide(x);if(!v||vues.has(cle(v.c))){rates++;continue}vues.add(cle(v.c));neuves.push({...v,st:s,t:Date.now()})}
  fs.writeFileSync(SORTIE,JSON.stringify(neuves))}catch(e){console.log('IA :',String(e).slice(0,250));if(!appels&&Date.now()<FIN-6e4){await new Promise(r=>setTimeout(r,5e3));continue}break}}
fs.writeFileSync(SORTIE,JSON.stringify(neuves));
console.log(`IA : ${neuves.length} idées neuves en ${appels} appels, ${rates} écartées, ${(jet/(ms/1e3||1)).toFixed(1)} jetons/s`);for(const x of neuves)console.log(' -',x.st,x.nom,'|',x.pq,'|',dit(x));
