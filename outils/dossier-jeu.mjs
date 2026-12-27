/* Un dossier de stratégies qui se complètent, et qui évolue selon le moment du marché. La partie « choix », essayée sur des stratégies inventées par dossier-essais.mjs.
   Une stratégie : {m marché, s, G, gagne : Set des mois où elle est la mieux notée de sa famille, no : note au début de chaque mois, tr : trades [date d'entrée, mois d'entrée, mois de sortie, R]}
   Règle : au début du mois t, seuls comptent les trades fermés avant t. Le moment d'un marché est lu sur ses jours finis avant l'entrée. */
import{alea}from'../labo/moteur.mjs';
export const K=8,JOUR=864e5,INERTIE=30,NM=4,ar=(x,d=3)=>+x.toFixed(d);
export const MOMENTS={sens:['hausse calme','hausse agitée','baisse calme','baisse agitée'],allure:['sans direction, calme','sans direction, agité','en tendance, calme','en tendance, agité']};
/* Les moments, jour par jour : agité si les 20 derniers jours bougent plus que les 250 derniers.
   sens : au-dessus ou au-dessous de la moyenne des 100 derniers jours. allure : avance-t-il plus droit que d'habitude depuis 20 jours ? */
export function moments(t,c,def){const n=t.length,r=new Int8Array(n).fill(-1),v=c.map((x,i)=>i?Math.abs(x/c[i-1]-1):0),my=(l,a,b)=>{let s=0;for(let i=a;i<b;i++)s+=l[i];return s/(b-a)},droit=[];
 for(let i=20;i<n;i++){let s=0;for(let j=i-19;j<=i;j++)s+=Math.abs(c[j]-c[j-1]);droit[i]=Math.abs(c[i]-c[i-20])/(s||1)}
 for(let i=100;i<n;i++){const ag=my(v,i-19,i+1)>my(v,Math.max(1,i-249),i+1)?1:0,x=def==='sens'?c[i]<my(c,i-99,i+1):droit[i]>my(droit,Math.max(20,i-249),i+1);r[i]=(x?2:0)+ag}return{t,r}}
/* Le moment connu à l'instant x : celui du dernier jour fini. decale : nombre de jours de décalage (pour le témoin) */
export function lire(M,x,decale=0){let a=0,b=M.t.length;while(a<b){const q=a+b>>1;M.t[q]+JOUR<=x?a=q+1:b=q}a--;if(a<100)return-1;if(!decale)return M.r[a];const n=M.t.length-100;return M.r[100+((a-100+decale)%n+n)%n]}
const lien=(x,y,t)=>{const a=Math.max(x.deb,y.deb),n=t-a;if(n<12)return 0;let p=0,q=0,pp=0,qq=0,pq=0;for(let i=a;i<t;i++){const u=x.fm[i],v=y.fm[i];p+=u;q+=v;pp+=u*u;qq+=v*v;pq+=u*v}const e=Math.sqrt((pp-p*p/n)*(qq-q*q/n));return e>0?(pq-p*q/n)/e:0};
/* regles : autorise la suivante selon les membres déjà pris */
const libre=(r,x)=>!r.some(y=>y.m===x.m&&y.s===x.s)&&r.filter(y=>y.m===x.m).length<2;
export const choisis=(l,t,seuil=2)=>{const r=[];for(const x of l){if(r.length>=K)break;if(libre(r,x)&&(seuil>1||!r.some(y=>lien(x,y,t)>seuil)))r.push(x)}return r};
/* Le plus complémentaire : à chaque place, la note compte d'autant moins que la stratégie ressemble à celles déjà prises */
const complete=(l,t)=>{const r=[],c=l.slice(0,60),li=c.map(()=>0);while(r.length<K){let b=-1,v=0;c.forEach((x,i)=>{if(!libre(r,x))return;const y=x.no[t]*(1-(r.length?li[i]/r.length:0));if(y>v){v=y;b=i}});if(b<0)break;const x=c[b];r.push(x);c.forEach((y,i)=>li[i]+=Math.max(0,lien(x,y,t)))}return r};
/* Rejoue tout un catalogue. MO : moments par marché ; decale : témoin, mêmes règles avec des moments décalés dans le temps ; seul : ne rend que les méthodes du moment */
export function joue(C,MO,{DEBUT,NMOIS,debuts,tirages=20,graine=77,decale=0,seul=false}){const al=alea(graine);
 for(const x of C){if(!x.fm){x.fm=new Float64Array(NMOIS+1);x.deb=NMOIS;for(const y of x.tr){x.fm[Math.min(NMOIS,y[2])]+=y[3];x.deb=Math.min(x.deb,y[2])}x.par=Array.from({length:NMOIS},()=>[]);for(const y of x.tr)if(y[1]>=0&&y[1]<NMOIS)x.par[y[1]].push(y)}
  /* Gain passé par moment, trades fermés avant chaque mois */
  x.mo=x.tr.map(y=>lire(MO[x.m],y[0],decale));x.tr.forEach((y,i)=>y[4]=x.mo[i]);const S=new Float64Array(NM+1),n=new Float64Array(NM+1),o=x.tr.slice().sort((a,b)=>a[2]-b[2]);x.sc=[];let i=0;for(let t=0;t<NMOIS;t++){while(i<o.length&&o[i][2]<t){const y=o[i++];S[NM]+=y[3];n[NM]++;if(y[4]>=0){S[y[4]]+=y[3];n[y[4]]++}}const m=n[NM]?S[NM]/n[NM]:0;x.sc.push([...Array(NM)].map((_,k)=>(S[k]+INERTIE*m)/(n[k]+INERTIE)).concat(m))}}
 const V=[];for(let t=DEBUT;t<NMOIS;t++)V[t]=C.filter(x=>x.gagne.has(t)&&x.no[t]>0).sort((a,b)=>b.no[t]-a.no[t]);
 const mesure=(nom,f,w)=>({nom,mo:Array.from({length:NMOIS-DEBUT},(_,i)=>{const t=DEBUT+i;let s=0,n=0;for(const x of f(t))for(const y of x.par[t]){const p=w?w(x,t,y[4]):1;s+=p*y[3];n+=p}return[s,n]})});
 const eq=[];for(let t=DEBUT;t<NMOIS;t++)eq[t]=choisis(V[t],t,.5);const E=t=>eq[t],R=[];
 if(!seul){const fixe=eq[DEBUT];R.push(mesure('Fixe depuis 2022',()=>fixe),mesure('Les mieux notées, revues chaque mois',t=>choisis(V[t],t)),mesure('Équipe actuelle, revue chaque mois',E),mesure('Les plus complémentaires, revues chaque mois',t=>complete(V[t],t)));
  const h=Array.from({length:tirages},()=>mesure('',t=>{const l=V[t].slice();for(let i=l.length-1;i>0;i--){const j=al()*(i+1)|0;[l[i],l[j]]=[l[j],l[i]]}return choisis(l,t)}));R.push({nom:'Au hasard parmi les gagnantes du passé',tirs:h.map(x=>x.mo),mo:h[0].mo.map((_,i)=>[0,1].map(c=>h.reduce((a,x)=>a+x.mo[i][c],0)/tirages))})}
 const ici=(x,t)=>{const k=lire(MO[x.m],debuts[t],decale);return x.no[t]+(k<0?0:x.sc[t][k]-x.sc[t][NM])};
 R.push(mesure('Moment : choisies pour le moment',t=>choisis(V[t].map(x=>[ici(x,t),x]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]).map(x=>x[1]),t,.5)),
  mesure('Moment : trade seulement si le moment lui réussit',E,(x,t,k)=>k<0||x.sc[t][k]>0?1:0),
  mesure('Moment : plus de poids quand il lui réussit',E,(x,t,k)=>k<0?1:Math.max(0,Math.min(2,x.sc[t][k]/Math.max(.01,x.sc[t][NM])))));
 return R}
/* Mesures d'une suite de mois (moyennes sur les catalogues) : gain par trade, gain par mois en R à 1 % de risque total, régularité, pire baisse, capital */
export function bilan(L){const med=l=>l.slice().sort((a,b)=>a-b)[l.length>>1],my=l=>l.reduce((a,b)=>a+b,0)/l.length,S=L.flat().reduce((a,x)=>a+x[0],0),n=L.flat().reduce((a,x)=>a+x[1],0),q=L.map(mo=>{let c=1000,h=1000,b=0;for(const x of mo){c*=Math.max(0,1+.01*x[0]/K);h=Math.max(h,c);b=Math.max(b,1-c/h)}return[c,b]});
 return{rt:ar(S/(n||1)),n:Math.round(n/L.length),rm:ar(S/K/L.length/L[0].length),reg:ar(my(L.map(mo=>regu(mo.map(x=>x[0]))))),fin:Math.round(med(q.map(x=>x[0]))),cr:ar(med(q.map(x=>x[1])),2)}}
export const regu=l=>{const n=l.length;let s=0,q=0;for(const x of l){s+=x;q+=x*x}const v=q/n-(s/n)**2;return v>0?s/n/Math.sqrt(v):0};
/* Écart entre deux méthodes, en retirant les mêmes blocs de 3 mois au hasard : [gain par trade, bas, haut, part de chance], puis pareil pour la régularité */
export function ecart(A,B,al=alea(5),N=1000){const n=A[0].length,q=(L,I)=>{let s=0,k=0,g=0;for(const mo of L){const l=I.map(i=>mo[i][0]);for(const i of I){s+=mo[i][0];k+=mo[i][1]}g+=regu(l)}return[s/(k||1),g/L.length]},T=[...Array(n).keys()],f=I=>{const a=q(A,I),b=q(B,I);return[a[0]-b[0],a[1]-b[1]]},v=f(T),R=[];
 for(let z=0;z<N;z++){const I=[];while(I.length<n){const i=al()*n|0;for(let j=0;j<3;j++)I.push((i+j)%n)}R.push(f(I.slice(0,n)))}
 return[0,1].map(c=>{const r=R.map(x=>x[c]).sort((a,b)=>a-b);return[ar(v[c]),ar(r[N*.05|0]),ar(r[N*.95|0]),ar(r.filter(x=>x<=0).length/N)]})}
