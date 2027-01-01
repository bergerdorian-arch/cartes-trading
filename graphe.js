/* Graphique maison. Cours et carnet : Hyperliquid, contrats perpétuels listés dans MARCHES (public, sans compte).
   Les calculs (indicateurs, repérages, heures de New York) sont ici, sans dépendance à la page : ils se testent avec node. */
/* Contrats à échéance de Vantage, vus par TradingView : symbole, nom, nom dans Vantage. L'or, l'argent et les métaux n'y existent qu'au comptant.
   Attention : un symbole avec un tiret (CL-OIL) est lu par TradingView comme une soustraction, d'où CLOIL. */
const VANTAGE=[['NAS100FT','Nasdaq 100','NAS100ft'],['SP500FT','S&P 500','SP500ft'],['DJ30FT','Dow Jones','DJ30ft'],['GER40FT','DAX','GER40ft'],['FRA40FT','CAC 40','FRA40ft'],['UK100FT','Londres 100','UK100ft'],['JPN225FT','Japon 225','JPN225ft'],['HK50FT','Hong Kong 50','HK50ft'],['CHINA50FT','Chine 50','CHINA50ft'],['CLOIL','Pétrole WTI','CL-OIL'],['UKOUSDFT','Pétrole Brent','UKOUSDft'],['USDX','Indice dollar','USDX'],['VIX','VIX','VIX'],['EUB10Y','Bund, 10 ans','EUB10Y'],['EUB5Y','Bobl, 5 ans','EUB5Y'],['EUB2Y','Schatz, 2 ans','EUB2Y'],['EUB30Y','Buxl, 30 ans','EUB30Y']].map(([s,n,v])=>['VANTAGE:'+s,n,v]),
 COMPTANT=[['VANTAGE:XAUUSD','Or','XAUUSD'],['VANTAGE:XAGUSD','Argent','XAGUSD'],['VANTAGE:XPTUSD','Platine','XPTUSD'],['VANTAGE:XPDUSD','Palladium','XPDUSD']];
const CALCULS=(()=>{
 const J=864e5,MN=6e4,memo={};
 const fmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'});
 const decal=t=>memo[t=Math.floor(t/J)]??=(()=>{const m=t*J+J/2,p=Object.fromEntries(fmt.formatToParts(m).map(x=>[x.type,+x.value]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-m})();
 const ny=t=>{const x=t+decal(t),d=Math.floor(x/J);return{d,m:(x-d*J)/MN}},iso=d=>new Date(d*J).toISOString().slice(0,10);
 const utc=(d,m)=>{const x=d*J+m*MN;return x-decal(x+5*36e5)},jourDe=s=>Date.parse(s+'T00:00:00Z')/J;
 /* Fermetures : NYSE Group, communiqués de déc. 2025 et déc. 2026 */
 const FERIES=new Set('2026-01-01 2026-01-19 2026-02-16 2026-04-03 2026-05-25 2026-06-19 2026-07-03 2026-09-07 2026-11-26 2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24'.split(' ')),COURTES=new Set(['2026-11-27','2026-12-24','2027-11-26']);
 const FIN='2027-12-31',OUV=570;
 const ferme=d=>COURTES.has(iso(d))?780:960,seance=d=>{const j=((d+4)%7+7)%7;return j>0&&j<6&&!FERIES.has(iso(d))};
 /* Annonces : calendriers du BLS (emploi, inflation, 8 h 30 à New York) et de la Fed (décision à 14 h, dates 2027 provisoires) */
 const ANNONCES=[...'2026-11-06 2026-12-04 2027-01-08 2027-02-05 2027-03-05 2027-04-02 2027-05-07 2027-06-04 2027-07-02 2027-08-06 2027-09-03 2027-10-08 2027-11-05 2027-12-03'.split(' ').map(d=>[d,510,'Emploi américain','Emploi']),
  ...'2026-11-10 2026-12-10 2027-01-13 2027-02-11 2027-03-10 2027-04-13 2027-05-12 2027-06-10 2027-07-14 2027-08-11 2027-09-14 2027-10-14 2027-11-10 2027-12-10'.split(' ').map(d=>[d,510,'Inflation américaine','Inflation']),
  ...'2026-10-28 2026-12-09 2027-01-27 2027-03-17 2027-04-28 2027-06-09 2027-07-28 2027-09-15 2027-10-27 2027-11-17'.split(' ').map(d=>[d,840,'Décision de la Fed','Fed'])].map(([d,m,n,c])=>({t:utc(jourDe(d),m),n,c})).sort((a,b)=>a.t-b.t);
 /* Où en est Wall Street à l'instant t */
 const etat=t=>{const {d,m}=ny(t),s=seance(d);if(s&&m>=OUV&&m<ferme(d))return{ouvert:true,fin:utc(d,ferme(d)),debut:utc(d,OUV)};let k=d;if(!s||m>=OUV)do k++;while(!seance(k));return{ouvert:false,prochaine:utc(k,OUV),ferie:FERIES.has(iso(d)),weekend:[0,6].includes(((d+4)%7+7)%7)}};
 /* b = [t, ouverture, haut, bas, clôture, volume] */
 const vide=n=>Array(n).fill(null);
 const mme=(v,n)=>{const r=vide(v.length),a=2/(n+1);let e=null,s=0,c=0;v.forEach((x,i)=>{if(x==null)return;if(e==null){s+=x;if(++c===n)r[i]=e=s/n}else r[i]=e+=a*(x-e)});return r};
 const mms=(v,n)=>{let s=0;return v.map((x,i)=>{s+=x;if(i>=n)s-=v[i-n];return i>=n-1?s/n:null})};
 const wilder=(v,n)=>{let e=null,s=0;return v.map((x,i)=>{if(e==null){s+=x;return i===n-1?e=s/n:null}return e+=(x-e)/n})};
 const canal=(b,n)=>[2,3].map(k=>b.map((_,i)=>{if(i<n)return null;let r=b[i-1][k];for(let j=i-n;j<i;j++)r=k===2?Math.max(r,b[j][k]):Math.min(r,b[j][k]);return r}));
 const ampl=b=>b.map((x,i)=>i?Math.max(x[2],b[i-1][4])-Math.min(x[3],b[i-1][4]):x[2]-x[3]);
 const atr=(b,n=20)=>wilder(ampl(b),n);
 const rsi=(c,n=14)=>{const g=c.slice(1).map((x,i)=>Math.max(0,x-c[i])),p=c.slice(1).map((x,i)=>Math.max(0,c[i]-x)),a=wilder(g,n),z=wilder(p,n);return[null,...a.map((x,i)=>x==null?null:z[i]===0?(x===0?50:100):100-100/(1+x/z[i]))].slice(0,c.length)};
 const macd=c=>{const a=mme(c,12),b=mme(c,26),l=c.map((_,i)=>a[i]==null||b[i]==null?null:a[i]-b[i]),s=mme(l,9);return[l,s,l.map((x,i)=>x==null||s[i]==null?null:x-s[i])]};
 /* VWAP du jour : repart à 18 h à New York, comme la journée des contrats à terme. null sur les premières bougies si l'historique coupe la journée. */
 const vwap=b=>{let k=null,pv=0,v=0,ok=false;return b.map((x,i)=>{const {d,m}=ny(x[0]),j=m>=1080?d+1:d;if(j!==k){if(k!=null||m===1080)ok=true;k=j;pv=v=0}pv+=(x[2]+x[3]+x[4])/3*x[5];v+=x[5];return ok&&v?pv/v:null})};
 /* Première fourchette : cinq premières minutes de Wall Street (quinze en bougies de 15 min), puis première clôture dehors */
 const ouverture=(b,pas)=>{const L=pas>5?pas:Math.ceil(5/pas)*pas,r=[];let o=null;b.forEach((x,i)=>{const {d,m}=ny(x[0]);if(!seance(d)||m<OUV||m>=ferme(d))return;
  if(!o||o.d!==d){if(m!==OUV)return;o={d,i,h:-1/0,l:1/0,fin:utc(d,ferme(d)),pret:x[0]+L*MN};r.push(o)}
  if(m<OUV+L){o.h=Math.max(o.h,x[2]);o.l=Math.min(o.l,x[3])}else if(o.k==null&&i<b.length-1&&(x[4]>o.h||x[4]<o.l)){o.k=i;o.s=x[4]>o.h?1:-1}});return r};
 /* Fausse cassure (Elder) : le prix dépasse l'extrême des 20 bougies d'avant, vieux d'au moins quatre bougies, puis clôture de nouveau dedans en quatre bougies au plus.
    Dépassement minimal : un quart de l'amplitude normale. Seules les bougies terminées comptent. */
 const fausses=(b,A)=>{const r=[],n=b.length-1;for(const s of[1,-1]){const E=x=>s>0?x[2]:-x[3],C=x=>s*x[4];let libre=0;
  for(let j=20;j<n;j++){if(j<libre||A[j]==null)continue;let H=-1/0,k=0;for(let q=j-20;q<j;q++)if(E(b[q])>=H){H=E(b[q]);k=q}if(E(b[j])<=H||k>j-4)continue;
   let ex=0;for(let i=j;i<Math.min(n,j+4);i++){ex=Math.max(ex,E(b[i])-H);if(C(b[i])<H){if(ex>=A[j]/4){r.push({i,s,p:s*H,x:s*(H+ex)});libre=i+8}break}}}}
  return r.sort((a,z)=>a.i-z.i)};
 /* Zones du marché : prix où des sommets et des creux se regroupent (trois bougies plus basses, ou plus hautes, de chaque côté), dans une bougie normale de hauteur.
    Le plus haut et le plus bas de la période comptent aussi. b : bougies terminées seulement. Sortie : {b bas, h haut, n touches, nom}, sans chevauchement, du bas vers le haut. */
 const milieu=v=>{const s=v.filter(x=>x!=null).sort((a,z)=>a-z);return s.length?s[s.length>>1]:0};
 const zones=(b,A)=>{b=b.slice(-500);const n=b.length;if(n<30)return[];A??=normale(b);if(!(A>0))return[];const P=[];let ih=0,il=0;
  for(let i=0;i<n;i++){if(b[i][2]>=b[ih][2])ih=i;if(b[i][3]<=b[il][3])il=i;if(i<3||i>n-4)continue;let h=1,l=1;for(let q=i-3;q<=i+3;q++){if(b[q][2]>b[i][2])h=0;if(b[q][3]<b[i][3])l=0}if(h)P.push([b[i][2],i]);if(l)P.push([b[i][3],i])}
  P.sort((a,z)=>a[0]-z[0]);const G=[];for(let i=0;i<P.length;i++){const g=[];for(let q=i;q<P.length&&P[q][0]-P[i][0]<=A*.8;q++)g.push(P[q]);let k=0,der=-99;for(const j of g.map(x=>x[1]).sort((a,z)=>a-z))if(j-der>=5){k++;der=j}
   if(k>=3)G.push({b:g[0][0],h:g[g.length-1][0],n:k,v:k+2*der/n})}
  G.push({b:b[ih][2]-A*.3,h:b[ih][2],n:1,v:99,nom:'haut'},{b:b[il][3],h:b[il][3]+A*.3,n:1,v:98,nom:'bas'});
  const R=[];for(const g of G.sort((a,z)=>z.v-a.v)){const m=(g.b+g.h)/2,d=Math.max(g.h-g.b,A*.3)/2,q={b:m-d,h:m+d,n:g.n,nom:g.nom||''};if(!R.some(x=>q.b<x.h+A*2&&q.h>x.b-A*2))R.push(q)}
  return R.sort((a,z)=>a.b-z.b)};
 const normale=b=>{const a=atr(b);return Math.max(a[a.length-1]||0,milieu(a.slice(-200)))};
 /* ADX (Wilder) : force de la tendance, sans son sens. Rend [adx, di+, di−]. */
 const adx=(b,n=14)=>{const t=ampl(b).slice(1),p=[],m=[];for(let i=1;i<b.length;i++){const u=b[i][2]-b[i-1][2],d=b[i-1][3]-b[i][3];p.push(u>d&&u>0?u:0);m.push(d>u&&d>0?d:0)}
  const T=wilder(t,n),P=wilder(p,n),M=wilder(m,n),di=v=>v.map((x,i)=>x==null||!T[i]?null:100*x/T[i]),a=di(P),z=di(M),dx=a.map((x,i)=>x==null?null:x+z[i]?100*Math.abs(x-z[i])/(x+z[i]):0),k=dx.findIndex(x=>x!=null);
  return k<0?[vide(b.length),vide(b.length),vide(b.length)]:[[null,...vide(k),...wilder(dx.slice(k),n)],[null,...a],[null,...z]]};
 /* Carte d'accumulation : volume de chaque bougie réparti sur les prix qu'elle a traversés, en n rangées. Sortie : rangées {b, h, v, r part du maximum, p part du total}. */
 const accumule=(b,n=25)=>{let hi=-1/0,lo=1/0;for(const x of b){hi=Math.max(hi,x[2]);lo=Math.min(lo,x[3])}const e=(hi-lo)/n;if(!(e>0))return null;const v=Array(n).fill(0);
  for(const x of b){const l=x[2]-x[3],a=Math.min(n-1,Math.floor((x[3]-lo)/e)),z=Math.min(n-1,Math.floor((x[2]-lo)/e));for(let k=a;k<=z;k++)v[k]+=l>0?x[5]*Math.max(0,Math.min(x[2],lo+(k+1)*e)-Math.max(x[3],lo+k*e))/l:x[5]}
  const t=v.reduce((a,x)=>a+x,0),m=Math.max(...v);return m>0?v.map((x,k)=>({b:lo+k*e,h:lo+(k+1)*e,v:x,r:x/m,p:x/t})):null};
 /* Fibonacci, d'après la méthode publiée par dgtrd : un sommet ou un creux compte s'il dépasse les 5 bougies de chaque côté et si le prix a parcouru 3 fois l'amplitude normale (ATR 10) depuis le précédent.
    Sortie : les derniers points {i, p, s 1 sommet, -1 creux}, qui alternent. Le dernier peut encore bouger. */
 const pivots=(b,n=5,k=3)=>{const A=atr(b,10),r=[];const ext=(j,s)=>{const c=s>0?2:3,p=s*b[j][c];for(let q=1;q<=n;q++)if(s*b[j+q][c]>p||s*b[j-q][c]>=p)return false;return true};
  for(let i=2*n;i<b.length;i++){const j=i-n,d=r[r.length-1];for(const s of[1,-1]){if(!ext(j,s))continue;const p=b[j][s>0?2:3];if(!d)r.push({i:j,p,s});else if(d.s===s){if(s*(p-d.p)>0)Object.assign(d,{i:j,p})}else if(A[i]!=null&&Math.abs(p-d.p)>k*A[i])r.push({i:j,p,s});else continue;break}}
  return r};
 const NIVEAUX=[-.618,0,.236,.382,.5,.618,.786,1,1.618];
 /* Extension : la longueur de A à B, reportée depuis C. Repli : la longueur de B à C, reprise depuis B, comme dans le script. */
 const fibo=(P,mode)=>{const [A,Z,C]=P.slice(-3);if(!C)return null;const s=C.p<Z.p?1:-1,ab=Math.abs(Z.p-A.p),bc=Math.abs(Z.p-C.p);return{A,B:Z,C,s,n:NIVEAUX.map(l=>[l,mode==='repli'?Z.p-s*bc*l:C.p+s*ab*l])}};
 /* Points pivots de Fibonacci sur la période d'avant : 4 h jusqu'à 5 min par bougie, journée jusqu'à 45 min, semaine jusqu'à 4 h, mois pour un jour, trimestre pour une semaine */
 const pivotsFib=(b,pas)=>{const cle=t=>{const {d,m}=ny(t),j=m>=1080?d+1:d,u=new Date((pas>=1440?Math.floor(t/J):j)*J);return pas<=5?j*6+Math.floor((m-1080+1440)%1440/240):pas<=45?j:pas<=240?Math.floor((j+3)/7):pas<=1440?u.getUTCFullYear()*12+u.getUTCMonth():Math.floor((u.getUTCFullYear()*12+u.getUTCMonth())/3)};
  const n=b.length;if(!n)return null;const c=cle(b[n-1][0]);let i=n-1;while(i>=0&&cle(b[i][0])===c)i--;if(i<0)return null;const q=cle(b[i][0]),deb=i+1;let hi=-1/0,lo=1/0;const f=b[i][4];while(i>=0&&cle(b[i][0])===q){hi=Math.max(hi,b[i][2]);lo=Math.min(lo,b[i][3]);i--}
  if(i<0)return null;const p=(hi+lo+f)/3,e=hi-lo;return{i:deb,n:[['P',p],...[.382,.618,1].flatMap((l,k)=>[['R'+(k+1),p+e*l],['S'+(k+1),p-e*l]])]}};
 const TEMPS=[0,1,2,3,5,8,13,21,34,55,89];
 /* Queue de kangourou (Elder) : bougie au moins deux fois plus longue que les dix d'avant et 1,6 fois ses voisines, qui dépasse et revient dans son premier tiers */
 const kangourous=b=>{const r=[],L=b.map(x=>x[2]-x[3]);for(let i=10;i<b.length-2;i++){let m=0;for(let q=i-10;q<i;q++)m+=L[q]/10;const l=L[i],x=b[i];if(!m||l<2*m||l<1.6*L[i-1]||l<1.6*L[i+1])continue;
  const v=b.slice(i-5,i).concat([b[i+1]]),h=Math.max(...v.map(q=>q[2])),z=Math.min(...v.map(q=>q[3]));
  if(Math.max(x[1],x[4])<=x[3]+l/3&&x[2]-h>=l*.4)r.push({i,s:1,x:x[2]});else if(Math.min(x[1],x[4])>=x[2]-l/3&&z-x[3]>=l*.4)r.push({i,s:-1,x:x[3]})}return r};
 /* Clôtures de Wall Street, lues dans les bougies d'une heure */
 const clotures=h=>{const r=[];for(const x of h){const {d,m}=ny(x[0]);if(seance(d)&&m===ferme(d)-60)r.push({t:x[0]+36e5,p:x[4]})}return r};
 /* Marchés à terme du CME : du dimanche 18 h au vendredi 17 h à New York, pause de 17 h à 18 h. PLEINS : jours sans cotation, à vérifier chaque année. */
 const PLEINS=new Set(['2026-12-25','2027-01-01','2027-03-26','2027-12-24']);
 const finCME=d=>COURTES.has(iso(d))?825:1020,jcme=d=>{const j=((d+4)%7+7)%7;return j>0&&j<6&&!PLEINS.has(iso(d))};
 const etatCME=t=>{const {d,m}=ny(t);if(jcme(d)&&m<finCME(d)||m>=1080&&jcme(d+1))return{ouvert:true};let k=d;while(!jcme(k+1)||utc(k,1080)<=t)k++;return{ouvert:false,prochaine:utc(k,1080)}};
 const cloturesCME=h=>{const r=[];for(const x of h){const {d,m}=ny(x[0]);if(jcme(d)&&m===(COURTES.has(iso(d))?780:960))r.push({t:x[0]+36e5,p:x[4]})}return r};
 /* Semaines du lundi au dimanche, faites avec les bougies d'un jour : celles d'Hyperliquid commencent le jeudi */
 const semaines=b=>{const r=[];for(const x of b){const t=x[0]-((Math.floor(x[0]/J)+3)%7)*J,s=r[r.length-1];if(s&&s[0]===t){s[2]=Math.max(s[2],x[2]);s[3]=Math.min(s[3],x[3]);s[4]=x[4];s[5]+=x[5]}else r.push([t,...x.slice(1)])}return r};
 /* Prix à fort volume (HVN) : le volume de chaque bougie est réparti sur toute sa hauteur, en 60 tranches, puis lissé.
   Un HVN est un sommet de ce profil, plus haut que ses trois voisines de chaque côté et au moins 15 % au-dessus de la moyenne. Les quatre plus gros, du plus gros au plus petit. */
const hvn=(b,n=60)=>{const l=accumule(b,n);if(!l)return[];const v=l.map(q=>q.v),P=[1,2,3,2,1],s=v.map((_,i)=>{let a=0,w=0;P.forEach((p,k)=>{const j=i+k-2;if(j>=0&&j<n){a+=v[j]*p;w+=p}});return a/w}),m=s.reduce((a,x)=>a+x,0)/n,R=[];
 for(let i=0;i<n;i++){let ok=s[i]>=m*1.15;for(let k=1;k<=3&&ok;k++)ok=!(s[i-k]>=s[i])&&!(s[i+k]>s[i]);if(!ok)continue;let x=i,y=i;while(x>0&&i-x<4&&s[x-1]>s[i]*.8)x--;while(y<n-1&&y-i<4&&s[y+1]>s[i]*.8)y++;R.push({p:(l[i].b+l[i].h)/2,b:l[x].b,h:l[y].h,v:s[i]})}
 return R.sort((a,b)=>b.v-a.v).slice(0,4)};
/* Delta de volume, estimé comme sur TradingView : chaque petite bougie qui monte compte en achats, chaque petite bougie qui baisse en ventes. Sans mouvement, elle suit celle d'avant.
   b : bougies affichées, p : bougies plus courtes. null là où les petites bougies manquent. */
const delta=(b,p)=>{const r=Array(b.length).fill(null);if(!p.length)return r;let j=0,s=1;for(let i=0;i<b.length;i++){const a=b[i][0],z=b[i+1]?.[0]??1/0;while(j<p.length&&p[j][0]<a)j++;if(a<p[0][0])continue;let d=0,n=0;for(;j<p.length&&p[j][0]<z;j++){const q=p[j],e=Math.sign(q[4]-q[1])||(j?Math.sign(q[4]-p[j-1][4]):0)||s;s=e;d+=e*q[5];n++}if(n)r[i]=d}return r};
/* Gamma : le fonds coté (QQQ, SPY) devient l'indice grâce à la dernière clôture commune. k : rapport habituel, pour choisir la bonne clôture et refuser un chiffre absurde. */
const rapport=(cl,pc,k)=>{const r=cl.slice(-3).map(q=>q.p/pc).sort((a,b)=>Math.abs(a-k)-Math.abs(b-k))[0];return r&&Math.abs(r/k-1)<.015?r:null};
return{hvn,delta,rapport,etatCME,cloturesCME,semaines,ny,utc,jourDe,etat,ANNONCES,FIN,mme,mms,canal,atr,rsi,macd,vwap,ouverture,fausses,kangourous,clotures,iso,zones,normale,adx,accumule,pivots,fibo,pivotsFib,TEMPS}
})();

function GRAPHE({$,esc,detype,store,plur,byId,trades,clos,calm,montrer,ouvrirTV,noter,billet,ecart,retour,regler,montant,part,nouvelles}){
 const K=CALCULS;
 /* clé → n nom, co contrat, g groupe, d décimales, u unité, h horaires (ws Wall Street, cme, crypto), suit ce que le contrat suit, re noms possibles dans le journal */
 const MARCHES={
  nq:{v:'NAS100ft',n:'Nasdaq 100',co:'xyz:XYZ100',g:'Indices',d:0,u:' points',h:'ws',suit:'le Nasdaq 100',re:/nasdaq|nas ?100|us ?tech|ustec|us ?100|ndx|qqq|\bm?nq|xyz ?100/i},
  es:{v:'SP500ft',n:'S&P 500',co:'xyz:SP500',g:'Indices',d:1,u:' points',h:'ws',suit:'le S&P 500',re:/s ?& ?p|sp ?500|us ?_?500|spx|\bspy\b|\bm?es\b/i},
  jp:{v:'JPN225ft',n:'Japon 225',co:'xyz:JP225',g:'Indices',d:0,u:' points',h:'cme',suit:'l’indice japonais des 225 valeurs',re:/japon|nikkei|jpn? ?225|\bnkd\b/i},
  or:{v:'XAUUSD',n:'Or',co:'xyz:GOLD',g:'Métaux',d:1,u:' $',h:'cme',suit:'l’or au comptant, l’once en dollars',re:/^or$|\bgold|xau|\bm?gc\b/i},
  ag:{v:'XAGUSD',n:'Argent',co:'xyz:SILVER',g:'Métaux',d:3,u:' $',h:'cme',suit:'l’argent au comptant, l’once en dollars',re:/^argent$|silver|xag|\bsi\b/i},
  cu:{n:'Cuivre',co:'xyz:COPPER',g:'Métaux',d:4,u:' $',h:'cme',suit:'le contrat à terme sur le cuivre, la livre en dollars',re:/cuivre|copper|\bhg\b/i},
  pt:{v:'XPTUSD',n:'Platine',co:'xyz:PLATINUM',g:'Métaux',d:1,u:' $',h:'cme',suit:'le platine au comptant, l’once en dollars',re:/platin|xpt/i},
  pd:{v:'XPDUSD',n:'Palladium',co:'xyz:PALLADIUM',g:'Métaux',d:1,u:' $',h:'cme',suit:'le palladium au comptant, l’once en dollars',re:/pallad|xpd/i},
  cl:{v:'CL-OIL',n:'Pétrole WTI',co:'xyz:CL',g:'Énergie',d:2,u:' $',h:'cme',suit:'le contrat à terme sur le pétrole WTI, le baril',re:/wti|usousd|p[ée]trole|crude|usoil|\bm?cl\b/i},
  bz:{v:'UKOUSDft',n:'Pétrole Brent',co:'xyz:BRENTOIL',g:'Énergie',d:2,u:' $',h:'cme',suit:'le contrat à terme sur le Brent, le baril',re:/brent|ukoil|ukousd/i},
  ng:{n:'Gaz naturel',co:'xyz:NATGAS',g:'Énergie',d:3,u:' $',h:'cme',suit:'le contrat à terme sur le gaz naturel américain',re:/\bgaz|natgas|natural|\bng\b/i},
  ho:{n:'Fioul',co:'xyz:HO',g:'Énergie',d:4,u:' $',h:'cme',suit:'le contrat à terme sur le fioul',re:/fioul|heating|diesel|\bho\b/i},
  eu:{v:'EURUSD',n:'Euro-dollar',co:'xyz:EUR',g:'Devises',d:4,u:'',h:'cme',suit:'l’euro contre le dollar',re:/eur ?\/? ?usd|euro-dollar|\b6e\b/i},
  gb:{v:'GBPUSD',n:'Livre-dollar',co:'xyz:GBP',g:'Devises',d:4,u:'',h:'cme',suit:'la livre contre le dollar',re:/gbp|livre-dollar|\b6b\b/i},
  jy:{v:'USDJPY',n:'Dollar-yen',co:'xyz:JPY',g:'Devises',d:2,u:'',h:'cme',suit:'le dollar contre le yen',re:/jpy|dollar-yen/i},
  bt:{v:'BTCUSD',n:'Bitcoin',co:'BTC',g:'Crypto',d:0,u:' $',h:'crypto',suit:'le bitcoin',re:/btc|bitcoin/i},
  et:{v:'ETHUSD',n:'Ether',co:'ETH',g:'Crypto',d:1,u:' $',h:'crypto',suit:'l’ether',re:/\beth|ether/i},
  so:{n:'Solana',co:'SOL',g:'Crypto',d:2,u:' $',h:'crypto',suit:'le solana',re:/\bsol\b|solana/i}};
 /* Sans contrat chez Hyperliquid : ouverts dans TradingView */
 const AILLEURS=[['CAPITALCOM:US30','Dow Jones'],['CAPITALCOM:RTY','Russell 2000'],['CAPITALCOM:DE40','DAX'],['CAPITALCOM:EU50','Euro Stoxx 50'],['CAPITALCOM:FR40','CAC 40'],['CAPITALCOM:HK50','Hong Kong'],['CAPITALCOM:CORN','Maïs'],['CAPITALCOM:WHEAT','Blé'],['CAPITALCOM:SOYBEAN','Soja'],['CAPITALCOM:COFFEEARABICA','Café'],['CAPITALCOM:COCOA','Cacao'],['OANDA:SUGARUSD','Sucre'],['OANDA:USB10YUSD','Obligation US 10 ans']];
 const mc=()=>MARCHES[Q.m],dg=()=>mc().d,un=x=>nb(x)+mc().u;
 /* Regroupements du carnet, du plus fin au plus large. Chacun donne 20 paliers par côté : le dernier couvre presque tout le carnet. */
 const NIV=[{},{nSigFigs:5,mantissa:5},{nSigFigs:4},{nSigFigs:3},{nSigFigs:2}],pal=k=>[1,5,10,100,1000][k]*10**(Math.floor(Math.log10(cours-D>0?cours-D:1)+1e-9)-4),dec=s=>Math.max(0,Math.ceil(-Math.log10(s)-1e-9));
 const URL='https://api.hyperliquid.xyz/info',MN=6e4;
 const DUREES=[['1m','1 min',1],['3m','3 min',3],['5m','5 min',5],['15m','15 min',15],['30m','30 min',30],['1h','1 h',60],['2h','2 h',120],['4h','4 h',240],['1d','1 jour',1440],['1w','1 semaine',10080]];
 /* clé → nom, à quoi il sert, couleur, carte, genre (l ligne, r repère, b sous le prix), durées où il a un sens */
 const IND={
  fausse:['Fausses cassures','Le prix sort des 20 dernières bougies, puis y revient','#ff9ecb','elder-fausse','r'],
  orb:['Cassure de l’ouverture','La fourchette des premières minutes de Wall Street, et la première clôture dehors','#7fe3ff','aziz-ouverture','r','1m 3m 5m 15m'],
  kang:['Queue de kangourou','Une bougie très longue que le marché a refusée','#d9b3ff','elder-kangourou','r'],
  veille:['Dernière clôture','La limite entre une journée verte et une journée rouge','#fbeddb','aziz-cloture','r','1m 3m 5m 15m 30m 1h 2h 4h'],
  news:['Annonces','Emploi, inflation et décisions de la Fed','#ff9ecb','faits-calendrier','r','1m 3m 5m 15m 30m 1h 2h 4h 1d'],
  carnet:['Carnet sur le graphique','Les ordres en attente, au bord droit','#c9ae9b','','r'],
  vwap:['VWAP du jour','Le prix moyen pondéré par les volumes d’Hyperliquid, depuis minuit à Paris','#5fdcb8','aziz-vwap','l','1m 3m 5m 15m 30m 1h'],
  e9:['Moyenne 9','La tendance du jour','#82b1ff','aziz-moyennes','l'],e13:['Moyenne 13','Zone de valeur et filtre d’Elder','#c3a6ff','elder-impulse','l'],e20:['Moyenne 20','Les replis courts','#ffffff','','l'],e26:['Moyenne 26','L’autre bord de la zone de valeur','#e58cff','elder-valeur','l'],e50:['Moyenne 50','Les replis plus profonds','#b6f06a','','l'],
  m25:['Moyenne simple 25','Le grand sens, avec la 350','#4fc3ff','faith-filtre','l'],m350:['Moyenne simple 350','Au-dessus d’elle, la 25 autorise les achats','#a9b8ff','faith-filtre','l'],
  d20:['Canal de Donchian 20','L’entrée des Tortues, en bougies d’un jour','#9fe0c8','faith-cassure','l'],d10:['Canal de Donchian 10','La sortie des Tortues','#c9b0a0','faith-sortie','l'],
  acc:['Carte d’accumulation','D’après LuxAlgo : les prix où le plus de volume a été échangé','#4fd1b5','','r'],fib:['Fibonacci','D’après dgtrd : extension, repli ou points pivots, placés tout seuls','#ffb86b','','r'],
  hvn:['HVN','Les prix où il s’est échangé le plus de volume','#d3ee7b','','r'],gamma:['Gamma des options','Les niveaux qui comptent pour les teneurs de marché, 15 minutes de retard','#c9a7ff','','r'],
  delta:['Delta de volume','Achats moins ventes sur chaque bougie, estimé','#6fb1ff','','b'],
  vol:['Volume','Les échanges sur Hyperliquid seulement','#a08c81','aziz-volume','b'],rsi:['RSI 14','Un mouvement qui s’essouffle','#82b1ff','','b'],macd:['MACD','Divergences et filtre d’Elder','#c3a6ff','elder-divergence','b'],atr:['ATR 20','L’amplitude normale, pour placer le stop','#5fdcb8','faith-2n','b'],adx:['ADX 14','La force de la tendance. Il ne dit pas si elle monte ou si elle baisse','#ffd27a','faith-etats','b']};
 const GR=[['Mes repères',['fausse','orb','veille','news','carnet','vwap']],['Volume et gamma',['hvn','gamma','delta','vwap','carnet']],['Mes TradingView',['acc','fib','vwap','rsi','adx']],['Intraday',['fausse','orb','veille','news','carnet','vwap','e20','rsi'],'5m'],['Tendance',['news','d20','e50','atr'],'1d'],['Tortues',['d20','d10','atr'],'1d'],['Elder',['fausse','kang','e13','e26','macd'],'1d'],['Grand sens',['m25','m350'],'1d'],['Tout',Object.keys(IND)],['Aucun',[]]];
 /* Deux habillages : brun sur téléphone, noir et bougies plates sur grand écran (classe pro) */
 let OR,FEU,DOUX,ACHAT,VENTE,ENCRE,FOND,TRAIT,CORPS,PLAT,VU,VD,FT;
 const teintes=()=>{PLAT=document.documentElement.classList.contains('pro');[OR,FEU,DOUX,ACHAT,VENTE,ENCRE,FOND,TRAIT,VU,VD,FT]=PLAT?['#35d6a0','#ff6b78','#949eaa','#6fb1ff','#ff85a8','#e6eaee','#000000','#323b45','#1f4d42','#5a2830','PlexC,"Arial Narrow",sans-serif']:['#f2b632','#ff6a2e','#c9ae9b','#6fb1ff','#ff85a8','#fbeddb','#1c0f0c','#4a2f27','#a8731a','#9c4a2a','Onest,system-ui,sans-serif'];
  CORPS=PLAT?{1:[OR],[-1]:[FEU]}:{1:['#e9b13a','#a8731a','#ffe08d','#f3c868'],[-1]:['#e8541d','#9c2d08','#ff9a62','#f57a45']}};teintes();
 const Q={m:'nq',i:'5m',ind:[...GR[0][1]],p:4,tout:false,...store.get('graphe')};if(!Q.d||typeof Q.d!=='object')Q.d={};for(const k in Q.d)if(!Number.isFinite(Q.d[k]?.o)||!Number.isFinite(Q.d[k]?.t))delete Q.d[k];delete Q.g;if(!Object.hasOwn(MARCHES,Q.m))Q.m='nq';
 if(!DUREES.some(d=>d[0]===Q.i))Q.i='5m';Q.ind=Object.keys(IND).filter(k=>Array.isArray(Q.ind)&&Q.ind.includes(k));if(!NIV[Q.p])Q.p=4;
 /* Q.a[marché] : période de la carte {d début, f fin ou null pour maintenant}. Q.f : réglages de Fibonacci. Q.r : rangées de la carte. */
 if(!Q.a||typeof Q.a!=='object')Q.a={};for(const k in Q.a)if(!Number.isFinite(Q.a[k]?.d))delete Q.a[k];if(![15,25,40].includes(Q.r))Q.r=25;if(!['ext','repli','pivots'].includes(Q.f?.m))Q.f={m:'ext',t:false};
 Q.gm=Q.gm&&typeof Q.gm==='object'?Q.gm:{};for(const s in Q.gm)if(!['QQQ','SPY'].includes(s)||!Number.isFinite(Q.gm[s]?.t)||['cw','pw','fl'].some(k=>Q.gm[s][k]!=null&&!(+Q.gm[s][k]>0)))delete Q.gm[s];
 Q.off=(Array.isArray(Q.off)?Q.off:[]).filter(k=>Object.hasOwn(IND,k));if(!['ind','news','plan','carnet'].includes(Q.o))Q.o='ind';
 if(!Q.v){Q.v=1;for(const k of['acc','fib'])if(!Q.ind.includes(k))Q.ind.push(k)}
 if(Q.v<2){Q.v=2;for(const k of['hvn','gamma','delta'])if(!Q.ind.includes(k))Q.ind.push(k)}
 /* Le fonds dont on lit les options, et combien vaut l'indice pour 1 dollar du fonds (relevé le 24 décembre 2026) */
 const ETF={nq:['QQQ',41.1],es:['SPY',10.035]};
 const garde=()=>store.set('graphe',Q),pas=()=>DUREES.find(d=>d[0]===Q.i)[2],src=()=>Q.i==='1w'?'1d':Q.i,psrc=()=>Q.i==='1w'?1440:pas(),long=()=>pas()>=1440,bon=k=>!(k==='orb'&&mc().h!=='ws'||k==='gamma'&&!ETF[Q.m]||k==='veille'&&mc().h==='crypto')&&(!IND[k][5]||IND[k][5].split(' ').includes(Q.i)),mis=k=>Q.ind.includes(k)&&!Q.off.includes(k)&&bon(k);
 const nb=(x,d=dg())=>{const [e,f]=Math.abs(x).toFixed(d).split('.');return(x<0?'−':'')+e.replace(/\B(?=(\d{3})+(?!\d))/g,'\u202f')+(f?','+f:'')},sg=(x,d)=>(x>0?'+':'')+nb(x,d);
 const z=x=>String(x).padStart(2,'0'),heure=t=>{const d=new Date(t);return d.getHours()+'\u00a0h'+(d.getMinutes()?'\u00a0'+z(d.getMinutes()):'')},JR='dim. lun. mar. mer. jeu. ven. sam.'.split(' '),MO='janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.'.split(' ');
 const leJour=t=>{const d=new Date(t);return `${JR[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}`},quand=t=>new Date(t).toDateString()===new Date().toDateString()?'à '+heure(t):`${leJour(t)} à ${heure(t)}`;

 let brut=[],B=[],H=[],C=null,carnet=null,profil={},okC='',cours=0,vu=0,recu=0,etatR='attente',plusVieux=false,charge=false,jeton=0,sel=null,actif=false;
 /* Zones tracées : Q.z[marché]=[{id,b,h}]. Q.zm : zones du marché affichées. PL : plan affiché {s,e,st,tp,id,q}. EZ : zone en cours de tracé.
    Tout est gardé en prix bruts d'Hyperliquid, pour rester au même endroit des bougies si le calage change. gel : échelle figée pendant un glissement. */
 let PL=null,EZ=null,gel=null;if(!Q.z||typeof Q.z!=='object')Q.z={};for(const k in Q.z)Q.z[k]=(Array.isArray(Q.z[k])?Q.z[k]:[]).filter(q=>q&&Number.isFinite(q.b)&&Number.isFinite(q.h)&&q.h>q.b);Q.zm??=true;
 const V={bw:10.5,off:0,ech:null}; // ech : échelle des prix choisie au doigt, sinon automatique
 /* D : écart ajouté à tous les prix d'Hyperliquid pour afficher ceux du courtier. Q.d le garde pour chaque marché, avec l'heure du calage. */
 const calage=()=>Q.d[Q.m]?.o||0;let D=calage();let ws=null,essais=0,tRe,tPing,tSec,tPoll,tPro,sale=true,rafId=0;

 /* --- Réseau --- */
 const demande=async(o,ms=12000)=>{const a=new AbortController(),t=setTimeout(()=>a.abort(),ms);try{const r=await fetch(URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o),signal:a.signal});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}};
 const net=x=>{const r=[+x.t,+x.o+D,+x.h+D,+x.l+D,+x.c+D,+x.v];return r.every(Number.isFinite)&&+x.c>0?r:null};
 const bougies=async(i,de,a)=>{const r=await demande({type:'candleSnapshot',req:{coin:mc().co,interval:i,startTime:Math.round(de),endTime:Math.round(a)}});if(!Array.isArray(r))throw Error('format');return r.map(net).filter(Boolean)};
 function decale(o){const k=o-D;if(!k)return;D=o;brut=brut.map(b=>[b[0],b[1]+k,b[2]+k,b[3]+k,b[4]+k,b[5]]);H=H.map(q=>({...q,p:q.p+k}));const f=c=>c&&{...c,a:c.a.map(q=>[q[0]+k,q[1]]),v:c.v.map(q=>[q[0]+k,q[1]])};carnet=f(carnet);for(const q in profil)profil[q]=f(profil[q]);if(cours)cours+=k;if(V.ech)V.ech={hi:V.ech.hi+k,lo:V.ech.lo+k};refait();prixV='';if(actif){peinsPrix();peinsCarnet(1);peinsCale();redessine();evenements()}}
 /* Sans calage fait à la main, les trades placés servent de calage. Chacun se trompe de quelques dizaines de points, car on n'a que la minute : on prend le milieu de ceux des trois derniers jours de trading. */
 function appris(k){const l=[];for(const t of trades())if(t.o!=null&&cle(t.m)===k&&t.e>0&&Math.abs(t.o)<=t.e*.05)l.push({o:t.o,t:t.h?quandT(t.d,t.h):t.f?quandT(...t.f.split('T')):quandT(t.d,'12:00')});if(!l.length)return null;const t=Math.max(...l.map(x=>x.t)),v=l.filter(x=>t-x.t<3*864e5).map(x=>x.o).sort((a,b)=>a-b),i=v.length>>1;return{o:v.length%2?v[i]:(v[i-1]+v[i])/2,t}}
 function apprends(){const n=appris(Q.m);if(n&&n.t>=(Q.d[Q.m]?.t||0)){Q.d[Q.m]=n;garde()}if(!vise)decale(calage())}
 const refait=()=>{B=Q.i==='1w'?K.semaines(brut):brut;C=null};
 function pose(l){ // fusionne des bougies, la plus récente version gagne
  const m=new Map(brut.map(b=>[b[0],b]));for(const b of l)m.set(b[0],b);const der=B[B.length-1]?.[0];brut=[...m.values()].sort((a,b)=>a[0]-b[0]);refait();
  if(V.off>0&&der)V.off+=B.filter(b=>b[0]>der).length;C=null;if(B.length){const neuf=!cours;cours=B[B.length-1][4];if(neuf&&carnet)peinsCarnet(1)}redessine()}
 async function lire(){
  const n=++jeton,i=Q.i,mk=Q.m,p=psrc()*MN;charge=true;
  try{const l=await bougies(src(),Date.now()-800*p,Date.now()+p);if(n!==jeton)return;if(!l.length)throw Error('vide');
   recu=vu=Date.now();pose(l);plusVieux=l.length>=700;etatR=ws?.readyState===1?'direct':'releve';
   try{localStorage.setItem('cartes-graphe-vu',JSON.stringify({m:mk,i,t:vu,o:D,b:brut.slice(-260)}))}catch{}
  }catch(e){if(n!==jeton)return;etatR=B.length?'coupe':'panne'}finally{if(n===jeton)charge=false;peinsEtat();evenements();aligne()}
 }
 async function lireHeures(){const k=Q.m,h=mc().h,t=Date.now();try{const l=await bougies('1h',t-(h==='crypto'?1.2:16)*864e5,t+36e5);if(k!==Q.m)return;const x=l.filter(b=>b[0]+36e5<=t-864e5).pop();H=h==='ws'?K.clotures(l):h==='cme'?K.cloturesCME(l):x?[{t:x[0]+36e5,p:x[4]}]:[];peinsEtat();redessine();evenements()}catch{setTimeout(()=>{if(actif&&k===Q.m&&!H.length)lireHeures()},8000)}}
 async function avant(){
  if(charge||!plusVieux||!B.length)return;charge=true;const n=jeton,t=brut[0][0],p=psrc()*MN;
  try{const l=(await bougies(src(),t-800*p,t-1)).filter(b=>b[0]<t);if(n!==jeton)return;if(l.length<20)plusVieux=false;if(l.length)pose(l)}catch{plusVieux=false;setTimeout(()=>{if(n===jeton)plusVieux=true},8000)}finally{if(n===jeton)charge=false}
 }
 const abo=(o,s='subscribe')=>{if(ws?.readyState===1)ws.send(JSON.stringify({method:s,subscription:o}))};
 const aCarnet=()=>({type:'l2Book',coin:mc().co,...NIV[Q.p]}),aCours=()=>({type:'candle',coin:mc().co,interval:src()}),cleC=s=>[s.coin,s.nSigFigs||'',s.mantissa||''].join('|');
 const net2=d=>{if(d?.coin!==mc().co||!Array.isArray(d.levels)||d.levels.length<2)return null;const f=l=>l.filter(x=>+x.px>0&&+x.sz>=0).map(x=>[+x.px+D,+x.sz]);return{a:f(d.levels[0]),v:f(d.levels[1]),t:Date.now()}};
 const recoit=d=>{const c=net2(d);if(!c)return;carnet=c;if(mis('carnet'))redessine();peinsCarnet()};
 /* Le reste du carnet : trois regroupements plus larges, relus toutes les cinq secondes */
 async function lireProfil(){const m=Q.m;await Promise.all([2,3,4].map(async k=>{try{const c=net2(await demande({type:'l2Book',coin:mc().co,...NIV[k]}));if(m===Q.m&&c)profil[k]=c}catch{}}));if(m===Q.m&&actif){peinsCarnet(1);if(mis('carnet'))redessine()}}
 function ecoute(){
  if(!actif||document.hidden||ws&&ws.readyState<2)return;clearTimeout(tRe);
  if(!navigator.onLine){etatR=B.length?'coupe':'panne';peinsEtat();return}
  let w;try{w=ws=new WebSocket('wss://api.hyperliquid.xyz/ws')}catch{return reprise()}
  w.onopen=()=>{if(w!==ws)return w.close();okC='';abo(aCarnet());abo(aCours());if(recu&&Date.now()-recu>20000)lire();recu=Date.now()};
  w.onmessage=e=>{if(w!==ws)return;let m;try{m=JSON.parse(e.data)}catch{return}recu=Date.now();essais=0;
   if(m.channel==='subscriptionResponse'){if(m.data?.method==='subscribe'&&m.data.subscription?.type==='l2Book')okC=cleC(m.data.subscription)}
   else if(m.channel==='l2Book'){if(okC===cleC(aCarnet()))recoit(m.data)}
   else if(m.channel==='candle')for(const x of[].concat(m.data)){if(x?.s!==mc().co||x.i!==src()||!brut.length)continue;const b=net(x);if(!b)continue;const k=brut.length-1;vu=Date.now();if(brut[k][0]===b[0]){brut[k]=b;cours=b[4];refait();redessine()}else if(b[0]>brut[k][0])pose([b]);evenements(1)}
   if(etatR!=='direct'&&B.length){etatR='direct';peinsEtat()}else peinsPrix()};
  w.onclose=w.onerror=()=>{if(w===ws){ws=null;reprise()}};
 }
 function reprise(){if(!actif||document.hidden)return;if(etatR==='direct'){etatR='coupe';peinsEtat()}clearTimeout(tRe);tRe=setTimeout(ecoute,Math.min(30000,1000*2**essais++))}
 function coupe(){const w=ws;ws=null;clearTimeout(tRe);try{w?.close()}catch{}}
 /* Si la connexion continue ne passe pas, on relit toutes les cinq secondes */
 async function releve(){if(!actif||document.hidden||essais<3||ws?.readyState===1||!navigator.onLine)return;const n=jeton,g=Q.p;try{const [l,c]=await Promise.all([bougies(src(),Date.now()-3*psrc()*MN,Date.now()+psrc()*MN),demande(aCarnet())]);if(n!==jeton)return;vu=recu=Date.now();if(l.length)pose(l);if(g===Q.p)recoit(c);if(etatR!=='direct'){etatR='releve';peinsEtat()}evenements()}catch{if(etatR==='releve'){etatR='coupe';peinsEtat()}}}

 /* --- Delta : des bougies plus courtes que celles affichées, relues toutes les 15 secondes --- */
 const COURTE={'1m':'1m','3m':'1m','5m':'1m','15m':'3m','30m':'5m','1h':'15m','2h':'30m','4h':'1h','1d':'4h','1w':'1d'};
 let PT={k:'',l:[]},tDe=0,occ=false,deV=null,deK='';
 async function lireDelta(){clearTimeout(tDe);if(!actif||document.hidden)return;tDe=setTimeout(lireDelta,15000);if(!mis('delta')||occ||!navigator.onLine)return;occ=true;const k=Q.m+Q.i,i=COURTE[Q.i],mn=DUREES.find(d=>d[0]===i)?.[2]||240,t=Date.now(),plein=PT.k!==k;let l=null;
  try{l=(await bougies(i,plein?t-300*pas()*MN:PT.l[PT.l.length-1][0]-2*mn*MN,t+mn*MN)).map(b=>[b[0],b[1]-D,0,0,b[4]-D,b[5]])}catch{}finally{occ=false}
  if(k!==Q.m+Q.i){if(actif)lireDelta();return}if(!l?.length)return;const m=plein?new Map:new Map(PT.l.map(b=>[b[0],b]));for(const b of l)m.set(b[0],b);PT={k,l:[...m.values()].sort((a,b)=>a[0]-b[0])};deK='';redessine()}
 const leDelta=()=>{const k=[PT.k,PT.l.length,B.length,B[0]?.[0],B[B.length-1]?.[0]].join('|');if(k!==deK){deK=k;deV=PT.k===Q.m+Q.i?K.delta(B,PT.l):null}return deV};
 /* --- Gamma : niveaux publiés gratuitement par FlowMonkey, relus toutes les cinq minutes. Si la lecture est refusée, l'onglet montre leur module. --- */
 let GA=null,gaE='attente',tGa=0,gaT=0;
 const gammaOk=d=>{const n=x=>Number.isFinite(x)&&x>0?x:null,r={};for(const s of Array.isArray(d?.symbols)?d.symbols:[])if(['QQQ','SPY'].includes(s?.symbol)&&n(s.prev_close))r[s.symbol]={pc:s.prev_close,cw:n(s.call_wall),pw:n(s.put_wall),fl:n(s.flip),g:s.gamma==='short'?-1:s.gamma==='long'?1:0,net:Number.isFinite(s.net_gex)?s.net_gex:null,t:Date.parse(s.book_as_of||d.generated_at)||null};return Object.keys(r).length?r:null};
 async function lireGamma(){clearTimeout(tGa);if(!actif||document.hidden)return;tGa=setTimeout(lireGamma,300000);if(!mis('gamma')||Date.now()-gaT<60000)return;gaT=Date.now();const a=new AbortController(),t=setTimeout(()=>a.abort(),12000);
  try{const q=await fetch('https://api.flowmonkey.net/api/public/gamma-watch',{signal:a.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!q.ok)throw 0;const d=gammaOk(await q.json());if(!d)throw 0;GA=d;gaE='ok'}catch{gaE=GA?'ancien':'refus'}finally{clearTimeout(t)}redessine();textes()}
 const leGamma=()=>{const [s,k]=ETF[Q.m]||[],q=GA?.[s],o=Q.gm[s];if(!q&&o){const p=v=>v==null?null:v*k+D;return{s,m:1,g:0,t:o.t,l:[['Call wall',p(o.cw),o.cw],['Flip gamma',p(o.fl),o.fl],['Put wall',p(o.pw),o.pw]].filter(x=>x[1]!=null)}}if(!q)return null;const f=K.rapport(H.map(h=>({p:h.p-D})),q.pc,k);if(!f)return null;const p=v=>v==null?null:v*f+D;return{s,g:q.g,net:q.net,t:q.t,l:[['Call wall',p(q.cw),q.cw],['Flip gamma',p(q.fl),q.fl],['Put wall',p(q.pw),q.pw]].filter(x=>x[1]!=null)}};

 /* --- Calculs, refaits seulement quand les cours changent --- */
 let lourdK='',lourd=null,loinV='',dim=null;
 $('gLoin').onclick=()=>{const t=ouvT();if(t)planT(t);onglet('plan')};
 function calc(){
  if(C)return C;const c=B.map(b=>b[4]),A=K.atr(B);C={A,l:{},o:[],f:[],k:[]};const L=C.l;
  if(mis('vwap')||bon('vwap'))L.vwap=[K.vwap(B)];
  for(const k of['e9','e13','e20','e26','e50'])if(mis(k))L[k]=[K.mme(c,+k.slice(1))];
  for(const k of['m25','m350'])if(mis(k))L[k]=[K.mms(c,+k.slice(1))];
  for(const k of['d20','d10'])if(mis(k))L[k]=K.canal(B,+k.slice(1));
  if(mis('rsi'))C.rsi=K.rsi(c);if(mis('macd'))C.macd=K.macd(c);if(mis('adx'))C.adx=K.adx(B);
  /* Les calculs lourds ne dépendent presque pas du dernier prix : refaits à chaque nouvelle bougie, ou toutes les 4 secondes */
  const cl=[Q.m,Q.i,D,B.length,B[0]?.[0],B[B.length-1]?.[0],Q.ind.join(),Q.off.join(),Q.f.m,Q.r,JSON.stringify(Q.a[Q.m]||0),Math.floor(Date.now()/4000)].join('|');if(cl===lourdK)return Object.assign(C,lourd);
  if(mis('acc')){const n=B.length,q=Q.a[Q.m],i=q?Math.max(0,rang(q.d)):Math.max(0,n-200),z=q?.f?Math.max(0,rang(q.f)):n-1;if(z-i>=2)C.acc={i,z,vif:!q?.f,l:K.accumule(B.slice(i,z+1),Q.r)}}
  if(mis('fib'))C.fib=Q.f.m==='pivots'?K.pivotsFib(B,pas()):K.fibo(K.pivots(B),Q.f.m);
  if(mis('hvn')){const q=Q.a[Q.m],n=B.length,i=q?Math.max(0,rang(q.d)):Math.max(0,n-200),z=q?.f?Math.max(0,rang(q.f)):n-1;if(z-i>=20)C.hvn={i,l:K.hvn(B.slice(i,z+1))}}
  {const t=B.slice(0,-1);C.N=t.length>30?K.normale(t):0;C.z=C.N?K.zones(t,C.N):[]}if(bon('orb'))C.o=K.ouverture(B,pas());C.f=K.fausses(B,A);if(mis('kang'))C.k=K.kangourous(B);lourdK=cl;lourd={hvn:C.hvn,acc:C.acc,fib:C.fib,N:C.N,z:C.z,o:C.o,f:C.f,k:C.k};return C}
 const cle=m=>Object.keys(MARCHES).find(k=>MARCHES[k].re.test(m)),quandT=(d,h)=>new Date(`${d}T${h}`).getTime();
 /* o : écart entre le prix du courtier et celui de ce graphique. Sans lui, un contrat à échéance serait dessiné au mauvais endroit. */
 const mesTrades=()=>trades().filter(t=>mc().re.test(t.m)&&t.e!=null&&(!clos(t)||vise?.id===t.id)).map(t=>{const xf=t.f?quandT(...t.f.split('T')):null;if(!t.h&&!xf&&!long()&&clos(t)||rates.has(t.id)||t.o==null&&!D&&/ft$/i.test(t.m))return null;
  const o=(t.o??D)-D,p=v=>v==null?v:v-o,sl=!clos(t)&&t.sa!=null?t.sa:t.st;return{...t,e0:t.e,st0:sl,tp0:t.tp,e:p(t.e),st:p(sl),sr:p(t.st),tp:p(t.tp),sortie:p(t.x),x:!t.h&&!clos(t)&&!long()?null:t.h||!xf?quandT(t.d,t.h||'12:00'):null,xf,ouv:!clos(t)}}).filter(Boolean);
 /* Cale chaque trade sur la bougie de son heure : le courtier et Hyperliquid n'ont pas exactement le même prix. Au-delà de 3 % d'écart, on ne dessine pas. */
 const rates=new Set(),vusT=new Set();let cale=false;
 async function aligne(){if(cale||!actif)return;cale=true;try{for(const t of trades()){if(!mc().re.test(t.m)||t.o!=null||vusT.has(t.id+t.u))continue;const deb=t.h&&t.e!=null,q=deb?quandT(t.d,t.h):t.f&&t.x!=null?quandT(...t.f.split('T')):null,p=deb?t.e:t.x;if(!q||q>Date.now())continue;
   const m=Q.m,age=(Date.now()-q)/864e5,[i,w]=age<3?['1m',1]:age<16?['5m',5]:age<50?['15m',15]:age<200?['1h',60]:['1d',1440],l=await bougies(i,q-2*w*MN,q+w*MN);if(m!==Q.m)break;const b=l.filter(b=>b[0]<=q).pop();vusT.add(t.id+t.u);if(!b){rates.add(t.id);continue}
   const o=[0,calage()].find(o=>p-o>=b[3]-D&&p-o<=b[2]-D)??p-(b[2]+b[3])/2+D;if(Math.abs(o)>p*.03){rates.add(t.id);continue}rates.delete(t.id);ecart(t.id,+o.toFixed(6));if(vise?.id===t.id)decale(o)}apprends()}
  catch{setTimeout(aligne,8000)}finally{cale=false;redessine();evenements()}}
 /* Trade à montrer : le graphique recule jusqu'à lui, et l'échelle garde ses niveaux visibles */
 let vise=null;
 function vaVers(){if(!vise||vise.fait||!B.length)return;if(B[0][0]>vise.a){if(plusVieux){avant();return}if(B[0][0]>vise.z)return}
  const i=Math.max(0,rang(vise.a)),j=Math.max(i,rang(vise.z)),n=B.length;V.bw=Math.max(2,Math.min(10.5,plot*.5/(j-i+2)));V.off=Math.max(0,Math.round(n-1-(i+j)/2-plot/V.bw/2));vise.fait=1}
 function voir(t){const k=cle(t.m),d=t.h?quandT(t.d,t.h):null,f=t.f?quandT(...t.f.split('T')):null,a=d??f??quandT(t.d,'12:00'),z=f??(clos(t)?a:Date.now());if(!k)return false;
  const age=(Date.now()-Math.min(a,z))/864e5;let i=!d&&!f?'1d':age<4?'5m':age<14?'15m':age<60?'1h':age<250?'4h':'1d';if(z-a>9e7&&i==='5m')i='15m';
  bascule(k,i);if(t.o!=null)decale(t.o);vise={id:t.id,a:Math.min(a,z),z:Math.max(a,z)};if(actif){redessine();scrollTo({top:0,behavior:calm()?'instant':'smooth'})}else retour();return true}

 const rang=t=>{let a=0,b=B.length-1;if(b<0||t<B[0][0])return-1;while(a<b){const m=a+b+1>>1;B[m][0]<=t?a=m:b=m-1}return a};

 /* --- Dessin --- */
 const cv=$('gCv'),X=cv.getContext('2d'),rr=X.roundRect.bind(X),boite=$('gBoite');X.roundRect=(x,y,w,h,r)=>rr(x,y,w,h,PLAT?0:r);let voit={},W=0,HT=0,HP=0,plot=0,geo=null;
 const DR=58,BAS=24,SOUS=74,panneaux=()=>Object.keys(IND).filter(k=>IND[k][4]==='b'&&mis(k));
 function taille(){dim??=[boite.clientWidth,boite.clientHeight];W=dim[0];const pn=panneaux().length*SOUS+BAS;HP=plein?Math.max(130,dim[1]-pn):Math.max(300,Math.min(PLAT?1200:620,innerHeight-(PLAT?200:innerWidth<900?390:260)-Math.min(60,pn-BAS)));HT=HP+pn;const r=Math.min(3,devicePixelRatio||1);cv.style.height=HT+'px';const w=Math.round(W*r),h=Math.round(HT*r);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}X.setTransform(r,0,0,r,0,0);plot=W-DR}
 const redessine=()=>{sale=true;if(!rafId&&actif)rafId=requestAnimationFrame(()=>{rafId=0;if(sale)peins()})};
 const borne=()=>{if(!Number.isFinite(V.off))V.off=0;const vis=plot/V.bw;V.off=Math.max(0,Math.min(V.off,Math.max(0,B.length-Math.min(vis*.6,B.length))))};
 function cylindre(x,w,a,h,s){ // corps en volume : dégradé en travers, chapeau et fond arrondis
  if(PLAT){X.fillStyle=CORPS[s][0];X.fillRect(x,a,w,Math.max(1.2,h));return}const c=CORPS[s],R=w/2,ry=w>=6?Math.min(R*.34,h/2):0;X.save();X.translate(x,0);
  if(w>=3.5){const g=(CORPS['g'+s+w.toFixed(1)]??=(()=>{const g=X.createLinearGradient(0,0,w,0);[[0,1],[.1,0],[.27,2],[.42,0],[.78,1],[.94,3],[1,1]].forEach(([p,k])=>g.addColorStop(p,c[k]));return g})());X.fillStyle=g}else X.fillStyle=c[0];
  if(ry>.7){X.beginPath();X.moveTo(0,a+ry);X.lineTo(0,a+h-ry);X.ellipse(R,a+h-ry,R,ry,0,Math.PI,0,true);X.lineTo(w,a+ry);X.ellipse(R,a+ry,R,ry,0,0,Math.PI,true);X.fill();
   X.fillStyle=c[s>0?2:3];X.globalAlpha=.9;X.beginPath();X.ellipse(R,a+ry,R*.94,ry*.86,0,0,7);X.fill();X.globalAlpha=1}
  else X.fillRect(0,a,w,Math.max(1.2,h));X.restore()}
 const texte=(t,x,y,c=DOUX,al='left',f='500 12px')=>{X.font=f+' '+FT;X.textAlign=al;X.textBaseline='middle';X.lineWidth=4;X.lineJoin='round';X.strokeStyle=FOND;X.strokeText(t,x,y);X.fillStyle=c;X.fillText(t,x,y)};
 const etiquette=(t,y,f,c,s)=>{X.font='600 12px '+FT;const h=s?32:20;X.fillStyle=f;X.beginPath();X.roundRect(plot+2,y-10,DR-4,h,5);X.fill();X.fillStyle=c;X.textAlign='center';X.textBaseline='middle';X.fillText(t,plot+DR/2,y+.5);if(s){X.font='500 11px '+FT;X.fillText(s,plot+DR/2,y+13)}};
 const trait=(x1,y1,x2,y2,c,w=1,d=[])=>{X.strokeStyle=c;X.lineWidth=w;X.setLineDash(d);X.beginPath();X.moveTo(x1,y1);X.lineTo(x2,y2);X.stroke();X.setLineDash([])};
 const ronds=e=>{const m=10**Math.floor(Math.log10(e)),r=e/m;return m*(r<1.5?1:r<3.5?2:r<7.5?5:10)};
 function courbe(v,Y,c,w=1.8,d=[]){X.strokeStyle=c;X.lineWidth=w;X.lineJoin='round';X.setLineDash(d);X.beginPath();let on=false;for(let i=geo.a;i<=geo.z;i++){if(v[i]==null){on=false;continue}on?X.lineTo(geo.x(i),Y(v[i])):X.moveTo(geo.x(i),Y(v[i]));on=true}X.stroke();X.setLineDash([])}
 function peins(){
  sale=false;if(!actif)return;taille();X.clearRect(0,0,W,HT);const n=B.length;$('gVide').hidden=!!n;$('gZone').hidden=!n;if(!n)return;vaVers();borne();
  $('gZone').style.top=HP-50+'px';const c=calc(),bw=V.bw,marge=V.off<=0?Math.min(6,48/bw+1):0,xr=n-1-V.off+marge,x=i=>plot-(xr-i)*bw,a=Math.max(0,Math.floor(xr-plot/bw)-1),fin=Math.min(n-1,Math.ceil(xr));geo={a,z:fin,x,xr};voit={};
  if(a<60)avant();let encore=false;
  let hi=-1/0,lo=1/0;for(let i=a;i<=fin;i++){hi=Math.max(hi,B[i][2]);lo=Math.min(lo,B[i][3])}
  const T=mesTrades(),et=hi-lo||hi*.001,HI=hi,LO=lo;for(const t of T)if(t.ouv&&V.off<=0)for(const p of[t.e,t.st,t.tp])if(p!=null&&p<HI+2*et&&p>LO-2*et){hi=Math.max(hi,p);lo=Math.min(lo,p)}
  {const t=vise?.fait&&T.find(t=>t.id===vise.id);if(t&&vise.z>=B[a][0]&&vise.a<=B[fin][0]+pas()*MN)for(const p of[t.e,t.st,t.tp,t.sortie])if(p!=null){hi=Math.max(hi,p);lo=Math.min(lo,p)}}
  for(const p of PL?[PL.e,PL.st,PL.tp]:EZ?[EZ.b,EZ.h]:[])if(p!=null){hi=Math.max(hi,p+D);lo=Math.min(lo,p+D)}
  const pad=(hi-lo||hi*.001)*.1;hi+=pad;lo-=pad;if(V.ech)({hi,lo}=V.ech);else if(!gel){const k=Q.m+Q.i+D,e=V.vue,t=hi-lo;if(e&&e.k===k&&!calm()&&hi<e.hi+3*t&&lo>e.lo-3*t&&(e.hi-e.lo)<t*4){const dt=Math.min(64,performance.now()-e.t),f=1-Math.exp(-dt/70);if(Math.abs(hi-e.hi)+Math.abs(lo-e.lo)>t*.004){hi=e.hi+(hi-e.hi)*f;lo=e.lo+(lo-e.lo)*f;encore=true}}V.vue={k,hi,lo,t:performance.now()}}if(gel)({hi,lo}=gel);const HAUTP=plein?50:54,BASP=52,Y=p=>HAUTP+(hi-p)/(hi-lo)*(HP-HAUTP-BASP);geo.H=HP-HAUTP-BASP;geo.Y=Y;geo.hi=hi;geo.lo=lo;$('gEch').style.height=HP+'px';$('gAuto').style.top=HP-50+'px';$('gAuto').hidden=!V.ech;cv.style.touchAction=V.ech?'none':'';geo.prix=y=>hi-(y-HAUTP)/(HP-HAUTP-BASP)*(hi-lo);
  /* échelles */
  const e=ronds((hi-lo)/5);for(let p=Math.ceil(lo/e)*e;p<hi;p+=e){trait(0,Y(p),plot,Y(p),'#ffffff10');texte(nb(p,dec(e)),plot+DR-7,Y(p),DOUX,'right')}
  temps(a,fin,x);
  X.save();X.beginPath();X.rect(0,0,plot,HP);X.clip();
  /* zones : les siennes en bleu, celles du marché en beige */
  for(const q of toutesZ()){const y1=Y(q.h),y2=Y(q.b);if(y2<0||y1>HP)continue;const k=q.id?'#82b1ff':DOUX;X.fillStyle=k;X.globalAlpha=q.id?.2:.11;X.fillRect(0,y1,plot,Math.max(2,y2-y1));X.globalAlpha=1;trait(0,y1,plot,y1,k+(q.id?'':'70'),1,q.id?[]:[2,4]);trait(0,y2,plot,y2,k+(q.id?'':'70'),1,q.id?[]:[2,4]);if(q!==EZ&&!PL&&(q.id||!c.acc))texte(nomZ(q),8,Math.max(8,Math.min(HP-60,y1-9)),k,'left','600 12px')}
  /* carte d'accumulation : la chaleur sous les bougies, le profil au début de la période */
  if(c.acc?.l){const {i,z,vif,l}=c.acc,x1=Math.max(0,x(i)-bw/2),x2=vif?plot:Math.min(plot,x(z)+bw/2);if(x2>x1){const top=l.reduce((a,q)=>q.v>a.v?q:a);for(const q of l){const y1=Y(q.h),e=Math.max(1,Y(q.b)-y1),[k,o]=teinte(q.r);X.fillStyle=k;X.globalAlpha=o;X.fillRect(x1,y1,x2-x1,e);X.globalAlpha=.42;X.fillRect(x1,y1+.5,Math.max(1,q.r*Math.min(66,(x2-x1)*.4)),Math.max(1,e-1))}X.globalAlpha=1;const y=Y((top.b+top.h)/2);trait(x1,y,x2,y,IND.acc[2],1.6)}
   for(const [t,q] of[['Début',i],...(vif?[]:[['Fin',z]])]){const u=x(q);if(Q.a[Q.m]&&u>0&&u<plot){trait(u,0,u,HP,IND.acc[2]+'90',1,[3,3]);texte(t,Math.max(20,Math.min(plot-20,u)),HP-62,IND.acc[2],'center','600 12px')}}}
  /* HVN et gamma : des lignes sous les bougies, leurs noms par-dessus */
  const noms=[];if(c.hvn)c.hvn.l.forEach((q,k)=>{const y=Y(q.p),x1=Math.max(0,x(c.hvn.i));if(x1>=plot)return;const y1=Y(q.h);X.fillStyle=IND.hvn[2];X.globalAlpha=k?.08:.13;X.fillRect(x1,y1,plot-x1,Math.max(2,Y(q.b)-y1));X.globalAlpha=1;trait(x1,y,plot,y,IND.hvn[2],k?1.2:2.2);noms.push([k?'HVN':'HVN principal',q.p,IND.hvn[2],76])});
  const gam=mis('gamma')?leGamma():null;if(gam)for(const [t,p] of gam.l){trait(0,Y(p),plot,Y(p),IND.gamma[2],1.8,t==='Flip gamma'?[2,4]:[9,4]);noms.push([t,p,IND.gamma[2],Math.max(plot*.36,150)])}
  /* carnet, au bord droit */
  const murs=[],cw=plein?90:54;
  if(mis('carnet')&&V.off<=0){const L=[0,1,2,3,4].map(k=>[pal(k),k===Q.p&&carnet||profil[k]]).filter(q=>q[1]),px=s=>Math.abs(Y(0)-Y(s)),[s,cc]=L.find(q=>px(q[0])>=4)||L[L.length-1]||[];if(cc){const pr=px(s),gr=Math.max(1,Math.ceil(7/pr)),R={};for(const [l,k] of[[cc.a,1],[cc.v,-1]])for(const [p,q] of l){if(p<lo||p>hi)continue;const n=Math.floor(p/(s*gr)),c=n+'/'+k;(R[c]??={p:(n+.5)*s*gr,q:0,k}).q+=q*p}
   const l=Object.values(R),m=Math.max(...l.map(q=>q.q),1e-9),h=Math.max(3,Math.min(16,pr*gr-1.5));for(const q of l){const w=Math.max(2,q.q/m*cw);X.fillStyle=q.k>0?ACHAT:VENTE;X.globalAlpha=q.q>m*.6?.6:.32;X.beginPath();X.roundRect(plot-w,Y(q.p)-h/2,w,h,[Math.min(4,h/2),0,0,Math.min(4,h/2)]);X.fill()}X.globalAlpha=1;
   for(const k of[1,-1]){const t=l.filter(q=>q.k===k).sort((a,b)=>b.q-a.q)[0];if(t&&t.q>m*.25)murs.push([mont(t.q),t.p,k])}}}
  /* annonces */
  if(mis('news')){let px=-99;for(const q of K.ANNONCES){if(q.t<B[a][0]||q.t>B[fin][0]+pas()*MN*(marge+1))continue;const i=q.t>B[n-1][0]?n-1+(q.t-B[n-1][0])/(pas()*MN):rang(q.t),q1=x(i);trait(q1,70,q1,HP,IND.news[2],1,[2,4]);if(q1-px>66){texte(q.c,Math.max(26,Math.min(plot-26,q1)),50,IND.news[2],'center','600 12px');px=q1}else texte(q.c,Math.max(26,Math.min(plot-26,q1)),64,IND.news[2],'center','600 12px')}}
  /* clôtures de Wall Street */
  if(mis('veille'))H.forEach((q,j)=>{const f=H[j+1]?.t??1/0;if(f<B[a][0]||q.t>B[fin][0]+pas()*MN)return;const x1=q.t<=B[a][0]?0:x(rang(q.t)),x2=f===1/0?plot:x(rang(f));if(x2-x1>4)voit.c=1,trait(x1,Y(q.p),x2,Y(q.p),ENCRE+'b0',1.2,[7,4])});
  /* première fourchette */
  if(mis('orb'))for(const o of c.o){if(o.h<o.l)continue;const f=rang(o.fin-1),x1=x(o.i)-bw/2,x2=o.fin>B[n-1][0]+pas()*MN?plot:x(f)+bw/2;if(x2<0||x1>plot)continue;voit.o=1;X.fillStyle='#7fe3ff14';X.fillRect(x1,Y(o.h),x2-x1,Y(o.l)-Y(o.h));for(const p of[o.h,o.l])trait(x1,Y(p),x2,Y(p),IND.orb[2],1.2)}
  /* lignes sous les bougies pour les canaux, dessus pour les moyennes */
  for(const k of['d20','d10'])if(mis(k))for(const v of c.l[k])courbe(v,Y,IND[k][2],1.5,k==='d10'?[3,3]:[]);
  const w=Math.max(1,Math.min(bw*.76,bw-1)),wm=Math.max(1,w*.15);
  for(let i=a;i<=fin;i++){const b=B[i],s=b[4]>=b[1]?1:-1,q=x(i),y1=Y(Math.max(b[1],b[4])),y2=Y(Math.min(b[1],b[4]));X.fillStyle=w<4||PLAT?CORPS[s][0]:'#a08c81';X.fillRect(q-wm/2,Y(b[2]),wm,Y(b[3])-Y(b[2]));cylindre(q-w/2,w,y1,Math.max(1.5,y2-y1),s)}
  for(const k of['vwap','e9','e13','e20','e26','e50','m25','m350'])if(mis(k))for(const v of c.l[k])courbe(v,Y,IND[k][2],k==='vwap'?2.4:1.8,k[0]==='m'?[8,3]:[]);
  /* Fibonacci */
  let fibE=[];if(c.fib){const k=IND.fib[2],f=c.fib,x1=Math.max(0,x(Q.f.m==='pivots'?f.i:f.B.i)),N=[...f.n].sort((a,b)=>b[1]-a[1]);
   if(Q.f.m!=='pivots'){trait(x(f.A.i),Y(f.A.p),x(f.B.i),Y(f.B.p),k+'b0',1.4,[4,4]);trait(x(f.B.i),Y(f.B.p),x(f.C.i),Y(f.C.p),k+'b0',1.4,[4,4]);
    if(Q.f.t){const e=f.C.i-f.B.i;for(const t of K.TEMPS){const u=x(f.B.i+e*t);if(u>0&&u<plot){trait(u,0,u,HP,'#4fc3ff70',1,[2,5]);texte(String(t),u,HP-78,'#4fc3ff','center','600 12px')}}}
    for(const [t,q] of[['A',f.A],['B',f.B],['C',f.C]])texte(t,x(q.i),Y(q.p)-q.s*11,k,'center','700 13px')}
   for(const [l,p] of N){const y=Y(p);if(y<0||y>HP)continue;trait(x1,y,plot,y,k+(l===1||l===0||l==='P'?'':'a0'),l===1||l===0||l==='P'?1.8:1.2);fibE.push([typeof l==='number'?nb(l,3).replace(/,?0+$/,'')||'0':l,p,y])}}
  /* repères */
  const pris={};const marque=(i,s,t,k)=>{if(i<a||i>fin)return;const u=s>0?-1:1,j=pris[i+'/'+u]=(pris[i+'/'+u]||0)+1,y=Y(s>0?B[i][2]:B[i][3])+u*(15+(j-1)*21);X.fillStyle=k;X.beginPath();X.arc(x(i),y,9,0,7);X.fill();X.beginPath();X.moveTo(x(i)-4,y+(-u)*7.5);X.lineTo(x(i)+4,y-u*7.5);X.lineTo(x(i),y-u*13);X.fill();X.font='700 12px '+FT;X.textAlign='center';X.textBaseline='middle';X.fillStyle=FOND;X.fillText(t,x(i),y+.5)};
  if(mis('fausse'))for(const f of c.f)if(f.i>=a&&f.i<=fin){trait(x(f.i)-bw*5,Y(f.p),x(f.i)+bw/2,Y(f.p),IND.fausse[2],1.4);marque(f.i,f.s,'F',IND.fausse[2])}
  if(mis('orb'))for(const o of c.o)if(o.k!=null)marque(o.k,-o.s,'O',IND.orb[2]);
  if(mis('kang'))for(const k of c.k)marque(k.i,k.s,'K',IND.kang[2]);
  /* mes trades */
  let etq=[];const hors=[];for(const t of T){if(PL&&PL.id===t.id)continue;
   /* Trade en cours : ses trois niveaux sur toute la largeur, chacun avec son étiquette. Ceux qui sont hors de l'écran vont dans le bouton du bas. */
   if(t.ouv){const x1=t.x==null?0:Math.max(0,x(rang(t.x)));if(x1>plot)continue;const vus=[];for(const [nom,p,k,p0] of[['TP',t.tp,'#5fdcb8',t.tp0],['SL',t.st,'#ff8a82',t.st0],[t.s>0?'Achat':'Vente',t.e,ENCRE,t.e0]])if(p!=null){const y=Y(p);if(y<HAUTP-8||y>HP-12){hors.push([nom,p0,y<HAUTP]);continue}trait(x1,y,plot,y,k,1.8,k===ENCRE?[]:[6,4]);vus.push([nom,p0,k,y])}
    vus.sort((a,b)=>a[3]-b[3]);let py=-99;for(const [nom,p,k,y] of vus){const c=Math.max(py+24,y),m=`${nom} ${fp(p)}`;py=c;X.font='600 13px '+FT;const l=X.measureText(m).width+18,g=Math.max(10,Math.min(plot-l-6,x1+10));X.fillStyle=FOND;X.strokeStyle=k;X.lineWidth=1.5;X.beginPath();X.roundRect(g,c-11,l,22,11);X.fill();X.stroke();texte(m,g+9,c,k,'left','600 13px')}continue}
const der=B[n-1][0]+pas()*MN,ref=t.x??t.xf,i=rang(ref);if(i<0||ref>der)continue;
   const xs=t.xf!=null&&t.xf<=der?x(Math.max(0,rang(t.xf))):null,x1=t.x!=null?x(i):xs-Math.max(60,bw*6),x2=t.ouv?plot:xs!=null?Math.max(xs,x1):Math.min(plot,x1+Math.max(60,bw*8));if(x2<0||x1>plot)continue;
   const k=t.s>0?OR:FEU,gain=t.r!=null?t.r:t.sortie!=null?t.s*(t.sortie-t.e):0,kf=gain>0?'#5fdcb8':gain<0?'#ff8a82':DOUX,court=x2-x1<70;
   trait(x1,Y(t.e),x2,Y(t.e),ENCRE,1.6,t.x==null?[3,4]:[]);if(t.st!=null)trait(x1,Y(t.st),x2,Y(t.st),'#ff8a82',1.6,[5,4]);if(t.tp!=null)trait(x1,Y(t.tp),x2,Y(t.tp),'#5fdcb8',1.6,[5,4]);
   if(!t.ouv&&t.sortie!=null){if(xs!=null){trait(x1,Y(t.e),x2,Y(t.sortie),kf,1.8,[2,4]);X.fillStyle=kf;X.strokeStyle=FOND;X.lineWidth=2;X.beginPath();X.arc(x2,Y(t.sortie),6,0,7);X.fill();X.stroke()}else trait(x1,Y(t.sortie),x2,Y(t.sortie),DOUX,1.4,[1,4]);
    const bas=t.sortie<t.e;texte('Sortie',xs!=null?Math.min(plot-42,x2+11):x2-4,Y(t.sortie)+(xs!=null?bas?8:-8:-8),xs!=null?kf:DOUX,xs!=null?'left':'right','600 12px')}
   if(t.x!=null){X.fillStyle=k;X.strokeStyle=FOND;X.lineWidth=2;X.beginPath();const y=Y(t.e),u=t.s;X.moveTo(x1,y);X.lineTo(x1-8,y+u*14);X.lineTo(x1+8,y+u*14);X.closePath();X.stroke();X.fill();
    texte(t.s>0?'Achat':'Vente',court&&!t.ouv?Math.max(40,x1-11):Math.max(4,Math.min(plot-40,x1+10)),y+u*14,ENCRE,court&&!t.ouv?'right':'left','600 12px')}
   else texte(t.s>0?'Achat':'Vente',Math.max(4,x1),Y(t.e)+(t.sortie<t.e?-9:9),ENCRE,'left','600 12px');
   const colle=p=>!t.ouv&&t.sortie!=null&&Math.abs(Y(p)-Y(t.sortie))<22;if(t.st!=null&&!colle(t.st))texte('SL',Math.max(4,Math.min(plot-34,x1+10)),Y(t.st)+(t.s>0?10:-10),'#ff8a82','left','600 12px');if(t.tp!=null&&!colle(t.tp))texte('TP',Math.max(4,Math.min(plot-34,x1+10)),Y(t.tp)+(t.s>0?-10:10),'#5fdcb8','left','600 12px');
   }
  if(PL){const e=Y(PL.e+D);for(const [p,k] of[[PL.tp,'#5fdcb8'],[PL.st,'#ff8a82']])if(p!=null){const y=Y(p+D);X.fillStyle=k;X.globalAlpha=.1;X.fillRect(0,Math.min(e,y),plot,Math.abs(e-y));X.globalAlpha=1;trait(0,y,plot,y,k,2)}trait(0,e,plot,e,ENCRE,2)}
  for(const [t,p,k] of murs){const y=Y(p);if(y>HAUTP-10&&y<HP-20&&!(c.fib&&c.fib.n.some(q=>Math.abs(Y(q[1])-8-y)<14)))texte(t,plot-cw-6,y,k>0?ACHAT:VENTE,'right','600 12px')}
  {const pris=[];for(const [t,p,k,u] of noms.sort((a,b)=>Y(a[1])-Y(b[1]))){const y=Y(p);if(y<HAUTP-4||y>HP-6)continue;let v=y-8;const q=pris.find(z=>z[0]===u&&Math.abs(z[1]-v)<14);if(q)v=q[1]+14;pris.push([u,v]);texte(`${t} ${nb(p)}`,u,v,k,'left','600 12px')}}
  /* étiquettes de Fibonacci par-dessus les bougies, sans se marcher dessus */
  {let py=-99;for(const [l,p,y] of fibE)if(y-py>=15&&y>8&&y<HP-6){texte(`${l}  ${nb(p)}`,plot-6,y-8,IND.fib[2],'right','600 12px');py=y}}
  {const h=hors.length&&!PL&&!EZ?`<span>${hors.map(([n,p,u])=>`<i>${n} <b>${u?'↑':'↓'} ${fp(p)}</b></i>`).join('')}</span>`:'',e=$('gLoin');if(loinV!==h){loinV=h;e.innerHTML=h;e.hidden=!h}e.style.top=HP-98+'px'}
  X.restore();
  sousPanneaux(c,a,fin,x,w);
  /* sélection */
  if(sel){const i=rang(sel);if(B[i]?.[0]===sel&&i>=a&&i<=fin){trait(x(i),0,x(i),HT-BAS,ENCRE+'80',1,[3,3]);trait(0,Y(B[i][4]),plot,Y(B[i][4]),ENCRE+'80',1,[3,3]);if(Y(B[i][4])>8&&Y(B[i][4])<HP-8)etiquette(nb(B[i][4]),Y(B[i][4]),PLAT?'#323b45':'#6b5c55',ENCRE)}}
  const yc=Math.max(10,Math.min(HP-24,Y(B[n-1][4]))),pr=[[yc,yc+12]],loin=q=>{for(let k=0;k<8;k++){const z=pr.find(([a,b])=>q>a-21&&q<b+21);if(!z)break;q=q<(z[0]+z[1])/2&&z[0]-21.5>10?z[0]-21.5:z[1]+21.5}pr.push([q,q]);return q};for(const t of etq){if(Y(t.e)>14&&Y(t.e)<HP-6)etiquette(nb(t.e),loin(Y(t.e)),ENCRE,FOND);for(const [p,c] of[[t.st,'#ff8a82'],[t.tp,'#5fdcb8']])if(p!=null){const q=Y(p);etiquette((q<14?'↑ ':q>HP-14?'↓ ':'')+nb(p),loin(Math.max(14,Math.min(HP-14,q))),c,FOND)}}
  /* dernier prix, avec le temps qui reste à la bougie */
  const d=B[n-1],y=Math.max(10,Math.min(HP-24,Y(d[4]))),m=d[4]>=d[1]?OR:FEU;if(Y(d[4])>0&&Y(d[4])<HP)trait(0,Y(d[4]),plot,Y(d[4]),m+'90',1,[2,3]);
  const reste=Math.max(0,d[0]+pas()*MN-Date.now());etiquette(nb(d[4]),y,m,FOND,etatR==='direct'&&!long()&&reste<pas()*MN?reste>=36e5?`${Math.floor(reste/36e5)}h${z(Math.floor(reste/MN)%60)}`:`${Math.floor(reste/MN)}:${z(Math.floor(reste/1000)%60)}`:'');
  $('gFin').hidden=V.off<=0;legende(c);poignees(Y);clearTimeout(tPan);if(gl?.m||gp||elan)tPan=setTimeout(textes,160);else textes();if(encore)redessine()
 }
 const teinte=q=>q>=.53?['#4fd1b5',.06+.14*q]:q>.37?['#5b86c9',.1]:['#3b3f8f',.07];
 /* Les textes attendent la fin du geste : le doigt passe d'abord */
 let tPan=0,elan=0,plein=false,gl=null;const textes=()=>{if(!actif||!B.length)return;const c=calc();peinsOut(c);peinsPlan()};
 function temps(a,fin,x){
  const P=pas(),y=HT-BAS/2,p=[5,15,30,60,120,240,480].find(s=>s/P*V.bw>=62&&s>=P);let px=-99;
  for(let i=a;i<=fin;i++){const d=new Date(B[i][0]),av=B[i-1]&&new Date(B[i-1][0]);let t='';
   if(long()){if(av&&av.getUTCMonth()!==d.getUTCMonth())t=MO[d.getUTCMonth()]+(d.getUTCMonth()?'':' '+d.getUTCFullYear())}
   else if(av&&av.getDate()!==d.getDate())t=`${JR[d.getDay()]} ${d.getDate()}`;else if(p&&(d.getHours()*60+d.getMinutes())%p===0)t=heure(d);
   if(!t)continue;const q=x(i);if(q<22||q>plot-10||q-px<58)continue;px=q;trait(q,0,q,HT-BAS,'#ffffff0a');texte(t,q,y,DOUX,'center')}
 }
 function sousPanneaux(c,a,fin,x,w){
  panneaux().forEach((k,j)=>{const y0=HP+j*SOUS+8,h=SOUS-14;trait(0,HP+j*SOUS+1,W,HP+j*SOUS+1,TRAIT);X.save();X.beginPath();X.rect(0,y0-6,plot,h+12);X.clip();let der='';
   const ech=(l,u)=>v=>y0+(u-v)/((u-l)||1)*h,ext=(...v)=>{let l=1/0,u=-1/0;for(const s of v)for(let i=a;i<=fin;i++)if(s[i]!=null){l=Math.min(l,s[i]);u=Math.max(u,s[i])}return l>u?[0,1]:[l,u]};const i=sel?Math.max(0,rang(sel)):B.length-1;
   if(k==='vol'){const v=B.map(b=>b[5]),[,u]=ext(v),Y=ech(0,u);for(let q=a;q<=fin;q++){X.fillStyle=B[q][4]>=B[q][1]?VU:VD;X.fillRect(x(q)-w/2,Y(v[q]),w,y0+h-Y(v[q]))}der=`Volume ${nb(v[i]*B[i][4]/1e6,2)} M$`}
   if(k==='delta'){const v=leDelta(),[l,u]=v?ext(v):[0,1],m=Math.max(-l,u,1e-9),Y=ech(-m,m);trait(0,Y(0),plot,Y(0),'#ffffff2e');if(v)for(let q=a;q<=fin;q++)if(v[q]!=null){const y=Y(v[q]);X.fillStyle=v[q]>=0?ACHAT:VENTE;X.fillRect(x(q)-w/2,Math.min(y,Y(0)),w,Math.max(1,Math.abs(y-Y(0))))}der=`Delta ${v?.[i]==null?'–':(v[i]>0?'+':v[i]<0?'−':'')+mont(Math.abs(v[i]*B[i][4]))}`}
   if(k==='rsi'){const Y=ech(0,100);for(const q of[30,70])trait(0,Y(q),plot,Y(q),'#ffffff2e',1,[3,4]);courbe(c.rsi,Y,IND.rsi[2]);der=`RSI ${c.rsi[i]==null?'–':nb(c.rsi[i],0)}`}
   if(k==='atr'){const [l,u]=ext(c.A);courbe(c.A,ech(l-(u-l)*.1,u+(u-l)*.1),IND.atr[2]);der=`ATR ${c.A[i]==null?'–':nb(c.A[i],dg()||(c.A[i]<20?1:0))+mc().u}`}
   if(k==='macd'){const [l,u]=ext(...c.macd),Y=ech(Math.min(l,0),Math.max(u,0)),s=c.macd[2];for(let q=a;q<=fin;q++)if(s[q]!=null){X.fillStyle=s[q]>=0?VU:VD;X.fillRect(x(q)-w/2,Math.min(Y(0),Y(s[q])),w,Math.max(1,Math.abs(Y(s[q])-Y(0))))}courbe(c.macd[0],Y,IND.macd[2]);courbe(c.macd[1],Y,ENCRE,1.4,[4,3]);der=`MACD ${c.macd[0][i]==null?'–':nb(c.macd[0][i],dg()+1)}`}
   if(k==='adx'){const [,u]=ext(...c.adx),Y=ech(0,Math.max(50,u));trait(0,Y(25),plot,Y(25),'#ffffff2e',1,[3,4]);courbe(c.adx[1],Y,'#5fdcb8',1.1);courbe(c.adx[2],Y,'#ff8a82',1.1);courbe(c.adx[0],Y,IND.adx[2],2);const v=c.adx[0][i];der=`ADX ${v==null?'–':nb(v,0)}`}
   X.restore();texte(der,8,y0+4,ENCRE,'left','600 12px')})}
 let legV='';function legende(c){const i=sel?Math.max(0,rang(sel)):B.length-1;let h='';
  if(sel&&B[i]?.[0]===sel){const b=B[i];h=`<b>${Q.i==='1w'?'Semaine du '+leJour(b[0]):Q.i==='1d'?leJour(b[0]):quand(b[0]).replace(/^à /,'')}</b> <span>ouverture ${nb(b[1])}</span> <span>haut ${nb(b[2])}</span> <span>bas ${nb(b[3])}</span> <span>clôture ${nb(b[4])}</span>`}
  $('gLeg').hidden=!h;
  if(h!==legV)$('gLeg').innerHTML=legV=h;puces(c,i)}
 const COURT={hvn:'HVN',gamma:'Gamma',delta:'Delta',fausse:'Fausses cassures',orb:'Ouverture',kang:'Kangourou',veille:'Dernière clôture',news:'Annonces',carnet:'Carnet',vwap:'VWAP',vol:'Volume',rsi:'RSI',macd:'MACD',atr:'ATR',acc:'Accumulation',fib:'Fibonacci',adx:'ADX',m25:'Simple 25',m350:'Simple 350',d20:'Canal 20',d10:'Canal 10'};
 let pucK='';function puces(c,i){const L=[...new Set(['hvn','gamma','delta','acc','fib','vwap','carnet',...Object.keys(IND)])].filter(k=>Q.ind.includes(k)&&bon(k)),k=L.join()+Q.off.join()+plein,P=$('gPuces');
  if(k!==pucK){pucK=k;const on=L.filter(k=>!Q.off.includes(k)).length;P.innerHTML=(L.length>1?`<button type="button" class="pu tt" data-pu="*" aria-label="${on?'Masquer tous les indicateurs':'Afficher tous les indicateurs'}"><span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="2.800"/>${on?'':'<path d="M4 20L20 4"/>'}</svg></span></button>`:'')+L.map(k=>`<button type="button" class="pu" data-pu="${k}" aria-pressed="${!Q.off.includes(k)}"><span><i style="background:${IND[k][2]}"></i>${esc(COURT[k]||IND[k][0])}<b></b></span></button>`).join('')+(plein?'':'<button type="button" class="pu" data-pu="+" aria-haspopup="dialog" aria-label="Choisir les indicateurs"><span>+</span></button>')}
  if(gl?.m||elan)return;for(const e of P.children){const v=c.l[e.dataset.pu]?.[0]?.[i],t=v!=null&&e.dataset.pu[0]!=='d'&&mis(e.dataset.pu)?nb(v):'',b=e.querySelector('b');if(b&&b.textContent!==t)b.textContent=t}}
 $('gPuces').addEventListener('click',e=>{const k=e.target.closest('[data-pu]')?.dataset.pu;if(!k)return;if(k==='+')return $('gInd').click();const L=Q.ind.filter(bon);if(k==='*')Q.off=L.some(k=>!Q.off.includes(k))?[...new Set([...Q.off,...L])]:Q.off.filter(k=>!L.includes(k));else Q.off=Q.off.includes(k)?Q.off.filter(q=>q!==k):[...Q.off,k];lireDelta();lireGamma();const x=$('gPuces').scrollLeft;C=null;garde();redessine();requestAnimationFrame(()=>{$('gPuces').scrollLeft=x;$('gPuces').querySelector(`[data-pu="${k}"]`)?.focus({preventScroll:true})})})

 /* --- Zones et plan --- */
 /* Une décimale de plus pour les devises, où une zone est très étroite */
 const dp=()=>dg()>=4?dg()+1:dg();
 const mesZ=()=>(Q.z[Q.m]||[]).filter(q=>q.id!==EZ?.id).concat(EZ||[]).map(q=>({id:q.id,b:q.b+D,h:q.h+D})),fp=(x,q)=>nb(x,q??dp()),entre=q=>`${fp(q.b)} à ${fp(q.h)}`;
 /* Zones retenues : les siennes d'abord, puis deux zones du marché de chaque côté du prix si elles ne les recouvrent pas */
 function toutesZ(tout){const m=mesZ();if(!Q.zm||!B.length)return m;const a=calc().z.filter(q=>!m.some(z=>q.b<z.h&&q.h>z.b)),p=B[B.length-1][4];if(tout)return m.concat(a);const i=a.findIndex(q=>q.h>p),k=i<0?a.length:i;return m.concat(a.slice(Math.max(0,k-2),k+2))}
 const nomZ=q=>q.id?'Ma zone':q.nom==='haut'?'Ancien plus haut':q.nom==='bas'?'Ancien plus bas':`Zone, ${q.n} touches`,laZ=q=>(q.id?'ta zone':q.nom==='haut'?'l’ancien plus haut':q.nom==='bas'?'l’ancien plus bas':'la zone')+` de ${entre(q)}`,deZ=q=>laZ(q).replace(/^la /,'de la ').replace(/^ta /,'de ta ').replace(/^l’/,'de l’');
 const monT=()=>PL?.id&&trades().find(t=>t.id===PL.id&&!clos(t)),ouvT=()=>trades().find(t=>!clos(t)&&t.e!=null&&mc().re.test(t.m)&&(D||t.o===0||!/ft$/i.test(t.m)));
 /* Repères tirés des zones pour le plan affiché. Pour un trade en cours, un SL ne peut que se rapprocher : jamais plus de perte que prévu. */
 const auR=x=>nb(Math.abs(x),1);
 function avis(){if(!PL||B.length<31)return[];const {s}=PL,A=calc().N,e=PL.e+D,ref=cours||e,st=PL.st==null?null:PL.st+D,tp=PL.tp==null?null:PL.tp+D,R=[],x=q=>s*q,Z=toutesZ(1).map(q=>({q,a:s>0?q.b:-q.h,h:s>0?q.h:-q.b})).sort((a,b)=>a.a-b.a),add=(k,t,d,c)=>R.push({k,t,d,c}),dans=p=>Z.find(z=>x(p)>=z.a&&x(p)<=z.h)?.q,q=PL.q||.1,mt=p=>montant(s*(p-e),q,mc().v||mc().n),appui=Z.filter(z=>z.a<x(ref)).pop()?.q,cible=Z.find(z=>z.a>x(ref)+A*.5)?.q;
  if(st==null)add('a','Aucun SL','Sans lui, la perte n’a pas de limite.','tharp-sortie');
  else{const z=dans(st),gain=x(st)>=x(e),ap=Z.filter(z=>z.a<x(e)).sort((a,b)=>b.a-a.a)[0];
   if(gain)add('i',x(st)===x(e)?'Ton SL est à ton entrée':'Ton SL est déjà côté gain',`S’il est touché à son prix, tu gardes ${fp(Math.abs(st-e))+mc().u}.${appui?` La zone la plus proche derrière le prix est ${laZ(appui)}.`:''}`,'tharp-suiveur');
   else if(z)add('a','Ton SL est à l’intérieur d’une zone',`Le prix va et vient dans ${laZ(z)}. Il peut te sortir sans que la zone ait cédé.`,'tharp-bruit');
   else if(ap&&x(st)>ap.h)add('a','Ton SL est devant la zone',`Un simple retour sur ${laZ(ap.q)} suffit à le toucher.`,'tharp-bruit');
   else if(Math.abs(e-st)<A)add('a','Ton SL est très près',`Il est à ${fp(Math.abs(e-st))+mc().u} de l’entrée. Une seule bougie bouge d’environ ${fp(A)}.`,'faith-2n');
   else if(ap)add('b','Ton SL est derrière la zone',`Il faut que ${laZ(ap.q)} cède pour le toucher.`,'butler-stop');else add('i','Ton SL ne s’appuie sur aucune zone','Je n’en vois pas derrière ton entrée.','tharp-sortie');
   if(PL.o!=null&&s*(PL.st-PL.o)<-1e-6)add('a','Tu éloignes ton SL',`Il était à ${fp(PL.o+D)}. ${gain?'Tu garderas moins si le prix revient.':'La perte possible devient plus grande que prévu.'}`,gain?null:'tharp-suiveur')}
  if(tp==null)add('i','Aucun TP',cible?`La première zone sur la route est ${laZ(cible)}.`:'Je ne vois pas de zone devant le prix.','harper-lakecopper');
  else{const z=dans(tp),dv=Z.filter(z=>z.a>x(ref)+A*.5&&z.h<x(tp)).length;if(dv)add('a',dv>1?`${dv} zones avant ton TP`:'Une zone avant ton TP',`Le prix doit traverser ${laZ(cible)}${dv>1?', puis la suite':''}.`);else if(z)add('i','Ton TP est dans une zone',`Le prix peut hésiter dès le bord ${deZ(z)}.`);else add('b','La route est libre jusqu’à ton TP','Je ne vois pas de zone entre les deux.','lefevre-assis')}
  if(st!=null&&tp!=null&&x(st)<x(e)){const k=Math.abs(tp-e)/Math.abs(e-st);add(k<2?'a':'i',`Tu vises ${auR(k)} fois ton risque`,`À ce rapport, il faut gagner plus de ${Math.ceil(100/(1+k))} trades sur 100 pour ne pas perdre, sans compter les frais.`,k<2?'brooks-equation':'tharp-taux')}
  {const a=st!=null&&mt(st),b=tp!=null&&mt(tp);if(a||b)add('i',`Avec ${nb(q,2).replace(/,?0+$/,'')} lot`,[a?`au SL : ${a}`:'',b?`au TP : ${b}`:''].filter(Boolean).join(', ').replace(/^a/,'A')+'. C’est une estimation, hors frais.','tharp-taille');
   const pc=st!=null&&x(st)<x(e)?part(Math.abs(st-e),q,mc().v||mc().n):0,mx=pc?Math.floor(q*2/pc*100+1e-9)/100:0;if(pc>2)add('a','Ta perte possible dépasse 2 % de ton solde',mx>=.01?`Avec ce SL, il faudrait descendre à ${nb(mx,2)} lot pour rester sous ce plafond.`:'Avec ce SL, même 0,01 lot dépasse ce plafond.','elder-2')}
  return R}
 /* Où est le doigt sur le graphique, même quand la scène est tournée d'un quart de tour */
 const tourne=()=>plein&&innerWidth<innerHeight,ou=e=>{const r=boite.getBoundingClientRect();return tourne()?{x:e.clientY-r.top,y:r.right-e.clientX}:{x:e.clientX-r.left,y:e.clientY-r.top}};
 /* Poignées : des boutons posés sur le graphique, à glisser au doigt ou avec les flèches */
 const PO=$('gPoi'),lisP=k=>k==='zh'?EZ.h:k==='zb'?EZ.b:k==='zm'?(EZ.b+EZ.h)/2:PL[k];
 function ecrisP(k,v){if(k[0]==='z'){const h=EZ.h-EZ.b,m=v;if(k==='zm'){EZ.b=m-h/2;EZ.h=m+h/2}else if(k==='zh')EZ.h=Math.max(v,EZ.b+calc().N*.1);else EZ.b=Math.min(v,EZ.h-calc().N*.1);return}
  const s=PL.s,p=cours-D,mi=(a,b)=>s>0?Math.min(a,b):Math.max(a,b),ma=(a,b)=>s>0?Math.max(a,b):Math.min(a,b);v=+(v+D).toFixed(dp())-D;
  if(k==='st')v=mi(v,p);if(k==='tp')v=ma(v,ma(p,PL.e));PL[k]=v;PL.change=1}
 let gp=null;function poignees(Y){const L=[];if(EZ)L.push(['zh','Haut',EZ.h],['zm','Ma zone',(EZ.b+EZ.h)/2],['zb','Bas',EZ.b]);else if(PL){const R=PL.st!=null&&PL.s*(PL.e-PL.st)>0?Math.abs(PL.e-PL.st):0;if(PL.tp!=null)L.push(['tp','TP',PL.tp,R?`${auR((PL.tp-PL.e)/R)}R`:'']);L.push(['e',PL.s>0?'Achat':'Vente',PL.e]);if(PL.st!=null)L.push(['st','SL',PL.st])}
  // une étiquette déjà là n'est jamais recréée : sinon le doigt qui la tient la perdrait
  const la={};for(const e of[...PO.children]){const k=e.dataset.k;if(L.some(q=>q[0]===k))la[k]=e;else if(gp?.b!==e)e.remove()}
  for(const [k] of L){let e=la[k];if(!e){e=la[k]=document.createElement('button');e.type='button';e.dataset.k=k;e.className='po '+k;e.dataset.po=k;if(k!=='e'){e.setAttribute('role','slider');e.setAttribute('aria-orientation','vertical')}else e.disabled=true;PO.append(e)}}
  L.forEach(([k,t,p,x])=>{const e=la[k],y=Y(p+D),c=Math.max(16,Math.min(HP-70,y)),h=`${t} <b>${c!==y?y<c?'↑ ':'↓ ':''}${fp(p+D)}</b>${x?` <small>${x}</small>`:''}`;e.style.transform=`translateY(${(c-22).toFixed(1)}px)`;e.y=c;if(e.h!==h){e.h=h;e.innerHTML=`<span>${h}</span>`;e.setAttribute('aria-label',t);e.setAttribute('aria-valuenow',+(p+D).toFixed(dp()));e.setAttribute('aria-valuetext',fp(p+D))}})}
 PO.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-po]');if(!b||gp||!geo||b.disabled)return;e.preventDefault();b.focus({preventScroll:true});gp={id:e.pointerId,k:b.dataset.po,d:ou(e).y-b.y,b};gel={hi:geo.hi,lo:geo.lo};b.classList.add('on');try{b.setPointerCapture(e.pointerId)}catch{}});
 PO.addEventListener('pointermove',e=>{if(!gp||e.pointerId!==gp.id||!geo)return;ecrisP(gp.k,geo.prix(Math.max(8,Math.min(HP-40,ou(e).y-gp.d)))-D);redessine()});
 const finP=e=>{if(!gp||e.pointerId!==gp.id)return;gp.b.classList.remove('on');gp=gel=null;redessine()};PO.addEventListener('pointerup',finP);PO.addEventListener('pointercancel',finP);PO.addEventListener('lostpointercapture',finP);
 PO.addEventListener('keydown',e=>{const b=e.target.closest('[data-po]'),d=e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0;if(!b||!d||b.disabled)return;e.preventDefault();ecrisP(b.dataset.po,lisP(b.dataset.po)+d*Math.max(calc().N/(e.shiftKey?2:10),10**-dp()));redessine()});
 function planT(t){V.off=0;V.ech=null;EZ=null;vise=null;const sl=t.sa??t.st;PL={id:t.id,s:t.s,q:t.q,e:t.e-D,st:sl==null?null:sl-D,tp:t.tp==null?null:t.tp-D};PL.o=PL.st;redessine();monte()}
 const monte=()=>{const y=boite.getBoundingClientRect().top;if(y<0||y>innerHeight*.45)scrollTo({top:scrollY+y-70,behavior:calm()?'instant':'smooth'})};
 /* Chaque remarque renvoie à la carte dont elle vient */
 const lecon=id=>byId[id]?`<button type="button" class="lc" data-lc="${id}">${byId[id].b==='faits'?'Carte':'D’après '+esc(BOOKS[byId[id].b][1])} : <u>${esc(byId[id].t)}</u></button>`:'';
 const plV={};const met=(id,h)=>{if(plV[id]!==h){plV[id]=h;$(id).innerHTML=h}};
 function peinsPlan(){if(Q.o!=='plan')return;const n=B.length>30,t=n&&ouvT(),bt=(k,x,c='')=>`<button type="button" data-pl="${k}"${c}>${x}</button>`;
  met('gPlB',!n?'':EZ?bt('zok','Garder cette zone',' class="fort"')+bt('zx',(Q.z[Q.m]||[]).some(q=>q.id===EZ.id)?'Supprimer':'Annuler'):PL?bt('tok','Noter dans mon journal',PL.change?' class="fort"':' disabled')+(PL.st==null?bt('sl','Ajouter un SL'):'')+(PL.tp==null?bt('tp','Ajouter un TP'):'')+bt('px','Fermer'):bt('z','Tracer une zone')+bt('zm','Zones du marché',` aria-pressed="${Q.zm}"`)+(t?bt('t','Comparer mon trade en cours'):''));
  if(gp)return;
  met('gPlT',!n?'':EZ?'<p class="note">Glisse « Haut » et « Bas » pour régler la zone, ou « Ma zone » pour la déplacer.</p>':PL?`<p class="note">Glisse les étiquettes sur le graphique. L’entrée est celle de ton trade. Rien ne change dans Vantage : modifie aussi l’ordre là-bas.</p><ul>${avis().map(q=>`<li class="${q.k}"><b>${esc(q.t)}</b><small>${esc(q.d)}</small>${lecon(q.c)}</li>`).join('')}</ul>`
   :mesZ().map(q=>`<button type="button" class="zl" data-ze="${esc(q.id)}"><span>Ma zone</span><b>${entre(q)}</b><em>Modifier</em></button>`).join(''))}
 $('gPl').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const {pl:k,ze,lc}=b.dataset;if(lc)return montrer(lc,b);
  if(ze){EZ={...Q.z[Q.m].find(q=>q.id===ze)};V.off=0;V.ech=null}
  if(k==='z'){const A=calc().N,p=(geo.hi+geo.lo)/2-D;PL=null;V.ech=null;EZ={id:Date.now().toString(36),b:p-A/2,h:p+A/2}}
  if(k==='zok'){Q.z[Q.m]=(Q.z[Q.m]||[]).filter(q=>q.id!==EZ.id).concat({id:EZ.id,b:+EZ.b.toFixed(6),h:+EZ.h.toFixed(6)}).slice(-12);EZ=null;garde();evenements()}
  if(k==='zx'){Q.z[Q.m]=(Q.z[Q.m]||[]).filter(q=>q.id!==EZ.id);EZ=null;garde();evenements()}
  if(k==='zm'){Q.zm=!Q.zm;garde()}if(k==='sl'||k==='tp'){ecrisP(k==='sl'?'st':'tp',(geo.hi+3*((k==='sl')===(PL.s>0)?geo.lo:geo.hi)+(geo.lo))/5-D)} // au quart de l'écran, à glisser ensuite
  if(k==='t'){const t=ouvT();if(t)planT(t);return}if(k==='px')PL=null;
  if(k==='tok'){const t=monT(),f=v=>v==null?null:+(v+D).toFixed(6);if(t)regler(t.id,f(PL.st),f(PL.tp));PL=null;evenements()}
  redessine()});

 /* --- Réglages de la carte d'accumulation et de Fibonacci --- */
 let ancre='';const dateB=t=>long()?leJour(t):quand(t).replace(/^à /,'aujourd’hui à ');
 function peinsOut(c){if(Q.o!=='ind')return;const ac=mis('acc'),fi=mis('fib');const bt=(k,t,on)=>`<button type="button" data-o="${k}"${on==null?'':` aria-pressed="${!!on}"`}>${t}</button>`;let h='';
  if(ac){const q=c.acc,l=q?.l,m=l&&l.reduce((a,x)=>x.v>a.v?x:a),perso=Q.a[Q.m];h+=`<h2>Carte d’accumulation</h2><p class="note">${ancre?`Touche la bougie ${ancre==='d'?'du début':'de fin'} sur le graphique.`:l?`${perso?`Du ${esc(dateB(B[q.i][0]).replace(/^aujourd/,'jour même, aujourd'))}`:`Les ${q.z-q.i+1} dernières bougies`}${q.vif?perso?' à maintenant':'':` à ${esc(dateB(B[q.z][0]))}`}. Zone la plus échangée : <b>${fp(m.b)} à ${fp(m.h)}</b>, ${nb(m.p*100,0)}\u00a0% du volume.`:'Pas assez de bougies sur cette période.'}</p>
   <div class="seg3">${bt('d','Choisir le début',ancre==='d')}${bt('f','Choisir la fin',ancre==='f')}${perso?bt('x','Tout remettre'):''}</div><div class="seg3" role="group" aria-label="Nombre de rangées">${[15,25,40].map(n=>bt('r'+n,n+' rangées',Q.r===n)).join('')}</div>`}
  if(fi){const f=c.fib,p=Q.f.m==='pivots';h+=`<h2>Fibonacci</h2><div class="seg3" role="group" aria-label="Type">${[['ext','Extension'],['repli','Repli'],['pivots','Pivots']].map(([k,t])=>bt('m'+k,t,Q.f.m===k)).join('')}${p?'':bt('t','Zones de temps',Q.f.t)}</div><p class="note">${!f?p?'Pas assez de bougies pour la période d’avant.':'Pas encore trois points de retournement assez grands.':p?`Calculés sur ${pas()<=5?'les quatre heures':pas()<=45?'la journée':pas()<=240?'la semaine':pas()<=1440?'le mois':'le trimestre'} d’avant.`:`${Q.f.m==='ext'?'La longueur de A à B, reportée depuis C.':'Le mouvement de B à C, mesuré depuis B.'} Les points viennent des grands sommets et creux. C peut encore bouger.`}</p>`}
  if(mis('hvn')){const q=c.hvn?.l||[];h+=`<h2>HVN</h2><p class="note">${q.length?`Les prix où le volume s’est concentré sur la période : ${q.map((z,i)=>i?fp(z.p):`<b>${fp(z.p)}</b>`).join(', ')}. Le prix y ralentit souvent, ou y revient.`:'Aucun prix ne se détache nettement sur la période.'} Même période que la carte d’accumulation, avec le volume d’Hyperliquid.</p>`}
  if(mis('delta'))h+=`<h2>Delta de volume</h2><p class="note">Bleu : plus d’achats que de ventes. Rose : l’inverse. ${Q.i==='1m'?'En 1 minute, toute la bougie compte dans un seul sens.':'C’est une estimation, faite avec des bougies plus courtes.'} Volume d’Hyperliquid seulement, pas celui du CME.</p>`;
  if(!h&&!mis('gamma'))h=`<p class="note">Aucun réglage pour les indicateurs affichés. La carte d’accumulation et Fibonacci en ont un.</p>`;
  met('gOut',h);h='';
  if(mis('gamma')){const q=leGamma(),L=(s,t)=>`<a href="https://flowmonkey.net/${s}" target="_blank" rel="noopener">${t}</a>`,s=ETF[Q.m][0];h+=`<h2>Gamma des options</h2>`+(q&&!q.m?`<p class="note"><b>${q.g<0?'Gamma négatif.':q.g>0?'Gamma positif.':'Gamma partagé.'}</b> ${q.g<0?'Les teneurs de marché suivent souvent le mouvement : il peut s’amplifier.':q.g>0?'Les teneurs de marché vont souvent contre le mouvement : il peut se calmer.':''}</p><ul class="gam">${q.l.map(([t,p,v])=>`<li><span>${t}</span><b>${fp(p)}</b><small>${s} ${nb(v,v%1?1:0)}</small></li>`).join('')}</ul><p class="note">Call wall et Put wall : les prix où les options d’achat et de vente pèsent le plus. Flip : le prix où le gamma change de sens. Niveaux du fonds ${s}, convertis à environ 0,1 % près. C’est une estimation, pas un signal.${q.t?` Relevé ${esc(quand(q.t))}, avec 15 minutes de retard.`:''}${gaE==='ancien'?' La dernière lecture a échoué.':''}</p><p class="note">Source : ${L('levels','FlowMonkey')}</p>`:gaE==='refus'?`<iframe class="fm" title="Niveaux de gamma par FlowMonkey" loading="lazy" src="https://flowmonkey.net/embed/spy.html?symbols=${s}&theme=dark"></iframe><p class="note">${L('levels','Niveaux de gamma par FlowMonkey')}, avec 15 minutes de retard, en prix du fonds ${s}.</p><p class="note">Recopie-les ici pour les tracer. L’application les convertit en prix du graphique, à environ 0,1\u00a0% près.</p><div class="gmf">${[['cw','Call wall'],['pw','Put wall'],['fl','Flip, facultatif']].map(([k,t])=>`<label>${t}<input type="text" inputmode="decimal" autocomplete="off" data-gm="${k}" value="${Q.gm[s]?.[k]!=null?String(Q.gm[s][k]).replace('.',','):''}"></label>`).join('')}</div><div class="seg3"><button type="button" data-gmo="1">Tracer</button>${Q.gm[s]?'<button type="button" data-gmo="0">Effacer</button>':''}</div><p class="note" id="gGmM" role="status">${q?`${q.l.map(([t,p])=>`${t} : <b>${fp(p)}</b>`).join(', ')}. Recopiés ${esc(quand(q.t))} : ces niveaux changent chaque jour.`:''}</p>`:gaE==='ok'?'<p class="note">Je n’arrive pas à convertir les niveaux du fonds en prix de l’indice pour le moment.</p>':'<p class="note">Les niveaux arrivent…</p>')}
  met('gGam',h)}
 $('gOut').addEventListener('click',e=>{const k=e.target.closest('button')?.dataset.o;if(!k)return;if(k==='d'||k==='f')ancre=ancre===k?'':k;else if(k==='x'){delete Q.a[Q.m];ancre=''}else if(k==='t')Q.f.t=!Q.f.t;else if(k[0]==='r')Q.r=+k.slice(1);else Q.f.m=k.slice(1);C=null;garde();redessine();if(ancre)monte();requestAnimationFrame(()=>$('gOut').querySelector(`[data-o="${k}"]`)?.focus({preventScroll:true}))});
 $('gGam').addEventListener('click',e=>{const o=e.target.closest('[data-gmo]')?.dataset.gmo;if(!o)return;const [s,k]=ETF[Q.m];if(o==='0')delete Q.gm[s];else{const v={t:Date.now()};let bad='';for(const c of $('gGam').querySelectorAll('[data-gm]')){const x=c.value.trim().replace(/\s/g,'').replace(',','.');if(!x){v[c.dataset.gm]=null;continue}const n=+x,ref=cours?(cours-D)/k:0;if(!(n>0)||ref&&Math.abs(n/ref-1)>.4){bad=c.parentNode.firstChild.textContent;break}v[c.dataset.gm]=n}
  if(bad||v.cw==null&&v.pw==null&&v.fl==null){$('gGmM').textContent=bad?`${bad} : écris le prix du fonds ${s}, par exemple ${nb(Math.round((cours-D)/k),0)}.`:'Écris au moins un niveau.';return}Q.gm[s]=v}
  garde();redessine();textes()});
 /* Une bougie touchée pendant le choix devient le début ou la fin. L'ordre se remet tout seul. */
 function pose1(i){const q=Q.a[Q.m]||{d:B[Math.max(0,B.length-200)][0],f:null},t=B[i][0];if(ancre==='d')q.d=t;else q.f=i>=B.length-1?null:t;if(q.f&&q.f<q.d)[q.d,q.f]=[q.f,q.d];Q.a[Q.m]=q;ancre='';C=null;garde();redessine()}

 /* --- Onglets sous le graphique --- */
 const OG=$('gOng');function onglet(o){Q.o=o;garde();ongV();if(!plein)OG.querySelector(`[data-on="${o}"]`).focus({preventScroll:true})}
 function ongV(){for(const b of OG.children){const s=b.dataset.on===Q.o;b.setAttribute('aria-selected',s);b.tabIndex=s?0:-1;$('gP-'+b.dataset.on).hidden=!s}if(!actif)return;textes();if(Q.o==='carnet')peinsCarnet(1);if(Q.o==='news'){const t=Date.now(),l=K.ANNONCES.filter(q=>q.t>t).slice(0,3);met('gAnn',l.map(q=>`<li><b>${esc(q.n)}</b><span>${esc(quand(q.t).replace(/^à /,'aujourd’hui à '))}</span></li>`).join(''));evenements();nouvelles($('gFil'))}}
 OG.addEventListener('click',e=>{const b=e.target.closest('[data-on]');if(b)onglet(b.dataset.on)});
 OG.addEventListener('keydown',e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();const l=[...OG.children];onglet(l[(l.findIndex(b=>b.dataset.on===Q.o)+d+l.length)%l.length].dataset.on)});

 /* --- Prix, état, carnet --- */
 let prixV='';
 function peinsPrix(){const p=cours?nb(cours):'–',r=H[H.length-1],v=r&&cours?cours-r.p:null,k=p+v;if(k===prixV)return;prixV=k;peinsGrp();$('gPrix').textContent=p;const e=$('gVar');e.textContent=v==null?'':`${sg(v)+mc().u}, ${sg(v/r.p*100,2)}\u00a0%`;e.className=v>0?'or':v<0?'feu':'';$('gGPrix').textContent=p;$('gRef').textContent=v==null?'':mc().h==='crypto'?'sur 24 h':`depuis la clôture du ${leJour(r.t).replace(/^\S+ /,'')}`}
 function peinsEtat(){const h=mc().h,w=(h==='ws'?K.etat:K.etatCME)(Date.now()),e=$('gEtat');e.dataset.e=etatR;
  $('gEtatT').textContent={attente:'Connexion…',direct:'En direct',releve:'Relevé toutes les 5 s',coupe:navigator.onLine?`Dernier relevé ${quand(vu)}`:`Hors connexion, relevé ${quand(vu)}`,panne:'Pas de cours'}[etatR];
  $('gSeance').textContent=h==='crypto'?'Ouvert jour et nuit':h==='cme'?w.ouvert?'Marché à terme ouvert':`Marché à terme fermé, il rouvre ${quand(w.prochaine)}`:w.ouvert?`Wall Street ouverte jusqu’à ${heure(w.fin)}`:w.ferie?'Wall Street fermée, jour férié':`Wall Street ouvre ${quand(w.prochaine)}`;
  if(etatR==='panne'){$('gVide').innerHTML=`<p>${navigator.onLine?'Hyperliquid ne répond pas pour le moment.':'Pas de connexion. Le graphique a besoin d’Internet, les cartes et les jeux non.'}</p><button type="button" id="gRe">Réessayer</button><button type="button" id="gTV">Ouvrir TradingView</button>`;$('gRe').onclick=()=>{etatR='attente';attend();lire();lireHeures();essais=0;ecoute()};$('gTV').onclick=()=>ouvrirTV('graphique')}
  else if(!B.length)attend();peinsPrix()}
 const attend=()=>{$('gVide').innerHTML='<p>Les bougies arrivent…</p>'};
 const mont=x=>x>=1e6?nb(x/1e6,x<1e8?1:0)+'\u00a0M$':x>=1e3?nb(x/1e3,0)+'\u00a0k$':nb(x,0)+'\u00a0$';let tC=0,tCs;
 function peinsCarnet(force){
  clearTimeout(tCs);if(Q.o!=='carnet')return;const att=450-(Date.now()-tC);if(!force&&att>0){tCs=setTimeout(peinsCarnet,att,1);return}tC=Date.now();const n=Q.tout?20:8,U=$('gCarnet');
  if(!carnet||!cours){U.innerHTML='<p class="note">Le carnet arrive avec la connexion en direct.</p>';$('gBal').hidden=$('gPlus').hidden=true;$('gProf').innerHTML=$('gTot').textContent='';return}
  const {a,v}=carnet,S=l=>l.reduce((q,[p,s])=>q+p*s,0),sa=S(a),sv=S(v),pc=Math.round(100*sa/((sa+sv)||1)),mx=Math.max(1,...a.slice(0,n).concat(v.slice(0,n)).map(([p,s])=>p*s)),md=[...a,...v].map(([p,s])=>p*s).sort((x,y)=>x-y),me=md[md.length>>1]||0;
  if(U.children.length!==n)U.innerHTML='<div class="cl"><span></span><b></b><b></b><span></span></div>'.repeat(n);
  for(let i=0;i<n;i++){const L=U.children[i],[x,p,q,y]=L.children,m=(e,f,k,c)=>{const t=k?k[0]*k[1]:0;e.textContent=k?mont(t):'';f.textContent=k?nb(k[0],Math.max(Q.p>1?0:dg(),dec(pal(Q.p)))):'';L.style.setProperty(c,(t/mx*100).toFixed(1)+'%');e.classList.toggle('gros',!!k&&t>4*me)};m(x,p,a[i],'--a');m(y,q,v[i],'--v')}
  $('gBal').hidden=$('gPlus').hidden=false;$('gBalA').textContent=`Achats ${pc}\u00a0%`;$('gBalV').textContent=`Ventes ${100-pc}\u00a0%`;$('gBalB').style.transform=`scaleX(${pc/100})`;$('gPlus').textContent=Q.tout?'Montrer 8 paliers':'Montrer les 20 paliers';$('gPlus').hidden=Math.max(a.length,v.length)<=8;profondeur()}
 /* Courbe : montant cumulé en s'éloignant du prix. Un cumul ne dépend pas du regroupement, on peut donc enchaîner du plus fin au plus large. */
 function cumul(c){const r=[];let loin=0;for(const k of[0,1,2,3,4]){const l=(k===Q.p&&carnet||profil[k])?.[c];if(!l)continue;let s=0;for(const [p,q] of l){s+=p*q;const d=Math.abs(p-cours);if(d>loin){r.push([p,Math.max(s,r.length?r[r.length-1][1]:0)]);loin=d}}}return r}
 function profondeur(){
  const A=cumul('a'),Z=cumul('v'),E=Q.p===4?cours*.3:20*pal(Q.p),d=E>=cours*.01?Math.min(dg(),1):dg();if(!cours||!A.length||!Z.length){$('gProf').innerHTML='';return}
  const jusqua=(l,s)=>{let m=0;for(const [p,q] of l)if(Math.abs(p-cours)<=E)m=q;return m},ma=jusqua(A),mv=jusqua(Z),M=Math.max(ma,mv,1),x=p=>170+(p-cours)/E*170,y=q=>104-q/M*92;
  const aire=(l,s,c)=>{let h=`M170 104`,q0=0;for(const [p,q] of l){if(Math.abs(p-cours)>E)break;h+=`L${x(p).toFixed(1)} ${y(q0).toFixed(1)}V${y(q).toFixed(1)}`;q0=q}const f=s<0?0:340;return `<path d="${h}L${f} ${y(q0).toFixed(1)}V104Z" fill="${c}" fill-opacity=".3" stroke="${c}" stroke-width="1.500" stroke-linejoin="round"/>`};
  const t=(x,y,s,a,c)=>`<text x="${x}" y="${y}" text-anchor="${a}" fill="${c}">${esc(s)}</text>`;
  $('gProf').innerHTML=`<svg viewBox="0 0 340 126" role="img" aria-label="${esc(`Ordres cumulés : ${mont(ma)} à l’achat jusqu’à ${nb(cours-E,d)}, ${mont(mv)} à la vente jusqu’à ${nb(cours+E,d)}`)}">${aire(A,-1,ACHAT)}${aire(Z,1,VENTE)}<path d="M170 8V104" stroke="${ENCRE}" stroke-width="1" stroke-dasharray="2 3"/>${t(0,121,nb(cours-E,d),'start',DOUX)}${t(170,121,nb(cours),'middle',ENCRE)}${t(340,121,nb(cours+E,d),'end',DOUX)}</svg>`;
  const T=profil[4];$('gTot').textContent=T?(()=>{const S=l=>l.reduce((q,[p,s])=>q+p*s,0),f=(l,n)=>(l.length>=20?'au moins ':'')+mont(S(l))+` d’ordres ${n}, jusqu’à ${nb(l[l.length-1][0],dec(pal(4)))}`;return T.a.length&&T.v.length?`Carnet entier : ${f(T.a,'d’achat')} ; ${f(T.v,'de vente')}.`:''})():''}

 /* --- Ce qui se passe, avec la carte liée --- */
 let evV='',tE=0;
 function evenements(doux){
  if(doux&&Date.now()-tE<2000)return;tE=Date.now();const R=[],t=Date.now(),n=B.length,add=(k,titre,sous,carte,rg)=>R.push({titre,sous,carte,rg});
  if(n>30){const c=calc(),i=n-1,P=pas()*MN,frais=k=>t-(B[k][0]+P)<Math.max(12*P,30*MN)&&n-1-k<=12;
   if(vise&&rates.has(vise.id))add('t','Je n’arrive pas à placer ce trade','À cette date, le cours est loin de son prix, ou manque. Vérifie le prix, la date et l’heure dans ton journal.','elder-journal',0);
   for(const q of mesTrades().filter(q=>q.ouv&&q.x<=t)){const pt=q.s*(cours-(D===calage()?q.e0:q.e)),r=q.sr!=null&&q.e!==q.sr?pt/Math.abs(q.e-q.sr):null;add('t',`Ton ${q.s>0?'achat':'vente'} à ${nb(q.e0)}`.replace('Ton vente','Ta vente'),q.st==null?`Environ ${sg(pt)+mc().u}. Aucun SL n’est noté.${q.tp0!=null?` TP à ${nb(q.tp0)}.`:''}`:`Environ ${sg(pt)+mc().u}${r==null?'':`, soit ${sg(r,1)}R`}. SL à ${nb(q.st0)}${q.tp0!=null?`, TP à ${nb(q.tp0)}`:''}.`,q.st==null?'tharp-sortie':'elder-stop',0)}
   for(const q of mesZ())if(!EZ&&cours>=q.b&&cours<=q.h)add('z','Le prix est dans ta zone',`Elle va de ${entre(q)}.`,'elder-fausse',1);
   const f=c.f[c.f.length-1];if(f&&frais(f.i))add('f',`Fausse cassure ${f.s>0?'par le haut':'par le bas'}, bougie ${Q.i==='1w'?'de la semaine du '+leJour(B[f.i][0]):Q.i==='1d'?'du '+leJour(B[f.i][0]):'de '+heure(B[f.i][0])}`,`Le prix a dépassé ${nb(f.p)}, puis a refermé ${f.s>0?'dessous':'dessus'}. L’excès est allé à ${nb(f.x)}.`,'elder-fausse',2+(n-f.i)/20);
   const o=c.o[c.o.length-1];if(o&&t<o.fin&&o.h>o.l){if(t<o.pret)add('o','La première fourchette se forme',`Wall Street vient d’ouvrir. Elle sera complète à ${heure(o.pret)}.`,'aziz-ouverture',1);else if(o.k!=null&&frais(o.k))add('o',`Cassure de l’ouverture ${o.s>0?'par le haut':'par le bas'}, bougie de ${heure(B[o.k][0])}`,`Première clôture hors de la fourchette ${nb(o.l)} à ${nb(o.h)}.`,'aziz-ouverture',1.5+(n-o.k)/20);else if(o.k==null)add('o','Le prix reste dans la première fourchette',`Entre ${nb(o.l)} et ${nb(o.h)}, aucune clôture dehors pour l’instant.`,'aziz-ouverture',4)}
   const g=c.k[c.k.length-1];if(g&&frais(g.i))add('k','Queue de kangourou '+(g.s>0?'vers le haut':'vers le bas'),`Le marché a essayé ${nb(g.x)}, puis l’a refusé.`,'elder-kangourou',2.5);
   const l=B[i-1][2]-B[i-1][3],A=c.A[i-1];if(A&&l>2.5*A)add('v','La dernière bougie est très grande',`${un(l)}, pour une amplitude normale de ${nb(A)}.`,'tharp-bruit',3);
   const w=c.l.vwap?.[0][i];if(w&&bon('vwap'))add('w',`Le prix est ${cours>=w?'au-dessus':'en dessous'} du VWAP du jour`,`VWAP à ${nb(w)}, soit ${un(Math.abs(cours-w))} d’écart.`,'aziz-vwap',6);
   else if(!bon('vwap')){let h=-1/0,b=1/0;for(let q=i-20;q<i;q++){h=Math.max(h,B[q][2]);b=Math.min(b,B[q][3])}const r=(cours-b)/((h-b)||1);add('c',cours>h?'Au-dessus des 20 dernières bougies':cours<b?'Sous les 20 dernières bougies':r>.3&&r<.7?'Au milieu des 20 dernières bougies':r>=.7?'Près du haut des 20 dernières bougies':'Près du bas des 20 dernières bougies',`Elles vont de ${nb(b)} à ${nb(h)}.`,r<0||r>1?'faith-cassure':'brooks-range',6)}}
  const q=K.ANNONCES.find(q=>q.t>t-10*MN);if(q){const m=Math.round((q.t-t)/MN),pr=m<=0?`${q.n} : l’annonce vient de tomber`:m<=90?`${q.n} dans ${m} min`:`Prochaine annonce : ${q.n.charAt(0).toLowerCase()+q.n.slice(1)}`;add('n',pr,m>90?`${quand(q.t).replace(/^à/,'Aujourd’hui à')}.`:'Le prix peut partir dans un sens, puis dans l’autre.',m<=0?'donnelly-reaction':'faits-calendrier',m<=90?.5:7)}
  const wst=mc().h==='ws',s=mc().h==='crypto'?{ouvert:true}:(wst?K.etat:K.etatCME)(t);if(!s.ouvert)add('s',!wst?'Le marché à terme est fermé':s.ferie||s.weekend?'Wall Street est fermée aujourd’hui':'Wall Street est fermée pour le moment','Le contrat d’Hyperliquid continue, avec moins de monde. Un mouvement peut y être exagéré.','faits-nuit',5);
  R.sort((a,b)=>a.rg-b.rg);const h=R.slice(0,3).map(r=>`<li><button type="button" data-gcarte="${r.carte}"><span><b>${esc(r.titre)}</b><small>${esc(r.sous)}</small></span><em>${esc('La carte : '+byId[r.carte].t)}</em></button></li>`).join('');
  if(h!==evV){const act=document.activeElement?.dataset?.gcarte;$('gEv').innerHTML=evV=h;if(act)$('gEv').querySelector(`[data-gcarte="${act}"]`)?.focus({preventScroll:true})}}

 /* --- Commandes --- */
 function reglages(){
  $('gDur').innerHTML=DUREES.map(([v,t])=>`<button type="button" data-gi="${v}" aria-pressed="${v===Q.i}">${esc(t)}</button>`).join('');
  peinsGrp();peinsCale();$('gNom').textContent=$('gGNom').textContent=mc().n;$('gSuit').textContent=mc().suit;
  $('gIndN').textContent=Q.ind.length;cv.setAttribute('aria-label',`Graphique : ${mc().n}, ${DUREES.find(d=>d[0]===Q.i)[1]} par bougie. Flèches pour choisir une bougie, plus et moins pour zoomer.`);
  $('gIG').innerHTML=GR.map(([t,l],i)=>`<button type="button" data-gr="${i}" aria-pressed="${l.length===Q.ind.length&&l.every(k=>Q.ind.includes(k))}">${esc(t)}</button>`).join('');
  $('gIL').innerHTML=Object.entries(IND).map(([k,[t,x,c,ca]])=>`<li><label><input type="checkbox" value="${k}"${Q.ind.includes(k)?' checked':''}><i style="background:${c}"></i><span><b>${esc(t)}</b><small>${esc(x+(bon(k)?'':'. Pas avec ce marché ou cette durée'))}</small></span></label>${ca?`<button type="button" data-gcarte="${ca}" aria-label="${esc('Lire la carte sur '+t)}">La carte</button>`:''}</li>`).join('')}
 let grpV='';function peinsGrp(){const h=NIV.map((_,k)=>`<button type="button" data-gg="${k}" aria-pressed="${k===Q.p}">${k===4?'Tout':cours?'±\u00a0'+nb(20*pal(k),dec(20*pal(k))):'…'}</button>`).join('');if(h!==grpV)$('gGrp').innerHTML=grpV=h;$('gUn').textContent=mc().u.trim()?`Distance au prix, en ${mc().u.trim()}`:'Distance au prix'}
 function vide(){vise=null;ancre='';V.ech=null;D=calage();brut=[];B=[];C=null;sel=null;V.off=0;etatR='attente';plusVieux=false}
 const montreD=()=>{const b=$('gDur').querySelector('[aria-pressed=true]');if(b)$('gDur').scrollLeft=b.offsetLeft-$('gDur').clientWidth/2+b.offsetWidth/2};
 function duree(i){if(i===Q.i)return;abo(aCours(),'unsubscribe');Q.i=i;vide();garde();const x=$('gDur').scrollLeft;reglages();$('gDur').scrollLeft=x;abo(aCours());peinsEtat();redessine();lire();clearTimeout(tDe);tDe=setTimeout(lireDelta,700)}
 function bascule(m,i){if(m!==Q.m){PL=EZ=gel=null}if(actif){abo(aCours(),'unsubscribe');abo(aCarnet(),'unsubscribe')}Q.m=m;if(i)Q.i=i;jeton++;charge=false;vide();H=[];carnet=null;profil={};cours=0;okC='';prixV='';garde();apprends();if(!actif)return;reglages();montreD();abo(aCours());abo(aCarnet());peinsEtat();peinsCarnet(1);evenements();redessine();lire();lireHeures();lireProfil();clearTimeout(tDe);tDe=setTimeout(lireDelta,700);lireGamma()}
 function marcheA(m){if(m!==Q.m)bascule(m);if(!actif)retour()}
 const aMoi=v=>Object.keys(MARCHES).find(k=>MARCHES[k].v===v),leur=()=>[...VANTAGE,...COMPTANT].find(q=>q[2]===mc().v)?.[0];
 /* Calage sur le prix du courtier */
 const FC=$('gCalF'),nomC=()=>mc().v||'ton courtier';
 function peinsCale(){const q=Q.d[Q.m],o=vise&&D!==calage();$('gCalT').textContent=o?`Prix de ${nomC()} au moment de ce trade.`:q&&q.o?`Prix calés sur ${nomC()} ${quand(q.t).replace(/^(?!à)/,'le ')}, écart de ${sg(q.o,Math.max(1,dg()))+mc().u}.`:'Prix d’Hyperliquid, un peu différents de ceux de ton courtier.';$('gCale').textContent=q&&q.o?'Recaler':'Caler sur Vantage'}
 function caler(){$('gCalN').textContent=mc().v||mc().n;$('gCalP').value='';$('gCalM').textContent='';$('gCal0').hidden=!calage();FC.showModal();$('gCalP').focus()}
 $('gCale').onclick=caler;$('gCalX').onclick=()=>FC.close();FC.addEventListener('click',e=>{if(e.target===FC)FC.close()});
 const poseC=o=>{Q.d[Q.m]={o,t:Date.now()};garde();FC.close();vise=null;V.off=0;decale(o);peinsCale();redessine();SU.dit?.()};$('gCal0').onclick=()=>poseC(0);
 $('gCalB').addEventListener('submit',async e=>{e.preventDefault();const m=Q.m,p=parseFloat($('gCalP').value.replace(/[\s$€]/g,'').replace(',','.')),M=t=>{$('gCalM').textContent=t};let c=cours-D;
  /* Marché du courtier fermé : son prix est figé, on le compare au cours de la même heure */
  if(p>0&&ferme(m))try{c=await prixFerme(m);if(!c||m!==Q.m)throw 0}catch{return M('Vantage est fermé et je n’ai pas le cours de sa fermeture. Réessaie dans un instant.')}if(!(p>0))return M('Recopie le prix affiché par Vantage.');if(!cours||etatR!=='direct'&&etatR!=='releve')return M('Le cours en direct n’est pas encore arrivé. Réessaie dans un instant.');if(Math.abs(p-c)>c*.05)return M(`Ce prix est trop loin du cours actuel, ${nb(c)}. Vérifie le marché et les chiffres.`);poseC(+(p-c).toFixed(6))});
 /* --- Cours en direct pour le compte : une connexion à part, sur les marchés des trades en cours. Prix bruts d'Hyperliquid. --- */
 const ferme=m=>MARCHES[m].h!=='crypto'&&!K.etatCME(Date.now()).ouvert;
 const brutes=async(m,i,de)=>{const l=await demande({type:'candleSnapshot',req:{coin:MARCHES[m].co,interval:i,startTime:Math.round(de),endTime:Date.now()+MN}});return Array.isArray(l)?l.map(x=>[+x.t,+x.o,+x.h,+x.l,+x.c,+x.v]).filter(x=>x[4]>0):[]};
 const prixFerme=async m=>K.cloturesCME(await brutes(m,'1h',Date.now()-7*864e5)).pop()?.p||null;
 const SU={ms:[],ws:null,p:{},f:{},dit:null,t:null,re:null,n:0,j:0};
 async function relis(tout){const j=SU.j;await Promise.all(SU.ms.map(async m=>{try{if(ferme(m)){if(tout||!SU.f[m])SU.f[m]=await prixFerme(m)}else delete SU.f[m];if(tout||SU.ws?.readyState!==1){const b=(await brutes(m,'1m',Date.now()-864e5/4)).pop();if(b&&j===SU.j)SU.p[m]={p:b[4],t:Date.now()}}}catch{}}));if(j===SU.j)SU.dit?.()}
 function lance(){if(!SU.ms.length||document.hidden||!navigator.onLine||SU.ws&&SU.ws.readyState<2)return;clearTimeout(SU.re);let w;try{w=SU.ws=new WebSocket('wss://api.hyperliquid.xyz/ws')}catch{return}
  w.onopen=()=>{for(const m of SU.ms)w.send(JSON.stringify({method:'subscribe',subscription:{type:'candle',coin:MARCHES[m].co,interval:'1m'}}))};
  w.onmessage=e=>{if(w!==SU.ws)return;SU.n=0;let q;try{q=JSON.parse(e.data)}catch{return}if(q.channel!=='candle')return;for(const x of[].concat(q.data)){const m=SU.ms.find(m=>MARCHES[m].co===x?.s);if(m&&+x.c>0)SU.p[m]={p:+x.c,t:Date.now()}}SU.dit?.()};
  w.onclose=w.onerror=()=>{if(w===SU.ws){SU.ws=null;SU.re=setTimeout(lance,Math.min(30000,2000*2**SU.n++))}}}
 function stoppe(){const w=SU.ws;SU.ws=null;clearTimeout(SU.re);clearInterval(SU.t);SU.t=null;try{w?.close()}catch{}}
 function suis(ms,dit){SU.dit=dit;ms=[...new Set(ms)].sort();if(ms.join()===SU.ms.join()&&(SU.t||!ms.length))return;stoppe();SU.ms=ms;SU.j++;if(!ms.length||document.hidden)return;relis(1);lance();let k=0;SU.t=setInterval(()=>{if(SU.ws?.readyState===1&&++k%3)SU.ws.send('{"method":"ping"}');relis()},15000)}
 document.addEventListener('visibilitychange',()=>{const m=SU.ms;stoppe();if(!document.hidden){SU.ms=[];suis(m,SU.dit)}});addEventListener('online',()=>{SU.n=0;lance()});
 /* Écart du courtier pour un marché : le calage ou le trade placé le plus récent */
 const ecartDe=k=>{const n=appris(k),q=Q.d[k];return(n&&n.t>=(q?.t||0)?n:q)?.o??null};
 /* Liste des marchés, avec le prix et la variation sur 24 h */
 const FM=$('gListe');async function liste(){
  const G=[...new Set(Object.values(MARCHES).map(x=>x.g))];$('gML').innerHTML=`<div class="sauts"><button type="button" data-saut="0">Avec carnet</button><button type="button" data-saut="1">Futures Vantage</button><button type="button" data-saut="2">Autres</button></div>`+G.map((g,i)=>`<h3${i?'':' data-s="0"'}>${g}</h3><ul>${Object.entries(MARCHES).filter(x=>x[1].g===g).map(([k,x])=>`<li><button type="button" data-gm="${k}"${k===Q.m?' aria-current="true"':''}><b>${esc(x.n)}</b><span data-px="${x.co}"></span></button></li>`).join('')}</ul>`).join('')+[['Contrats futures, cours de Vantage','Les CFD à échéance de ton courtier. Ceux qu’Hyperliquid suit s’ouvrent dans ton graphique, calés sur le prix de Vantage. Les autres s’ouvrent dans TradingView, sans tes trades.',VANTAGE],['Métaux au comptant, cours de Vantage','Je n’ai pas trouvé de contrat à échéance sur ces métaux chez Vantage.',COMPTANT]].map(([t,p,l])=>`<h3${l===VANTAGE?' data-s="1"':''}>${t}</h3><p class="note">${p}</p><ul>${l.map(([s,n,v])=>`<li><button type="button" ${aMoi(v)?`data-gca="${aMoi(v)}"`:`data-gtv="${s}"`}><b>${esc(n)}</b><span>${esc(v)}${aMoi(v)?'':', TradingView'}</span></button></li>`).join('')}</ul>`).join('')+`<h3 data-s="2">Autres marchés dans TradingView</h3><p class="note">Hyperliquid n’a pas ces marchés. Leur graphique s’ouvre dans TradingView, sans carnet.</p><ul>${AILLEURS.map(([s,n])=>`<li><button type="button" data-gtv="${s}"><b>${esc(n)}</b></button></li>`).join('')}</ul>`;
  for(const dex of['xyz',''])demande({type:'metaAndAssetCtxs',...(dex?{dex}:{})}).then(([u,c])=>u.universe.forEach((a,i)=>{const e=$('gML').querySelector(`[data-px="${CSS.escape(a.name)}"]`),p=+c[i]?.markPx,o=+c[i]?.prevDayPx,x=Object.values(MARCHES).find(q=>q.co===a.name);if(!e||!x||!(p>0))return;const v=o>0?(p/o-1)*100:null;e.innerHTML=`${nb(p+(Q.d[Object.keys(MARCHES).find(k=>MARCHES[k]===x)]?.o||0),x.d)}${v==null?'':` <em class="${v>=0?'or':'feu'}">${sg(v,2)}\u00a0%</em>`}`})).catch(()=>{})}
 const choix=()=>{liste();FM.showModal();FM.scrollTop=0};$('gMarche').onclick=choix;$('gLX').onclick=()=>FM.close();FM.addEventListener('click',e=>{if(e.target===FM)return FM.close();const j=e.target.closest('[data-saut]');if(j){FM.querySelector(`[data-s="${j.dataset.saut}"]`).scrollIntoView({behavior:calm()?'instant':'smooth'});return}const b=e.target.closest('[data-gm],[data-gtv],[data-gca]');if(!b)return;FM.close();if(b.dataset.gca){marcheA(b.dataset.gca);if(!Q.d[Q.m])caler();return}b.dataset.gm?marcheA(b.dataset.gm):ouvrirTV('graphique',b.dataset.gtv)});
 $('gDur').addEventListener('click',e=>{const b=e.target.closest('[data-gi]');if(b){duree(b.dataset.gi);$('gDur').querySelector(`[data-gi="${Q.i}"]`).focus({preventScroll:true})}});
 $('gGrp').addEventListener('click',e=>{const b=e.target.closest('[data-gg]');if(!b||+b.dataset.gg===Q.p)return;abo(aCarnet(),'unsubscribe');Q.p=+b.dataset.gg;carnet=profil[Q.p]||null;garde();peinsGrp();abo(aCarnet());peinsCarnet(1);redessine();$('gGrp').querySelector(`[data-gg="${Q.p}"]`).focus({preventScroll:true})});
 $('gPlus').onclick=()=>{Q.tout=!Q.tout;garde();peinsCarnet(1)};
 const F=$('gFeuille');$('gInd').onclick=()=>{reglages();F.showModal();F.scrollTop=0};$('gFX').onclick=()=>F.close();F.addEventListener('click',e=>{if(e.target===F)F.close()});
 const change=()=>{lireDelta();lireGamma();C=null;garde();redessine();evenements()};
 $('gIL').addEventListener('change',()=>{Q.ind=[...$('gIL').querySelectorAll(':checked')].map(x=>x.value);Q.off=Q.off.filter(k=>Q.ind.includes(k));change();$('gIndN').textContent=Q.ind.length;$('gIG').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',GR[i][1].length===Q.ind.length&&GR[i][1].every(k=>Q.ind.includes(k))))});
 $('gIG').addEventListener('click',e=>{const b=e.target.closest('[data-gr]');if(!b)return;const g=GR[b.dataset.gr];Q.ind=[...g[1]];Q.off=[];if(g[2]&&g[2]!==Q.i)duree(g[2]);change();reglages();$('gIG').querySelector(`[data-gr="${b.dataset.gr}"]`).focus({preventScroll:true})});
 for(const q of[$('v-graphe'),F])q.addEventListener('click',e=>{const b=e.target.closest('[data-gcarte],[data-gv]');if(!b)return;if(b.dataset.gv)return ouvrirTV(b.dataset.gv,b.dataset.gv==='graphique'?leur():'');if(F.open)F.close();montrer(b.dataset.gcarte,b)});
 for(const b of document.querySelectorAll('#v-graphe [data-sens]'))b.onclick=()=>billet(+b.dataset.sens);
 $('gNote').onclick=()=>noter(mc().n);
 const zoom=(k,cx=plot)=>{const av=V.bw;V.bw=Math.max(2.5,Math.min(34,V.bw*k));if(V.off>0||cx<plot-1){const d=(plot-cx)*(1/av-1/V.bw);V.off=Math.max(0,V.off+d)}redessine()};
 $('gZp').onclick=()=>zoomDoux(1.35);$('gZm').onclick=()=>zoomDoux(1/1.35);$('gFin').onclick=()=>{V.off=0;vise=null;V.ech=null;decale(calage());peinsCale();redessine();cv.focus({preventScroll:true})};
 const choisis=i=>{i=Math.max(0,Math.min(B.length-1,i));sel=B[i][0];const x=geo.x(i);if(x<10)V.off+=Math.ceil((10-x)/V.bw);else if(x>plot)V.off=Math.max(0,V.off-Math.ceil((x-plot)/V.bw));redessine()};
 /* Échelle des prix : glisser vers le bas l'écrase, vers le haut l'étire. Deux touches rapides la remettent en automatique. */
 const ec=$('gEch'),auto=()=>{V.ech=null;redessine()},etire=(k,b)=>{const m=(b.hi+b.lo)/2,d=(b.hi-b.lo)/2*k;if(d>m*2e-5&&d<m*.9)V.ech={hi:m+d,lo:m-d};redessine()};let ge=null,tap=0;
 $('gAuto').onclick=()=>{auto();cv.focus({preventScroll:true})};
 ec.addEventListener('pointerdown',e=>{if(!geo||ge)return;ge={id:e.pointerId,y:ou(e).y,hi:geo.hi,lo:geo.lo,m:false};try{ec.setPointerCapture(e.pointerId)}catch{}});
 ec.addEventListener('pointermove',e=>{if(!ge||e.pointerId!==ge.id)return;const d=ou(e).y-ge.y;if(!ge.m&&Math.abs(d)<4)return;ge.m=true;etire(Math.exp(d/140),ge)});
 const finE=e=>{if(!ge||e.pointerId!==ge.id)return;if(!ge.m&&e.type==='pointerup'){if(e.timeStamp-tap<350){auto();tap=0}else tap=e.timeStamp}ge=null};ec.addEventListener('pointerup',finE);ec.addEventListener('pointercancel',finE);
 ec.addEventListener('wheel',e=>{if(!geo)return;e.preventDefault();etire(Math.exp(e.deltaY/400),geo)},{passive:false});
 const pts=new Map();let vit=0,tV=0;
 cv.addEventListener('pointerdown',e=>{if(!B.length)return;elan=0;const q=ou(e);pts.set(e.pointerId,q.x);try{cv.setPointerCapture(e.pointerId)}catch{}const v=[...pts.values()];vit=0;tV=e.timeStamp;gl=v.length>1?{ec:Math.max(20,Math.abs(v[0]-v[1])),bw:V.bw,m:true}:{x:q.x,y:q.y,off:V.off,ech:V.ech,m:false}});
 cv.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId)||!gl)return;const q=ou(e),dx=q.x-pts.get(e.pointerId),dt=Math.max(1,e.timeStamp-tV);pts.set(e.pointerId,q.x);const v=[...pts.values()];
  if(v.length>1&&gl.ec){zoom(gl.bw*Math.max(20,Math.abs(v[0]-v[1]))/gl.ec/V.bw,(v[0]+v[1])/2);return}
  if(gl.ec)return;vit=vit*.6+dx/dt*.4;tV=e.timeStamp;const d=q.x-gl.x,y=q.y-gl.y;if(!gl.m&&Math.abs(d)<6&&Math.abs(y)<6)return;gl.m=true;if(plein&&!gl.ech&&Math.abs(y)>24&&geo){gl.ech={hi:geo.hi,lo:geo.lo};gl.y=q.y}if(gl.ech&&(V.ech||plein)){const k=(q.y-gl.y)/geo.H*(gl.ech.hi-gl.ech.lo);V.ech={hi:gl.ech.hi+k,lo:gl.ech.lo+k}}V.off=Math.max(0,gl.off+d/V.bw);redessine()});
 /* Le graphique continue un peu sur sa lancée, puis s'arrête */
 function glisseSeul(v){let t=performance.now();const id=elan=t;const pas=n=>{if(elan!==id||!actif)return;const dt=Math.min(40,n-t);t=n;v*=Math.exp(-dt/260);const o=V.off;V.off=Math.max(0,V.off+v*dt/V.bw);if(Math.abs(v)<.02||V.off===0&&o===0){elan=0}else requestAnimationFrame(pas);redessine()};requestAnimationFrame(pas)}
 function zoomDoux(k){if(calm())return zoom(k);let n=0;const f=()=>{zoom(k**(1/9));if(++n<9&&actif)requestAnimationFrame(f)};f()}
 const leve=e=>{if(!pts.delete(e.pointerId))return;const o=ou(e);if(e.type==='pointerup'&&gl?.m&&!gl.ec&&!pts.size&&Math.abs(vit)>.25&&e.timeStamp-tV<60&&!calm())glisseSeul(vit);if(e.type==='pointerup'&&gl&&!gl.m&&Math.abs(o.y-gl.y)<10&&geo){const i=Math.round(geo.xr-(plot-o.x)/V.bw);if(ancre&&o.x<=plot&&i>=0)pose1(Math.min(i,B.length-1));else if(o.x>plot||i<0||i>=B.length||B[i][0]===sel)sel=null;else sel=B[i][0];redessine()}
  if(pts.size){const x=[...pts.values()][0];gl={x,y:0,off:V.off,m:true}}else{gl=null;redessine()}};
 cv.addEventListener('pointerup',leve);cv.addEventListener('pointercancel',leve);
 cv.addEventListener('wheel',e=>{if(e.ctrlKey){e.preventDefault();zoom(Math.exp(-e.deltaY/120),e.offsetX)}else if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){e.preventDefault();V.off=Math.max(0,V.off-e.deltaX/V.bw);redessine()}},{passive:false});
 cv.addEventListener('keydown',e=>{if(!B.length||!geo)return;const i=sel?rang(sel):geo.z;if(e.key==='Enter'&&ancre)pose1(i);else if(e.key==='ArrowLeft')choisis(sel?i-1:i);else if(e.key==='ArrowRight')choisis(i+1);else if(e.key==='+'||e.key==='=')zoom(1.35);else if(e.key==='-')zoom(1/1.35);else if(e.shiftKey&&(e.key==='ArrowUp'||e.key==='ArrowDown'))etire(e.key==='ArrowUp'?.8:1.25,geo);else if(e.key==='Escape')sel=null,V.ech=null,redessine();else return;e.preventDefault()});

 /* --- Grand écran : la scène du graphique passe dans une fenêtre qui prend tout. Téléphone droit : elle est tournée d'un quart de tour. --- */
 const GE=$('gPlein'),SC=$('gScene'),PL0=$('gPlace'),couche=matchMedia('(orientation:landscape) and (max-height:520px)');
 function grand(o){if(o===plein)return;plein=o;dim=null;V.ech=null;V.vue=null;elan=0;if(o){PL0.style.height=SC.offsetHeight+'px';GE.append(SC);GE.showModal()}else{if(GE.open)GE.close();PL0.append(SC);PL0.style.height=''}$('gGrand').setAttribute('aria-label',o?'Quitter le grand écran':'Grand écran');montreD();redessine()}
 $('gGrand').onclick=()=>{grand(!plein);$('gGrand').focus({preventScroll:true})};$('gGX').onclick=()=>{grand(false);$('gGrand').focus({preventScroll:true})};
 GE.addEventListener('cancel',e=>{e.preventDefault();grand(false)});
 /* Tourner le téléphone ouvre le grand écran, le redresser le ferme */
 couche.addEventListener('change',()=>{if(!actif||matchMedia('(pointer:fine)').matches)return;if(couche.matches){if(!document.querySelector('dialog[open]:not(#gPlein)')&&!SC.closest('[inert]'))grand(true)}else grand(false)});

 /* --- Vie de l'écran : tout s'arrête quand il n'est plus regardé --- */
 function marche(){if(!actif||document.hidden)return;if(!vu||Date.now()-vu>15000||etatR!=='direct')lire();lireHeures();ecoute();clearInterval(tPing);clearInterval(tSec);clearInterval(tPoll);clearInterval(tPro);lireDelta();lireGamma();lireProfil();tPro=setInterval(lireProfil,5000);
  tPing=setInterval(()=>{if(ws?.readyState===1){ws.send('{"method":"ping"}');if(Date.now()-recu>45000)coupe(),reprise()}},20000);
  tSec=setInterval(()=>{redessine();if(new Date().getSeconds()%10===0){if(!B.length&&!charge&&navigator.onLine)lire();peinsEtat();evenements()}},1000);tPoll=setInterval(releve,5000)}
 function arret(){clearTimeout(tDe);clearTimeout(tGa);for(const t of[tPing,tSec,tPoll,tPro])clearInterval(t);coupe()}
 document.addEventListener('visibilitychange',()=>{if(!actif)return;if(document.hidden)arret();else{essais=0;marche()}});
 addEventListener('online',()=>{if(actif){essais=0;marche()}});addEventListener('offline',()=>{if(!actif)return;coupe();etatR=B.length?'coupe':'panne';peinsEtat()});
 new ResizeObserver(()=>{dim=null;if(actif)redessine()}).observe(boite);
 /* --- Image d'un trade : ses bougies sont gardées avec lui dans le journal, car Hyperliquid n'en rend que 5 000 par durée (3 jours en 1 min, 17 en 5 min, 52 en 15 min).
    photo rend {i durée en minutes, t0, b [rang, ouverture, haut, bas, clôture] en prix du courtier, a entrée, z sortie, fini}, ou {non raison}. Elle lève une erreur si le réseau manque. */
 const PAS_P=[[1,'1m'],[5,'5m'],[15,'15m'],[60,'1h'],[240,'4h'],[1440,'1d']];
 async function photo(t){const k=cle(t.m),M=k&&MARCHES[k];if(!M||t.e==null)return{non:'marche'};
  const a=t.h?quandT(t.d,t.h):null,z=t.f?quandT(...t.f.split('T')):null,now=Date.now();if(a==null&&z==null)return{non:'heure'};
  const q0=a??z,q1=z??(clos(t)?a:now),durs=(z!=null&&a!=null||!clos(t))?q1-q0:0;if(q0>now)return{non:'heure'};
  const lis=async(i,d,f)=>{const l=await demande({type:'candleSnapshot',req:{coin:M.co,interval:i,startTime:Math.round(d),endTime:Math.round(f)}});if(!Array.isArray(l))throw Error('format');return l.map(x=>[+x.t,+x.o,+x.h,+x.l,+x.c]).filter(x=>x.every(Number.isFinite)&&x[4]>0)};
  /* La durée la plus fine qui montre tout le trade. Sans l'heure d'entrée, on élargit pour voir ce qui précède la sortie. */
  const [w,i]=PAS_P.find(([w])=>w>=(a==null?5:1)&&durs/(w*MN)<=70&&(now-q0)/(w*MN)+45<4900)||PAS_P[5],p=w*MN,n=durs/p,av=Math.max(24,Math.round((60-n)*.65)),ap=Math.max(12,60-Math.round(n)-av);
  const l=await lis(i,q0-av*p,q1+ap*p);if(!l.some(b=>b[0]<=q0&&b[0]+p>q0))return{non:'vieux'};
  let o=t.o;if(o==null){const v=a!=null?t.e:t.x;if(v==null)return{non:'heure'};
   const f=PAS_P.find(([w])=>(now-q0)/(w*MN)+5<4900),m=f&&f[0]<w?await lis(f[1],q0-2*f[0]*MN,q0+f[0]*MN):l,b=m.filter(b=>b[0]<=q0).pop()||l.filter(b=>b[0]<=q0).pop();
   o=[0,Q.d[k]?.o||0].find(o=>v-o>=b[3]&&v-o<=b[2])??v-(b[2]+b[3])/2}
  if(Math.abs(o)>t.e*.03)return{non:'loin'};
  const t0=l[0][0],r=x=>+(x+o).toFixed(M.d+2);return{i:w,t0,a,z,fini:clos(t)&&now>=q1+ap*p,b:l.map(b=>[Math.round((b[0]-t0)/p),r(b[1]),r(b[2]),r(b[3]),r(b[4])])}}
 /* Les indicateurs d'une image déjà faite, sur les bougies les plus fines encore disponibles (au moins celles de l'image) :
    {i leur durée, v [[rang de départ, part du plus gros volume]], a VWAP de la journée et b VWAP de Wall Street [[rang, prix]], p POC avant l'entrée, s [mèche, creux du départ, retour le plus loin]}. Vide si les cours sont trop vieux. */
 async function indics(t,f){const M=MARCHES[cle(t.m)],now=Date.now(),p=f.i*MN,fin=f.t0+(f.b[f.b.length-1][0]+1)*p,RE=180*MN;if(!M)return{};
  const deb=Math.min(f.t0-(K.ny(f.t0).m+360)%1440*MN,f.a!=null?f.a-RE:1/0),q=PAS_P.find(([w])=>w>=f.i&&(now-deb)/(w*MN)<4900);if(!q||q[0]>60)return{};
  const [w,i]=q,pw=w*MN,l=await demande({type:'candleSnapshot',req:{coin:M.co,interval:i,startTime:deb,endTime:fin-1}});if(!Array.isArray(l))throw Error('format');
  let b=l.map(x=>[+x.t,+x.o,+x.h,+x.l,+x.c,+x.v]).filter(x=>x.every(Number.isFinite)&&x[4]>0);
  /* L'écart avec le courtier se lit sur les bougies que l'image a en entier */
  const P=new Map(f.b.map(x=>[f.t0+x[0]*p,x[2]])),E=[];for(const x of b){const g=[];for(let k=0;k<w/f.i;k++)g.push(P.get(x[0]+k*p));if(g.every(v=>v!=null))E.push(Math.max(...g)-x[2])}
  if(E.length<3)return{};E.sort((x,y)=>x-y);const o=E[E.length>>1],r=v=>+v.toFixed(M.d+2),rg=x=>(x-f.t0)/p;b=b.map(x=>[x[0],x[1]+o,x[2]+o,x[3]+o,x[4]+o,x[5]]);
  const vus=b.filter(x=>x[0]+pw>f.t0),mv=Math.max(...vus.map(x=>x[5]))||1,n={i:w,v:vus.map(x=>[rg(x[0]),+(x[5]/mv).toFixed(3)]),a:[],b:[]};
  /* VWAP : 18 h à New York (minuit à Paris), puis 9 h 30 (15 h 30 à Paris), chaque jour */
  for(const [k,de] of[['a',1080],['b',570]]){let j=null,pv=0,v=0;for(const x of b){const {d,m}=K.ny(x[0]),c=m>=1080?d+1:d,ici=k==='a'?c:m>=570&&m<1080&&K.etat(x[0]).ouvert?d:null;
    if(ici==null){if(k==='b'&&(m<570||m>=1080))j=null;if(j==null)continue}else if(ici!==j){j=m-de<w&&m>=de?ici:null;pv=v=0;if(j==null)continue}
    pv+=(x[2]+x[3]+x[4])/3*x[5];v+=x[5];if(v&&x[0]+pw>f.t0)n[k].push([rg(x[0])+w/f.i/2,r(pv/v)])}}
  if(f.a!=null){const av=b.filter(x=>x[0]+pw<=f.a),{d:j,m:mj}=K.ny(f.a),jr=mj>=1080?j+1:j,J=av.filter(x=>{const {d,m}=K.ny(x[0]);return(m>=1080?d+1:d)===jr}),c=J.length>=10?K.accumule(J):null;
   if(c){const g=c.find(x=>x.r===1);n.p=r((g.b+g.h)/2)}
   /* Le setup : la mèche la plus loin des trois dernières heures, le départ, puis le dernier retour d'au moins la moitié sans la repasser */
   const R=av.filter(x=>x[0]>=f.a-RE),u=-t.s,H=x=>u>0?x[2]:-x[3],B=x=>u>0?x[3]:-x[2];if(R.length>=10){let h=0;R.forEach((x,k)=>{if(H(x)>=H(R[h]))h=k});const am=R.reduce((s,x)=>s+x[2]-x[3],0)/R.length*4/Math.sqrt(w);let bas=B(R[h]),ib=h,S=null;
    for(let k=h+1;k<R.length;k++){if(k-ib>=1&&H(R[h])-bas>=am){const e=(H(R[k])-bas)/(H(R[h])-bas);if(e>=.5&&(!S||S[1]!==bas||e>S[2]))S=[H(R[h]),bas,e]}if(B(R[k])<bas){bas=B(R[k]);ib=k}}
    if(S&&u*t.e<S[0])n.s=[r(u*S[0]),r(u*S[1]),+S[2].toFixed(3)]}}
  return n}
 const C_A='#82b1ff',C_B='#c3a6ff',C_P='#ff9ecb';
 /* Le dessin, refait à chaque affichage avec le SL et le TP du trade. petit : vignette de la liste, sans texte. */
 function image(t,f,petit){const L=petit?96:360,I=!petit&&f.n?.v?f.n:null,Ht=petit?54:I?276:236,dr=petit?2:78,bas=petit?2:I?60:20,ht=petit?2:10,p=f.i*MN,n=f.b[f.b.length-1][0]+1,pl=L-dr,bw=pl/n,g=cle(t.m),d=g?MARCHES[g].d:2,fin=clos(t),sl=!fin&&t.sa!=null?t.sa:t.st;
  let hi=Math.max(...f.b.map(b=>b[2])),lo=Math.min(...f.b.map(b=>b[3]));const e0=(hi-lo)||hi*.001,N=[['Entrée',t.e,ENCRE],['SL',sl,'#ff8a82'],['TP',t.tp,'#5fdcb8'],['Sortie',fin?t.x:null,(t.r??t.s*((t.x??t.e)-t.e))<0?'#ff8a82':'#5fdcb8']].filter(q=>q[1]!=null),H=hi+e0*2.5,B0=lo-e0*2.5,vus=N.filter(q=>q[1]<=H&&q[1]>=B0),hors=N.filter(q=>!vus.includes(q));
  for(const q of vus){hi=Math.max(hi,q[1]);lo=Math.min(lo,q[1])}const m=(hi-lo)*.04;hi+=m;lo-=m;
  const F=x=>x.toFixed(1),Y=v=>ht+(hi-v)/(hi-lo)*(Ht-ht-bas),Xt=q=>Math.max(0,Math.min(pl,(Math.floor((q-f.t0)/p)+.5)*bw)),xa=f.a!=null?Xt(f.a):null,xz=fin?f.z!=null?Xt(f.z):null:pl,x1=xa??0,x2=xz??pl;
  let h=`<rect width="${L}" height="${Ht}" fill="${FOND}"/>`;const v=k=>vus.find(q=>q[0]===k),zone=(q,c)=>{if(q&&x2>x1){const y=Y(q[1]),y0=Y(t.e);h+=`<rect x="${F(x1)}" y="${F(Math.min(y,y0))}" width="${F(x2-x1)}" height="${F(Math.abs(y-y0))}" fill="${c}" opacity=".13"/>`}};if(v('Entrée')){zone(v('SL'),'#ff8a82');zone(v('TP'),'#5fdcb8')}
  if(I?.s){const [a,z]=I.s,q=k=>Math.max(lo,Math.min(hi,z+(a-z)*k)),y=Y(Math.max(q(.5),q(.7))),y2=Y(Math.min(q(.5),q(.7)));if(y2-y>.5)h+=`<rect x="0" y="${F(y)}" width="${F(pl)}" height="${F(y2-y)}" fill="${ENCRE}" opacity=".1"/>`}
  for(const s of[1,-1]){let m='',c='';for(const b of f.b){if((b[4]>=b[1]?1:-1)!==s)continue;const x=(b[0]+.5)*bw,y=Y(Math.max(b[1],b[4])),y2=Y(Math.min(b[1],b[4]));m+=`M${F(x)} ${F(Y(b[2]))}V${F(Y(b[3]))}`;c+=`M${F(x-bw*.36)} ${F(y)}h${F(bw*.72)}v${F(Math.max(.8,y2-y))}h${F(-bw*.72)}z`}const k=s>0?OR:FEU;if(m)h+=`<path d="${m}" stroke="${k}" stroke-width="${petit?.6:.9}" fill="none"/><path d="${c}" fill="${k}"/>`}
  if(I){/* Une ligne qui sort du cadre est coupée, elle n'écrase pas les bougies */
   for(const [k,c] of[['a',C_A],['b',C_B]]){let m='',la=0,lx=0;for(const [x,y] of I[k]){const ok=y<=hi&&y>=lo&&x<=n;const neuf=k==='a'&&(K.ny(f.t0+(x-I.i/f.i/2)*p).m+360)%1440<I.i;if(ok)m+=`${la&&!neuf&&x-lx<=I.i/f.i*1.5?'L':'M'}${F(Math.max(0,x)*bw)} ${F(Y(y))}`;la=ok;lx=x}if(m)h+=`<path d="${m}" stroke="${c}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`}
   if(I.p!=null&&I.p<=hi&&I.p>=lo)h+=`<path d="M0 ${F(Y(I.p))}H${pl}" stroke="${C_P}" stroke-width="1.5" stroke-dasharray="1.5 3"/>`;
   const y0=Ht-20;let m='';for(const [x,v] of I.v){const a=Math.max(0,x*bw),z=Math.min(pl,(x+I.i/f.i)*bw);if(z>a&&v>0)m+=`M${F(a+(z-a)*.14)} ${F(y0)}v${F(-Math.max(.6,v*32))}h${F((z-a)*.72)}V${F(y0)}z`}h+=`<path d="${m}" fill="${DOUX}" opacity=".6"/>`}
  for(const [k,x,c] of vus)if(k!=='Sortie'||xz==null)h+=`<path d="M${F(k==='Sortie'?0:x1)} ${F(Y(x))}H${pl}" stroke="${c}" stroke-width="${petit?.8:1.1}"${k==='Entrée'?'':' stroke-dasharray="4 3"'}/>`;
  const S=v('Sortie'),pt=(x,y,c)=>`<circle cx="${F(x)}" cy="${F(y)}" r="${petit?2.6:4.5}" fill="${c}" stroke="${FOND}" stroke-width="${petit?.8:1.5}"/>`;
  if(S&&xz!=null&&xa!=null&&v('Entrée'))h+=`<path d="M${F(xa)} ${F(Y(t.e))}L${F(xz)} ${F(Y(t.x))}" stroke="${S[2]}" stroke-width="${petit?1:1.6}" stroke-dasharray="2 3"/>`;
  if(xa!=null&&v('Entrée'))h+=pt(xa,Y(t.e),ENCRE);if(S&&xz!=null)h+=pt(xz,Y(t.x),S[2]);
  if(!petit){/* Étiquettes à droite, écartées quand deux prix se touchent */
   const E=vus.map(q=>({q,y:Y(q[1])})).sort((x,y)=>x.y-y.y),pas=26,mx=Ht-bas-4;E.forEach((x,i)=>{x.y=Math.max(i?E[i-1].y+pas:ht+8,x.y)});for(let i=E.length-1;i>=0;i--)E[i].y=Math.min(i<E.length-1?E[i+1].y-pas:mx-8,E[i].y);
   for(const {q,y} of E)h+=`<path d="M${pl} ${F(Y(q[1]))}L${pl+6} ${F(y)}" stroke="${q[2]}" stroke-width="1" opacity=".6"/><text x="${pl+9}" y="${F(y-1)}" fill="${q[2]}" font-size="11" font-weight="600">${q[0]}</text><text x="${pl+9}" y="${F(y+11)}" fill="${q[2]}" font-size="11">${nb(q[1],Math.max(d,Math.min(5,(String(q[1]).split('.')[1]||'').length)))}</text>`;
   const h1=q=>{const x=new Date(q);return f.i>=1440?`${x.getDate()} ${MO[x.getMonth()]}`:f.i>=60?`${x.getDate()} ${MO[x.getMonth()]} ${heure(q)}`:heure(q)};for(const [k,q] of[[0,f.t0],[1,f.t0+(n>>1)*p],[2,f.t0+(n-1)*p]])h+=`<text x="${[4,pl/2,pl-2][k]}" y="${Ht-6}" fill="${DOUX}" font-size="10.5" text-anchor="${['start','middle','end'][k]}">${h1(q)}</text>`}
  const dit=`${t.s<0?'Vente':'Achat'} ${t.m}. ${N.map(q=>`${q[0]} ${nb(q[1],Math.max(d,1))}`).join(', ')}`;
  const J=[];if(I){const d1=x=>nb(x,Math.min(d,1)),der=k=>{let y=null;for(const q of I[k])if(f.a==null||q[0]<=(f.a-f.t0)/p+.01)y=q[1];return y},va=der('a'),vb=der('b');
   if(va!=null)J.push([C_A,`VWAP de minuit ${d1(va)}`]);if(vb!=null)J.push([C_B,`VWAP de 15 h 30 ${d1(vb)}`]);if(I.p!=null)J.push([C_P,`POC avant l’entrée ${d1(I.p)}`]);
   if(I.s){const [a,z,e]=I.s,x=Math.round((t.e-z)/(a-z)*100);J.push([DOUX,`Zone de retour 50 à 70 % : départ de ${d1(Math.abs(a-z))} points, retour à ${Math.round(e*100)} %, entrée ${x<0?'au-delà du creux du départ':`à ${x} %`}`])}}
  return{ind:J,svg:`<svg viewBox="0 0 ${L} ${Ht}" ${petit?'aria-hidden="true"':`role="img" aria-label="${esc(dit)}"`}>${h}</svg>`,hors:hors.map(q=>q[0]),pas:DUREES.find(q=>q[2]===f.i)[1]}}

 {const g=store.get('graphe-vu');if(g?.i===Q.i&&g.m===Q.m&&Array.isArray(g.b)&&g.b.every(x=>Array.isArray(x)&&x.length===6&&x.every(Number.isFinite))&&g.b.length){const k=D-(g.o||0);brut=g.b.map(b=>[b[0],b[1]+k,b[2]+k,b[3]+k,b[4]+k,b[5]]);refait();vu=g.t;cours=B[B.length-1][4];etatR='coupe'}}
 reglages();
 function infoM(){const A=B.length>21?calc().A:[],a=A[A.length-1];return{n:mc().n,v:mc().v||mc().n,cours:cours?cours-D:0,atr:a>0?a:null,d:dg(),duree:DUREES.find(d=>d[0]===Q.i)[1]}}
 return{
  entre(){actif=true;apprends();reglages();montreD();peinsEtat();evenements();peins();ongV();marche()},
  sort(){if(plein)grand(false);actif=false;elan=0;arret();$('gFil').innerHTML='';if(F.open)F.close();if(FM.open)FM.close();if(FC.open)FC.close()},
  suis,cle,caleSur:m=>{const k=cle(m);if(k){marcheA(k);caler()}},
  /* Prix du courtier estimé pour un marché : p maintenant, f à la fermeture s'il est fermé */
  prix(m){const k=cle(m);if(!k)return{non:'marche'};const o=ecartDe(k);if(o==null&&/ft$/i.test(m))return{non:'cale'};const q=SU.p[k];if(!q)return{non:'attente'};return{p:q.p+(o||0),t:q.t,cale:o!=null,ferme:ferme(k),f:ferme(k)&&SU.f[k]?SU.f[k]+(o||0):null,d:MARCHES[k].d}},
  peau(){teintes();evV='';if(actif){peins();peinsCarnet(1)}},
  photo,indics,image,choix,voir,aller:marcheA,ecartDe,marches:MARCHES,ailleurs:AILLEURS,zonesDe:k=>Q.z[k]||[],peut:t=>!!cle(t.m)&&t.e!=null,
  /* Le même marché dans ce graphique, quand il existe */
  comme(s){const v=[...VANTAGE,...COMPTANT].find(q=>q[0]===s)?.[2],k=v&&Object.keys(MARCHES).find(k=>MARCHES[k].v===v);if(k&&k!==Q.m)bascule(k)},
  marche:infoM,
  rafraichis(){rates.clear();vusT.clear();apprends();if(actif){aligne();redessine();evenements()}},
  cible(){if(!B.length||!geo)return null;const i=geo.z,b=B[i],r=cv.getBoundingClientRect(),y=geo.Y(Math.max(b[1],b[4])),w=V.bw*.76;return{x:r.left+geo.x(i)-w/2,y:r.top+y,w,h:Math.max(3,Math.abs(geo.Y(b[1])-geo.Y(b[4]))),c:b[4]>=b[1]?OR:'#e8541d'}}
 }
}
if(typeof module!=='undefined')module.exports=CALCULS;
