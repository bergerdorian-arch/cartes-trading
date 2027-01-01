/* Le carnet d'idées : ce qui entre, ce qui sort, et la comparaison entre Qwen (toutes les 2 heures) et Claude (une fois par jour).
   x.o vaut 'c' pour une idée de Claude ; sans origine, l'idée vient de Qwen. */
import{cle}from'./briques.mjs';
const mieux=x=>{const v=x.no.filter(y=>y!=null);return v.length?Math.max(...v):null},qui=x=>x.o==='c'?'c':'q';
export const NEUVE=864e5;
/* Compteurs gardés après le départ d'une idée : n inventées, f essayées puis jetées, s somme de leurs notes, b meilleure note vue */
const compte=E=>E.par??={q:{n:E.inv||0,f:0,s:0,b:null},c:{n:0,f:0,s:0,b:null}};
/* Les idées neuves entrent, sauf celles déjà à l'essai ou déjà jetées. Renvoie le nombre d'idées entrées. */
export function entre(E,neuves,o,t=Date.now()){const P=compte(E),vues=new Set([...Object.values(E.idees).map(x=>cle(x.c)),...E.jetees]);let n=0;
 for(const x of neuves){const k=cle(x.c);if(vues.has(k))continue;vues.add(k);E.idees['i'+(++E.inv)]={...x,...(o==='c'?{o}:{}),no:[null,null,null,null],es:0,e:t};P[qui({o})].n++;n++}return n}
/* Une idée neuve (x.e = son entrée au labo) est gardée 24 heures, sans compter dans les 60 : sinon elle est jugée contre des idées réglées depuis des jours.
   Ensuite, il en reste 60 au plus : on jette les moins bonnes à l'entraînement, une fois vraiment essayées et si aucun couple gagnant ne s'en sert. */
export function trie(E,maxi=60,t=Date.now()){const P=compte(E),vieux=x=>!(t-x.e<NEUVE),u=new Set(Object.entries(E.C).filter(([k,c])=>k.split('.')[1]==='11'&&c.no>0).map(([,c])=>c.g.n)),l=Object.entries(E.idees).filter(([k,x])=>vieux(x)&&x.es>=150&&!u.has(k)).sort((a,b)=>(mieux(a[1])??-9)-(mieux(b[1])??-9));let trop=Object.values(E.idees).filter(vieux).length-maxi;
 for(const[k,x]of l){if(trop--<=0)break;const p=P[qui(x)],v=mieux(x);if(v!=null){p.f++;p.s+=v;p.b=Math.max(p.b??-9,v)}E.jetees.push(cle(x.c));delete E.idees[k]}E.jetees=E.jetees.slice(-3000)}
/* Qwen face à Claude : [idées inventées, idées notées, note moyenne, meilleure note], à l'entraînement seulement */
export function duel(E){const P=compte(E);return Object.fromEntries(['q','c'].map(o=>{const p=P[o],v=Object.values(E.idees).filter(x=>qui(x)===o&&x.es>=150).map(mieux).filter(x=>x!=null),n=p.f+v.length,b=Math.max(p.b??-9,...v);return[o,[p.n,n,n?+((p.s+v.reduce((a,x)=>a+x,0))/n).toFixed(3):null,n?b:null]]}))}
