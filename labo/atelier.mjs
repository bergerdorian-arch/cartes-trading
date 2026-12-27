/* Un atelier par style (swing, journée, scalping, ultra-rapide) : ils cherchent en même temps, chacun sur son cœur de processeur. */
import fs from 'fs';import{parentPort,workerData}from'worker_threads';import * as M from './moteur.mjs';import{croise,equipe}from'./mix.mjs';
const{st,DOS,sem}=workerData,H=36e5,J=864e5,NM=M.MARCHES.length,NS=M.STRATS.length,GROS=6e4,ar=(x,d=3)=>+(+x).toFixed(d);
const json=f=>{try{return JSON.parse(fs.readFileSync(`${DOS}/${f}.json`,'utf8'))}catch{return[]}},bin=f=>{try{const b=fs.readFileSync(`${DOS}/${f}.bin`),n=b.length/48|0,a=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+n*48));return{length:n,col:[0,1,2,3,4,5].map(k=>a.slice(k*n,k*n+n))}}catch{return[]}};
/* Écart réel de chaque bougie, s'il est connu */
const ecarts=(f,n)=>{try{const b=fs.readFileSync(`${DOS}/${f}.bin`);return b.length===n*8?new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)):null}catch{return null}};
{const x=json('gex');M.GEX.j=x.map(y=>y[0]);M.GEX.r=x.map(y=>y[1])}
const D={},cle=(m,i)=>m+' '+i,VI=st===M.VITE,OBJ=M.vises(st),BAS=VI?-4.9:-1,MINI=VI?M.MINI_EU:M.MINI,JOURS=5; // ultra-rapide : pas de bon rang sur moins de 5 journées différentes
for(let m=0;m<NM;m++){const[k,,,fr]=M.MARCHES[m];for(const i of M.STYLES[st].i){const[p,mx]=M.PAS[i],b=i==='1h'||i==='1d'?json(`${k}-${i}`):i==='4h'?M.groupe(json(k+'-1h'),p).filter(x=>x[0]+p<=Date.now()):bin(`${k}-${i}`);if(b.length>1200){D[cle(m,i)]=M.serie(b,p,fr,mx);if(st===M.VITE)M.enEuros(D[cle(m,i)],k,ecarts(`${k}-${i}-e`,b.length))}}}
const id=(s,m,G)=>`${st}.${s}.${m}.${G}`,al=M.alea(sem),tir=l=>l[al()*l.length|0],clef=g=>Object.values(g).join('|'),N=new Map(),prix=new Map(); // prix : identifiant d'idée → meilleure note d'entraînement par marché
/* Grandes séries : un coup d'œil sur les 50 000 dernières bougies d'entraînement suffit à écarter un réglage nettement perdant */
const vite=(d,s,g,G)=>{if(d.n<=GROS)return;const q=d.court??=M.cache(d,d.coupe,d.coupe-5e4),t=M.stats(M.calculA(q,M.signaux(q,s,g),g,G));if(t.n>=30&&t.m+t.e<-.05)return Math.max(BAS,t.m-.1)};
/* L'annonce à moins de 12 h, s'il y en a une */
const pres=(l,t)=>{let a=0,b=l.length;while(a<b){const m=a+b>>1;l[m].t+12*H<=t?a=m+1:b=m}return l[a]&&t>=l[a].t-12*H?l[a]:null};
const purge=(m,dur)=>{for(const i of M.STYLES[st].i){const d=D[cle(m,i)];if(!d)continue;if(d.n>GROS||dur){const a=d.m.get('atr');d.m.clear();if(a)d.m.set('atr',a);if(d.court?.m.size>300)d.court.m.clear()}else for(const k of d.m.keys())if('SP'.includes(k[0])&&d.m.size>400)d.m.delete(k)}};
parentPort.on('message',({C,ap,idees,min,suivis=[]})=>{const T0=Date.now(),FIN=T0+min*6e4,jo=[];for(const k in M.IDEES)delete M.IDEES[k];Object.assign(M.IDEES,idees);const RE=Object.keys(idees).slice(-15);let gardes=0;const deja=N.size;
 for(const k in C){const s=+k.split('.')[1];if(s===11&&!idees[C[k].g.n])delete C[k]}
 const dom=M.STRATS.map((_,s)=>M.genes(s,st)),pese=(s,k,v)=>1+Math.min(12,ap[s]?.[k]?.[v]||0),tirP=(s,k,l)=>{let t=0;for(const v of l)t+=pese(s,k,v);let x=al()*t;for(const v of l)if((x-=pese(s,k,v))<=0)return v;return l[0]};
 /* Un réglage peut être copié d'un autre marché, ou du même marché avec un autre objectif. */
 /* q : part d'habitudes suivies. Un couple qui n'avance plus suit moins ses habitudes et tente plus loin. */
 const neuf=(s,q)=>{const g={},d=dom[s];for(const k in d)g[k]=s===11&&k==='n'&&al()<.5?tir(RE):al()<q?tirP(s,k,d[k]):tir(d[k]);return g},mute=(s,g,q)=>{const d=dom[s],r={...g},K=Object.keys(d).filter(k=>d[k].length>1);for(let n=1+(al()*(q<.5?4:2)|0);n--;){const k=tir(K);r[k]=al()<q?tirP(s,k,d[k]):tir(d[k])}return r};
 const noter=(s,m,G,g)=>{const d=D[cle(m,g.i)];if(!d)return-9;const c=id(s,m,G)+clef(g);let x=N.get(c);if(x===undefined){N.set(c,x=vite(d,s,g,G)??M.note(d,s,g,G));if(s===11){const p=prix.get(g.n)||prix.set(g.n,{n:0,m:{}}).get(g.n);p.n++;if(x>-5&&!(p.m[m]>=x))p.m[m]=x}}return x},solide=(s,m,G,g)=>{const a=noter(s,m,G,g);if(a<-5)return a;const v=M.voisins(s,g).map(q=>Math.max(BAS,noter(s,m,G,q)));return v.length?a*.5+.5*(v.reduce((x,y)=>x+y,0)/v.length):a};
 const MS=M.MARCHES.map((_,m)=>m).filter(m=>M.STYLES[st].i.some(i=>D[cle(m,i)])),cel=[];for(let s=0;s<NS;s++)if(dom[s])for(const G of OBJ)for(let z=0;z<(s===11?3:1);z++)cel.push([s,G]);
 for(const tour of[0,1])for(let q=0;q<MS.length;q++){const m=MS[q],fin=Date.now()+(FIN-Date.now())/((1-tour)*MS.length+MS.length-q);
  if(!tour)for(const[s,G]of cel){const c=C[id(s,m,G)];if(c&&c.vu!==T0){c.vu=T0;c.no=solide(s,m,G,c.g);c.st=(c.st||0)+1}}
  while(Date.now()<fin)for(const[s,G]of cel){if(Date.now()>fin)break;const k=id(s,m,G),c=C[k],bloc=c?.st>4,x=al(),au=x>(bloc?.6:.75)&&(al()<.6?C[id(s,tir(MS),G)]:C[id(s,m,tir(OBJ))]),h=bloc?.25:.6;
   const g=c&&x<(bloc?.35:.5)?mute(s,c.g,h):au?mute(s,au.g,al()<.5?.6:.25):neuf(s,h);if(!D[cle(m,g.i)]||!M.permis(g,m,st))continue;const a=noter(s,m,G,g);if(c&&a<=c.no)continue;const v=solide(s,m,G,g);
   if(!c||v>c.no+.01){if(c&&c.no>-5){gardes++;for(const z of Object.keys(g).filter(z=>g[z]!==c.g[z])){if(s===11&&z==='n')continue;const a=(ap[s]??={})[z]??={};a[g[z]]=(a[g[z]]||0)+1}if(v>0)jo.push([st,s,m,G,ar(c.no,2),ar(v,2),au?'c':c&&x<(bloc?.35:.5)?'m':'n'])}
    C[k]={g,no:v,ne:T0,ev:(c?.ev||0)+1,st:0,vu:T0}}}
  purge(m)}
 const essais=N.size-deja;if(N.size>25e5)N.clear();
 /* L'oubli : les vieilles habitudes pèsent moins, pour continuer d'explorer */
 for(const s in ap)for(const k in ap[s])for(const v in ap[s][k])if((ap[s][k][v]*=.95)<.05)delete ap[s][k][v];
 /* --- Test, contrôle, classement --- */
 const ann=M.ANNONCES.filter(a=>a.t<T0),nw=[0,1,2].map(()=>[0,0]),nwS=Array.from({length:NS},()=>[0,0,0,0]),cx=[],ouv=[],ac=[],eqs=[],suiv=[],banc={},reg=[0,1,2].map(()=>[0,0]);let tmix=0;let faux=0,futur=0;
 for(const m of MS){const VO={};for(let s=0;s<NS;s++)if(dom[s])for(const G of OBJ){const c=C[id(s,m,G)];if(!c||!D[cle(m,c.g.i)])continue;const d=D[cle(m,c.g.i)],S=M.signaux(d,s,c.g),L=M.calculA(d,S,c.g,G,d.coupe),B=M.calculB(d,S,c.g,G,d.coupe),t=M.stats(L),LE=M.calculA(d,S,c.g,G,0,d.coupe),en=M.stats(LE),vi=M.stats(L.filter(x=>x.t>c.ne));
  let non='';if(L.length!==B.n||Math.abs(t.m*t.n-B.somme)>1e-6){non='Les deux calculs ne tombent pas d’accord';faux++}
  else{const a=Math.max(0,d.n-2e4),n2=d.n-150,x1=a?d.fin1??=M.cache(d,d.n,a):d,x2=d.fin2??=M.cache(d,n2,a),S1=a?M.signaux(x1,s,c.g):S,S2=M.signaux(x2,s,c.g);for(let i=x2.n-300;i<x2.n;i++)if(S2[i]!==S1[i]){non='Un signal change quand on cache la suite';futur++;break}}
  /* Pour l'agent Croisement (sauf l'ultra-rapide, qui ne compte pas en R) : seuls comptent la note d'entraînement et le contrôle du calcul, jamais le résultat */
  if(!non&&c.no>0&&!VI){const T=l=>l.map(x=>[x.t,d.t[x.j],x.R,x.d]);(VO[G+c.g.i]??=[]).push({s,no:c.no,g:c.g,S,L});(banc[G]??=[]).push({s,m,g:c.g,no:c.no,a:d.t[0],c:d.t[d.coupe],z:d.t[d.n-1],tr:T(LE),te:T(L)})}
  if(!non&&t.n<MINI)non=`Moins de ${MINI} trades sur la période de contrôle`;
  const p=non?1:M.hasard(d,c.g,G,L,al,400);let cap=1000,haut=1000,creux=0;const e=[1000];for(const x of L){cap=VI?cap&&Math.max(0,cap+x.R*G):cap*Math.max(0,1+.01*x.R);haut=Math.max(haut,cap);creux=Math.max(creux,1-cap/haut);e.push(cap)}
  const pts=Math.min(20,e.length),eq=Array.from({length:pts},(_,i)=>Math.round(e[Math.round(i/(pts-1||1)*(e.length-1))]));
  /* Ultra-rapide : ordres par jour, perte moyenne, résultat selon le volume, et le même calcul avec une bougie de retard */
  let eu;if(VI&&L.length){const V=M.volume(d),z=[0,1,2].map(()=>[0,0]),pe=L.filter(x=>x.R<0),lr={...c.g,r:1};for(const x of L){z[V[x.i]][0]++;z[V[x.i]][1]+=x.R*G}if(!non)z.forEach((x,k)=>{reg[k][0]+=x[0];reg[k][1]+=x[1]});
   const jo=new Set(L.map(x=>d.jour[x.i])).size;eu={jo,pj:ar(L.length/jo,1),pp:ar(pe.reduce((a,x)=>a-x.R*G,0)/(pe.length||1),2),vo:z.map(x=>[x[0],ar(x[1]/(x[0]||1))]),rt:ar(M.stats(M.calculA(d,S,lr,G,d.coupe)).m)}}
  if(!non&&!VI)for(const x of L){const a=pres(ann,x.t);if(a){nw[a.c][0]++;nw[a.c][1]+=x.R;nwS[s][0]++;nwS[s][1]+=x.R}else{nwS[s][2]++;nwS[s][3]+=x.R}}
  let r=non?'×':M.rang(t,p);if(eu&&'SAB'.includes(r)&&(!(eu.rt>0)||eu.jo<JOURS))r='C';const o=L.ouvert;if(o&&'SAB'.includes(r))ouv.push([st,s,m,G,o.d,ar(o.e,5),ar(o.st,5),ar(o.ob,5),o.t]);
  cx.push({st,s,m,G,r,n:t.n,w:ar(t.w),to:ar(L.reduce((a,x)=>a+x.b,0)/(L.length||1)),ev:ar(t.m),se:ar(t.e),p:ar(p,4),fin:Math.round(cap),cr:ar(creux),en:ar(en.m),nn:en.n,vn:vi.n,ve:ar(vi.m),dis:M.dis(s,c.g,m),eq,...(eu?{eu}:{}),ne:c.ne,de:d.t[d.coupe],vs:c.ev,...(non?{non}:{})})}
  const tm=Date.now();for(const G of OBJ)for(const i of M.STYLES[st].i){const l=VO[G+i],x=l&&croise(D[cle(m,i)],l,G,al);if(x)ac.push({st,m,i,G,...x})}for(const G in banc){const l=banc[G].filter(x=>x.m===m);if(l.length>4){l.sort((a,b)=>b.no-a.no);const t=new Set(l.slice(4));banc[G]=banc[G].filter(x=>!t.has(x))}}tmix+=Date.now()-tm; // l'équipe prend deux stratégies par marché au plus : garder les quatre mieux notées suffit
 for(const i of M.STYLES[st].i){const d=D[cle(m,i)];if(d)d.fin1=d.fin2=undefined}
  /* Les membres du champion : rejoués à l'entraînement, sur la période jamais vue, et en direct depuis leur arrivée */
  for(const x of suivis.filter(x=>x.st===st&&x.m===m)){const d=D[cle(m,x.g.i)];if(!d)continue;const k=x.g.n,pose=x.s===11&&!M.IDEES[k];if(pose){if(!x.idee)continue;M.IDEES[k]=x.idee}
   const S=M.signaux(d,x.s,x.g),T=l=>l.map(y=>[y.t,d.t[y.j]+d.pas,y.R,y.d]),LE=M.calculA(d,S,x.g,x.G,0,d.coupe),i0=d.t.findIndex(t=>t>x.de);suiv.push({st,s:x.s,m,G:x.G,g:x.g,a:d.t[0],c:d.t[d.coupe],z:d.t[d.n-1],tr:T(LE),te:T(M.calculA(d,S,x.g,x.G,d.coupe)),neufs:i0<1?[]:T(M.calculA(d,S,x.g,x.G,i0-1))});if(pose){delete M.IDEES[k];d.m.clear()}}
  purge(m)}
 for(const G in banc){const x=equipe(banc[G],al,(x,de)=>M.derive(D[cle(x.m,x.g.i)],x.g,+G,al,de));if(x)eqs.push({st,G:+G,...x})}
 /* Candidats au titre de champion : par marché, les quatre stratégies les mieux notées, chacune avec son meilleur objectif */
 const cand=[];for(const m of MS){const pris=new Set();for(const x of Object.entries(banc).flatMap(([G,l])=>l.filter(x=>x.m===m).map(x=>({...x,G:+G}))).sort((a,b)=>b.no-a.no)){if(pris.has(x.s)||pris.size>3)continue;pris.add(x.s);cand.push({st,...x,...(x.s===11?{idee:idees[x.g.n]&&{nom:idees[x.g.n].nom,pq:idees[x.g.n].pq,c:idees[x.g.n].c}}:{})})}}
 /* Mouvement des marchés le jour d'une annonce, comparé aux autres jours de semaine */
 const eff=st!==1?null:[0,1,2].map(c=>M.MARCHES.map((_,m)=>{const d=D[cle(m,'1h')];if(!d)return null;const js=new Set(ann.filter(a=>a.c===c).map(a=>M.ny(a.t).j)),A=[0,0],B=[0,0];let h=0,l=0,o=0,j=-1;const pose=()=>{const w=((j+4)%7+7)%7;if(j<0||w<1||w>5)return;const x=js.has(j)?A:B;x[0]++;x[1]+=(h-l)/o};for(let i=0;i<d.n;i++){if(d.t[i]<ann[0].t)continue;if(d.jour[i]!==j){pose();j=d.jour[i];h=-1/0;l=1/0;o=d.o[i]}h=Math.max(h,d.h[i]);l=Math.min(l,d.l[i])}return A[0]>2&&B[1]?ar(A[1]/A[0]/(B[1]/B[0]),2):null}));
 const no={};for(const[k,p]of prix){if(!idees[k]){prix.delete(k);continue}const v=Object.values(p.m).sort((a,b)=>b-a).slice(0,3);no[k]=[p.n,v.length===3?ar((v[0]+v[1]+v[2])/3,3):p.n>40?-1:null]}
 /* L'ultra-rapide : le terrain de chaque marché selon le volume, et les résultats des stratégies selon le volume */
 const vite3=VI?{t:M.MARCHES.map((_,m)=>{const d=D[cle(m,'5s')];if(!d)return null;const x=M.terrain(d,al);d.m.clear();return x}),r:reg.map(x=>[x[0],ar(x[1]/(x[0]||1))])}:null;
 parentPort.postMessage({st,cand,suiv,vi:vite3,C,ap,cx,ac,eqs,tmix,ouv,jo,essais,gardes,faux,futur,nw,nwS,eff,no,bg:Object.values(D).reduce((a,d)=>a+d.n,0),prof:M.MARCHES.map((_,m)=>Math.min(...M.STYLES[st].i.map(i=>D[cle(m,i)]?.t[0]||1/0))).map(x=>x<1/0?x:0),sec:Math.round((Date.now()-T0)/1e3)})});
parentPort.postMessage('pret');
