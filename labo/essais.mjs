/* Vérifications du moteur sur des cours inventés : node labo/essais.mjs */
import * as M from './moteur.mjs';import assert from 'assert';import{BRIQUES,valide}from'./briques.mjs';import{entre,trie,duel}from'./idees.mjs';import{notes,sante,filtre,relit}from'./claude.mjs';
{const K=Object.keys(BRIQUES);K.forEach((k,z)=>{for(let f=0;f<3;f++)M.IDEES[k+f]={nom:'Essai '+k,pq:'',c:[[k,(z+f)%3,f],...(BRIQUES[k].sens?[]:[['tendance',0,1]])]}});assert.equal(valide({nom:'Faux',conditions:[{brique:'process.exit',duree:'courte',force:'faible'},{brique:'pente',duree:'courte',force:'faible'}]}),null);assert(valide({nom:'Vrai essai',pourquoi:'<x>逢',conditions:[{brique:'pente',duree:'courte',force:'faible'},{brique:'compression',duree:'longue',force:'forte'}]}).pq==='X.')}

/* Le carnet d'idées et ce que Claude a le droit de voir */
{const i=(b,o)=>({nom:'Idée '+b,pq:'X.',c:[[b,0,0],['volume_fort',0,0]],st:1,t:1,...o}),E={v:4,cyc:3,t:Date.now(),C:{'1.11.0.2':{g:{n:'i2'},no:.1}},h:[],idees:{},jetees:[],inv:0,strats:M.STRATS,R:[{ev:.777,r:'S',fin:98765}],ct:{tot:1,val:1,faux:0,futur:0}};
 assert.equal(entre(E,[i('pente'),i('pente'),i('serie')]),2);assert.equal(entre(E,[i('pente'),i('cassure')],'c'),1);assert.equal(E.idees.i3.o,'c');
 E.idees.i1.no[1]=-.5;E.idees.i2.no[1]=-.9;E.idees.i3.no[1]=.2;for(const k in E.idees)E.idees[k].es=200;trie(E,2);assert.deepEqual(Object.keys(E.idees),['i2','i3']);assert.equal(entre(E,[i('pente')],'c'),0,'une idée jetée ne revient pas');
 assert.deepEqual(duel(E),{q:[2,2,-.7,-.5],c:[1,1,.2,.2]});for(const t of[notes(E),sante(E)])assert(!/777|98765/.test(t),'Claude ne doit rien voir de la période de contrôle');
 const p={nom:'Vraie idée',pourquoi:'x',style:1,conditions:[{brique:'avalement',duree:'courte',force:'faible'},{brique:'compression',duree:'courte',force:'faible'}]},[ok,non]=filtre([p,p,{...p,style:7},{nom:'a'}],E);assert.equal(ok.length,1);assert.equal(non.length,3);assert.deepEqual(relit(JSON.parse(JSON.stringify(ok))),ok);assert.deepEqual(relit([{nom:'Faux',c:[['process',0,0]],st:1,t:1},null]),[])}

const al=M.alea(42),no=()=>{let s=0;for(let i=0;i<12;i++)s+=al();return s-6};
const cours=(n,pas=36e5,der=0,t0=Date.UTC(2026,4,1))=>{let p=100;const b=[];for(let i=0;i<n;i++){const o=p*(1+no()*.0004),q=[o];for(let k=0;k<8;k++)q.push(p=q[q.length-1]*(1+der+no()*.0012));b.push([t0+i*pas,o,Math.max(...q),Math.min(...q),p,100+al()*100])}return b};
const b=cours(5000),D=M.serie(b,36e5,.0002),tir=l=>l[al()*l.length|0],gene=(s,st=1)=>{const G=M.genes(s,st),g={};for(const k in G)g[k]=tir(G[k]);return g};
let nT=0;
for(let s=0;s<M.STRATS.length;s++)for(let z=0;z<(s===11?200:25);z++){const g=gene(s),G=2+z%9,S=M.signaux(D,s,g),A=M.calculA(D,S,g,G),B=M.calculB(D,S,g,G),t=A.reduce((a,x)=>a+x.R,0);nT+=A.length;
 assert.equal(A.length,B.n,`${s} ${JSON.stringify(g)}`);assert(Math.abs(t-B.somme)<1e-6,'somme '+s);assert(M.dis(s,g).every(x=>x&&!/undefined|NaN/.test(x)));
 /* Le futur ne change jamais un signal passé */
 if(z<4||s===11&&z<120){const n=3100+(al()*900|0),D2=z%2?M.serie(b.slice(0,n),36e5,.0002):M.cache(D,n),S2=M.signaux(D2,s,g);for(let i=0;i<n;i++)assert.equal(S2[i],S[i],`futur visible : ${M.STRATS[s]} ${i}`)}}
/* Mêmes contrôles en 5 secondes et en 1 minute */
for(const[st,pas,ma]of[[2,6e4,120],[3,5e3,720]]){const K=M.serie(cours(9000,pas),pas,.00004,ma);for(let s=0;s<M.STRATS.length;s++)for(let z=0;z<8;z++){const g=gene(s,st),S=M.signaux(K,s,g),A=M.calculA(K,S,g,2+z),B=M.calculB(K,S,g,2+z);nT+=A.length;assert.equal(A.length,B.n);assert(Math.abs(A.reduce((a,x)=>a+x.R,0)-B.somme)<1e-6);assert(A.every(x=>x.j-x.i<=ma));const n=6100+(al()*900|0),S2=M.signaux(M.cache(K,n),s,g);for(let i=0;i<n;i++)assert.equal(S2[i],S[i],`futur visible ${s}`)}}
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
