/* Les briques avec lesquelles l'IA compose ses idées. Chaque brique dit, bougie par bougie, quels sens elle permet : 1 achat, 2 vente, 3 les deux.
   L'IA ne choisit que des noms dans cette liste : ce qu'elle écrit n'est jamais exécuté comme du code. */
export const DUREES=['courte','moyenne','longue'],FORCES=['faible','moyenne','forte'];const L=[8,20,55],Q=[.5,1,1.8],nb=x=>String(x).replace('.',',');
const deux=(a,b)=>(a?1:0)|(b?2:0),tous=a=>a?3:0;
/* o : outils du moteur (ema, rsi, atr, ext, vwap, veille, moy). d : durée 0 à 2, f : force 0 à 2. sens : la brique a-t-elle une direction ? */
export const BRIQUES={
 tendance:{sens:1,p:"prix du côté de la tendance d'une moyenne mobile",t:(d)=>`Prix du bon côté de la moyenne ${L[d]*2}`,f:(D,o,d)=>{const m=o.ema(D,L[d]*2);return i=>deux(D.c[i]>m[i],D.c[i]<m[i])}},
 pente:{sens:1,p:"moyenne mobile qui penche dans le sens du trade",t:d=>`Moyenne ${L[d]} qui penche dans le même sens`,f:(D,o,d)=>{const m=o.ema(D,L[d]),A=o.atr(D);return i=>deux(m[i]-m[i-3]>.1*A[i],m[i-3]-m[i]>.1*A[i])}},
 contre_tendance:{sens:1,p:"prix très étiré contre une moyenne (à l'achat : loin en dessous)",t:(d,f)=>`Prix à plus de ${nb(Q[f]*1.5)} ATR de la moyenne ${L[d]}, à contre-sens`,f:(D,o,d,f)=>{const m=o.ema(D,L[d]),A=o.atr(D),q=Q[f]*1.5;return i=>deux(m[i]-D.c[i]>q*A[i],D.c[i]-m[i]>q*A[i])}},
 cassure:{sens:1,p:"clôture au-delà du plus haut ou du plus bas des N dernières bougies",t:d=>`Clôture au-delà des ${L[d]} dernières bougies`,f:(D,o,d)=>{const h=o.ext(D,L[d],1),l=o.ext(D,L[d],-1);return i=>deux(D.c[i]>h[i],D.c[i]<l[i])}},
 fausse_cassure:{sens:1,p:"l'extrême des N bougies est percé puis le prix revient dedans : piège, on joue le retournement",t:d=>`Dépassement des ${L[d]} dernières bougies, puis retour dedans`,f:(D,o,d)=>{const h=o.ext(D,L[d],1),l=o.ext(D,L[d],-1);return i=>deux(D.l[i]<l[i]&&D.c[i]>l[i],D.h[i]>h[i]&&D.c[i]<h[i])}},
 rsi_extreme:{sens:1,p:"RSI survendu à l'achat, suracheté à la vente",t:(d,f)=>`RSI ${[2,7,14][d]} sous ${[30,20,10][f]+(d>1?15:0)} à l’achat, l’inverse à la vente`,f:(D,o,d,f)=>{const r=o.rsi(D,[2,7,14][d]),s=[30,20,10][f]+(d>1?15:0);return i=>deux(r[i]<s,r[i]>100-s)}},
 rsi_elan:{sens:1,p:"RSI au-dessus de son milieu à l'achat : élan",t:(d,f)=>`RSI ${[5,14,30][d]} au-dessus de ${[50,55,60][f]} à l’achat, l’inverse à la vente`,f:(D,o,d,f)=>{const r=o.rsi(D,[5,14,30][d]),s=[50,55,60][f];return i=>deux(r[i]>s,r[i]<100-s)}},
 grande_bougie:{sens:1,p:"grande bougie qui clôture à son extrême, dans le sens du trade",t:(d,f)=>`Grande bougie, plus de ${nb([1,1.5,2.2][f])} ATR, clôture à l’extrême`,f:(D,o,d,f)=>{const A=o.atr(D),q=[1,1.5,2.2][f];return i=>{const x=D.h[i]-D.l[i];return x>q*A[i]?deux(D.c[i]>D.h[i]-.25*x,D.c[i]<D.l[i]+.25*x):0}}},
 meche_rejet:{sens:1,p:"longue mèche de rejet",t:(d,f)=>`Mèche de rejet d’au moins ${nb([.3,.6,1][f])} ATR`,f:(D,o,d,f)=>{const A=o.atr(D),q=[.3,.6,1][f];return i=>{const b=Math.min(D.o[i],D.c[i])-D.l[i],h=D.h[i]-Math.max(D.o[i],D.c[i]);return deux(b>q*A[i]&&b>2*h,h>q*A[i]&&h>2*b)}}},
 avalement:{sens:1,p:"bougie qui avale la précédente",t:()=>'Bougie qui avale la précédente',f:D=>i=>deux(D.c[i]>D.h[i-1]&&D.c[i-1]<D.o[i-1],D.c[i]<D.l[i-1]&&D.c[i-1]>D.o[i-1])},
 interieure_cassee:{sens:1,p:"bougie intérieure cassée dans le sens du trade",t:()=>'Bougie intérieure, puis cassure',f:D=>i=>D.h[i-1]<D.h[i-2]&&D.l[i-1]>D.l[i-2]?deux(D.c[i]>D.h[i-1],D.c[i]<D.l[i-1]):0},
 serie:{sens:1,p:"plusieurs bougies de suite dans le sens du trade : continuation",t:d=>`${[2,3,4][d]} bougies de suite dans le même sens`,f:(D,o,d)=>i=>{let a=1,b=1;for(let j=0;j<[2,3,4][d];j++){if(!(D.c[i-j]>D.o[i-j]))a=0;if(!(D.c[i-j]<D.o[i-j]))b=0}return deux(a,b)}},
 serie_inverse:{sens:1,p:"plusieurs bougies de suite contre le trade : épuisement",t:d=>`${[2,3,4][d]} bougies de suite en sens contraire`,f:(D,o,d)=>i=>{let a=1,b=1;for(let j=0;j<[2,3,4][d];j++){if(!(D.c[i-j]<D.o[i-j]))a=0;if(!(D.c[i-j]>D.o[i-j]))b=0}return deux(a,b)}},
 acceleration:{sens:1,p:"fort mouvement récent dans le sens du trade",t:(d,f)=>`Mouvement de plus de ${nb(+(Q[f]*[1.5,2.2,3.5][d]).toFixed(1))} ATR en ${L[d]} bougies, dans le même sens`,f:(D,o,d,f)=>{const A=o.atr(D),q=Q[f]*[1.5,2.2,3.5][d];return i=>deux(D.c[i]-D.c[i-L[d]]>q*A[i],D.c[i-L[d]]-D.c[i]>q*A[i])}},
 essoufflement:{sens:1,p:"fort mouvement récent contre le trade : retour attendu",t:(d,f)=>`Mouvement de plus de ${nb(+(Q[f]*[1.5,2.2,3.5][d]).toFixed(1))} ATR en ${L[d]} bougies, en sens contraire`,f:(D,o,d,f)=>{const A=o.atr(D),q=Q[f]*[1.5,2.2,3.5][d];return i=>deux(D.c[i-L[d]]-D.c[i]>q*A[i],D.c[i]-D.c[i-L[d]]>q*A[i])}},
 divergence:{sens:1,p:"nouvel extrême du prix que le RSI ne confirme pas",t:d=>`Nouvel extrême de ${L[d]} bougies que le RSI ne confirme pas`,f:(D,o,d)=>{const r=o.rsi(D,14),h=o.ext(D,L[d],1),l=o.ext(D,L[d],-1);return i=>deux(D.l[i]<=l[i]&&r[i]>r[i-L[d]]+4,D.h[i]>=h[i]&&r[i]<r[i-L[d]]-4)}},
 croisement:{sens:1,p:"deux moyennes viennent de se croiser",t:d=>`Moyennes ${L[d]} et ${L[d]*3} croisées depuis moins de 3 bougies`,f:(D,o,d)=>{const a=o.ema(D,L[d]),b=o.ema(D,L[d]*3);return i=>deux(a[i]>b[i]&&a[i-3]<=b[i-3],a[i]<b[i]&&a[i-3]>=b[i-3])}},
 cote_vwap:{sens:1,p:"prix du bon côté du VWAP du jour",t:()=>'Prix du bon côté du VWAP du jour',f:(D,o)=>{const{p}=o.vwap(D);return i=>deux(D.c[i]>p[i],D.c[i]<p[i])}},
 loin_vwap:{sens:1,p:"prix très loin du VWAP du jour, on joue le retour",t:(d,f)=>`Prix à plus de ${nb([1,1.7,2.5][f])} écarts du VWAP du jour, à contre-sens`,f:(D,o,d,f)=>{const{p,e}=o.vwap(D),q=[1,1.7,2.5][f];return i=>deux(p[i]-D.c[i]>q*e[i],D.c[i]-p[i]>q*e[i])}},
 veille_cassee:{sens:1,p:"clôture au-delà du plus haut ou du plus bas de la veille",t:()=>'Clôture au-delà du plus haut ou du plus bas de la veille',f:(D,o)=>{const{h,l}=o.veille(D,1);return i=>deux(D.c[i]>h[i],D.c[i]<l[i])}},
 veille_rejetee:{sens:1,p:"plus haut ou plus bas de la veille touché puis rejeté",t:()=>'Plus haut ou plus bas de la veille touché, puis rejeté',f:(D,o)=>{const{h,l}=o.veille(D,1);return i=>deux(D.l[i]<=l[i]&&D.c[i]>l[i],D.h[i]>=h[i]&&D.c[i]<h[i])}},
 sens_du_jour:{sens:1,p:"prix du bon côté de l'ouverture du jour",t:()=>'Prix du bon côté de l’ouverture du jour',f:(D,o)=>{const u=o.ouvert(D);return i=>deux(D.c[i]>u[i],D.c[i]<u[i])}},
 volume_fort:{p:"volume bien au-dessus de la normale",t:(d,f)=>`Volume à plus de ${nb([1.2,1.6,2.4][f])} fois la normale`,f:(D,o,d,f)=>{const m=o.moy(D),q=[1.2,1.6,2.4][f];return i=>tous(D.v[i]===1&&m[i]===1||D.v[i]>q*m[i])}},
 volume_faible:{p:"volume sous la normale",t:()=>'Volume plus calme que la normale',f:(D,o)=>{const m=o.moy(D);return i=>tous(D.v[i]<=m[i])}},
 marche_agite:{p:"volatilité au-dessus de sa moyenne",t:(d,f)=>`Volatilité à plus de ${nb([1,1.2,1.5][f])} fois sa moyenne`,f:(D,o,d,f)=>{const v=o.volat(D),q=[1,1.2,1.5][f];return i=>tous(v[i]>q)}},
 marche_calme:{p:"volatilité sous sa moyenne",t:(d,f)=>`Volatilité à moins de ${nb([1,.85,.7][f])} fois sa moyenne`,f:(D,o,d,f)=>{const v=o.volat(D),q=[1,.85,.7][f];return i=>tous(v[i]<q)}},
 compression:{p:"les N dernières bougies tiennent dans un couloir étroit",t:(d,f)=>`${L[d]} dernières bougies dans un couloir étroit`,f:(D,o,d,f)=>{const A=o.atr(D),h=o.ext(D,L[d],1),l=o.ext(D,L[d],-1),q=[2.4,3.8,6.3][d]*[1.15,1,.85][f];return i=>tous(h[i]-l[i]<q*A[i])}},
 seance_asie:{h:1,p:"séance asiatique",t:()=>'De 19 h à 2 h, New York',f:D=>i=>tous(D.heure[i]>=19||D.heure[i]<2)},
 seance_londres:{h:1,p:"matinée de Londres",t:()=>'De 2 h à 8 h, New York',f:D=>i=>tous(D.heure[i]>=2&&D.heure[i]<8)},
 seance_new_york:{h:1,p:"séance de New York",t:()=>'De 8 h à 16 h, New York',f:D=>i=>tous(D.heure[i]>=8&&D.heure[i]<16)},
 ouverture_new_york:{h:1,p:"les 90 minutes après l'ouverture de Wall Street",t:()=>'De 9 h 30 à 11 h, New York',f:D=>i=>tous(D.heure[i]>=9.49&&D.heure[i]<11)},
 fin_de_seance:{h:1,p:"fin de la séance américaine",t:()=>'De 14 h 30 à 16 h, New York',f:D=>i=>tous(D.heure[i]>=14.49&&D.heure[i]<16)}};
export const brique=(D,o,[k,d,f])=>{const g=BRIQUES[k].f(D,o,d,f),r=new Uint8Array(D.n);for(let i=101;i<D.n;i++)r[i]=g(i);return r};
export const texte=([k,d,f])=>BRIQUES[k].t(d,f);
/* Ce que l'IA a écrit devient une idée seulement si tout est dans la liste. Renvoie null sinon. */
export function valide(x){try{const c=[];for(const y of x.conditions||[]){const d=DUREES.indexOf(y.duree),f=FORCES.indexOf(y.force);if(!Object.hasOwn(BRIQUES,y.brique)||d<0||f<0||c.some(z=>z[0]===y.brique))return null;c.push([y.brique,d,f])}
 if(c.length<2||c.length>4||!c.some(z=>BRIQUES[z[0]].sens)||c.filter(z=>BRIQUES[z[0]].h).length>1)return null;
 if([['tendance','contre_tendance'],['volume_fort','volume_faible'],['marche_agite','marche_calme'],['cassure','fausse_cassure'],['serie','serie_inverse'],['acceleration','essoufflement'],['cote_vwap','loin_vwap'],['veille_cassee','veille_rejetee']].some(p=>p.every(k=>c.some(z=>z[0]===k))))return null;
 const net=s=>String(s||'').normalize('NFC').replace(/[^\p{Script=Latin}\p{N} ,.;:%()'’\-]/gu,' ').replace(/'/g,'’').replace(/\s+/g,' ').trim(),coupe=(t,n)=>t.length<=n?t:t.slice(0,n).replace(/[ ,;:(]+\S*$/,'')+'…',nom=coupe(net(x.nom),48),pq=(t=>/[.…!?)]$/.test(t)||!t?t:t+(t.length>125?'…':'.'))(coupe(net(x.pourquoi),150));
 const maj=t=>t&&t[0].toUpperCase()+t.slice(1);return nom.length>3?{nom:maj(nom),pq:maj(pq),c}:null}catch{return null}}
export const cle=c=>[...c].map(x=>x.join('')).sort().join('+');
