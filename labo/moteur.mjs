/* Moteur du labo : indicateurs, signaux, deux calculs indépendants des trades, test contre le hasard.
   Règle d'or : un signal lu à la clôture de la bougie i n'utilise que les bougies 0 à i, et l'entrée se fait à l'ouverture de i+1. */
import{brique,texte}from'./briques.mjs';
export const STRATS=['Cassure de l’ouverture','Cassure de canal','Fausse cassure','Retour au VWAP','Repli sur moyenne','Excès du RSI','Compression puis cassure','Réaction sur les niveaux','Mélange automatique','Bougie faible','Rendez-vous horaire','Idées de l’IA'];
/* Les façons de trader. i : bougies utilisées ; s : stops possibles, en ATR (en euros pour l'ultra-rapide, voir plus bas). */
export const STYLES=[{k:'swing',n:'Swing',i:['4h','1d'],s:[1,1.5,2,2.5,3]},{k:'jour',n:'Journée',i:['15m','1h'],s:[1,1.5,2,2.5,3]},{k:'scalp',n:'Scalping',i:['1m','5m'],s:[1.5,2,3,4,6]},{k:'vite',n:'Ultra-rapide',i:['5s','15s'],s:[1,2,3,5]}];
export const OBJECTIFS=[2,3,4,5,6,7,8,9,10];
/* L'ultra-rapide ne raisonne pas en R : chaque ordre vise une petite somme nette de frais, et accepte de perdre s euros au plus (hors dérapage).
   Capital de départ, perte au plus par jour et pour tous les ordres ouverts ensemble, en euros. */
export const VITE=3,EUROS=[.5,1,2,3,5],CAPITAL=1000,PLAFOND=30,vises=st=>st===VITE?EUROS:OBJECTIFS,TOUS=[...new Set([...OBJECTIFS,...EUROS])].sort((a,b)=>a-b);
/* Ultra-rapide, par marché : levier maximal d'un particulier en Europe (ESMA), écart le plus bas admis (celui d'AvaTrade quand on l'a), commission aller-retour (part du prix ; 6 $ par lot sur un compte à écart brut).
   L'écart de chaque bougie vient des prix acheteur et vendeur de HistData. Pour les cryptos il n'est pas connu : les frais de MARCHES, écart compris, le remplacent. */
export const COMPTE={nq:[20,.00007,0],es:[20,.00007,0],or:[20,.00008,0],ag:[10,0,.00006],cl:[10,0,.00008],bz:[10,0,.00008],eu:[30,0,.00006],gb:[30,0,.00006],jy:[30,0,.00006],bt:[2,0,0],et:[2,0,0],so:[2,0,0]};
/* Durée d'une bougie en ms, bougies au plus par trade : un trade de la journée est fermé en 24 h, un scalp en 8 h, un ultra-rapide en 1 h */
export const PAS={'5s':[5e3,720],'15s':[15e3,240],'1m':[6e4,120],'5m':[3e5,96],'15m':[9e5,96],'1h':[36e5,24],'4h':[144e5,180],'1d':[864e5,120]};
/* Idées de l'IA en cours d'essai : identifiant → {nom, pq, c} */
export const IDEES={};
/* clé, nom, (source : voir cours.py), frais aller-retour supposés (part du prix, écart compris) */
export const MARCHES=[['nq','Nasdaq','xyz:XYZ100',.0002],['es','S&P 500','xyz:SP500',.0002],['dj','Dow Jones','xyz:DJI',.0002],['jp','Japon','xyz:JP225',.0003],['or','Or','xyz:GOLD',.0002],['ag','Argent','xyz:SILVER',.0009],['cu','Cuivre','xyz:COPPER',.0006],['pt','Platine','xyz:PLATINUM',.0012],['pd','Pallad.','xyz:PALLADIUM',.002],['cl','WTI','xyz:CL',.0008],['bz','Brent','xyz:BRENTOIL',.0008],['ng','Gaz','xyz:NATGAS',.002],['ho','Fioul','xyz:HO',.002],['eu','Euro','xyz:EUR',.00015],['gb','Livre','xyz:GBP',.0002],['jy','Yen','xyz:JPY',.00015],['bt','Bitcoin','BTC',.0008],['et','Ether','ETH',.001],['so','Solana','SOL',.0015]];
export const PORTAGE=.0001; // coût supposé par jour de détention, part du prix
export const MINI=40,PART=.7,LOURD=.34; // trades au moins sur la période de contrôle ; part d'entraînement ; frais au plus, en part du stop
const J=864e5,H=36e5;
/* Heure de New York, heure d'été américaine comprise (2e dimanche de mars au 1er dimanche de novembre) */
const bornes={};const ete=t=>{const y=new Date(t).getUTCFullYear(),b=bornes[y]??=(()=>{const d=(m,n)=>{const p=new Date(Date.UTC(y,m,1)).getUTCDay();return Date.UTC(y,m,1+(7-p)%7+7*(n-1))};return[d(2,2)+7*H,d(10,1)+6*H]})();return t>=b[0]&&t<b[1]};
export const ny=t=>{const x=t-(ete(t)?4:5)*H,j=Math.floor(x/J);return{j,h:(x-j*J)/H}};
const utcNY=(s,h)=>{const m=Date.parse(s+'T00:00:00Z')+h*H;return m+(ete(m+5*H)?4:5)*H};
/* Annonces : 2018 à 2025 d'après le calendrier de MetaTrader, puis calendriers officiels du BLS et de la Fed. Dates de la Fed 2027 provisoires. */
const DATES=[['Emploi américain',8.5,'2018-01-05 2018-02-02 2018-03-09 2018-04-06 2018-05-04 2018-06-01 2018-07-06 2018-08-03 2018-09-07 2018-10-05 2018-11-02 2018-12-07 2019-01-04 2019-02-01 2019-03-08 2019-04-05 2019-05-03 2019-06-07 2019-07-05 2019-08-02 2019-09-06 2019-10-04 2019-11-01 2019-12-06 2020-01-10 2020-02-07 2020-03-06 2020-04-03 2020-05-08 2020-06-05 2020-07-02 2020-08-07 2020-09-04 2020-10-02 2020-11-06 2020-12-04 2021-01-08 2021-02-05 2021-03-05 2021-04-02 2021-05-07 2021-06-04 2021-07-02 2021-08-06 2021-09-03 2021-10-08 2021-11-05 2021-12-03 2022-01-07 2022-02-04 2022-03-04 2022-04-01 2022-05-06 2022-06-03 2022-07-08 2022-08-05 2022-09-02 2022-10-07 2022-11-04 2022-12-02 2023-01-06 2023-02-03 2023-03-10 2023-04-07 2023-05-05 2023-06-02 2023-07-07 2023-08-04 2023-09-01 2023-10-06 2023-11-03 2023-12-08 2024-01-05 2024-02-02 2024-03-08 2024-04-05 2024-05-03 2024-06-07 2024-07-05 2024-08-02 2024-09-06 2024-10-04 2024-11-01 2024-12-06 2025-01-10 2025-02-07 2025-03-07 2025-04-04 2025-05-02 2025-06-06 2025-07-03 2025-08-01 2025-09-05 2025-11-20 2025-12-16 2026-01-09 2026-02-11 2026-03-06 2026-04-03 2026-05-08 2026-06-05 2026-07-02 2026-08-07 2026-09-04 2026-10-02 2026-11-06 2026-12-04 2027-01-08 2027-02-05 2027-03-05 2027-04-02 2027-05-07 2027-06-04 2027-07-02 2027-08-06 2027-09-03 2027-10-08 2027-11-05 2027-12-03'],['Inflation américaine',8.5,'2018-01-12 2018-02-14 2018-03-13 2018-04-11 2018-05-10 2018-06-12 2018-07-12 2018-08-10 2018-09-13 2018-10-11 2018-11-14 2018-12-12 2019-01-11 2019-02-13 2019-03-12 2019-04-10 2019-05-10 2019-06-12 2019-07-11 2019-08-13 2019-09-12 2019-10-10 2019-11-13 2019-12-11 2020-01-14 2020-02-13 2020-03-11 2020-04-10 2020-05-12 2020-06-10 2020-07-14 2020-08-12 2020-09-11 2020-10-13 2020-11-12 2020-12-10 2021-01-13 2021-02-10 2021-03-10 2021-04-13 2021-05-12 2021-06-10 2021-07-13 2021-08-11 2021-09-14 2021-10-13 2021-11-10 2021-12-10 2022-01-12 2022-02-10 2022-03-10 2022-04-12 2022-05-11 2022-06-10 2022-07-13 2022-08-10 2022-09-13 2022-10-13 2022-11-10 2022-12-13 2023-01-12 2023-02-14 2023-03-14 2023-04-12 2023-05-10 2023-06-13 2023-07-12 2023-08-10 2023-09-13 2023-10-12 2023-11-14 2023-12-12 2024-01-11 2024-02-13 2024-03-12 2024-04-10 2024-05-15 2024-06-12 2024-07-11 2024-08-14 2024-09-11 2024-10-10 2024-11-13 2024-12-11 2025-01-15 2025-02-12 2025-03-12 2025-04-10 2025-05-13 2025-06-11 2025-07-15 2025-08-12 2025-09-11 2025-10-24 2026-01-13 2026-02-13 2026-03-11 2026-04-10 2026-05-12 2026-06-10 2026-07-14 2026-08-12 2026-09-11 2026-10-14 2026-11-10 2026-12-10 2027-01-13 2027-02-11 2027-03-10 2027-04-13 2027-05-12 2027-06-10 2027-07-14 2027-08-11 2027-09-14 2027-10-14 2027-11-10 2027-12-10'],['Décision de la Fed',14,'2018-03-21 2018-06-13 2018-09-26 2018-12-19 2019-01-30 2019-03-20 2019-05-01 2019-06-19 2019-07-31 2019-09-18 2019-10-30 2019-12-11 2020-01-29 2020-04-29 2020-06-10 2020-07-29 2020-09-16 2020-11-05 2020-12-16 2021-01-27 2021-03-17 2021-04-28 2021-06-16 2021-07-28 2021-09-22 2021-11-03 2021-12-15 2022-01-26 2022-03-16 2022-05-04 2022-06-15 2022-07-27 2022-09-21 2022-11-02 2022-12-14 2023-02-01 2023-03-22 2023-05-03 2023-06-14 2023-07-26 2023-09-20 2023-11-01 2023-12-13 2024-01-31 2024-03-20 2024-05-01 2024-06-12 2024-07-31 2024-09-18 2024-11-07 2024-12-18 2025-01-29 2025-03-19 2025-05-07 2025-06-18 2025-07-30 2025-09-17 2025-10-29 2025-12-10 2026-01-28 2026-03-18 2026-04-29 2026-06-17 2026-07-29 2026-09-16 2026-10-28 2026-12-09 2027-01-27 2027-03-17 2027-04-28 2027-06-09 2027-07-28 2027-09-15 2027-10-27 2027-11-17']];
export const ANNONCES=DATES.flatMap(([n,h,l],c)=>l.split(' ').map(d=>({t:utcNY(d,h),n,c}))).sort((a,b)=>a.t-b.t);

/* ----- Données et indicateurs ----- */
export function serie(b,pas,frais,maxi=240){const n=b.col?b.col[0].length:b.length,c=k=>b.col?b.col[k]:Float64Array.from(b,x=>x[k]),D={n,pas,frais,maxi,t:c(0),o:c(1),h:c(2),l:c(3),c:c(4),v:c(5),m:new Map()};
 D.jour=new Int32Array(n);D.heure=new Float32Array(n);for(let i=0;i<n;i++){const x=ny(D.t[i]);D.jour[i]=x.j;D.heure[i]=x.h}
 D.coupe=Math.floor(n*PART);
 /* Trou de plus de 12 jours dans les cours : aucun trade ne doit le traverser, et les indicateurs doivent se remplir après */
 D.trou=new Uint8Array(n);for(let i=1;i<n;i++)if(D.t[i]-D.t[i-1]>12*J)D.trou.fill(1,Math.max(0,i-maxi-2),Math.min(n,i+120));return D}
/* La même série, arrêtée à la bougie n : ce qu'on aurait vu à ce moment-là */
export const cache=(D,n,a=0)=>{const r={...D,n:n-a,m:new Map()};for(const k of['t','o','h','l','c','v','jour','heure','trou',...(D.e?['e']:[])])r[k]=D[k].subarray(a,n);return r};
/* Passe une série en euros : k, clé du marché ; e, écart de chaque bougie (part du prix), s'il est connu */
export function enEuros(D,k,e){const[levier,bas,com]=COMPTE[k];D.eu={levier,com};D.e=new Float64Array(D.n);let v=D.frais;for(let i=0;i<D.n;i++){if(e&&e[i]>0)v=Math.max(bas,e[i]);D.e[i]=v}return D}
/* Taille d'un ordre en euros, et nombre d'ordres ouverts au plus : la marge et la perte totale possible ne sont jamais dépassées */
export const taille=(D,g)=>CAPITAL*D.eu.levier*g.t,ordres=g=>Math.max(1,Math.min(Math.round(1/g.t),Math.floor(PLAFOND/g.s)));
export function groupe(b,pas){const r=[];let g=-1;for(const x of b){const k=Math.floor(x[0]/pas);if(k!==g){g=k;r.push([k*pas,...x.slice(1)])}else{const w=r[r.length-1];w[2]=Math.max(w[2],x[2]);w[3]=Math.min(w[3],x[3]);w[4]=x[4];w[5]+=x[5]}}return r}
const memo=(D,k,f)=>{let x=D.m.get(k);if(!x)D.m.set(k,x=f());return x};
const V=n=>new Float64Array(n).fill(NaN);
export const atr=D=>memo(D,'atr',()=>{const r=V(D.n);let a=0;for(let i=0;i<D.n;i++){const v=i?Math.max(D.h[i],D.c[i-1])-Math.min(D.l[i],D.c[i-1]):D.h[i]-D.l[i];if(i<14){a+=v/14;if(i===13)r[i]=a}else r[i]=a+=(v-a)/14}return r});
const ema=(D,n)=>memo(D,'e'+n,()=>{const r=V(D.n);let e=D.c[0];for(let i=1;i<D.n;i++){e+=(D.c[i]-e)*2/(n+1);if(i>=n)r[i]=e}return r});
const rsi=(D,n)=>memo(D,'r'+n,()=>{const r=V(D.n);let g=0,p=0;for(let i=1;i<D.n;i++){const d=D.c[i]-D.c[i-1];g+=(Math.max(d,0)-g)/n;p+=(Math.max(-d,0)-p)/n;if(i>=3*n)r[i]=100-100/(1+g/(p||1e-12))}return r});
/* Extrême des n bougies AVANT i */
const ext=(D,n,s)=>memo(D,(s>0?'H':'B')+n,()=>{const r=V(D.n),a=s>0?D.h:D.l;for(let i=n;i<D.n;i++){let m=a[i-n];for(let j=i-n+1;j<i;j++)if(s*(a[j]-m)>0)m=a[j];r[i]=m}return r});
const ecart=(D,n)=>memo(D,'s'+n,()=>{const r=V(D.n);for(let i=n-1;i<D.n;i++){let s=0,q=0;for(let j=i-n+1;j<=i;j++){s+=D.c[j];q+=D.c[j]*D.c[j]}s/=n;r[i]=Math.sqrt(Math.max(0,q/n-s*s))/s}return r});
const vwap=D=>memo(D,'vw',()=>{const p=V(D.n),e=V(D.n);let j=-1,a=0,b=0,q=0,k=0;for(let i=0;i<D.n;i++){if(D.jour[i]!==j){j=D.jour[i];a=b=q=k=0}const m=(D.h[i]+D.l[i]+D.c[i])/3,v=D.v[i];a+=m*v;b+=v;q+=m*m*v;k++;if(b>0&&k>4){p[i]=a/b;e[i]=Math.sqrt(Math.max(0,q/b-p[i]*p[i]))}}return{p,e}});
/* Plus haut et plus bas de la veille (k=1) ou des k derniers jours finis */
const veille=(D,k)=>memo(D,'v'+k,()=>{const h=V(D.n),l=V(D.n),F=[];let H0=-1/0,L0=1/0;for(let i=0;i<D.n;i++){if(i&&D.jour[i]!==D.jour[i-1]){F.push([H0,L0]);H0=-1/0;L0=1/0}if(F.length>=k){const x=F.slice(-k);h[i]=Math.max(...x.map(y=>y[0]));l[i]=Math.min(...x.map(y=>y[1]))}H0=Math.max(H0,D.h[i]);L0=Math.min(L0,D.l[i])}return{h,l}});
const moyV=D=>memo(D,'mv',()=>{const r=V(D.n);let q=0;for(let i=0;i<D.n;i++){if(i>=20)r[i]=q/20;q+=D.v[i];if(i>=20)q-=D.v[i-20]}return r});
/* Volatilité du moment, comparée à celle des 100 dernières bougies */
const volat=D=>memo(D,'vo',()=>{const A=atr(D),r=V(D.n);let q=0;const x=i=>A[i]/D.c[i]||0;for(let i=0;i<D.n;i++){q+=x(i);if(i>=100){q-=x(i-100);r[i]=x(i)/(q/100)}}return r});
const ouvert=D=>memo(D,'ou',()=>{const r=V(D.n);for(let i=0;i<D.n;i++)r[i]=i&&D.jour[i]===D.jour[i-1]?r[i-1]:D.o[i];return r});
/* Volume des 5 dernières minutes, comparé à la moyenne des 24 h d'avant : 0 calme, 1 normal, 2 beaucoup de volume. Aux heures creuses, l'écart est large et le prix bouge peu. */
export const REGIMES=[.7,1.5];
export const volume=D=>memo(D,'rv',()=>{const r=new Uint8Array(D.n).fill(1),w=Math.max(1,Math.round(3e5/D.pas)),L=Math.round(J/D.pas);let a=0,b=0;for(let i=0;i<D.n;i++){a+=D.v[i];if(i>=w){a-=D.v[i-w];b+=D.v[i-w]}if(i>=w+L)b-=D.v[i-w-L];const k=Math.min(L,i-w+1);if(k>=12*w){const x=a/w/(b/k||1);r[i]=x<=REGIMES[0]?0:x>=REGIMES[1]?2:1}}return r});
const OUTILS={atr,ema,rsi,ext,vwap,veille,moy:moyV,volat,ouvert};

/* ----- Réglages possibles de chaque stratégie. n et k changent de sens selon la famille, voir dis(). ----- */
export const GENES=[
 {n:[1,2,3],k:[2,3,8,9,10]},{n:[20,30,40,55,80,120],k:[0,.25,.5]},{n:[10,20,30,50,80],k:[0,.2,.5]},{n:[1],k:[1.5,2,2.5,3]},{n:[10,20,30,50],k:[2,3,4]},{n:[2,3,7,14],k:[5,10,15,20,25,30]},{n:[14,20,30,50],k:[.1,.2,.3]},{n:[1,2,3,5],k:[0,.2,.5]},{n:[0,1,2,3,4,5,6,7,8,9,10,11],k:[1,2,3],c2:[0,1,2,3,4,5,6,7,8,9,10,11]},{n:[0,20,50,100],k:[.1,.15,.2,.25,.3]},{n:[...Array(24).keys()],k:[0,1,2,3,4]},{n:[],k:[-1,0,1]}];
const NON=[[0,3,10],[],[],[]]; // stratégies horaires : sans objet en swing
/* Réglages possibles d'une stratégie dans un style ; null si elle n'a pas de sens dans ce style */
export function genes(s,st){if(NON[st].includes(s))return null;const g={i:STYLES[st].i,...GENES[s],...COMMUNS,s:STYLES[st].s,...(st===VITE?RAPIDE:{})};if(st>1)g.c=COMMUNS.c.slice(0,12);if(s===0&&st>1)g.n=[.25,.5,1];if(s===11)g.n=Object.keys(IDEES);return g.n.length?g:null}
/* Réglages propres à l'ultra-rapide. t : part de la marge par ordre ; u : durée au plus, en minutes ; v : volume demandé (0 peu importe, 1 beaucoup, 2 peu) */
export const RAPIDE={t:[.1,.2,.5,1],u:[2,10,30,60],v:[0,1,2]};
export const COMMUNS={d:[0,1,-1],f:[0,1,-1],h:[0,1,2],c:[0,1,2,3,4,5,6,7,8,9,10,11,12,13]};
/* Confirmation demandée en plus du signal : pour chaque bougie, les sens permis (1 achat, 2 vente) */
const CONF=['','Volume plus fort que d’habitude','Volume plus calme que d’habitude','Marché agité','Marché calme','Élan des 20 dernières bougies dans le même sens','Élan des 20 dernières bougies en sens contraire','Prix du bon côté du milieu de la veille','RSI 14 pas déjà tendu','Moyenne 20 qui penche dans le même sens','Mardi, mercredi ou jeudi','Prix à moins de 2 ATR de la moyenne 50','GEX de la veille pas trop haut (hors du cinquième le plus haut sur un an)','GEX de la veille très haut (cinquième le plus haut sur un an)'];
/* GEX du S&P 500 : j, jours (numéros croissants) ; r, place du jour parmi les 252 derniers, de 0 à 1. Rempli par atelier.mjs. Il paraît après la clôture : une bougie n'utilise que les jours d'avant le sien. */
export const GEX={j:[],r:[]};
/* Ces deux confirmations n'ont de sens que pour les indices américains, en swing et dans la journée */
export const permis=(g,m,st)=>!(g.c>11)||st<2&&GEX.j.length>0&&['nq','es','dj'].includes(MARCHES[m][0]);
const gexVu=(D,haut)=>{const r=new Uint8Array(D.n),{j,r:v}=GEX;let k=-1;for(let i=0;i<D.n;i++){while(k+1<j.length&&j[k+1]<D.jour[i])k++;if(k>=0&&D.jour[i]-j[k]<=6&&v[k]>.8===haut)r[i]=3}return r};
const confirme=(D,c)=>memo(D,'c'+c,()=>{if(c>11)return gexVu(D,c===13);const r=new Uint8Array(D.n),A=atr(D),les=(a,b)=>(a?1:0)|(b?2:0),moy=(x,n)=>{const y=V(D.n);let q=0;for(let i=0;i<D.n;i++){q+=x[i]||0;if(i>=n)q-=x[i-n]||0;if(i>=n)y[i]=q/n}return y},rel=c===3||c===4?Float64Array.from(A,(x,i)=>x/D.c[i]||0):null,
  mv=c<3?moy(D.v,20):null,ma=rel?moy(rel,100):null,e=c===9?ema(D,20):c===11?ema(D,50):null,v=c===7?veille(D,1):null,q=c===8?rsi(D,14):null;
 for(let i=101;i<D.n;i++)r[i]=c===1?(D.v[i]===1||D.v[i]>1.2*mv[i]?3:0):c===2?(D.v[i]<=mv[i]?3:0):c===3?(rel[i]>ma[i]?3:0):c===4?(rel[i]<=ma[i]?3:0):c===5?les(D.c[i]>D.c[i-20],D.c[i]<D.c[i-20]):c===6?les(D.c[i]<D.c[i-20],D.c[i]>D.c[i-20]):c===7?les(D.c[i]>(v.h[i]+v.l[i])/2,D.c[i]<(v.h[i]+v.l[i])/2):c===8?les(q[i]<60,q[i]>40):c===9?les(e[i]>e[i-3],e[i]<e[i-3]):c===10?([2,3,4].includes((D.jour[i]+4)%7)?3:0):Math.abs(D.c[i]-e[i])<2*A[i]?3:0;return r});
const nb=(x,d=0)=>x.toFixed(d).replace('.',',');
const PAIRES=[['clôture au-dessus de la moyenne 50','RSI 14 repassé au-dessus de 50'],['trois bougies dans le même sens','volume plus fort que d’habitude'],['bougie intérieure cassée','moyenne 20 du même côté'],['mèche de rejet','plus bas ou plus haut de 20 bougies touché'],['grande bougie','clôture à l’extrême'],['moyennes 10 et 30 qui se croisent','volume plus fort que d’habitude'],['bougie englobante','niveau de la veille touché'],['RSI 2 extrême','moyenne 100 du même côté'],['écart de clôture sur 10 bougies','moyenne 100 du même côté'],['deux clôtures opposées puis reprise','moyenne 50 du même côté'],['range étroit de 7 bougies cassé','volume plus fort que d’habitude'],['clôture au-delà de la veille','RSI 14 du même côté']];
const force=([k,d,f],q)=>[k,d,Math.max(0,Math.min(2,f+q))];
export function dis(s,g,m){const t=[
 ()=>`Cassure ${g.n<1?`des ${g.n*60} premières minutes`:g.n===1?'de la première heure':`des ${g.n} premières heures`} après ${g.k} h à New York`,()=>`Clôture au-delà des ${g.n} dernières bougies${g.k?`, avec ${nb(g.k,2)} ATR de marge`:''}`,()=>`Dépassement des ${g.n} dernières bougies puis retour dedans${g.k?`, mèche d’au moins ${nb(g.k,1)} ATR`:''}`,()=>`Prix à ${nb(g.k,1)} écarts du VWAP du jour, puis retour`,()=>`Repli jusqu’à la moyenne ${g.n}, dans le sens de la moyenne ${g.n*g.k}`,()=>`RSI ${g.n} sorti de la zone ${g.k} / ${100-g.k}`,()=>`Volatilité dans ses ${g.k*100|0} % les plus calmes, puis cassure de ${g.n} bougies`,()=>`Rejet du plus haut ou du plus bas ${g.n===1?'du dernier jour fini':'des '+g.n+' derniers jours'}${g.k?`, mèche d’au moins ${nb(g.k,1)} ATR`:''}`,()=>`${PAIRES[g.n][0][0].toUpperCase()+PAIRES[g.n][0].slice(1)}, ${PAIRES[g.n][1]}`,()=>`Clôture dans les ${g.k*100|0} % les plus bas de la bougie${g.n?`, prix au-dessus de la moyenne ${g.n}`:''} (inverse à la vente)`,()=>`Entrée à ${g.n} h, heure de New York, ${['du lundi au vendredi','du mardi au vendredi','les jours Gotobi (5, 10, 15, 20, 25, 30)','autour du changement de mois','dans le sens des 24 dernières heures'][g.k]}`,()=>`« ${IDEES[g.n].nom} », idée de l’IA`][s]();
 return[t,...(s===11?IDEES[g.n].c.map(c=>texte(force(c,g.k))):[]),`Bougies de ${{'5s':'5 secondes','15s':'15 secondes','1m':'1 minute','5m':'5 minutes','15m':'15 minutes','1h':'1 heure','4h':'4 heures','1d':'1 jour'}[g.i]}${g.t?'':`, stop à ${nb(g.s,1)} ATR`}`,...(g.t?[`Ordre de ${COMPTE[MARCHES[m]?.[0]]?Math.round(CAPITAL*COMPTE[MARCHES[m][0]][0]*g.t).toLocaleString('fr-FR')+' €, soit ':''}${nb(g.t*100)} % de la marge, ${ordres(g)>1?`${ordres(g)} ordres ouverts au plus`:'un seul ordre ouvert à la fois'}`,`Perte de ${g.s} € au plus par ordre, hors dérapage`,`Fermé au bout de ${g.u} minutes au plus`,...(g.v?[g.v>1?'Seulement quand il y a peu de volume':'Seulement quand il y a beaucoup de volume']:[])]:[]),['Achats et ventes','Achats seulement','Ventes seulement'][g.d<0?2:g.d],...(g.f?[g.f>0?'Dans le sens de la moyenne 200':'Contre la moyenne 200']:[]),...(g.h?[g.h===1?'Seulement de 8 h à 16 h, New York':'Seulement de 2 h à 11 h, New York']:[]),...[g.c,g.c2].filter(Boolean).map(c=>CONF[c])]}

/* Signal brut : +1 achat, −1 vente, 0 rien */
const BRUT=[
 (D,g)=>{const r=new Int8Array(D.n);let j=-1,h=0,l=0,k=0,fait=1;for(let i=0;i<D.n;i++){const x=D.heure[i];if(D.jour[i]!==j){j=D.jour[i];h=-1/0;l=1/0;k=0;fait=0}if(x>=g.k&&x<g.k+g.n){h=Math.max(h,D.h[i]);l=Math.min(l,D.l[i]);k++}else if(k>=g.n*H/D.pas*.8&&k>0&&!fait&&x<g.k+g.n+7){if(D.c[i]>h)r[i]=fait=1;else if(D.c[i]<l){r[i]=-1;fait=1}}}return r},
 (D,g)=>{const A=atr(D),h=ext(D,g.n,1),l=ext(D,g.n,-1);return pour(D,i=>D.c[i]>h[i]+g.k*A[i]&&!(D.c[i-1]>h[i-1])?1:D.c[i]<l[i]-g.k*A[i]&&!(D.c[i-1]<l[i-1])?-1:0)},
 (D,g)=>{const A=atr(D),h=ext(D,g.n,1),l=ext(D,g.n,-1);return pour(D,i=>D.h[i]>h[i]&&D.c[i]<h[i]&&D.h[i]-Math.max(D.o[i],D.c[i])>=g.k*A[i]?-1:D.l[i]<l[i]&&D.c[i]>l[i]&&Math.min(D.o[i],D.c[i])-D.l[i]>=g.k*A[i]?1:0)},
 (D,g)=>{const{p,e}=vwap(D),z=i=>(D.c[i]-p[i])/(e[i]||NaN);return pour(D,i=>D.jour[i]!==D.jour[i-1]?0:z(i-1)>g.k&&z(i)<z(i-1)&&D.c[i]<D.o[i]?-1:z(i-1)<-g.k&&z(i)>z(i-1)&&D.c[i]>D.o[i]?1:0)},
 (D,g)=>{const a=ema(D,g.n),b=ema(D,g.n*g.k);return pour(D,i=>a[i]>b[i]&&D.l[i]<=a[i]&&D.c[i]>a[i]&&D.c[i]>D.o[i]&&D.c[i-1]>b[i-1]?1:a[i]<b[i]&&D.h[i]>=a[i]&&D.c[i]<a[i]&&D.c[i]<D.o[i]&&D.c[i-1]<b[i-1]?-1:0)},
 (D,g)=>{const r=rsi(D,g.n);return pour(D,i=>r[i-1]<g.k&&r[i]>=g.k?1:r[i-1]>100-g.k&&r[i]<=100-g.k?-1:0)},
 (D,g)=>{const e=ecart(D,20),h=ext(D,g.n,1),l=ext(D,g.n,-1),q=memo(D,'q',()=>{const r=V(D.n);for(let i=120;i<D.n;i++){let k=0;for(let j=i-100;j<i;j++)if(e[j]<e[i])k++;r[i]=k/100}return r});return pour(D,i=>{const m=Math.min(q[i-1],q[i-2],q[i-3]);return m<=g.k?D.c[i]>h[i]?1:D.c[i]<l[i]?-1:0:0})},
 (D,g)=>{const A=atr(D),{h,l}=veille(D,g.n);return pour(D,i=>D.h[i]>=h[i]&&D.c[i]<h[i]&&D.c[i-1]<h[i]&&D.h[i]-Math.max(D.o[i],D.c[i])>=g.k*A[i]?-1:D.l[i]<=l[i]&&D.c[i]>l[i]&&D.c[i-1]>l[i]&&Math.min(D.o[i],D.c[i])-D.l[i]>=g.k*A[i]?1:0)},
 (D,g)=>{const A=atr(D),q=g.k,vm=memo(D,'vm',()=>{const r=V(D.n);for(let i=20;i<D.n;i++){let s=0;for(let j=i-20;j<i;j++)s+=D.v[j];r[i]=s/20}return r}),{h,l}=veille(D,1),r14=rsi(D,14),r2=rsi(D,2),e=n=>ema(D,n),gros=i=>D.v[i]===1&&vm[i]===1||D.v[i]>vm[i]*(.8+.3*q),S=x=>x>0?1:-1;
  const c=[i=>{const m=e(50),s=S(D.c[i]-m[i]);return s*(r14[i]-50)>0&&s*(r14[i-1]-50)<=0?s:0},
   i=>{const s=S(D.c[i]-D.o[i]);for(let j=1;j<3;j++)if(s*(D.c[i-j]-D.o[i-j])<=0)return 0;return gros(i)?s:0},
   i=>D.h[i-1]<D.h[i-2]&&D.l[i-1]>D.l[i-2]?D.c[i]>D.h[i-2]&&D.c[i]>e(20)[i]?1:D.c[i]<D.l[i-2]&&D.c[i]<e(20)[i]?-1:0:0,
   i=>{const a=.3+.3*q,b=Math.min(D.o[i],D.c[i])-D.l[i],t=D.h[i]-Math.max(D.o[i],D.c[i]);return b>a*A[i]&&t<b/2&&D.l[i]<=ext(D,20,-1)[i]?1:t>a*A[i]&&b<t/2&&D.h[i]>=ext(D,20,1)[i]?-1:0},
   i=>{const x=D.h[i]-D.l[i];if(x<(1+.5*q)*A[i])return 0;const p=(D.c[i]-D.l[i])/x;return p>.8?1:p<.2?-1:0},
   i=>{const a=e(10),b=e(30),s=S(a[i]-b[i]);return s*(a[i-1]-b[i-1])<=0&&gros(i)?s:0},
   i=>D.c[i]>D.o[i]&&D.c[i-1]<D.o[i-1]&&D.c[i]>D.h[i-1]&&D.l[i]<=l[i]+.3*q*A[i]?1:D.c[i]<D.o[i]&&D.c[i-1]>D.o[i-1]&&D.c[i]<D.l[i-1]&&D.h[i]>=h[i]-.3*q*A[i]?-1:0,
   i=>{const m=e(100);return r2[i]<5*q&&D.c[i]>m[i]?1:r2[i]>100-5*q&&D.c[i]<m[i]?-1:0},
   i=>{const m=e(100),x=(D.c[i]-D.c[i-10])/A[i];return i<11?0:x>1.5*q&&D.c[i]>m[i]?1:x<-1.5*q&&D.c[i]<m[i]?-1:0},
   i=>{const m=e(50),s=S(D.c[i]-m[i]);for(let j=1;j<=q;j++)if(s*(D.c[i-j]-D.o[i-j])>=0)return 0;return s*(D.c[i]-D.o[i])>0?s:0},
   i=>{if(i<8)return 0;let m=1/0;for(let j=2;j<8;j++)m=Math.min(m,D.h[i-j]-D.l[i-j]);return D.h[i-1]-D.l[i-1]<=m&&gros(i)?D.c[i]>D.h[i-1]?1:D.c[i]<D.l[i-1]?-1:0:0},
   i=>D.c[i]>h[i]&&D.c[i-1]<=h[i]&&r14[i]>45+5*q?1:D.c[i]<l[i]&&D.c[i-1]>=l[i]&&r14[i]<55-5*q?-1:0][g.n];return pour(D,c)},
 /* Bougie faible (IBS) : clôture près du bas, achat ; près du haut, vente */
 (D,g)=>{const m=g.n?ema(D,g.n):null;return pour(D,i=>{const x=D.h[i]-D.l[i];if(!(x>0))return 0;const p=(D.c[i]-D.l[i])/x;return p<=g.k&&(!m||D.c[i]>m[i])?1:p>=1-g.k&&(!m||D.c[i]<m[i])?-1:0})},
 /* Rendez-vous horaire : le signal est lu à la bougie qui se termine à l'heure dite. Le sens vient du réglage achats/ventes, ou des 24 h passées. */
 (D,g)=>{const r=new Int8Array(D.n),sens=g.d||1,V24=Math.round(J/D.pas);for(let i=V24;i<D.n;i++){let z=D.heure[i]+D.pas/H-g.n;if(z>12)z-=24;if(Math.abs(z)>D.pas/H/3)continue;const j=D.jour[i]+(g.n===0?1:0),w=(j+4)%7,q=new Date((D.jour[i]+(g.n>=14?1:0))*J),d=q.getUTCDate(),fin=new Date(Date.UTC(q.getUTCFullYear(),q.getUTCMonth()+1,0)).getUTCDate();if(w<1&&g.n<17||w>5)continue;
   if(g.k===1&&(w<2||w>5))continue;if(g.k===2&&d%5)continue;if(g.k===3&&!(d>=fin-2||d<=3))continue;r[i]=g.k===4?Math.sign(D.c[i]-D.c[i-V24]):sens}return r},
 /* Idée de l'IA : toutes les briques d'accord sur un sens, et elles ne l'étaient pas à la bougie d'avant */
 (D,g)=>{const P=IDEES[g.n].c.map(c=>{const f=force(c,g.k);return memo(D,'P'+f,()=>brique(D,OUTILS,f))}),r=new Int8Array(D.n);let a=0;for(let i=0;i<D.n;i++){let b=3;for(const p of P)b&=p[i];if(b!==a&&(b===1||b===2))r[i]=b===1?1:-1;a=b}return r}];
const pour=(D,f)=>{const r=new Int8Array(D.n);for(let i=21;i<D.n;i++)r[i]=f(i)||0;return r};
/* Les frais ne doivent pas manger le stop : un tiers au plus, la moitié en ultra-rapide */
const abordable=(D,g,i,A)=>D.eu?taille(D,g)*(D.e[i]+D.eu.com)<=g.s/2:D.frais*D.c[i]<=LOURD*g.s*A[i];
const regime=(D,g,i)=>!g.v||volume(D)[i]===(g.v===1?2:0);
export function signaux(D,s,g){const b=memo(D,`S${s}|${g.n}|${g.k}${s===10?'|'+g.d:''}`,()=>BRUT[s](D,g)),m=g.f?ema(D,200):null,c1=g.c?confirme(D,g.c):null,c2=g.c2?confirme(D,g.c2):null,A=atr(D),r=new Int8Array(D.n);
 for(let i=0;i<D.n;i++){const x=b[i];if(!x||D.trou[i]||!(A[i]>0)||!(D.v[i]>0)||g.d&&x!==g.d||!abordable(D,g,i,A)||!regime(D,g,i))continue;if(m&&!(x*g.f*(D.c[i]-m[i])>0))continue;if(g.h){const h=D.heure[i];if(g.h===1?h<8||h>=16:h<2||h>=11)continue}const z=x>0?1:2;if(c1&&!(c1[i]&z)||c2&&!(c2[i]&z))continue;r[i]=x}return r}

/* ----- Premier calcul : une bougie après l'autre. En cas de doute dans une bougie, le stop passe avant l'objectif. ----- */
export function calculA(D,S,g,G,de=0,a=D.n){if(D.eu)return eurosA(D,S,g,G,de,a);const A=atr(D),r=[];let i=Math.max(de,0);
 while(i<a-1){if(!S[i]){i++;continue}const d=S[i],e=D.o[i+1],q=g.s*A[i],st=e-d*q,ob=e+d*q*G;let j=i+1,R=null;
  for(;j<a;j++){if(j>i+1&&d*(D.o[j]-st)<=0){R=d*(D.o[j]-e)/q;break}if(d>0?D.l[j]<=st:D.h[j]>=st){R=-1;break}if(d>0?D.h[j]>=ob:D.l[j]<=ob){R=G;break}if(j-i>=D.maxi){R=d*(D.c[j]-e)/q;break}}
  if(R===null){r.ouvert={d,e,st,ob,t:D.t[i+1],q};break}
  r.push({i,j,d,t:D.t[i+1],b:R===G?1:0,R:R-(D.frais+PORTAGE*(j-i)*D.pas/J)*e/q});i=j}
 return r}
/* ----- Second calcul, écrit autrement : on cherche séparément la date du stop et celle de l'objectif, puis on compare. ----- */
export function calculB(D,S,g,G,de=0,a=D.n){if(D.eu)return eurosB(D,S,g,G,de,a);const A=atr(D),liste=[];for(let i=de;i<a-1;i++)if(S[i])liste.push(i);let libre=0,n=0,somme=0;
 for(const i of liste){if(i<libre)continue;const e=D.o[i+1],q=A[i]*g.s,fin=Math.min(a-1,i+D.maxi),x=S[i]>0,st=x?e-q:e+q,ob=x?e+q*G:e-q*G;let ts=1/0,to=1/0,Rs=-1;
  for(let j=i+1;j<=fin;j++)if(x?D.l[j]<=st:D.h[j]>=st){ts=j;if(j>i+1&&(x?D.o[j]<=st:D.o[j]>=st))Rs=(x?D.o[j]-e:e-D.o[j])/q;break}
  for(let j=i+1;j<=Math.min(fin,ts);j++)if(x?D.h[j]>=ob:D.l[j]<=ob){to=j;break}
  let j,R;if(ts<=to&&ts<1/0){j=ts;R=Rs}else if(to<1/0){j=to;R=G}else if(i+D.maxi<=a-1){j=i+D.maxi;R=(x?D.c[j]-e:e-D.c[j])/q}else break;
  n++;somme+=R-e/q*D.frais-e/q*PORTAGE*(j-i)*(D.pas/J);libre=j}
 return{n,somme}}
/* ----- Ultra-rapide, en euros. G : gain visé, net de frais. Les prix sont au milieu : on achète un demi-écart plus haut, on revend un demi-écart plus bas.
   R est le résultat net divisé par le gain visé. Dans une bougie, la perte passe avant le gain ; un stop dérape d'un demi-écart de plus, et davantage si le prix a sauté.
   g.r : bougies de retard ajoutées à l'entrée. Un nouvel ordre attend si trop d'ordres sont ouverts, ou si la journée a déjà perdu PLAFOND euros. ----- */
const FERME=3e5; // plus de 5 minutes sans prix : le marché est fermé, l'ordre n'est pas pris
function eurosA(D,S,g,G,de,a){const N=taille(D,g),mx=ordres(g),co=D.eu.com,r=[],L=1+(g.r||0),du=g.u*6e4;let ouv=[],jr=-1,pj=0;
 for(let i=Math.max(de,0);i<a-L;i++){const d=S[i];if(!d)continue;
  if(D.jour[i]!==jr){jr=D.jour[i];pj=0}ouv=ouv.filter(x=>{if(x.j>i)return true;if(D.jour[x.j]===jr)pj+=x.g;return false});if(ouv.length>=mx||pj<=-PLAFOND)continue;
  const k=i+L;if(D.t[k]-D.t[i]>FERME)continue;const e=D.o[k]*(1+d*D.e[k]/2),ob=e*(1+d*(G/N+co)),st=e*(1-d*(g.s/N-co)),net=x=>N*d*(x-e)/e-N*co;let j=k,q=null,b=0;
  for(;j<a;j++){const z=1-d*D.e[j]/2;if(j>k&&D.t[j]-D.t[k]>=du){q=net(D.o[j]*z);break}
   const pire=(d>0?D.l[j]:D.h[j])*z;if(d*(pire-st)<=0){const s=j>k&&d*(D.o[j]*z-st)<0?D.o[j]*z:st;q=net(s*z);break}
   if(d*((d>0?D.h[j]:D.l[j])*z-ob)>=0){q=G;b=1;break}}
  if(q===null){ouv.push({j:1/0});r.ouvert={d,e,st,ob,t:D.t[k]};continue}
  ouv.push({j,g:q});r.push({i,j,d,t:D.t[k],b,R:q/G,q:Math.floor(D.t[k]/H)})}
 return r}
/* Second calcul : on avance bougie par bougie avec le carnet des ordres ouverts, et on compte en prix acheteur et vendeur */
function eurosB(D,S,g,G,de,a){const N=taille(D,g),mx=ordres(g),L=1+(g.r||0);let carnet=[],n=0,somme=0,jr=-1,perdu=0;
 for(let j=Math.max(de,0);j<a;j++){if(D.jour[j]!==jr){jr=D.jour[j];perdu=0}const m=D.e[j]/2,reste=[];
  for(const x of carnet){if(j<x.k){reste.push(x);continue}if(j===x.k){x.px=x.achat?D.o[j]*(1+m):D.o[j]*(1-m);x.t=D.t[j]}
   const v=y=>x.achat?y*(1-m):y*(1+m),gain=y=>(x.achat?y/x.px-1:1-y/x.px)*N-N*D.eu.com,ouv=gain(v(D.o[j])),bas=gain(v(x.achat?D.l[j]:D.h[j])),haut=gain(v(x.achat?D.h[j]:D.l[j]));let f=null;
   if(j>x.k&&D.t[j]-x.t>=g.u*6e4)f=ouv;
   else if(bas<=-g.s+1e-9){const y=j>x.k&&ouv<-g.s?v(D.o[j]):x.px*(x.achat?1-g.s/N+D.eu.com:1+g.s/N-D.eu.com);f=gain(v(y))}
   else if(haut>=G-1e-9)f=G;
   if(f===null)reste.push(x);else{n++;somme+=f/G;perdu+=f}}
  carnet=reste;if(S[j]&&j<a-L&&carnet.length<mx&&perdu>-PLAFOND&&D.t[j+L]-D.t[j]<=FERME)carnet.push({k:j+L,achat:S[j]>0})}
 return{n,somme}}
/* Ce que vaut chaque marché, sans stratégie, selon le volume : [part du temps, écart et commission, mouvement médian en 5 minutes, gain moyen d'une entrée au hasard en euros, ordres gagnants], pour 1 € visé et 3 € de perte au plus */
export function terrain(D,al,N=3000){const V=volume(D),w=Math.round(3e5/D.pas),g={t:.5,s:3,u:10},r=[];for(const z of[0,1,2]){const I=[];for(let i=w;i<D.n-1;i++)if(V[i]===z&&D.t[i]-D.t[i-w]<2*3e5)I.push(i);if(I.length<1000){r.push(null);continue}
  let e=0,s=0,n=0,b=0;const M=[];for(let k=0;k<N;k++){const i=I[al()*I.length|0];e+=D.e[i]+D.eu.com;M.push(Math.abs(D.c[i]/D.c[i-w]-1));const x=eurosA(D,{[i]:k%2?1:-1},g,1,i,Math.min(D.n,i+D.maxi+2))[0];if(x){s+=x.R;n++;b+=x.b}}
  M.sort((a,b)=>a-b);r.push([+(I.length/D.n).toFixed(3),+(e/N).toFixed(7),+M[N>>1].toFixed(7),+(s/(n||1)).toFixed(3),+(b/(n||1)).toFixed(3)])}return r}
/* Les ordres ultra-rapides se chevauchent et gagnent ou perdent ensemble : leur marge d'erreur se mesure par heure entière (x.q), pas ordre par ordre */
const parHeure=(l,m)=>{const Q=new Map();for(const x of l)Q.set(x.q,(Q.get(x.q)||0)+x.R-m);let s=0;for(const v of Q.values())s+=v*v;return Q.size>1?Math.sqrt(s*Q.size/(Q.size-1))/l.length:9};
export const stats=l=>{const n=l.length;if(!n)return{n:0,m:0,e:0,w:0};let s=0,q=0,w=0;for(const x of l){s+=x.R;q+=x.R*x.R;if(x.R>0)w++}const m=s/n;if(l[0].q!==undefined)return{n,m,e:parHeure(l,m),w:w/n};return{n,m,e:n>1?Math.sqrt(Math.max(0,q/n-m*m)*n/(n-1)/n):9,w:w/n}};
/* Note d'entraînement, jamais sur la période de contrôle : gain moyen prudent, tiré vers la plus faible des trois tranches de temps.
   Il faut assez de trades pour qu'il en reste une quarantaine à contrôler. */
export const ASSEZ=100,ASSEZ_EU=300,MINI_EU=100; // en ultra-rapide, un vrai grand nombre d'ordres est exigé
export const note=(D,s,g,G)=>noteT(calculA(D,signaux(D,s,g),g,G,0,D.coupe),D.eu?ASSEZ_EU:ASSEZ);
export function noteT(l,assez=ASSEZ){const n=l.length;if(n<assez)return-9+n/assez;const t=stats(l),b=[0,1,2].map(k=>stats(l.slice(k*n/3|0,(k+1)*n/3|0)).m);const r=Math.min(...b)*.5+(t.m-1.5*t.e)*.5;if(l[0].q===undefined)return r;
 /* Ultra-rapide : l'ordre doit vraiment encaisser son gain, plus d'une fois sur deux, et non finir au chronomètre. À gain égal, plus il y a d'ordres, mieux c'est. */
 const v=l.reduce((a,x)=>a+x.b,0)/n;if(v<.5)return Math.max(-4.9,Math.min(r,0)-(.5-v));return r>0?r*Math.min(2,1+Math.log2(n/assez)/6):Math.max(-4.9,r)}
/* Réglages voisins : une bonne idée ne s'effondre pas quand on bouge un peu un curseur */
export function voisins(s,g){const r=[],st=STYLES.findIndex(x=>x.i.includes(g.i)),d=genes(s,st)||{};if(s===8||s===11)delete d.n;for(const k of['n','k','s','t','u']){const l=d[k];if(!l)continue;const i=l.indexOf(g[k]);for(const j of[i-1,i+1])if(l[j]!==undefined)r.push({...g,[k]:l[j]})}return r}
/* Part de tirages au hasard (mêmes sens, même stop, mêmes frais, entrées à des heures quelconques) qui font au moins aussi bien.
   Au-delà de 250 trades, la moyenne d'un tirage suit une loi normale : on mesure sa moyenne et son écart sur 4 000 entrées par sens, et on compte l'imprécision de cette mesure. */
const phi=x=>{const t=1/(1+.2316419*Math.abs(x)),p=.3989422804*Math.exp(-x*x/2)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));return x>0?p:1-p};
export function hasard(D,g,G,l,al,N=400,vite=D.eu||l.length>250){const A=atr(D),n=l.length,m=stats(l).m,c=new Map(),un=(i,d)=>{const k=i*2+(d>0);let x=c.get(k);if(x===undefined){const S={[i]:d},r=calculA(D,S,g,G,i,Math.min(D.n,i+D.maxi+2));c.set(k,x=r.length?r[0].R:null)}return x},I=[];for(let i=D.coupe;i<D.n-1;i++)if(D.v[i]>0&&A[i]>0&&!D.trou[i]&&abordable(D,g,i,A)&&regime(D,g,i))I.push(i);if(!I.length)return 1;
 if(vite){let mu=0,va=0;for(const d of[1,-1]){const q=l.filter(x=>x.d===d).length/n;if(!q)continue;const x=[];for(let z=0;z<4000;z++){const y=un(I[al()*I.length|0],d);if(y!==null)x.push({R:y})}const t=stats(x),v=t.e*t.e*x.length;mu+=q*t.m;va+=q*v}return Math.max(1/(N+1),phi((m-mu)/Math.sqrt(Math.max(va/n,D.eu?stats(l).e**2:0)+va/4000)))}
 let p=0;for(let k=0;k<N;k++){let s=0,q=0;for(const t of l){for(let z=0;z<5;z++){const x=un(I[al()*I.length|0],t.d);if(x!==null){s+=x;q++;break}}}if(q&&s/q>=m)p++}return(p+1)/(N+1)}
/* Gain moyen d'une entrée à une date quelconque de la période jamais vue, par sens : ce que donne la pente du marché, sans aucune stratégie. de : première date admise */
export function derive(D,g,G,al,de=0,N=2000){const A=atr(D),I=[],r={};for(let i=D.coupe;i<D.n-1;i++)if(D.t[i]>=de&&D.v[i]>0&&A[i]>0&&!D.trou[i]&&abordable(D,g,i,A)&&regime(D,g,i))I.push(i);
 for(const d of[1,-1]){let s=0,n=0;for(let z=0;z<N&&I.length;z++){const i=I[al()*I.length|0],l=calculA(D,{[i]:d},g,G,i,Math.min(D.n,i+D.maxi+2));if(l.length){s+=l[0].R;n++}}r[d]=n?s/n:0}return r}
export const alea=n=>{let s=(n*7919+13)%2147483647||1;return()=>(s=s*48271%2147483647)/2147483647};
/* Rang : gain moyen moins une erreur type, et nécessité de battre le hasard. En ultra-rapide, même barème en part du gain visé : S garde au moins 20 centimes par euro visé. */
export const RANGS=[['S',.2,.02],['A',.1,.05],['B',.03,.15],['C',-.05,1],['D',-.2,1],['E',-99,1]];
export const rang=(t,p)=>RANGS.find(r=>t.m-t.e>=r[1]&&p<=r[2])[0];
