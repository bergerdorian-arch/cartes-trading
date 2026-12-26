/* L'agent Croisement : mélanger les meilleures stratégies fait-il mieux que chacune seule ?
   Deux mélanges. « Accord » : n'entrer que si plusieurs stratégies du même marché donnent le même sens à peu de bougies d'écart.
   « Équipe » : faire tourner plusieurs stratégies côte à côte en se partageant le même risque.
   Règle : les membres, le nombre d'accords et la composition de l'équipe sont choisis à l'entraînement seulement. La période jamais vue ne sert qu'à juger. */
import * as M from './moteur.mjs';
export const DELAIS=[2,6,12],VOIX=[2,3],MEMBRES=8,PARTS=60; // bougies pendant lesquelles un signal compte ; stratégies d'accord ; taille de l'équipe ; tranches de temps pour comparer
const ar=(x,d=3)=>+(+x).toFixed(d);
/* Les couples qui gagnent à l'entraînement, du mieux noté au moins bien noté */
export const elus=l=>l.filter(x=>x.no>0).sort((a,b)=>b.no-a.no);
/* Entrée quand un nouveau signal porte à « voix » le nombre de stratégies d'accord, sans aucune en sens contraire */
export function accord(D,SS,s,delai,voix){const r=new Int8Array(D.n),A=M.atr(D),vu=SS.map(()=>-1e9),se=SS.map(()=>0);
 for(let i=0;i<D.n;i++){let neuf=0;for(let k=0;k<SS.length;k++)if(SS[k][i]){vu[k]=i;se[k]=SS[k][i];neuf|=SS[k][i]>0?1:2}if(neuf!==1&&neuf!==2)continue;
  const d=neuf===1?1:-1;let a=0,b=0;for(let k=0;k<SS.length;k++)if(i-vu[k]<delai)se[k]===d?a++:b++;
  if(a>=voix&&!b&&D.frais*D.c[i]<=M.LOURD*s*A[i])r[i]=d}return r}
/* Un marché, une taille de bougie, un objectif. l : {s, no, g, S (signaux), L (trades de la période jamais vue)} ; null s'il n'y a rien à croiser */
export function croise(D,l,G,al){const e=elus(l).slice(0,MEMBRES);if(e.length<2)return null;const f=e[0],g={s:f.g.s};let b=null;
 for(const v of VOIX)if(v<=e.length)for(const q of DELAIS){const S=accord(D,e.map(x=>x.S),g.s,q,v),no=M.noteT(M.calculA(D,S,g,G,0,D.coupe));if(!b||no>b.no)b={S,v,q,no}}
 const r={k:e.length,v:b.v,q:b.q,no:ar(b.no),f:f.s,fno:ar(f.no)};if(b.no<-5)return{...r,non:1};
 const L=M.calculA(D,b.S,g,G,D.coupe),B=M.calculB(D,b.S,g,G,D.coupe),t=M.stats(L),u=M.stats(f.L);if(L.length!==B.n||Math.abs(t.m*t.n-B.somme)>1e-6)return{...r,faux:1};
 if(t.n<M.MINI||u.n<M.MINI)return{...r,n:t.n,non:1};const p=M.hasard(D,g,G,L,al);return{...r,n:t.n,ev:ar(t.m),se:ar(t.e),p:ar(p,4),r:M.rang(t,p),fn:u.n,fev:ar(u.m)}}

/* ----- Équipe. Un membre : {s, m, i, no, a (début des cours), c (début de la période jamais vue), z (fin), tr et te : trades [entrée, sortie, R, sens] à l'entraînement et sur la période jamais vue} ----- */
const tranches=(l,a,z,n=PARTS)=>{const r=new Float64Array(n);for(const[t,x,R]of l)if(t>=a&&x<=z)r[Math.min(n-1,Math.floor((x-a)/(z-a)*n))]+=R;return r};
const my=l=>{let s=0;for(const x of l)s+=x;return s/l.length},et=l=>{const m=my(l);let q=0;for(const x of l)q+=(x-m)**2;return Math.sqrt(q/(l.length-1))},regu=l=>{const e=et(l);return e>0?my(l)/e:0};
export function lien(x,y){const a=Math.max(x.a,y.a),z=Math.min(x.c,y.c);if(!(z>a))return 0;const p=tranches(x.tr,a,z),q=tranches(y.tr,a,z),m=my(p),n=my(q),e=et(p)*et(q);let s=0;for(let i=0;i<p.length;i++)s+=(p[i]-m)*(q[i]-n);return e?s/(p.length-1)/e:0}
/* Du mieux noté au moins bien noté : deux par marché au plus, et jamais deux qui gagnent et perdent ensemble */
export function compose(l){const r=[];for(const x of elus(l)){if(r.length>=MEMBRES)break;if(r.filter(y=>y.m===x.m).length>1||r.some(y=>lien(x,y)>.5))continue;r.push(x)}return r}
const capital=l=>{let c=1000,h=1000,b=0;for(const x of l.sort((a,b)=>a[1]-b[1])){c*=Math.max(0,1+.01*x[2]);h=Math.max(h,c);b=Math.max(b,1-c/h)}return[Math.round(c),ar(b)]};
/* derive(membre, date) : gain moyen d'une entrée au hasard, par sens. Une équipe acheteuse dans un marché qui monte gagne sans rien savoir : ph retire cette part. */
export function equipe(l,al,derive,N=2000){const e=compose(l);if(e.length<3)return null;const a=Math.max(...e.map(x=>x.c)),z=Math.min(...e.map(x=>x.z)),n=e.length;if(!(z>a))return null;
 const te=e.map(x=>x.te.filter(y=>y[0]>=a&&y[1]<=z)),nt=te.reduce((s,x)=>s+x.length,0);if(nt<M.MINI)return null;
 const T=te.map(x=>tranches(x,a,z)),Q=Float64Array.from({length:PARTS},(_,i)=>T.reduce((s,x)=>s+x[i],0)/n),q=regu(Q),rs=T.map(regu),de=e.map(x=>derive(x,a)),U=te.map((x,k)=>tranches(x.map(y=>[y[0],y[1],y[2]-de[k][y[3]]]),a,z)),X=Float64Array.from({length:PARTS},(_,i)=>U.reduce((s,x)=>s+x[i],0)/n);
 /* On retire des tranches de temps au hasard : combien de fois l'équipe perd, combien de fois elle ne fait pas mieux que des entrées au hasard, combien de fois elle est moins régulière que sa favorite */
 let pp=0,pf=0,ph=0;for(let k=0;k<N;k++){let h=0;const u=new Float64Array(PARTS),v=new Float64Array(PARTS);for(let i=0;i<PARTS;i++){const j=al()*PARTS|0;u[i]=Q[j];v[i]=T[0][j];h+=X[j]}if(h<=0)ph++;if(my(u)<=0)pp++;if(regu(u)<=regu(v))pf++}
 const[fin,cr]=capital(te.flatMap(x=>x.map(y=>[y[0],y[1],y[2]/n]))),[ff,fc]=capital(te[0].slice());
 return{l:e.map((x,k)=>[x.s,x.m,te[k].length,ar(te[k].reduce((s,y)=>s+y[2],0)/(te[k].length||1))]),de:a,n:nt,ev:ar(te.flat().reduce((s,y)=>s+y[2],0)/nt),fin,cr,ff,fc,bat:rs.filter(x=>q>x).length,p:ar((pp+1)/(N+1),4),pf:ar((pf+1)/(N+1),4),ph:ar((ph+1)/(N+1),4),lo:ar(te.flat().filter(y=>y[3]>0).length/nt,2)}}

/* Le verdict des accords, tous marchés réunis. Les couples d'un même marché se ressemblent : on compte une seule voix par marché.
   d : écart moyen avec la favorite ; e : marge d'erreur ; oui : l'accord fait mieux que la favorite, au-delà de la marge d'erreur, et gagne de l'argent */
export function bilan(ac){const v=ac.filter(x=>x.r),P={};for(const x of v)(P[x.m]??=[]).push(x.ev-x.fev);const d=Object.values(P).map(my),n=d.length,m=n?my(d):0,e=n>1?et(d)/Math.sqrt(n):9,ev=v.length?my(v.map(x=>x.ev)):0;
 return{tot:ac.length,val:v.length,nm:n,ev:ar(ev),fev:ar(v.length?my(v.map(x=>x.fev)):0),d:ar(m),e:ar(e),mieux:v.filter(x=>x.ev>x.fev).length,p05:v.filter(x=>x.p<=.05).length,faux:ac.filter(x=>x.faux).length,oui:n>=5&&m>2*e&&ev>0?1:0}}
