/* La partie « choix » du test de rotation, séparée pour pouvoir l'essayer sur des stratégies inventées (rotation-essais.mjs).
   C : [{m marché, s stratégie, G objectif, f : par mois [gain ouvert, nb ouvert, gain fermé, carrés, nb fermé, note au début du mois]}] */
import{alea}from'../labo/moteur.mjs';
const K=8,ar=(x,d=3)=>+x.toFixed(d);
export function joue(C,{DEBUT,NMOIS,tirages=200}){const al=alea(77),fen=(x,t,L)=>{let s=0,q=0,n=0;for(let i=Math.max(0,t-L);i<t;i++){s+=x.f[i*6+2];q+=x.f[i*6+3];n+=x.f[i*6+4]}return{s,q,n,m:n?s/n:0}};
 /* Les meilleures d'abord, une seule version par couple marché-stratégie, deux par marché au plus */
 const choisis=(l,k=K)=>{const r=[];for(const x of l){if(r.length>=k)break;if(r.some(y=>y.m===x.m&&y.s===x.s)||r.filter(y=>y.m===x.m).length>1)continue;r.push(x)}return r};
 const trie=(l,f)=>{const v=[];for(const x of l){const y=f(x);if(y>-1/0)v.push([y,x])}return v.sort((a,b)=>b[0]-a[0]).map(x=>x[1])},melange=l=>{const r=l.slice();for(let i=r.length-1;i>0;i--){const j=al()*(i+1)|0;[r[i],r[j]]=[r[j],r[i]]}return r};
 /* Le vivier du labo au début du mois t : le réglage le mieux noté de chaque couple, s'il gagne sur tout le passé connu */
 const viviers=[],bruts=[];for(let t=DEBUT;t<NMOIS;t++){const b={};for(const x of C){const n=x.f[t*6+5];if(n<=0)continue;const c=x.m+'.'+x.s+'.'+x.G;if(!b[c]||n>b[c].f[t*6+5])b[c]=x}viviers[t]=Object.values(b);bruts[t]=C.filter(x=>x.f[t*6+5]>-5)}
 const note=t=>x=>x.f[t*6+5],moment=(t,L,mode)=>x=>{const w=fen(x,t,L);if(w.n<Math.max(3,Math.min(10,L*1.5)))return-1/0;if(mode==='total')return w.s;const e=Math.sqrt(Math.max(0,w.q/w.n-w.m*w.m)/(w.n-1));return w.m-e};
 /* Une méthode donne, pour chaque mois, les stratégies suivies. Chacune risque 1/k de 1 %. */
 const mesure=(nom,f,k=K)=>{const mo=[];let c=1000,h=1000,cr=0;for(let t=DEBUT;t<NMOIS;t++){let s=0,n=0;const l=f(t);for(const x of l){s+=x.f[t*6];n+=x.f[t*6+1]}mo.push([s,n,l.length]);c*=Math.max(0,1+.01*s/k);h=Math.max(h,c);cr=Math.max(cr,1-c/h)}const S=mo.reduce((a,x)=>a+x[0],0),n=mo.reduce((a,x)=>a+x[1],0);return{nom,rt:ar(S/(n||1)),n,rm:ar(S/k/mo.length),fin:Math.round(c),cr:ar(cr,2),mo}};
 const A=choisis(trie(viviers[DEBUT],note(DEBUT)));let J=A;const an={};for(let t=DEBUT;t<NMOIS;t+=12)an[t]=choisis(trie(viviers[t],note(t)));
 const mois=(l,L,mode,k)=>t=>choisis(trie(l[t],moment(t,L,mode)),k);
 const has=(nom,l,k=K)=>{const v=Array.from({length:tirages},()=>mesure(nom,t=>choisis(melange(l[t]),k),k)),n=v[0].mo.length;const mo=Array.from({length:n},(_,i)=>[0,1,2].map(c=>v.reduce((a,x)=>a+x.mo[i][c],0)/v.length)),tri=v.map(x=>x.rt).sort((a,b)=>a-b),S=mo.reduce((a,x)=>a+x[0],0),N=mo.reduce((a,x)=>a+x[1],0),med=v.map(x=>x.fin).sort((a,b)=>a-b)[tirages>>1];return{nom,rt:ar(S/N),n:Math.round(N),rm:ar(S/k/n),fin:med,cr:ar(v.map(x=>x.cr).sort((a,b)=>a-b)[tirages>>1],2),mo,tri,b:[ar(tri[tirages*.05|0]),ar(tri[tirages*.95|0])]}};
 const H=has('Au hasard dans le vivier',viviers),HB=has('Au hasard, tous réglages',bruts),stab=mesure('Stables (note sur tout le passé)',t=>choisis(trie(viviers[t],note(t))));
 const V=[mesure('Mêmes depuis janvier 2022',()=>A),mesure('Rechoisies chaque janvier',t=>(J=an[t]||J)),stab,H];
 const rot=[];for(const L of[1,3,6,12])for(const mode of['prudent','total'])rot.push(mesure(`Du moment, ${L} mois, gain ${mode}`,mois(viviers,L,mode)));
 V.push(...rot);for(const k of[1,3])V.push({...mesure(`Du moment, 3 mois, les ${k} premières`,mois(viviers,3,'prudent',k),k)},{...mesure(`Stables, les ${k} premières`,t=>choisis(trie(viviers[t],note(t)),k),k)});
 V.push(HB);for(const L of[3,12])V.push(mesure(`Tous réglages, du moment ${L} mois`,mois(bruts,L,'prudent')));
 compare(V,al);
 return{C:C.length,vivier:[viviers[DEBUT].length,viviers[NMOIS-1].length],garde:ar(((l)=>{let g=0,n=0;for(let t=DEBUT+1;t<NMOIS;t++){const a=l(t-1),b=l(t);g+=b.filter(x=>a.includes(x)).length;n+=b.length}return g/n})(mois(viviers,3,'prudent')),2),V}}
/* Compare chaque méthode à son témoin */
export function compare(V,al=alea(5)){
 /* Écart de gain par trade entre deux méthodes : on retire des blocs de 3 mois au hasard. Rend [écart, bas 5 %, haut 95 %, part des tirages où l'écart est négatif ou nul] */
 const ecart=(a,b,N=4000)=>{const n=a.mo.length,r=[],q=m=>{const x=[0,0,0,0];for(const i of m){x[0]+=a.mo[i][0];x[1]+=a.mo[i][1];x[2]+=b.mo[i][0];x[3]+=b.mo[i][1]}return x[0]/(x[1]||1)-x[2]/(x[3]||1)};for(let z=0;z<N;z++){const m=[];while(m.length<n){const i=al()*n|0;for(let j=0;j<3;j++)m.push((i+j)%n)}r.push(q(m.slice(0,n)))}r.sort((x,y)=>x-y);return[ar(q(a.mo.map((_,i)=>i))),ar(r[N*.05|0]),ar(r[N*.95|0]),ar(r.filter(x=>x<=0).length/N)]};
 const par=n=>V.find(x=>x.nom===n),H=par('Au hasard dans le vivier'),HB=par('Au hasard, tous réglages'),stab=par('Stables (note sur tout le passé)');
 for(const v of V){const c=v.nom.startsWith('Tous')?HB:v.nom==='Du moment, 3 mois, les 1 premières'||v.nom==='Du moment, 3 mois, les 3 premières'?V.find(x=>x.nom===v.nom.replace('Du moment, 3 mois,','Stables,')):v===stab||v===V[0]||v===V[1]?H:v===H||v===HB||v.nom.startsWith('Stables,')?null:stab;if(c){v.contre=c.nom;v.d=ecart(v,c);if(v.nom.startsWith('Du moment'))v.dh=ecart(v,H);if(v.nom.startsWith('Du moment'))v.df=ecart(v,V[0])}}
 return V}
/* Plusieurs catalogues de réglages tirés séparément : on additionne leurs mois, pour que le verdict ne tienne pas à un tirage */
export function reunis(LV){const med=l=>l.slice().sort((a,b)=>a-b)[l.length>>1];return compare(LV[0].map((v,i)=>{const L=LV.map(V=>V[i]),mo=v.mo.map((_,t)=>[0,1,2].map(c=>L.reduce((a,x)=>a+x.mo[t][c],0)/L.length)),S=mo.reduce((a,x)=>a+x[0],0),n=mo.reduce((a,x)=>a+x[1],0);
 return{nom:v.nom,rt:ar(S/(n||1)),n:Math.round(n),rm:ar(L.reduce((a,x)=>a+x.rm,0)/L.length),fin:med(L.map(x=>x.fin)),cr:med(L.map(x=>x.cr)),rts:L.map(x=>x.rt),mo}}))}
