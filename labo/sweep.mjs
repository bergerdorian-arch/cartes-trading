/* Tous les sweeps du Nasdaq, en bougies d'une minute : le prix dépasse un sommet (ou un creux), revient, et on entre dans l'autre sens.
   24 types : 6 niveaux, vente ou achat, matin ou après-midi. Chaque type a son champion, défié à chaque cycle par d'autres réglages du même type.
   Règle : le choix se fait à l'entraînement seulement, avant COUPE. La suite et le direct ne servent qu'à juger.
   Plus on cherche, plus on trouve par chance. Chaque type a donc 5 rivaux, qui font la même recherche avec autant d'essais dans des mondes où la suite de chaque signal est celle d'un autre jour : là, il n'y a rien à trouver.
   L'équipe réunit les types qui gagnent à l'entraînement et qu'un rival au plus égale. À côté, le labo compte aussi ce que donnerait trader tous les types. Une seule position à la fois. */
import{alea}from'./moteur.mjs';
export const DEBUT=Date.UTC(2023,0,1),COUPE=Date.UTC(2026,3,1),N=1256,FRAIS=.00007,RIVAUX=5,AVANCE=1.1,PREMIER=150,NIVEAUX=6; // N : minutes de Londres gardées, de minuit à 20 h 55. PREMIER : secondes du premier passage, où tout part de zéro
const J=864e5,H=36e5,MN=6e4,ar=(x,d=3)=>+(+x).toFixed(d);
/* Les 24 types. niv : 0 extrême de la séance de Londres (vieux de 20 min), 1 nuit, 2 veille, 3 dernière heure, 4 cinq derniers jours, 5 vingt dernières minutes. s : 1 vente, -1 achat. m : 0 matin, 1 après-midi. */
export const TYPES=Array.from({length:24},(_,k)=>({niv:k%NIVEAUX,s:k%12<6?1:-1,m:k/12|0}));
/* Les réglages permis. fe : minutes de Londres où le niveau doit casser, selon le moment. d0, d1 : dépassement minimal et maximal. mr : minutes pour revenir. st : clôture aussi au-delà des 6 dernières bougies.
   mg : marge du retour. sb : stop au-delà de la mèche. tp : 0 multiple du risque, 1 part du range, 2 bougie déséquilibrée.
   te : sens de la tendance de fond, jo : sens de la journée (0 indifférent, 1 le même que le trade, 2 contraire). mh : durée maximale. */
const FE=[[[480,870],[480,660],[660,870]],[[870,1200],[870,990],[990,1200]]];
export const OP={fe:[0,1,2],d0:[0,.0002,.0004,.0008,.0015],d1:[.0006,.001,.0015,.003,.006],mr:[2,5,10,15,30,60],st:[0,1],mg:[0,.0001,.0003,.0006],sb:[.0001,.0003,.0006,.001,.0016],tp:[[0,.5],[0,.75],[0,1],[0,1.5],[0,2],[0,3],[0,4],[1,.33],[1,.5],[1,.75],[1,1],[2,0]],te:[0,1,2],jo:[0,1,2],mh:[30,60,120,240,900]};
const K=Object.keys(OP);export const regle=(k,p)=>{const{niv,s,m}=TYPES[k],g=Object.fromEntries(K.map((x,i)=>[x,OP[x][p[i]]]));return{niv,s,...g,fe:FE[m][g.fe]}};
/* Heure de Londres, heure d'été comprise (dernier dimanche de mars au dernier dimanche d'octobre) */
const bornes={},ete=t=>{const y=new Date(t).getUTCFullYear(),b=bornes[y]??=[2,9].map(m=>{const d=Date.UTC(y,m,31);return d-new Date(d).getUTCDay()*J+H});return t>=b[0]&&t<b[1]};
/* Bougies d'une minute {length, col:[t,o,h,b,c]} → jours complets de semaine, vus à l'endroit (vente) et en miroir (achat) */
export function jours(D){const[T,O,Ha,B,C]=D.col,n=D.length,l=[],a=2/12001;let S=0,W=0,x=null;
 const ferme=()=>{if(x&&x.n>=1100)l.push(x);x=null};
 for(let i=0;i<n;i++){S=C[i]+(1-a)*S;W=1+(1-a)*W;if(T[i]<DEBUT)continue;const t=T[i]+(ete(T[i])?H:0),j=Math.floor(t/J),m=Math.round((t-j*J)/MN),w=(j+4)%7;if(w<1||w>5||m>=N)continue;
  if(!x||x.j!==j){ferme();x={j,t0:j*J-(ete(T[i])?H:0),n:0,o:new Float64Array(N),h:new Float64Array(N),b:new Float64Array(N),c:new Float64Array(N),e:new Float64Array(N)}}
  if(!x.c[m])x.n++;x.o[m]=O[i];x.h[m]=Ha[i];x.b[m]=B[i];x.c[m]=C[i];x.e[m]=S/W}
 ferme();const nb=l.length,F=()=>({o:new Float64Array(nb*N),h:new Float64Array(nb*N),b:new Float64Array(nb*N),c:new Float64Array(nb*N),e:new Float64Array(nb*N),nu:new Float64Array(nb),ve:new Float64Array(nb).fill(NaN),se:new Float64Array(nb).fill(NaN),jh:new Float64Array(nb)}),V=F(),A=F();
 l.forEach((y,d)=>{let c=0,e=0;for(let m=0;m<N&&!c;m++){c=y.c[m];e=y.e[m]}
  let nh=-1/0,nb_=1/0,jh=-1/0,jb=1/0;for(let m=0;m<N;m++){const q=d*N+m,ok=y.c[m]>0;if(ok){c=y.c[m];e=y.e[m]}const o=ok?y.o[m]:c,h=ok?y.h[m]:c,b=ok?y.b[m]:c;
   V.o[q]=o;V.h[q]=h;V.b[q]=b;V.c[q]=c;V.e[q]=e;A.o[q]=-o;A.h[q]=-b;A.b[q]=-h;A.c[q]=-c;A.e[q]=-e;if(m<480){nh=Math.max(nh,h);nb_=Math.min(nb_,b)}jh=Math.max(jh,h);jb=Math.min(jb,b)}
  V.jh[d]=jh;A.jh[d]=-jb;if(d>=5&&y.j-l[d-5].j<10)for(const F of[V,A])F.se[d]=Math.max(...F.jh.subarray(d-5,d));V.nu[d]=nh;A.nu[d]=-nb_;if(d+1<nb&&l[d+1].j-y.j<6){V.ve[d+1]=jh;A.ve[d+1]=-jb}}); // après un trou dans les cours, pas de « veille »
 prepare(V,nb);prepare(A,nb);const cp=l.findIndex(x=>x.j>=COUPE/J);
 return{n:nb,j:l.map(x=>x.j),t0:l.map(x=>x.t0),V,A,coupe:cp<0?nb:cp}}
/* Pour aller vite : les cassures possibles de chaque jour, pour chaque sorte de niveau, et le point opposé du range depuis l'ouverture de Londres. Rien ici ne regarde après la minute i. */
function prepare(F,nb){const{h:Hh,b:Bb,nu,ve,se}=F;F.mi=new Float64Array(nb*N);F.ca=[0,1,2,3,4,5].map(()=>({de:new Int32Array(nb+1),i:[],niv:[]}));
 for(let d=0;d<nb;d++){const D=d*N,P=(k,i,v)=>{F.ca[k].i.push(i);F.ca[k].niv.push(v)};let mi=1/0,M=-1/0,n1=nu[d],n2=ve[d],n4=se[d];
  for(let i=480;i<N;i++){const h=Hh[D+i];if(i<1200){
   if(i>=500){const v=Hh[D+i-20];if(v>M)M=v;if(h>M){let q=i-19;while(q<i&&Hh[D+q]<=M)q++;if(q===i)P(0,i,M)}}
   if(h>n1){P(1,i,n1);n1=1/0}if(h>n2){P(2,i,n2);n2=1/0}if(h>n4){P(4,i,n4);n4=1/0} // nuit, veille, semaine : première cassure seulement
   {let v=-1/0;for(let q=i-20;q<i-5;q++)if(Hh[D+q]>v)v=Hh[D+q];if(h>v){let q=i-5;while(q<i&&Hh[D+q]<=v)q++;if(q===i)P(5,i,v)}}
   if(i>=510){let v=-1/0;for(let q=i-75;q<i-15;q++)if(Hh[D+q]>v)v=Hh[D+q];if(h>v){let q=i-15;while(q<i&&Hh[D+q]<=v)q++;if(q===i)P(3,i,v)}}}
   if(Bb[D+i]<mi)mi=Bb[D+i];F.mi[D+i]=mi}
  for(const c of F.ca)c.de[d+1]=c.i.length}
 for(const c of F.ca){c.i=Int32Array.from(c.i);c.niv=Float64Array.from(c.niv)}}
/* Rejoue une règle du jour a au jour z. Une position à la fois. suite[d] : le jour qui fournit la suite du signal, lui-même hors des mondes au hasard.
   Rend [jour, minute d'entrée, minute de sortie, R, risque en part du prix]. Si stop et objectif tombent dans la même bougie, c'est le stop. */
export function rejoue(X,g,a,z,suite){const F=g.s>0?X.V:X.A,{o:O,h:Hh,b:Bb,c:Cc,e:Ee,mi}=F,ca=F.ca[g.niv],[w0,w1]=g.fe,[tt,tv]=g.tp,R=[];
 for(let d=a;d<z;d++){const D=d*N,b=Math.abs(Cc[D+480]);let libre=w0;
  for(let u=ca.de[d];u<ca.de[d+1];u++){const i=ca.i[u],niv=ca.niv[u];if(i>=w1)break;if(i<libre)continue;
   let pic=-1/0,str=1/0,j=-1;if(g.st)for(let q=i-6;q<i;q++)if(Bb[D+q]<str)str=Bb[D+q];
   for(let q=i;q<=i+g.mr&&q<N-3;q++){if(Hh[D+q]>pic)pic=Hh[D+q];if(Cc[D+q]<niv-g.mg*b&&(!g.st||Cc[D+q]<str)){j=q;break}}
   if(j<0){libre=i+g.mr+1;continue}
   const dep=(pic-niv)/b,e=Cc[D+j];if(dep<g.d0||dep>g.d1){libre=j+1;continue}
   if(g.te&&(g.te===1)===(e>Ee[D+j])||g.jo&&(g.jo===1)===(e>O[D])){libre=j+1;continue}
   const st=pic+g.sb*b,r=st-e;let tp;if(r<.0002*b){libre=j+1;continue}
   if(tt===0)tp=e-tv*r;else if(tt===1)tp=niv-(niv-mi[D+j])*tv;
   else{tp=null;for(let m=j-1;m>j-60&&m>481&&tp===null;m--){const x=Hh[D+m-1];if(Bb[D+m+1]-x>.0001*b&&x<e-.0001*b){let q=m+1;while(q<=j&&Bb[D+q]>x)q++;if(q>j)tp=x}}if(tp===null){libre=j+1;continue}}
   const ga=e-tp;if(ga<.00025*b||ga<.4*r){libre=j+1;continue}
   const S=(suite?suite[d]:d)*N,k=Cc[D+j]/Cc[S+j],fin=Math.min(N-1,j+g.mh);let x=null,q=j+1;
   for(;q<=fin;q++){if(Hh[S+q]*k>=st){x=e-Math.max(st,O[S+q]*k);break}if(Bb[S+q]*k<=tp){x=ga;break}}
   if(x===null){q=fin;x=e-Cc[S+fin]*k}
   R.push([d,j,q,(x-FRAIS*b)/r,r/b]);libre=Math.max(q,j)+1}}
 return R}
/* Note : le pire des trois tiers de l'entraînement, et le gain moyen moins une marge d'erreur. Il faut 100 trades, ou 60 pour les niveaux qui ne cassent qu'une fois par jour. */
export const mini=k=>[1,2,4].includes(TYPES[k].niv)?60:100;
export function note(l,D,min=100){const n=l.length;if(n<min)return-9+n/min;const s=[0,0,0],c=[0,0,0];let m=0,v=0;for(const x of l){const r=Math.min(6,x[3]),t=Math.min(2,Math.floor(3*x[0]/D));s[t]+=r;c[t]++;m+=r/n}for(const x of l)v+=(Math.min(6,x[3])-m)**2/n;
 return.5*Math.min(...s.map((x,t)=>c[t]>15?x/c[t]:-1))+.5*(m-1.5*Math.sqrt(v/n))}
export const bilan=l=>{const n=l.length;if(!n)return{n:0};const m=l.reduce((a,x)=>a+x[3],0)/n;return{n,r:ar(m),e:ar(Math.sqrt(l.reduce((a,x)=>a+(x[3]-m)**2,0)/n/n)),w:ar(l.filter(x=>x[3]>0).length/n)}};
/* La suite de chaque jour, tirée au hasard : toujours la même pour un rival donné */
export const melange=(D,k)=>{const al=alea(7001+k*97),l=Int32Array.from({length:D},(_,i)=>i);for(let i=D-1;i>0;i--){const j=Math.floor(al()*(i+1));[l[i],l[j]]=[l[j],l[i]]}return l};
/* Un défi : partir du champion, ou de zéro, et changer 1 à 3 réglages tant que ça s'améliore */
export function defi(c,sc,al,zero){const tire=()=>K.map(k=>Math.floor(al()*OP[k].length));let p=c.p,no=c.no;
 if(zero||!p){no=-1/0;for(let i=0;i<60;i++){const q=tire(),n=sc(q);if(n>no){p=q;no=n}}}
 for(let sec=0;sec<220;){const q=p.slice();for(let i=1+Math.floor(al()*3);i--;){const k=Math.floor(al()*K.length);q[k]=Math.floor(al()*OP[K[k]].length)}const n=sc(q);if(n>no){p=q;no=n;sec=0}else sec++}
 return{p,no}}
/* Une seule position à la fois : un signal qui arrive pendant un trade est laissé. l : [début, fin, R, type], libre : fin du dernier trade */
export function unSeul(l,libre=-1/0){const r=[];for(const x of l.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[3]-b[3]))if(x[0]>libre){r.push(x);libre=x[1]}return r}
const enL=(X,k,l)=>l.map(x=>[X.t0[x[0]]+x[1]*MN,X.t0[x[0]]+x[2]*MN,x[3],k]);
/* E : état du labo. X : jours(cours). sec : secondes de défis. */
export function sweep(E,X,sec,now,sem=now%1e9){if(X.coupe<400)return;const D=X.coupe,al=alea(sem),suites=[null,...Array.from({length:RIVAUX},(_,k)=>melange(D,k))],voit=(k,p,q)=>note(rejoue(X,regle(k,p),0,D,suites[q]),D,mini(k));
 if(!E.sweep)sec=sec&&Math.max(sec,PREMIER);
 /* t : par type, c = [champion, ...rivaux], eq = [entrée, sortie] dans l'équipe */
 const S=E.sweep??={de:now,fait:X.j.at(-1),t:TYPES.map(()=>({v:0,dep:now,h:[],eq:null,c:Array.from({length:RIVAUX+1},()=>({p:null,no:-10,es:0})),di:[0,0,0]})),l:{tous:[],eq:[]}};
 /* 1. Le direct : jours neufs, joués par les champions en place à l'heure de l'entrée */
 const neuf=X.j.findIndex(j=>j>S.fait);
 if(neuf>=0){const l=S.t.flatMap((t,k)=>[{p:t.c[0].p,de:t.dep,fin:1/0},...t.h].filter(c=>c.p).flatMap(c=>enL(X,k,rejoue(X,regle(k,c.p),neuf,X.n)).filter(x=>x[0]>c.de&&x[0]<=c.fin)));
  for(const x of l){const d=S.t[x[3]].di;d[0]++;if(x[2]>0)d[1]++;d[2]=ar(d[2]+x[2],2)}
  for(const[n,f]of[['tous',()=>true],['eq',x=>{const e=S.t[x[3]].eq;return e&&x[0]>e[0]&&!(e[1]&&x[0]>e[1])}]])S.l[n]=[...S.l[n],...unSeul(l.filter(f),S.l[n].at(-1)?.[1]).map(([a,b,r,k])=>[a,b,ar(r,2),k])].slice(-600);
  S.fait=X.j.at(-1)}
 /* 2. Les défis : le tour va à celui qui a le moins cherché, pour que la comparaison reste juste */
 S.t.forEach((t,k)=>t.c.forEach((c,q)=>{if(c.p)c.no=voit(k,c.p,q)}));const T=Date.now();
 while(Date.now()-T<sec*1e3){let k=0,q=0,m=1/0;S.t.forEach((t,a)=>t.c.forEach((c,b)=>{if(c.es<m){m=c.es;k=a;q=b}}));const t=S.t[k],c=t.c[q],b=defi(c,p=>{c.es++;return voit(k,p,q)},al,al()<.5);
  if(q){if(b.no>c.no){c.p=b.p;c.no=b.no}}
  else if(!c.p||b.no>c.no+Math.max(.005,Math.abs(c.no)*(AVANCE-1))){if(c.p&&t.dep<now)t.h=[{p:c.p,de:t.dep,fin:now},...t.h].slice(0,5);t.v++;c.p=b.p;c.no=b.no;t.dep=now}}
 /* 3. L'équipe et le jugement */
 const tr=[];S.t.forEach((t,k)=>{const c=t.c[0];if(!c.p)return;t.g=regle(k,c.p);t.bat=t.c.slice(1).filter(x=>x.no>=c.no).length;const dedans=c.no>0&&t.bat<=1;if(dedans){if(!t.eq||t.eq[1])t.eq=[now,0]}else if(t.eq&&!t.eq[1])t.eq=[t.eq[0],now];
  const l=rejoue(X,t.g,0,X.n);t.en=bilan(l.filter(x=>x[0]<D));t.vu=bilan(l.filter(x=>x[0]>=D));tr.push(...enL(X,k,l));t.c.forEach(x=>x.no=ar(x.no,4))});
 const cp=X.t0[D]??1/0,juge=l=>{const u=unSeul(l);return{en:bilan(u.filter(x=>x[0]<cp).map(x=>[0,0,0,x[2]])),vu:bilan(u.filter(x=>x[0]>=cp).map(x=>[0,0,0,x[2]]))}},dir=l=>({n:l.length,g:l.filter(x=>x[2]>0).length,r:ar(l.reduce((a,x)=>a+x[2],0),2)});
 S.b={tous:{...juge(tr),di:dir(S.l.tous)},eq:{...juge(tr.filter(x=>{const e=S.t[x[3]].eq;return e&&!e[1]})),di:dir(S.l.eq)}};S.a=X.t0.at(-1);S.es=S.t.reduce((a,t)=>a+t.c[0].es,0);return S}
