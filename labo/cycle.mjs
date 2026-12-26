/* Un cycle du labo : lire les cours, chercher de meilleurs réglages, tout contrôler, classer, résumer.
   node labo/cycle.mjs <état précédent> <résultat> <dossier des cours>   (LABO_MIN = minutes de recherche) */
import fs from 'fs';import * as M from './moteur.mjs';
const [,,AV='labo.json',AP='labo.json',DOS='cours']=process.argv,MIN=+process.env.LABO_MIN||4,H=36e5,J=864e5,T0=Date.now(),NS=M.STRATS.length,NM=M.MARCHES.length;
const pause=ms=>new Promise(f=>setTimeout(f,ms)),ar=(x,d=3)=>+(+x).toFixed(d);
let E={};try{E=JSON.parse(fs.readFileSync(AV,'utf8'))}catch{}
if(E.v!==2)E={v:2,cyc:0,essais:0,gardes:0,C:{},h:[],ap:{},jo:[]};
fs.mkdirSync(DOS,{recursive:true});

/* --- Cours : ceux déjà gardés, plus les nouvelles bougies finies --- */
const PAS={'1h':H,'4h':4*H};
async function lis(co,i,de){for(let k=0;k<6;k++){try{const r=await fetch('https://api.hyperliquid.xyz/info',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'candleSnapshot',req:{coin:co,interval:i,startTime:de,endTime:T0}}),signal:AbortSignal.timeout(20000)});if(r.ok){const l=await r.json();if(Array.isArray(l))return l.map(x=>[+x.t,+x.o,+x.h,+x.l,+x.c,+x.v]).filter(x=>x.every(Number.isFinite)&&x[2]>=Math.max(x[1],x[4])&&x[3]<=Math.min(x[1],x[4])&&x[3]>0)}}catch{}await pause(3000*(k+1))}throw Error('cours '+co)}
const D={},panne=[];
for(let m=0;m<NM;m++)for(const i in PAS){const[k,,co,fr]=M.MARCHES[m],f=`${DOS}/${k}-${i}.json`;let b=[];try{b=JSON.parse(fs.readFileSync(f,'utf8'))}catch{}
 try{const de=b.length>9?b[b.length-3][0]:T0-5000*PAS[i],l=await lis(co,i,de),t=l[0]?.[0]??1/0;b=[...b.filter(x=>x[0]<t),...l].filter(x=>x[0]+PAS[i]<=T0).slice(-20000);fs.writeFileSync(f,JSON.stringify(b));await pause(700)}catch(e){panne.push(k);console.log(e.message)}
 if(b.length>400)D[m+i]=M.serie(b,PAS[i],fr)}
if(!Object.keys(D).length)throw Error('aucun cours');

/* --- Recherche et apprentissage : uniquement sur la période d'entraînement --- */
const al=M.alea(T0%1e9),tir=l=>l[al()*l.length|0],dom=s=>({...M.GENES[s],...M.COMMUNS}),clef=g=>Object.values(g).join('|');
const pese=(s,k,v)=>1+Math.min(12,E.ap[s]?.[k]?.[v]||0),tirP=(s,k,l)=>{let t=0;for(const v of l)t+=pese(s,k,v);let x=al()*t;for(const v of l)if((x-=pese(s,k,v))<=0)return v;return l[0]};
const neuf=s=>{const g={},d=dom(s);for(const k in d)g[k]=al()<.6?tirP(s,k,d[k]):tir(d[k]);return g},mute=(s,g)=>{const d=dom(s),r={...g},K=Object.keys(d).filter(k=>d[k].length>1);for(let n=1+(al()*2|0);n--;){const k=tir(K);r[k]=al()<.5?tirP(s,k,d[k]):tir(d[k])}return r};
const id=(s,m,G)=>`${s}.${m}.${G}`,N=new Map(),noter=(s,m,G,g)=>{const d=D[m+g.i];if(!d)return-9;const c=id(s,m,G)+clef(g);let x=N.get(c);if(x===undefined)N.set(c,x=M.note(d,s,g,G));return x},solide=(s,m,G,g)=>{const a=noter(s,m,G,g);if(a<-5)return a;const v=M.voisins(s,g).map(q=>Math.max(-1,noter(s,m,G,q)));return a*.5+.5*(v.reduce((x,y)=>x+y,0)/v.length)};
const cel=[];for(let s=0;s<NS;s++)for(let m=0;m<NM;m++)for(const G of[2,3])cel.push([s,m,G]);
const jo=[];let essais=0,gardes=0;const FIN=Date.now()+MIN*6e4;
/* Les cours ont avancé : on renote les versions en place avant de chercher mieux */
for(const[s,m,G]of cel){const c=E.C[id(s,m,G)];if(c)c.no=solide(s,m,G,c.g)}
for(let tour=0;Date.now()<FIN&&tour<4000;tour++){for(const[s,m,G]of cel){if(Date.now()>FIN)break;const k=id(s,m,G),c=E.C[k],x=al(),au=x>.75&&E.C[id(s,al()*NM|0,G)];const g=c&&x<.5?mute(s,c.g):au?{...au.g}:neuf(s);if(!D[m+g.i])continue;const a=noter(s,m,G,g);if(c&&a<=c.no)continue;const v=solide(s,m,G,g);
  if(!c||v>c.no+.01){if(c&&c.no>-5){gardes++;const q=Object.keys(g).filter(z=>g[z]!==c.g[z]);for(const z of q){const a=(E.ap[s]??={})[z]??={};a[g[z]]=(a[g[z]]||0)+1}if(v>0)jo.push([s,m,G,ar(c.no,2),ar(v,2),au?'c':x<.5?'m':'n'])}
   E.C[k]={g,no:v,ne:T0,ev:(c?.ev||0)+1}}}
 for(const d of Object.values(D))for(const k of d.m.keys())if(k[0]==='S'&&d.m.size>900)d.m.delete(k)}
essais=N.size;
/* L'oubli : les vieilles habitudes pèsent moins, pour continuer d'explorer */
for(const s in E.ap)for(const k in E.ap[s])for(const v in E.ap[s][k])if((E.ap[s][k][v]*=.9)<.05)delete E.ap[s][k][v];

/* --- Test, contrôle, classement --- */
const ann=M.ANNONCES.filter(a=>a.t<T0),nw=[0,1,2].map(()=>[0,0]),nwS=Array.from({length:NS},()=>[0,0,0,0]),cx=[],ouv=[];let faux=0,futur=0;
for(const[s,m,G]of cel){const k=id(s,m,G),c=E.C[k];if(!c||!D[m+c.g.i])continue;const d=D[m+c.g.i],S=M.signaux(d,s,c.g),L=M.calculA(d,S,c.g,G,d.coupe),B=M.calculB(d,S,c.g,G,d.coupe),t=M.stats(L),en=M.stats(M.calculA(d,S,c.g,G,0,d.coupe)),vi=M.stats(L.filter(x=>x.t>c.ne));
 let non='';if(L.length!==B.n||Math.abs(t.m*t.n-B.somme)>1e-6){non='Les deux calculs ne tombent pas d’accord';faux++}
 else{const n2=d.n-60-(al()*200|0),d2=M.serie(Array.from({length:n2},(_,i)=>[d.t[i],d.o[i],d.h[i],d.l[i],d.c[i],d.v[i]]),d.pas,d.frais),S2=M.signaux(d2,s,c.g);for(let i=n2-300;i<n2;i++)if(S2[i]!==S[i]){non='Un signal change quand on cache la suite';futur++;break}}
 if(!non&&t.n<M.MINI)non=`Moins de ${M.MINI} trades sur la période de contrôle`;
 const p=non?1:M.hasard(d,c.g,G,L,al,400);let cap=1000,haut=1000,creux=0;const e=[1000];for(const x of L){cap*=1+.01*x.R;haut=Math.max(haut,cap);creux=Math.max(creux,1-cap/haut);e.push(cap)}
 const pts=Math.min(24,e.length),eq=Array.from({length:pts},(_,i)=>Math.round(e[Math.round(i/(pts-1||1)*(e.length-1))]));
 if(!non){for(const x of L){const a=ann.find(a=>x.t>=a.t-12*H&&x.t<a.t+12*H);if(a){nw[a.c][0]++;nw[a.c][1]+=x.R;nwS[s][0]++;nwS[s][1]+=x.R}else{nwS[s][2]++;nwS[s][3]+=x.R}}}
 const r=non?'×':M.rang(t,p),o=M.calculA(d,S,c.g,G,d.coupe).ouvert;
 if(o&&'SAB'.includes(r))ouv.push([s,m,G,o.d,ar(o.e,5),ar(o.st,5),ar(o.ob,5),o.t]);
 cx.push({s,m,G,r,n:t.n,w:ar(t.w),ev:ar(t.m),se:ar(t.e),p:ar(p),fin:Math.round(cap),cr:ar(creux),en:ar(en.m),nn:en.n,vn:vi.n,ve:ar(vi.m),dis:M.dis(s,c.g),eq,ne:c.ne,de:d.t[d.coupe],vs:c.ev,...(non?{non}:{})})}
/* Mouvement des marchés le jour d'une annonce, comparé aux autres jours de semaine */
const eff=[0,1,2].map(c=>M.MARCHES.map((_,m)=>{const d=D[m+'1h'];if(!d)return null;const js=new Set(ann.filter(a=>a.c===c).map(a=>M.ny(a.t).j)),A=[0,0],B=[0,0];let h=0,l=0,o=0,j=-1;const pose=()=>{const w=((j+4)%7+7)%7;if(j<0||w<1||w>5)return;const x=js.has(j)?A:B;x[0]++;x[1]+=(h-l)/o};for(let i=0;i<d.n;i++){if(d.jour[i]!==j){pose();j=d.jour[i];h=-1/0;l=1/0;o=d.o[i]}h=Math.max(h,d.h[i]);l=Math.min(l,d.l[i])}return A[0]>2&&B[1]?ar(A[1]/A[0]/(B[1]/B[0]),2):null}));

/* --- Résumé --- */
E.cyc++;E.essais+=essais;E.gardes+=gardes;const bons=cx.filter(x=>'SAB'.includes(x.r)),val=cx.filter(x=>!x.non);
const lettres=G=>{const a=Array(NS*NM).fill('.');for(const x of cx)if(x.G===G)a[x.s*NM+x.m]=x.r;return a.join('')},moy=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:0;
const avant=E.h[E.h.length-1],h={t:T0,2:lettres(2),3:lettres(3),es:essais,ga:gardes,en:ar(moy(val.map(x=>x.en))),ct:ar(moy(val.map(x=>x.ev))),b10:ar(moy([...val].sort((a,b)=>b.en-a.en).slice(0,30).map(x=>x.ev)))};
const chg=[];if(avant)for(const G of[2,3])for(let i=0;i<NS*NM;i++){const a=avant[G]?.[i],b=h[G][i];if(a&&a!==b&&('SAB'.includes(a)||'SAB'.includes(b)))chg.push([i/NM|0,i%NM,G,a,b])}
/* Combien de rangs S, A ou B le hasard donnerait à lui seul : au plus 15 % des couples testés, 5 % pour A, 2 % pour S */
E.h=[...E.h,h].slice(-60);E.jo=[...jo.sort((a,b)=>b[4]-b[3]-a[4]+a[3]).slice(0,12).map(x=>[...x,T0]),...E.jo].slice(0,40);
E.t=T0;E.strats=M.STRATS;E.marches=M.MARCHES.map(x=>x[1]);E.frais=M.MARCHES.map(x=>x[3]);E.R=cx;E.ct={faux,futur,val:val.length,tot:cx.length,p05:val.filter(x=>x.p<=.05).length,panne};
E.nw={eff,parA:nw.map(x=>[x[0],ar(x[1]/(x[0]||1))]),parS:nwS.map(x=>[x[0],ar(x[1]/(x[0]||1)),x[2],ar(x[3]/(x[2]||1))]),suite:M.ANNONCES.filter(a=>a.t>T0-2*H).slice(0,5).map(a=>[a.t,a.n]),passe:ann.length};
E.ouv=ouv;E.chg=chg;E.bg=Object.values(D).reduce((a,d)=>a+d.n,0);
fs.writeFileSync(AP,JSON.stringify(E));
console.log(`Cycle ${E.cyc} : ${essais} essais, ${gardes} améliorations, ${val.length}/${cx.length} validés, rangs ${['S','A','B','C','D','E','×'].map(r=>r+cx.filter(x=>x.r===r).length).join(' ')}, p≤5 % : ${E.ct.p05}, désaccords ${faux}, futur ${futur}, pannes ${panne}, ${(fs.statSync(AP).size/1024).toFixed(0)} Ko, ${((Date.now()-T0)/1000).toFixed(0)} s, entraînement ${h.en} contrôle ${h.ct}`);
