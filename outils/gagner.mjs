/* Gagner le plus possible : quelles stratégies, combien ensemble et quel risque ?
   node outils/gagner.mjs <dossier des cours, voir rotation-cours.py> <sortie.json> [catalogues]
   Tout est réglé sur 2022 à 2024 ; le réglage retenu est jugé une seule fois sur janvier 2025 à novembre 2026. Équipes refaites chaque mois sur les trades déjà fermés, frais compris.
   Le capital bouge à la sortie des trades : les pertes en cours, avant la sortie, ne se voient pas dans la pire baisse. */
import fs from'fs';import{Worker}from'worker_threads';import*as M from'../labo/moteur.mjs';
const[,,DOS,SORTIE,NB]=process.argv,NC=+NB||8,NMOIS=112,D0=53,D1=89,T0=Date.UTC(2017,7,1),J=Array.from({length:NMOIS+1},(_,i)=>Math.floor((Date.UTC(2017,7+i,1)-T0)/864e5)),NJ=J[NMOIS],NOMS=['nq','es','dj','or','bt','et','so'],ST=['swing','jour'],dep=Date.now();
const file=[];for(const style of['jour','swing'])for(let cat=0;cat<NC;cat++)NOMS.forEach((k,m)=>file.push({style,cat,k,m}));const C=[];
await Promise.all([0,1,2,3].map(async()=>{while(file.length){const q=file.shift(),l=await new Promise((ok,non)=>{const w=new Worker(new URL('./globale.mjs',import.meta.url),{workerData:{...q,DOS},resourceLimits:{maxOldGenerationSizeMb:3000}});w.once('message',ok);w.once('error',non)});
 for(const x of l){x.m=q.m;x.st=ST.indexOf(q.style);x.cat=q.cat;x.gagne=new Set(x.gagne);x.fm=new Float64Array(NMOIS+1);x.deb=NMOIS;x.par=Array.from({length:NMOIS},()=>[]);for(let i=0;i<x.R.length;i++){x.fm[Math.min(NMOIS,x.ms[i])]+=x.R[i];x.deb=Math.min(x.deb,x.ms[i]);if(x.me[i]>=0&&x.me[i]<NMOIS)x.par[x.me[i]].push(i)}C.push(x)}}}));
C.sort((a,b)=>a.st-b.st||a.cat-b.cat||a.m-b.m||a.s-b.s||a.G-b.G);console.log(C.length,'réglages',Math.round((Date.now()-dep)/1e3),'s');
const lien=(x,y,t)=>{const a=Math.max(x.deb,y.deb),n=t-a;if(n<12)return 0;let p=0,q=0,pp=0,qq=0,pq=0;for(let i=a;i<t;i++){const u=x.fm[i],v=y.fm[i];p+=u;q+=v;pp+=u*u;qq+=v*v;pq+=u*v}const e=Math.sqrt((pp-p*p/n)*(qq-q*q/n));return e>0?(pq-p*q/n)/e:0};
/* K places, au plus « parM » par marché, jamais deux qui se ressemblent */
const equipe=(l,t,K,parM)=>{const r=[];for(const x of l){if(r.length>=K)break;if(r.filter(y=>y.m===x.m).length<parM&&!r.some(y=>y.m===x.m&&y.s===x.s&&y.st===x.st)&&!r.some(y=>lien(x,y,t)>.5))r.push(x)}return r};
/* Tirages : chaque groupe de catalogues est un essai indépendant */
const GR={1:Array.from({length:NC},(_,i)=>[i]),[NC/2]:[[...Array(NC/2).keys()],[...Array(NC/2).keys()].map(i=>i+NC/2)],[NC]:[[...Array(NC).keys()]]};
const jours=(st,g,K)=>{const P=C.filter(x=>st.includes(x.st)&&g.includes(x.cat)),r=new Float64Array(NJ),parM=Math.max(2,Math.ceil(K/4));let n=0;for(let t=D0;t<NMOIS;t++){const e=equipe(P.filter(x=>x.gagne.has(t)&&x.no[t]>0).sort((a,b)=>b.no[t]-a.no[t]),t,K,parM);for(const x of e)for(const i of x.par[t]){if(x.js[i]<NJ)r[x.js[i]]+=x.R[i]/K;n++}}return{r,n}};
/* f : risque total en %, partagé entre les K places */
const cap=(r,f,a,z)=>{let c=1,h=1,b=0;for(let i=J[a];i<J[z];i++){c*=Math.max(0,1+f*r[i]/100);h=Math.max(h,c);b=Math.max(b,1-c/h)}return[(c**(12/(z-a))-1)*100,b*100]};
const med=l=>{const s=l.slice().sort((a,b)=>a-b),n=s.length;return n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2},F=[1,2,3,5,8,12,16,20,25,30,40,50],V=[];
for(const[nom,st]of[['swing',[0]],['journée',[1]],['les deux',[0,1]]])for(const k in GR)for(const K of[3,5,8,15,30]){const l=GR[k].map(g=>jours(st,g,K)),v={nom,cat:+k,K,n:Math.round(l.reduce((a,x)=>a+x.n,0)/l.length),reg:{},juge:{}};for(const f of F){v.reg[f]=[0,1].map(i=>+med(l.map(x=>cap(x.r,f,D0,D1)[i])).toFixed(1));v.juge[f]=[0,1].map(i=>+med(l.map(x=>cap(x.r,f,D1,NMOIS)[i])).toFixed(1))}v.L=l.map(x=>x.r);V.push(v)}
/* Choix sur 2022-2024 seulement */
const plus=f=>V.slice().sort((a,b)=>b.reg[f][0]-a.reg[f][0]);
console.log('Réglage 2022-2024, à 5 % de risque total (gain par an, pire baisse) :');for(const v of plus(5).slice(0,12))console.log(' ',v.nom,'recherche',v.cat,'places',v.K,v.reg[5].join(' / '),' trades',v.n);
const opt=v=>F.reduce((a,f)=>v.reg[f][0]>v.reg[a][0]?f:a,1),best=V.map(v=>[v,opt(v)]).sort((a,b)=>b[0].reg[b[1]][0]-a[0].reg[a[1]][0])[0],W=best[0];
console.log('Choisi :',W.nom,'recherche',W.cat,'places',W.K,'risque',best[1]);
const al=M.alea(9),blocs=(L,f,N=4000)=>{const r=[],d=[],n=NMOIS-D0;const mo=L.map(x=>Array.from({length:n},(_,i)=>[...x.slice(J[D0+i],J[D0+i+1])]));let moitie=0;for(let z=0;z<N;z++){const q=mo[z%mo.length];let c=1,h=1,b=0;for(let k=0;k<12;){const i=al()*n|0;for(let j=0;j<3&&k<12;j++,k++)for(const x of q[(i+j)%n]){c*=Math.max(0,1+f*x/100);h=Math.max(h,c);b=Math.max(b,1-c/h)}}r.push(c);d.push(b);if(b>=.5)moitie++}r.sort((a,b)=>a-b);return{gainMedian:+((r[N/2]-1)*100).toFixed(1),mauvaise:+((r[N*.1|0]-1)*100).toFixed(1),bonne:+((r[N*.9|0]-1)*100).toFixed(1),perte:+(r.filter(x=>x<1).length/N).toFixed(3),perdMoitie:+(moitie/N).toFixed(3)}};
console.log('risque | 2022-2024 | 2025-2026 | une année tirée au hasard dans 2022-2026');for(const f of F)console.log(' ',f,W.reg[f].join(' / '),'|',W.juge[f].join(' / '),'|',JSON.stringify(blocs(W.L,f)));
console.log('Pour information, 2025-2026 à 5 % pour tous (ne sert pas à choisir) :');for(const v of V)console.log(' ',v.nom,v.cat,v.K,v.reg[5].join('/'),'→',v.juge[5].join('/'));
fs.writeFileSync(SORTIE,JSON.stringify(V.map(({L,...x})=>x)));console.log(Math.round((Date.now()-dep)/1e3),'s');
