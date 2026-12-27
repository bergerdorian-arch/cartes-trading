/* Une stratégie globale : réunir l'équipe de chaque style (swing, journée, scalping) sur un même capital fait-il mieux qu'un seul style ?
   node outils/globale.mjs <dossier des cours, voir rotation-cours.py> <sortie.json> [catalogues]
   Même méthode que dossier.mjs : réglages tirés au hasard d'avance, équipe de chaque style refaite chaque mois sur les seuls trades déjà fermés, frais compris.
   L'année 2021 sert à apprendre les poids ; tout est jugé de janvier 2022 à novembre 2026. L'ultra-rapide manque : ses cours ne remontent qu'à quelques semaines. */
import fs from'fs';import{Worker,isMainThread,parentPort,workerData}from'worker_threads';import * as M from'../labo/moteur.mjs';import{BRIQUES}from'../labo/briques.mjs';import{choisis}from'./dossier-jeu.mjs';
const NMOIS=112,DEBUT=41,JUGE=53,JOUR=864e5,T0=Date.UTC(2017,7,1),T=Array.from({length:NMOIS+1},(_,i)=>Date.UTC(2017,7+i,1)),numero=t=>{const d=new Date(t);return(d.getUTCFullYear()-2017)*12+d.getUTCMonth()-7},jour=t=>Math.floor((t-T0)/JOUR),J=T.map(jour);
const NOMS=['nq','es','dj','or','bt','et','so'],ST=['swing','jour','scalp'],BOUGIES={swing:['4h','1d'],jour:['15m','1h'],scalp:['5m']},ESSAIS={swing:100,jour:80,scalp:24};
/* COUPE=2025-01-01 : arrête les cours à cette date, pour vérifier que les mois d'avant ne changent pas */
const COUPE=process.env.COUPE?Date.parse(process.env.COUPE):1/0;
const lit=(DOS,k,i)=>{const b=fs.readFileSync(`${DOS}/${k}-${i}.bin`),n=b.length/48,a=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),q=a.slice(0,n).findIndex(t=>t>=COUPE),z=q<0?n:q;return[0,1,2,3,4,5].map(c=>a.slice(c*n,c*n+z))};
function idee(al){const K=Object.keys(BRIQUES),sens=K.filter(k=>BRIQUES[k].sens),tir=l=>l[al()*l.length|0],a=tir(sens);let b;do b=tir(K);while(b===a);return{nom:'hasard',pq:'',c:[a,b].map(k=>[k,al()*3|0,al()*3|0])}}
if(!isMainThread){const{style,k,DOS,cat}=workerData,st=M.STYLES.findIndex(x=>x.k===style),[,,,frais]=M.MARCHES.find(x=>x[0]===k),al=M.alea(1000*st+NOMS.indexOf(k)+7+7777*cat),tir=l=>l[al()*l.length|0];for(let z=0;z<ESSAIS[style];z++)M.IDEES['i'+z]=idee(al);
 const cfg=[],fam={};for(let s=0;s<M.STRATS.length;s++){const d=M.genes(s,st);if(!d)continue;const vus=new Set();for(let z=0;z<ESSAIS[style];z++){const g={};for(const c in d)g[c]=c==='i'?BOUGIES[style][z%BOUGIES[style].length]:tir(d[c]);const c=JSON.stringify(g);if(!vus.has(c)){vus.add(c);cfg.push({s,g})}}}
 for(const i of BOUGIES[style]){const D=M.serie({col:lit(DOS,k,i)},M.PAS[i][0],frais,M.PAS[i][1]);let nb=0;for(const{s,g}of cfg.filter(x=>x.g.i===i)){const S=M.signaux(D,s,g);if(++nb%40===0){const a=D.m.get('atr');if(D.n>6e4){D.m.clear();D.m.set('atr',a)}else for(const c of D.m.keys())if('SP'.includes(c[0]))D.m.delete(c)}
  for(const G of M.OBJECTIFS){const L=M.calculA(D,S,g,G);if(L.length<M.ASSEZ)continue;const fin=L.map(x=>D.t[x.j]+D.pas),P=[0],Q=[0];for(const x of L){P.push(P[P.length-1]+x.R);Q.push(Q[Q.length-1]+x.R*x.R)}
   const no=new Float32Array(NMOIS).fill(-9);let n=0;for(let t=0;t<NMOIS;t++){while(n<L.length&&fin[n]<=T[t])n++;if(n<M.ASSEZ)continue;const c=[0,n/3|0,2*n/3|0,n],b=Math.min(...[0,1,2].map(q=>(P[c[q+1]]-P[c[q]])/(c[q+1]-c[q]))),m=P[n]/n,e=Math.sqrt(Math.max(0,Q[n]/n-m*m)/(n-1));no[t]=b*.5+(m-1.5*e)*.5}
   const f=fam[s+'.'+G]??=Array(NMOIS).fill(null),x={s,G,no,mk:()=>({me:Int16Array.from(L,y=>numero(y.t)),js:Int16Array.from(fin,y=>jour(y-1)),ms:Int16Array.from(fin,y=>numero(y-1)),R:Float32Array.from(L,y=>y.R),d:Int8Array.from(L,y=>y.d)})};let garde=0;for(let t=DEBUT;t<NMOIS;t++)if(no[t]>0&&(!f[t]||no[t]>f[t].no[t])){f[t]=x;garde=1}if(garde)x.tr=x.mk();delete x.mk}}}
 const U=new Map();for(const c in fam)fam[c].forEach((x,t)=>{if(x)(U.get(x)||U.set(x,[]).get(x)).push(t)});
 parentPort.postMessage([...U].map(([x,gagne])=>({s:x.s,G:x.G,no:x.no,gagne,...x.tr})))}
else{const[,,DOS,SORTIE,NB]=process.argv,dep=Date.now(),NC=+NB||6,NJ=J[NMOIS],al=M.alea(5),my=l=>l.reduce((a,b)=>a+b,0)/l.length;
 const file=[];for(let cat=0;cat<NC;cat++)for(const style of[...ST].reverse())NOMS.forEach((k,m)=>file.push({cat,style,k,m}));
 const C=Array.from({length:NC},()=>ST.map(()=>[]));
 await Promise.all([0,1,2,3].map(async()=>{while(file.length){const q=file.shift(),l=await new Promise((ok,non)=>{const w=new Worker(new URL(import.meta.url),{workerData:{...q,DOS},resourceLimits:{maxOldGenerationSizeMb:3000}});w.once('message',ok);w.once('error',non)}),st=ST.indexOf(q.style);
  for(const x of l){x.m=q.m;x.st=st;x.gagne=new Set(x.gagne);x.fm=new Float64Array(NMOIS+1);x.deb=NMOIS;for(let i=0;i<x.R.length;i++){x.fm[Math.min(NMOIS,x.ms[i])]+=x.R[i];x.deb=Math.min(x.deb,x.ms[i])}C[q.cat][st].push(x)}}}));
 console.log('catalogues prêts',C.flat(2).length,'réglages',Math.round((Date.now()-dep)/1e3),'s');
 /* Résultat jour par jour (en R divisé par 8 places), rangé au jour de sortie ; poids : par mois d'entrée */
 const pose=(cible,x,t,w=1)=>{let n=0,s=0;for(let i=0;i<x.R.length;i++)if(x.me[i]===t){if(x.js[i]<NJ)cible[x.js[i]]+=w*x.R[i]/8;n++;s+=x.R[i]}return[n,s]};
 const trie=(l,t)=>l.filter(x=>x.gagne.has(t)&&x.no[t]>0).sort((a,b)=>b.no[t]-a.no[t]||a.m-b.m||a.s-b.s||a.G-b.G);
 const sorties=[];
 for(let c=0;c<NC;c++){const o={};
  const E=ST.map((_,st)=>Array.from({length:NMOIS},(_,t)=>t<DEBUT?[]:choisis(trie(C[c][st],t),t,.5)));
  const joue=(eq,w=()=>1)=>{const r=new Float64Array(NJ);let n=0,s=0;for(let t=DEBUT;t<NMOIS;t++)for(const x of eq[t]){const q=pose(r,x,t,w(t));if(t>=JUGE){n+=q[0];s+=q[1]}}return{r,n,s}};
  const seul=E.map(e=>joue(e));ST.forEach((k,i)=>o[k]=seul[i]);
  /* Poids du mois t, appris sur les jours finis avant t. Les trades encore ouverts n'y sont pas. */
  const fen=(r,t,k=12)=>r.slice(J[Math.max(DEBUT,t-k)],J[t]),ec=l=>{const m=my([...l]);return Math.sqrt(my([...l].map(x=>(x-m)**2)))||1e9};
  const mel=f=>{const W=Array.from({length:NMOIS},(_,t)=>t<JUGE?[0,0,0]:f(t)),r=new Float64Array(NJ);let n=0,s=0;ST.forEach((_,st)=>{for(let t=JUGE;t<NMOIS;t++)if(W[t][st]>0)for(const x of E[st][t]){const q=pose(r,x,t,W[t][st]);n+=q[0];s+=q[1]}});return{r,n,s,W:W.slice(JUGE)}};
  const un=w=>{const s=w.reduce((a,b)=>a+b,0);return s>0?w.map(x=>x/s):[0,0,0]};
  o.tiers=mel(()=>[1/3,1/3,1/3]);
  o.egal=mel(t=>un(seul.map(x=>1/ec(fen(x.r,t)))));
  o.gagnants=mel(t=>un(seul.map(x=>my([...fen(x.r,t,99)])>0?1/ec(fen(x.r,t)):0)));
  /* Corrélation : les poids au meilleur rapport gain / secousses du passé, sur semaines, corrélations et gains ramenés à moitié vers la moyenne */
  o.correl=mel(t=>{const X=seul.map(x=>{const l=fen(x.r,t,99),s=[];for(let i=0;i+7<=l.length;i+=7)s.push(my([...l.slice(i,i+7)]));return s}),e=X.map(ec),mu=X.map((x,i)=>my(x)/e[i]),R=X.map((x,i)=>X.map((y,j)=>i===j?1:.5*my(x.map((v,z)=>(v-my(x))*(y[z]-my(y))))/e[i]/e[j]));let b=[0,0,0],bs=0;for(let i=0;i<=20;i++)for(let j=0;i+j<=20;j++){const w=[i,j,20-i-j],g=w.reduce((a,v,z)=>a+v*(mu[z]*.5+my(mu)*.5),0),v=Math.sqrt(w.reduce((a,p,x)=>a+w.reduce((q,z,y)=>q+p*z*R[x][y],0),0));if(g/v>bs){bs=g/v;b=w}}return un(b.map((x,i)=>x/e[i]))});
  /* Une seule équipe de 8, tous styles mêlés */
  o.melee=joue(Array.from({length:NMOIS},(_,t)=>t<DEBUT?[]:choisis(trie(C[c].flat(),t),t,.5)));
  /* Swing et journée seulement. Attention : laisser le scalping dehors d'avance, c'est déjà connaître la fin ; « gagnants » le décide sans la connaître */
  o.duo=mel(t=>un(seul.map((x,i)=>i<2?1/ec(fen(x.r,t)):0)));
  sorties.push({o})}
 /* Acheter et garder les 7 marchés, à secousses égales, pour repère */
 const AG=new Float64Array(NJ);for(const k of NOMS){const d=lit(DOS,k,'1d'),r=[];for(let i=1;i<d[0].length;i++)r.push([jour(d[0][i]),d[4][i]/d[4][i-1]-1]);for(let i=60;i<r.length;i++){const e=Math.sqrt(my(r.slice(i-60,i).map(x=>x[1]**2)));if(r[i][0]>=0&&r[i][0]<NJ)AG[r[i][0]]+=r[i][1]/e*.05}}
 for(const x of sorties)x.o.garder={r:AG,n:0,s:0};
 const mois=r=>Array.from({length:NMOIS-JUGE},(_,i)=>r.slice(J[JUGE+i],J[JUGE+i+1]).reduce((a,b)=>a+b,0)),sem=r=>{const l=[];for(let i=J[JUGE];i+7<=NJ;i+=7)l.push(r.slice(i,i+7).reduce((a,b)=>a+b,0));return l};
 const reg=l=>{const m=my(l),e=Math.sqrt(my(l.map(x=>(x-m)**2)));return e?m/e*Math.sqrt(12):0},cor=(x,y)=>{const a=my(x),b=my(y);let s=0,p=0,q=0;x.forEach((v,i)=>{s+=(v-a)*(y[i]-b);p+=(v-a)**2;q+=(y[i]-b)**2});return s/Math.sqrt(p*q)};
 const cap=(r,f)=>{let c=1,h=1,b=0;for(let i=J[JUGE];i<NJ;i++){c*=Math.max(0,1+f*r[i]/100);h=Math.max(h,c);b=Math.max(b,1-c/h)}return[(c**(12/(NMOIS-JUGE))-1)*100,b*100]};
 const med=l=>l.slice().sort((a,b)=>a-b)[l.length>>1],med2=l=>{const s=l.slice().sort((a,b)=>a-b),n=s.length;return n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2},R={cat:NC,V:{},};
 for(const k of Object.keys(sorties[0].o)){const l=sorties.map(x=>x.o[k]),mo=l.map(x=>mois(x.r)),br=l.map(x=>cap(x.r,1)),eg=l.map((x,i)=>{const m=my(mo[i]),e=Math.sqrt(my(mo[i].map(y=>(y-m)**2)));return cap(x.r,2/e)});
  R.V[k]={n:Math.round(my(l.map(x=>x.n))),rt:+(l.reduce((a,x)=>a+x.s,0)/l.reduce((a,x)=>a+x.n,0)).toFixed(3),reg:+my(mo.map(reg)).toFixed(2),regs:mo.map(x=>+reg(x).toFixed(2)),brut:[0,1].map(i=>+med2(br.map(x=>x[i])).toFixed(1)),egal:[0,1].map(i=>+med2(eg.map(x=>x[i])).toFixed(1)),an:[0,1,2,3,4].map(a=>+my(mo.map(m=>m.slice(a*12,a*12+12).reduce((p,q)=>p+q,0))).toFixed(1)),mo}
  if(l[0].W)R.V[k].W=ST.map((_,s)=>+my(l.flatMap(x=>x.W.map(w=>w[s]))).toFixed(2))}
 R.cor={};for(const[a,b]of[['swing','jour'],['swing','scalp'],['jour','scalp'],['swing','garder'],['jour','garder'],['scalp','garder'],['egal','garder']])R.cor[a+'-'+b]={semaine:+my(sorties.map(x=>cor(sem(x.o[a].r),sem(x.o[b].r)))).toFixed(2),mois:+my(sorties.map(x=>cor(mois(x.o[a].r),mois(x.o[b].r)))).toFixed(2)};
 /* Écart de régularité entre deux méthodes : on retire les mêmes blocs de 3 mois au hasard */
 const dif=(a,b,N=2000)=>{const A=R.V[a].mo,B=R.V[b].mo,n=A[0].length,l=[];for(let z=0;z<N;z++){const I=[];while(I.length<n){const i=al()*n|0;for(let j=0;j<3;j++)I.push((i+j)%n)}I.length=n;l.push(my(A.map((x,c)=>reg(I.map(i=>x[i]))-reg(I.map(i=>B[c][i])))))}l.sort((x,y)=>x-y);return[R.V[a].reg-R.V[b].reg,l[N*.05|0],l[N*.95|0],l.filter(x=>x<=0).length/N].map(x=>+x.toFixed(3))};
 const zero=(a,N=2000)=>{const A=R.V[a].mo,n=A[0].length;let p=0;for(let z=0;z<N;z++){const I=[];while(I.length<n){const i=al()*n|0;for(let j=0;j<3;j++)I.push((i+j)%n)}I.length=n;if(my(A.map(x=>my(I.map(i=>x[i]))))<=0)p++}return p/N};
 R.dif={};for(const a of['tiers','egal','gagnants','correl','duo','melee'])for(const b of[...ST,'garder'])R.dif[a+' / '+b]=dif(a,b);R.zero=Object.fromEntries(Object.keys(R.V).map(k=>[k,zero(k)]));
 fs.writeFileSync(SORTIE,JSON.stringify(R));for(const k in R.V){const{mo,...x}=R.V[k];console.log(k.padEnd(9),JSON.stringify(x),'perd :',R.zero[k])}console.log(R.cor);console.log(R.dif);console.log(Math.round((Date.now()-dep)/1e3),'s')}
