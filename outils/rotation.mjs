/* Suivre « les meilleures du moment » fait-il mieux que garder les mêmes stratégies ?
   node outils/rotation.mjs <dossier des cours, voir rotation-cours.py> <sortie.json> [style : swing, jour, scalp]
   On rejoue le passé mois par mois. Au début du mois t, tout choix (réglage de chaque couple, puis stratégies suivies) n'utilise que des trades FERMÉS avant t.
   Le résultat du mois t est celui des trades OUVERTS pendant t. Frais et portage : ceux du moteur du labo.
   Les réglages sont tirés au hasard d'avance, sans regarder les cours : les réglages actuels du labo ont vu toute la période, les reprendre fausserait le test. */
import fs from 'fs';import{Worker,isMainThread,parentPort,workerData}from'worker_threads';
import * as M from '../labo/moteur.mjs';import{BRIQUES}from'../labo/briques.mjs';import{joue,reunis}from'./rotation-jeu.mjs';
const MOIS0=Date.UTC(2017,7,1),NMOIS=112,DEBUT=53; // août 2017 ; mois rejoués : janvier 2022 (n° 53) à novembre 2026 (n° 111)
const T=Array.from({length:NMOIS+1},(_,i)=>Date.UTC(2017,7+i,1)),numero=t=>{const d=new Date(t);return(d.getUTCFullYear()-2017)*12+d.getUTCMonth()-7};
const NOMS=['nq','es','dj','or','bt','et','so'],BOUGIES={swing:['4h','1d'],jour:['15m','1h'],scalp:['5m']},ESSAIS={swing:100,jour:80,scalp:24},CATALOGUES={swing:12,jour:6,scalp:3};
/* Une idée tirée au hasard, à la place des idées de l'IA : celles-ci ont été gardées d'après toute la période */
function idee(al){const K=Object.keys(BRIQUES),sens=K.filter(k=>BRIQUES[k].sens),tir=l=>l[al()*l.length|0],a=tir(sens);let b;do b=tir(K);while(b===a);return{nom:'hasard',pq:'',c:[a,b].map(k=>[k,al()*3|0,al()*3|0])}}

if(!isMainThread){const{style,k,DOS,cat}=workerData,st=M.STYLES.findIndex(x=>x.k===style),[,,,frais]=M.MARCHES.find(x=>x[0]===k),al=M.alea(1000*st+NOMS.indexOf(k)+7+7777*cat),tir=l=>l[al()*l.length|0];
 const lis=i=>{const b=fs.readFileSync(`${DOS}/${k}-${i}.bin`),n=b.length/48,a=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));return M.serie({col:[0,1,2,3,4,5].map(c=>a.slice(c*n,c*n+n))},M.PAS[i][0],frais,M.PAS[i][1])};
 for(let z=0;z<ESSAIS[style];z++)M.IDEES['i'+z]=idee(al);
 const cfg=[];for(let s=0;s<M.STRATS.length;s++){const d=M.genes(s,st);if(!d)continue;const vus=new Set();for(let z=0;z<ESSAIS[style];z++){const g={};for(const c in d)g[c]=c==='i'?BOUGIES[style][z%BOUGIES[style].length]:tir(d[c]);const c=JSON.stringify(g);if(!vus.has(c)){vus.add(c);cfg.push({s,g})}}}
 const X=[],F=[];let verif=0;
 for(const i of BOUGIES[style]){const D=lis(i);let nb=0;for(const{s,g}of cfg.filter(x=>x.g.i===i)){const S=M.signaux(D,s,g);if(++nb%40===0){const a=D.m.get('atr');if(D.n>6e4){D.m.clear();D.m.set('atr',a)}else for(const c of D.m.keys())if('SP'.includes(c[0]))D.m.delete(c)}
  for(const G of M.OBJECTIFS){const L=M.calculA(D,S,g,G);if(L.length<M.ASSEZ)continue;
   if(nb%25===0&&G===4){const B=M.calculB(D,S,g,G);if(B.n!==L.length||Math.abs(B.somme-L.reduce((a,x)=>a+x.R,0))>1e-6)throw Error('les deux calculs ne sont pas d’accord');verif++}
   /* Par mois : [gain et nombre des trades ouverts dans le mois ; gain, carrés, nombre des trades fermés dans le mois ; note du labo au début du mois] */
   const f=new Float32Array(NMOIS*6),P=[0],Q=[0];for(const x of L){const a=numero(x.t)*6,b=numero(D.t[x.j]+D.pas)*6;f[a]+=x.R;f[a+1]++;if(b<NMOIS*6){f[b+2]+=x.R;f[b+3]+=x.R*x.R;f[b+4]++}P.push(P[P.length-1]+x.R);Q.push(Q[Q.length-1]+x.R*x.R)}
   let n=0;for(let t=0;t<NMOIS;t++){while(n<L.length&&D.t[L[n].j]+D.pas<=T[t])n++;let no=-9;if(n>=M.ASSEZ){const c=[0,n/3|0,2*n/3|0,n],b=Math.min(...[0,1,2].map(q=>(P[c[q+1]]-P[c[q]])/(c[q+1]-c[q]))),m=P[n]/n,e=Math.sqrt(Math.max(0,Q[n]/n-m*m)/(n-1));no=b*.5+(m-1.5*e)*.5;if(t===DEBUT&&nb%25===0&&Math.abs(no-M.noteT(L.slice(0,n)))>1e-9)throw Error('note différente de celle du labo')}f[t*6+5]=no}
   X.push([s,G,g.i,g.d]);F.push(f)}}}
 const tout=new Float32Array(F.length*NMOIS*6);F.forEach((f,i)=>tout.set(f,i*NMOIS*6));parentPort.postMessage({k,X,tout,verif,cfg:cfg.length},[tout.buffer])}
else{const[,,DOS,SORTIE,SEUL,NB]=process.argv,dep=Date.now(),R={};
 for(const style of SEUL?[SEUL]:['swing','jour','scalp']){const LV=[];let inf;for(let cat=0;cat<(+NB||CATALOGUES[style]);cat++){const file=[...NOMS].reverse(),res=[];await Promise.all([0,1,2,3].map(async()=>{while(file.length){const k=file.shift();res.push(await new Promise((ok,non)=>{const w=new Worker(new URL(import.meta.url),{workerData:{style,k,DOS,cat},resourceLimits:{maxOldGenerationSizeMb:3000}});w.once('message',ok);w.once('error',non)}))}}));
  res.sort((a,b)=>NOMS.indexOf(a.k)-NOMS.indexOf(b.k));const C=res.flatMap((r,m)=>r.X.map((x,i)=>({m,s:x[0],G:x[1],i:x[2],d:x[3],f:r.tout.subarray(i*NMOIS*6,(i+1)*NMOIS*6)})));
  const r=joue(C,{DEBUT,NMOIS,tirages:60});LV.push(r.V);inf={C:r.C,vivier:r.vivier,garde:r.garde,reglages:(inf?.reglages||0)+res.reduce((a,x)=>a+x.cfg,0),verif:(inf?.verif||0)+res.reduce((a,x)=>a+x.verif,0),catalogues:LV.length}}
  const V=reunis(LV);R[style]={...inf,sec:Math.round((Date.now()-dep)/1e3),V};fs.writeFileSync(SORTIE,JSON.stringify(R));console.log(style,JSON.stringify(inf));for(const v of V)console.log(v.nom.padEnd(34),`${v.rt>=0?'+':''}${v.rt}R/trade`,`${v.n} trades`,`${v.rm}R/mois`,`capital ${v.fin}`,`creux ${v.cr}`,v.d?`contre ${v.contre} : ${v.d.join(' ')}`:'',v.dh?`| hasard ${v.dh.join(' ')} | mêmes ${v.df.join(' ')}`:'')}}
