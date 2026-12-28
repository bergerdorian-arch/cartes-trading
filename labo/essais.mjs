/* Vérifications du moteur sur des cours inventés : node labo/essais.mjs */
import * as M from './moteur.mjs';import assert from 'assert';import{BRIQUES,valide}from'./briques.mjs';import{entre,trie,duel}from'./idees.mjs';import{notes,sante,filtre,relit}from'./claude.mjs';import{stables}from'./stable.mjs';import{accord,croise,compose,equipe,bilan,VOIX,DELAIS}from'./mix.mjs';
{const K=Object.keys(BRIQUES);K.forEach((k,z)=>{for(let f=0;f<3;f++)M.IDEES[k+f]={nom:'Essai '+k,pq:'',c:[[k,(z+f)%3,f],...(BRIQUES[k].sens?[]:[['tendance',0,1]])]}});assert.equal(valide({nom:'Faux',conditions:[{brique:'process.exit',duree:'courte',force:'faible'},{brique:'pente',duree:'courte',force:'faible'}]}),null);assert(valide({nom:'Vrai essai',pourquoi:'<x>逢',conditions:[{brique:'pente',duree:'courte',force:'faible'},{brique:'compression',duree:'longue',force:'forte'}]}).pq==='X.')}

/* Le carnet d'idées et ce que Claude a le droit de voir */
{const i=(b,o)=>({nom:'Idée '+b,pq:'X.',c:[[b,0,0],['volume_fort',0,0]],st:1,t:1,...o}),E={v:4,cyc:3,t:Date.now(),C:{'1.11.0.2':{g:{n:'i2'},no:.1}},h:[],idees:{},jetees:[],inv:0,strats:M.STRATS,R:[{ev:.777,r:'S',fin:98765}],stab:[{st:1,s:0,m:0,G:2,ec:.777,ob:9,su:9}],ct:{tot:1,val:1,faux:0,futur:0}};
 assert.equal(entre(E,[i('pente'),i('pente'),i('serie')]),2);assert.equal(entre(E,[i('pente'),i('cassure')],'c'),1);assert.equal(E.idees.i3.o,'c');
 E.idees.i1.no[1]=-.5;E.idees.i2.no[1]=-.9;E.idees.i3.no[1]=.2;for(const k in E.idees)E.idees[k].es=200;trie(E,2);assert.deepEqual(Object.keys(E.idees),['i2','i3']);assert.equal(entre(E,[i('pente')],'c'),0,'une idée jetée ne revient pas');
 assert.deepEqual(duel(E),{q:[2,2,-.7,-.5],c:[1,1,.2,.2]});for(const t of[notes(E),sante(E)])assert(!/777|98765/.test(t),'Claude ne doit rien voir de la période de contrôle');
 const p={nom:'Vraie idée',pourquoi:'x',style:1,conditions:[{brique:'avalement',duree:'courte',force:'faible'},{brique:'compression',duree:'courte',force:'faible'}]},[ok,non]=filtre([p,p,{...p,style:7},{nom:'a'}],E);assert.equal(ok.length,1);assert.equal(non.length,3);assert.deepEqual(relit(JSON.parse(JSON.stringify(ok))),ok);assert.deepEqual(relit([{nom:'Faux',c:[['process',0,0]],st:1,t:1},null]),[])}

const al=M.alea(42),no=()=>{let s=0;for(let i=0;i<12;i++)s+=al();return s-6};
const cours=(n,pas=36e5,der=0,t0=Date.UTC(2026,4,1))=>{let p=100;const b=[];for(let i=0;i<n;i++){const o=p*(1+no()*.0004),q=[o];for(let k=0;k<8;k++)q.push(p=q[q.length-1]*(1+der+no()*.0012));b.push([t0+i*pas,o,Math.max(...q),Math.min(...q),p,100+al()*100])}return b};
const b=cours(5000),D=M.serie(b,36e5,.0002),tir=l=>l[al()*l.length|0],gene=(s,st=1)=>{const G=M.genes(s,st),g={};for(const k in G)g[k]=tir(G[k]);return g};
let nT=0;
/* Le GEX : inventé pour tous les jours des essais. Une bougie ne voit que les jours d'avant le sien, et un chiffre trop vieux ne sert pas */
{const j0=M.ny(b[0][0]).j-9;M.GEX.j=Array.from({length:900},(_,i)=>j0+i);M.GEX.r=M.GEX.j.map(()=>al());const g={n:20,k:0,s:2,d:0,f:0,h:0},S=c=>M.signaux(M.serie(b,36e5,.0002),1,{...g,c}),t=S(0),x=S(12),y=S(13);let n=0,o=0;
 for(let i=0;i<t.length;i++){const v=M.GEX.r[D.jour[i]-1-j0];assert.equal(x[i],v<=.8?t[i]:0);assert.equal(y[i],v>.8?t[i]:0);n+=x[i]!==0;o+=y[i]!==0}assert(n>20&&o>3);
 const de={...M.GEX},c=D.jour[2500];M.GEX.r=de.r.map((v,i)=>de.j[i]>=c?1-v:v);const z=S(12);for(let i=0;i<t.length&&D.jour[i]<=c;i++)assert.equal(z[i],x[i],'GEX du futur visible');
 M.GEX.j=de.j.filter(j=>j<c);const w=S(12),u=S(13);for(let i=0;i<t.length;i++)if(D.jour[i]>c+6)assert(!w[i]&&!u[i],'GEX périmé');Object.assign(M.GEX,de);
 const p=(c,k,st)=>M.permis({c},M.MARCHES.findIndex(m=>m[0]===k),st);assert(p(12,'es',0)&&p(13,'nq',1)&&!p(12,'or',0)&&!p(12,'es',2)&&p(11,'or',3));assert(!M.genes(1,2).c.includes(12)&&M.genes(1,0).c.includes(13))}
for(let s=0;s<M.STRATS.length;s++)for(let z=0;z<(s===11?200:25);z++){const g=gene(s),G=2+z%9,S=M.signaux(D,s,g),A=M.calculA(D,S,g,G),B=M.calculB(D,S,g,G),t=A.reduce((a,x)=>a+x.R,0);nT+=A.length;
 assert.equal(A.length,B.n,`${s} ${JSON.stringify(g)}`);assert(Math.abs(t-B.somme)<1e-6,'somme '+s);assert(M.dis(s,g).every(x=>x&&!/undefined|NaN/.test(x)));
 /* Le futur ne change jamais un signal passé */
 if(z<4||s===11&&z<120){const n=3100+(al()*900|0),D2=z%2?M.serie(b.slice(0,n),36e5,.0002):M.cache(D,n),S2=M.signaux(D2,s,g);for(let i=0;i<n;i++)assert.equal(S2[i],S[i],`futur visible : ${M.STRATS[s]} ${i}`)}}
/* Mêmes contrôles en 5 secondes et en 1 minute */
for(const[st,pas,ma]of[[2,6e4,120],[3,5e3,720]]){const K=M.serie(cours(9000,pas),pas,.00004,ma);for(let s=0;s<M.STRATS.length;s++)for(let z=0;z<8;z++){const g=gene(s,st),S=M.signaux(K,s,g),A=M.calculA(K,S,g,2),B=M.calculB(K,S,g,2);nT+=A.length;assert.equal(A.length,B.n);assert(Math.abs(A.reduce((a,x)=>a+x.R,0)-B.somme)<1e-6);assert(A.every(x=>x.j-x.i<=ma));const n=6100+(al()*900|0),S2=M.signaux(M.cache(K,n),s,g);for(let i=0;i<n;i++)assert.equal(S2[i],S[i],`futur visible ${s}`)}}
/* Le classement par stabilité : même gain à l'entraînement et ensuite, assez de trades, plusieurs objectifs d'accord, un seul objectif par couple */
{const x=(s,G,en,ev,o)=>({st:1,s,m:0,G,r:'B',n:100,nn:200,en,ev,se:.05,...o}),c=(s,en,ev,o)=>[2,3,4,5,6].map(G=>x(s,G,en,ev,o)),qui=l=>stables(l).map(y=>y.s);
 assert.deepEqual(qui([...c(1,.2,.4),...c(2,.3,.3),...c(3,.4,.3)]),[2,3,1],'du plus petit au plus grand écart, dans les deux sens');
 for(const[o,q]of[[{n:79},'trop peu de trades ensuite'],[{nn:79},'trop peu de trades à l’entraînement'],[{en:-.1},'perdant à l’entraînement'],[{se:.3},'gain plus petit que sa marge d’erreur'],[{r:'C'},'rang trop bas'],[{r:'×'},'refusé'],[{st:3},'ultra-rapide']])assert.deepEqual(qui(c(1,.3,.3,o)),[],q);
 assert.deepEqual(qui(c(1,.3,.3).slice(1)),[],'quatre objectifs positifs ne suffisent pas');assert.deepEqual(qui([...c(1,.3,.3).slice(1),x(1,2,.3,.3,{r:'×'})]),[],'un objectif refusé ne compte pas');
 assert.deepEqual(stables([...c(1,.3,.3),x(1,7,.3,.36),x(1,8,.3,-.2)]),[{st:1,s:1,m:0,G:7,ec:.167,ob:6,su:7}],'l’objectif au meilleur gain prudent');
 assert.deepEqual(stables([]),[])}
/* Le croisement : pas de futur, deux calculs d'accord, et des choix qui ne dépendent jamais de la période jamais vue */
{const K=M.serie(cours(20000),36e5,.0002),G=2,mb=(P,n)=>[1,2,4,5,7,9].map((s,z)=>{const g={i:'1h',n:M.GENES[s].n[1]??M.GENES[s].n[0],k:M.GENES[s].k[1],s:2,d:0,f:0,h:0,c:0},S=M.signaux(P,s,g);return{s,no:.1+z/100,g,S,L:M.calculA(P,S,g,G,P.coupe)}}),l=mb(K);
 for(const v of VOIX)for(const q of DELAIS){const S=accord(K,l.map(x=>x.S),2,q,v),A=M.calculA(K,S,{s:2},G),B=M.calculB(K,S,{s:2},G);nT+=A.length;assert.equal(A.length,B.n);assert(Math.abs(A.reduce((a,x)=>a+x.R,0)-B.somme)<1e-6);const n=15000,C=M.cache(K,n),S2=accord(C,mb(C).map(x=>x.S),2,q,v);for(let i=0;i<n;i++)assert.equal(S2[i],S[i],'accord : futur visible')}
 const h=(...l)=>Int8Array.from(l),z=M.serie(cours(9),36e5,0);z.m.set('atr',new Float64Array(9).fill(1));assert.deepEqual([...accord(z,[h(1,0,0,0,0,0,1,0,0),h(0,1,0,0,1,0,0,0,0),h(0,0,0,0,0,0,0,-1,0)],2,2,2)],[0,1,0,0,0,0,0,0,0]); // d'accord à une bougie près, puis trop loin, puis en sens contraire
 const r=croise(K,l,G,al);assert.equal(r.f,9);assert.equal(croise(K,l.map((x,k)=>({...x,no:k?-1:1})),G,al),null);
 /* Mêmes cours à l'entraînement, suite différente : les choix restent les mêmes */
 const c2=K.coupe,b2=cours(20000).map((x,i)=>i<c2?[K.t[i],K.o[i],K.h[i],K.l[i],K.c[i],K.v[i]]:x),r2=croise(M.serie(b2,36e5,.0002),mb(M.serie(b2,36e5,.0002)),G,al);for(const k of['k','v','q','no','f'])assert.equal(r2[k],r[k],'le choix dépend de la suite : '+k)}
{const J=864e5,mb=(m,gain,no=.1,l=0)=>{const f=(a,n)=>Array.from({length:n},(_,i)=>[(a+i)*J,(a+i+.5)*J,al()<(1+gain)/3?2:-1,1]);return{s:1,m,i:'1h',no:no+m/1000,a:0,c:700*J,z:1001*J,tr:f(0,700),te:f(700,300)}},eq=g=>Array.from({length:8},(_,m)=>mb(m,g));
 const nul=()=>({1:0,'-1':0}),l=eq(.15),x=equipe(l,al,nul);assert.equal(x.l.length,8);assert.equal(x.n,2400);assert(equipe(l,al,()=>({1:.15,'-1':0})).ph>.05,'la pente du marché ne compte pas comme un talent');assert(x.ph<.05&&x.p<.05,'une vraie équipe gagnante doit être vue');
 assert.deepEqual(equipe(l.map(y=>({...y,te:y.te.map(q=>[q[0],q[1],-q[2],1])})),al,nul).l.map(y=>y[1]),x.l.map(y=>y[1]),'l’équipe dépend de la suite');
 const d=l[7];assert.equal(compose([d,{...d,m:20,no:.05},l[0],{...l[1],no:-1}]).length,2); // le jumeau et le perdant restent dehors
 let p=0;for(let z=0;z<60;z++)if(equipe(eq(0),al,nul,300).p<=.05)p++;assert(p<=9,'trop de fausses équipes gagnantes '+p);
 const u=(m,ev,fev)=>({m,r:'C',p:.5,ev,fev}),V=[.1,.12,.09,.11,.1,.13];assert.equal(bilan(V.map((v,m)=>u(m,v,0))).oui,1);assert.equal(bilan(V.map((v,m)=>u(m,v-.5,-.5))).oui,0);assert.equal(bilan(V.map((v,m)=>u(m%2,v,0))).oui,0);assert.equal(bilan([]).oui,0)}
for(const[st,pas,ma]of[[2,6e4,120],[3,5e3,720]]){const K=M.serie(cours(9000,pas),pas,.00004,ma);for(let s=0;s<M.STRATS.length;s++)for(let z=0;z<8;z++){const g=gene(s,st),S=M.signaux(K,s,g),A=M.calculA(K,S,g,2+z),B=M.calculB(K,S,g,2+z);nT+=A.length;assert.equal(A.length,B.n);assert(Math.abs(A.reduce((a,x)=>a+x.R,0)-B.somme)<1e-6);assert(A.every(x=>x.j-x.i<=ma));const n=6100+(al()*900|0),S2=M.signaux(M.cache(K,n),s,g);for(let i=0;i<n;i++)assert.equal(S2[i],S[i],`futur visible ${s}`)}}
/* L'ultra-rapide, en euros : deux calculs d'accord, pas de futur, frais bien comptés, limites respectées, et le hasard ne passe pas pour du talent */
{const T0=Date.UTC(2026,10,2),mc=(n,pas,ec,z=0)=>M.enEuros(M.serie(cours(n,pas,0,T0).map(x=>{const q=y=>100+(y-100)*.05;return[x[0],...x.slice(1,5).map(q),x[5]*(1+2*(Math.floor(x[0]/18e5)%5===z))]}),pas,.00004,3.6e6/pas),'eu',ec&&Float64Array.from({length:n},()=>ec*(.5+al())));
 const K={5e3:mc(40000,5e3,.00003),15e3:mc(20000,15e3,.00003)};let mx=0;
 for(const pas in K){const D=K[pas];for(let s=0;s<M.STRATS.length;s++)for(let z=0;z<10;z++){const g={...gene(s,3),r:z%5===4?1:0},G=M.EUROS[z%5],S=M.signaux(D,s,g),A=M.calculA(D,S,g,G),B=M.calculB(D,S,g,G);nT+=A.length;assert.equal(A.length,B.n,`${s} ${JSON.stringify(g)}`);assert(Math.abs(A.reduce((a,x)=>a+x.R,0)-B.somme)<1e-6);
   assert(M.dis(s,g,13).every(x=>x&&!/undefined|NaN/.test(x)));assert(A.every(x=>x.R<=1+1e-9||!x.b));assert(A.every(x=>D.t[x.j]-x.t<=g.u*6e4+pas*1));
   for(const x of A)mx=Math.max(mx,A.filter(y=>y.i<x.i&&y.j>x.i).length+1-M.ordres(g));
   if(z<3){const n=30000*5e3/pas|0,S2=M.signaux(M.cache(D,Math.min(n,D.n-500)),s,g);for(let i=0;i<S2.length;i++)assert.equal(S2[i],S[i],`futur visible, ultra-rapide ${s}`)}}}
 assert(mx<=0,'trop d’ordres ouverts');for(const t of M.RAPIDE.t)for(const s of M.STYLES[3].s)assert(M.ordres({t,s})*s<=M.PLAFOND&&M.ordres({t,s})*t<=1);
 /* À la main : 1 € visé, 3 € de perte au plus, ordre de 6 000 € sur l'euro, écart de 0,002 % et commission de 0,006 % : 0,48 € de frais */
 const main=(l,ec=.00002)=>{const p=100,x=[...Array(20)].map((_,i)=>[T0+i*5e3,p,p,p,p,1]),D=M.enEuros(M.serie([...x,...l.map((y,i)=>[T0+(20+i)*5e3,...y.map(v=>p*(1+v/1e4)),1])],5e3,0,720),'eu',new Float64Array(20+l.length).fill(ec)),S=new Int8Array(D.n);S[19]=1;const g={t:.2,s:3,u:2};return M.calculA(D,S,g,1)[0]?.R};
 assert.equal(main([[0,.1,-.1,0],[0,3,0,2]]),1);assert.equal(main([[0,.1,-.1,0],[0,2.4,0,2]]),undefined); // il faut 1,48 € de mouvement, soit 0,0247 %
 {const r=main([[0,.1,-.1,0],[0,0,-5,-5]]);assert(r<-3&&r>-3.1)}{const r=main([[0,.1,-.1,0],[-20,-20,-21,-20]]);assert(r<-12&&r>-13,'un prix qui saute coûte plus que le stop')}{const r=main([[0,3,-5,0]]);assert(r<-3,'dans le doute, la perte')}
 {const r=main([...Array(25)].map(()=>[0,0,0,0]));assert(Math.abs(r+.48)<1e-3,'sans mouvement, on perd les frais '+r)}
 /* Journée perdante : plus d'ordre après 30 € de perte */
 {const n=400,b=[...Array(n)].map((_,i)=>{const p=100*(1-i*.0003);return[T0+i*5e3,p,p*1.00001,p*.9997,p*.9997,1]}),D=M.enEuros(M.serie(b,5e3,0,720),'eu',new Float64Array(n)),S=new Int8Array(n).fill(1),l=M.calculA(D,S,{t:1,s:5,u:60},1);assert(l.length<9&&l.reduce((a,x)=>a+x.R,0)<-30);assert.equal(M.calculB(D,S,{t:1,s:5,u:60},1).n,l.length)}
 /* Sans frais et sans tendance, une entrée au hasard ne gagne rien ; avec les frais, elle les perd */
 {const D=mc(60000,5e3,0),nul=M.enEuros(D,'bt');nul.eu={levier:30,com:0};nul.e.fill(0);const a=M.terrain(nul,al)[1][3];assert(a<.05&&a>-.4,'simulation trop belle ou trop dure '+a);const b=M.terrain(mc(60000,5e3,.00003),al)[1][3];assert(b<a-.4,'frais oubliés '+b)}
 /* Des entrées au hasard, groupées par paquets : la part de chance doit rester honnête */
 {const D=K[5e3],g={t:.1,s:3,u:10,v:0};let p=0,n=0;for(let z=0;z<150;z++){const S=new Int8Array(D.n);for(let k=0;k<60;k++){const i=D.coupe+al()*(D.n-D.coupe-900)|0,d=al()<.5?1:-1;for(let j=0;j<6;j++)S[i+j*3]=d}const l=M.calculA(D,S,g,1,D.coupe);if(l.length<100)continue;n++;if(M.hasard(D,g,1,l,al)<=.05)p++}assert(n>100&&p/n<.13,`trop de faux gagnants en ultra-rapide ${p}/${n}`);console.log(`Ultra-rapide vérifié : ${p} faux gagnants sur ${n}`)}}
/* La dérive : positive à l'achat et négative à la vente dans un marché qui monte */
{const K=M.serie(cours(6000,36e5,.0004),36e5,0),r=M.derive(K,{s:2},2,al);assert(r[1]>.1&&r[-1]<-.1)}
/* Trou dans les cours : rien ne le traverse */
{const c=b.map((x,i)=>i<2500?x:[x[0]+400*864e5,x[1]*1.5,x[2]*1.5,x[3]*1.5,x[4]*1.5,x[5]]),K=M.serie(c,36e5,.0002);for(let s=0;s<M.STRATS.length;s++)for(let z=0;z<9;z++){const g=gene(s),l=M.calculA(K,M.signaux(K,s,g),g,3);assert(l.every(x=>x.i>=2500||x.j<2500))}
 const q=M.groupe(b,4*36e5);assert(q.every(x=>x[2]>=Math.max(x[1],x[4])&&x[3]<=Math.min(x[1],x[4])));assert.equal(q.length,1250)}
/* Cas à la main */
const h=l=>{const x=[...Array(20)].map((_,i)=>[i*36e5,100,101,99,100,1]);return M.serie([...x,...l.map((y,i)=>[(20+i)*36e5,...y,1])],36e5,0)},un=(l,d,G)=>{const D=h(l),S=new Int8Array(D.n);S[19]=d;return M.calculA(D,S,{s:1},G)[0].R};const pr=x=>Math.round(x*100)/100;
assert.equal(pr(un([[100,100.5,99.5,100],[100,104.5,99.9,104]],1,2)),2);          // objectif touché : 2R
assert.equal(pr(un([[100,105,97,100]],1,2)),-1);                                       // les deux dans la même bougie : stop
assert.equal(pr(un([[100,100.5,99.5,100],[96,97,95,96]],1,2)),-2);                     // ouverture au-delà du stop : perte réelle
assert.equal(pr(un([[100,100.5,99.5,100],[100,100.2,93.5,94]],-1,3)),3);
/* Sur des cours sans tendance, rien ne doit battre le hasard */
let p=[];for(let z=0;z<600;z++){const s=z%M.STRATS.length,g={...gene(s),d:0,f:0,h:0,c:0,c2:0},l=M.calculA(D,M.signaux(D,s,g),g,2+z%9,D.coupe);if(l.length>=30)p.push(M.hasard(D,g,2+z%9,l,al,100))}
const f=p.filter(x=>x<=.05).length;assert(p.length>100&&f/p.length<.15,'trop de faux gagnants '+f+'/'+p.length);
/* La formule rapide du hasard doit donner la même chose que les tirages */
{const K=M.serie(cours(20000),36e5,.0002);let e=0,n=0;for(let z=0;z<60&&n<8;z++){const g={...gene(1+z%2),d:0,f:0,h:0,c:0},l=M.calculA(K,M.signaux(K,1+z%2,g),g,2,K.coupe);if(l.length<60||l.length>250)continue;const a=M.hasard(K,g,2,l,al,1500,false),b=M.hasard(K,g,2,l,al,1500,true);e+=a-b;n++}assert(n>3&&Math.abs(e/n)<.06,'hasard biaisé '+e/n)}
console.log(`Moteur vérifié : ${nT} trades recalculés à l’identique, ${f} faux gagnants sur ${p.length}, heure de New York ${JSON.stringify(M.ny(Date.UTC(2026,11,4,13,30)).h)} et ${M.ny(Date.UTC(2026,6,2,12,30)).h}`);
/* Le champion : choisi à l'entraînement seulement, remplacé par meilleur que lui, et un capital en direct qui ne compte chaque trade qu'une fois */
{const{champion,defi,suivis,clef,croissance,joue}=await import('./champion.mjs'),J=864e5,al=M.alea(8),T0=1500*J,tir=(a,n,g)=>Array.from({length:n},(_,i)=>[(a+i)*J,(a+i+.5)*J,al()<(1+g)/3?2:-1,1]),mb=(m,g,no,st=0)=>({st,s:m%5,m,G:2,g:{i:'4h',n:m},no,a:0,c:1000*J,z:1400*J,tr:tir(0,1000,g),te:tir(1000,400,0)});
 const l=Array.from({length:10},(_,m)=>mb(m,.25,.1+m/100)),vus=(E,neufs=()=>[])=>new Map(suivis(E).map(x=>[clef(x),{...l.find(y=>clef(y)===clef(x)),neufs:neufs(x)}])),E={};
 champion(E,l,new Map(),T0);const c=E.champ;assert(c.v===1&&c.l.length>=3&&c.f>0);assert.equal(c.cap,1000);
 const f0={};champion(f0,l.map(x=>({...x,te:x.te.map(y=>[y[0],y[1],-3*y[2],1])})),new Map(),T0);assert.deepEqual(f0.champ.l,c.l,'le champion dépend de la période jamais vue');assert.equal(f0.champ.f,c.f);
 /* Un trade gagnant et un trade entré avant l'arrivée du membre ; relire les mêmes prix ne change rien */
 const k=clef(c.l[0]),n=x=>clef(x)===k?[[T0-J,T0+J,5,1],[T0+J,T0+2*J,2,1],[T0+3*J,T0+9*J,2,1]]:[];const cap=1000*(1+c.l[0].p*2/100);for(let z=0;z<2;z++)champion(E,l,vus(E,n),T0+3*J);assert.equal(c.n,1);assert(Math.abs(c.cap-cap)<1e-9);assert.equal(c.v,1,'personne ne fait mieux, il reste');
 /* Bien meilleur : il prend la place, le capital continue, et le trade resté ouvert est compté à sa sortie */
 const fort=Array.from({length:10},(_,m)=>mb(m+10,.9,.9));champion(E,[...l,...fort],vus(E,n),T0+4*J);assert.equal(c.v,2);assert(c.l.some(x=>x.m>9));assert(Math.abs(c.cap-cap)<1e-9);l.push(...fort);champion(E,l,vus(E,n),T0+10*J);assert.equal(c.n,2,'le trade ouvert avant le changement compte aussi');
 /* Rien ne gagne : pas de champion */
 const E2={};champion(E2,l.map(x=>({...x,no:-1})),new Map(),T0);assert(!E2.champ);assert.equal(defi(Array.from({length:6},(_,m)=>mb(m,-.3,.1))).e,undefined);
 /* Une panne de cours ne change pas le champion */
 const v=c.v;champion(E,l,new Map(),T0+11*J);assert.equal(c.v,v);
 assert.equal(croissance(Float64Array.from({length:100},(_,i)=>i%2?-20:21),15),-1,'un risque qui ruine le compte est écarté');assert.deepEqual(joue([[0,2,-1],[0,1,1]],10).map(x=>+x.toFixed(3)),[990,.1])}
console.log('Champion : vérifié');

/* Le champion du sweep : ses trades recalculés à la main, aucune fuite du futur ni de la période jamais vue, et un direct compté une fois */
{const S=await import('./sweep.mjs'),J=864e5,MN=6e4,al=M.alea(31),K=Object.keys(S.OP),tire=()=>K.map(k=>Math.floor(al()*S.OP[k].length));
 const bougies=(de,nb)=>{const c=[[],[],[],[],[]];let x=2e4;for(let d=0;d<nb;d++)for(let m=0;m<1440;m+=1){const o=x;let h=o,b=o;for(let i=0;i<3;i++){x*=1+(al()-.5)*.0006;h=Math.max(h,x);b=Math.min(b,x)}[de+d*J+m*MN,o,h,b,x].forEach((v,k)=>c[k].push(v))}return{length:c[0].length,col:c.map(l=>Float64Array.from(l))}};
 const D=bougies(Date.UTC(2026,2,2),50),X=S.jours(D),{length:n,col:[T,O,Ha,B,C]}=D;
 assert(X.n>=34&&X.t0.every(t=>![0,6].includes(new Date(t+12*36e5).getUTCDay())));assert(X.t0.includes(Date.UTC(2026,2,27))&&X.t0.includes(Date.UTC(2026,2,30)-36e5),'minuit à Londres, heure d’été comprise');assert.equal(X.t0[X.coupe],Date.UTC(2026,3,1)-36e5);
 let nt=0;for(let z=0;z<400;z++){const g=S.regle(tire()),l=S.rejoue(X,g,0,X.n);if(new Set(l.map(x=>x[0])).size!==l.length)assert.fail('deux trades le même jour');
  for(const[d,j,q,R,ri]of l){const i=(X.t0[d]-T[0])/MN,e=C[i+j],s=g.s,st=e+s*ri*C[i+480];let x=null;for(let k=j+1;k<=q&&x===null;k++)if(s*(s>0?Ha[i+k]:B[i+k])>=s*st)x=-1;
   assert(j>=g.fe[0]&&j<g.fe[1]+g.mr+1&&q>j&&q-j<=g.mh);assert(x===null?R>-1.4:R<=-1,'stop mal compté');if(g.tp[0]===0)assert(R<=g.tp[1]+1e-9);nt++;
   /* La décision d'entrer ne dépend que du passé : tout changer après l'entrée ne la change pas */
   if(nt%40===1){const c=D.col.map(l=>l.slice());for(let k=i+j+1;k<n;k++)for(let y=1;y<5;y++)c[y][k]*=1.01;const l2=S.rejoue(S.jours({length:n,col:c}),g,d,d+1);assert(l2.length===1&&l2[0][1]===j&&Math.abs(l2[0][4]-ri)<1e-12,'le sweep voit le futur')}}}
 assert(nt>200,'trop peu de sweeps '+nt);
 /* Des cours assez longs pour un championnat : la suite jamais vue ne change pas le choix */
 const G=bougies(Date.UTC(2024,7,1),640),X1=S.jours(G),c2=G.col.map(l=>l.slice());for(let k=0;k<G.length;k++)if(G.col[0][k]>=S.COUPE)for(let y=1;y<5;y++)c2[y][k]=G.col[y][k]*(1+.01*Math.sin(k/300));const X2=S.jours({length:G.length,col:c2});
 for(let z=0;z<40;z++){const g=S.regle(tire());assert.deepEqual(S.rejoue(X1,g,0,X1.coupe),S.rejoue(X2,g,0,X2.coupe),'l’entraînement dépend de la période jamais vue')}
 assert.deepEqual([...S.melange(50,3)].sort((a,b)=>a-b),Array.from({length:50},(_,i)=>i));
 const bon=S.regle(S.DEPART.p),som=S.DEPART.p.reduce((a,x)=>a+x,0),b=S.defi({p:S.DEPART.p,no:-som},p=>-p.reduce((a,x)=>a+x,0),al,false);assert(b.no>-som&&bon.s===-1);
 /* Le direct : le champion en place ne compte que les jours arrivés après lui, une seule fois */
 const E={},t0=X1.t0[X1.n-60],tot={...X1,n:X1.n-60,j:X1.j.slice(0,-60),t0:X1.t0.slice(0,-60)},p=[0,0,0,0,4,5,0,0,2,2,0,0,2];S.sweep(E,tot,0,t0,5);E.sweep.p=p;const at=S.rejoue(X1,S.regle(p),X1.n-60,X1.n).length;for(let z=0;z<2;z++)S.sweep(E,X1,0,X1.t0.at(-1)+J,5);
 assert(at>10);assert.equal(E.sweep.fin.n,at);assert.equal(E.sweep.v,1);assert.equal(E.sweep.ri.length,S.RIVAUX);JSON.stringify(E);
 console.log(`Sweep : vérifié, ${nt} trades recalculés`)}
