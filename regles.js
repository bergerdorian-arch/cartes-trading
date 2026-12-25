/* Jeux construits sur les règles lues : campagne de Tortue, cassures, questions de lecture.
   Fonctions pures, testables sans la page. Une barre : [date, ouverture, haut, bas, clôture]. */
const REGLES=(()=>{
const hasard=n=>Math.random()*n|0,mele=a=>{a=[...a];for(let i=a.length;i>1;){const j=Math.random()*i--|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const v=x=>String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g,'\u202f'),haut=(d,i,n)=>Math.max(...d.slice(i-n,i).map(b=>b[2])),bas=(d,i,n)=>Math.min(...d.slice(i-n,i).map(b=>b[3]));
const TR=(d,i)=>i?Math.max(d[i][2],d[i-1][4])-Math.min(d[i][3],d[i-1][4]):d[i][2]-d[i][3];
/* N : moyenne des 20 premières amplitudes, puis (19 × N + amplitude du jour) / 20 */
function N20(d,k){let n=0;for(let i=1;i<=20;i++)n+=TR(d,i)/20;for(let i=21;i<=k;i++)n=(19*n+TR(d,i))/20;return n}
/* Un trade entier selon les règles : entrée sur 20 jours, ajouts tous les ½ N, stop à 2N, sortie sur 10 jours */
function campagne(d,i){ // d en nombres entiers et N pair : chaque calcul demandé au joueur tombe juste
 const s=d[i][2]>haut(d,i,20)?1:-1,seuil=s>0?haut(d,i,20):bas(d,i,20),N=Math.max(2,2*Math.round(N20(d,i-1)/2)),en=s>0?Math.max(d[i][1],seuil):Math.min(d[i][1],seuil);
 const u=[en],j=[];let stop=en-s*2*N;
 for(let k=i+1;k<d.length;k++){
  const [,o,h,l]=d[k],dix=s>0?bas(d,k,10):haut(d,k,10),av={k,stop,dix,der:u[u.length-1],n:u.length},limite=s>0?Math.max(stop,dix):Math.min(stop,dix);
  if(s>0?l<limite:h>limite){const px=s>0?Math.min(o,limite):Math.max(o,limite);j.push({...av,f:'fin',px,par:limite===stop?'stop':'dix'});return{s,N,en,seuil,u,j,px,r:u.reduce((a,p)=>a+s*(px-p)/(2*N),0)}}
  let aj=0;while(u.length<4&&(s>0?h>=u[u.length-1]+N/2:l<=u[u.length-1]-N/2)){const c=u[u.length-1]+s*N/2;u.push(s>0?Math.max(o,c):Math.min(o,c));stop=u[u.length-1]-s*2*N;aj++}
  j.push({...av,f:aj?'plus':'rien',aj,prix2:u[u.length-1],stop2:stop});
 }
 return null;
}
function prix(serie,series,avant,apres){ // tranche de cours ramenée à 100
 const L=series.map((_,i)=>serie(i).t.length-avant-apres);let x=hasard(L.reduce((a,b)=>a+b)),i=0;while(x>=L[i])x-=L[i++];
 const s=serie(i),d=[];let c=100;for(let q=x;q<x+avant+apres;q++){const b=s.v.slice(q*4,q*4+4).map(z=>c*(1+z/1e4));d.push([s.t[q],...b]);c=b[3]}
 return{n:s.n,d};
}
const vue=(d,de,a,date)=>d.slice(de,a+1).map(b=>[date?date(b[0]):'',...b.slice(1)]);
function tortue(serie,series,date){
 for(;;){
  const {n,d}=prix(serie,series,45,110);for(const b of d)for(let q=1;q<5;q++)b[q]=Math.round(b[q]*10);
  let i=45;while(i<60&&!(d[i][2]>haut(d,i,20)!==d[i][3]<bas(d,i,20)))i++;if(i===60)continue;
  const c=campagne(d,i);if(!c||c.j.length<7)continue;
  const {s,N,en,j}=c,A=s>0,evt=j.filter(e=>e.f==='plus').slice(0,3),fin=j[j.length-1];
  // jours calmes : loin de tout seuil, pour que la réponse se lise sans loupe
  const calme=mele(j.filter(e=>e.f==='rien'&&(e.n>3||Math.abs((A?d[e.k][2]:d[e.k][3])-(e.der+s*N/2))>=1)));
  const q=[...evt,...calme.slice(0,5-evt.length),fin].sort((a,b)=>a.k-b.k);if(q.length!==6)continue;
  const nom=A?['Acheter','Vendre']:['Vendre','Acheter'],Q=[],E=(k,l,x)=>({n:'Marché inconnu',u:'j',k:99,f:1,d:vue(d,Math.max(0,k-38),k),l:l||[]}),z=k=>k-Math.max(0,k-38);
  const jour=k=>`Aujourd’hui, le prix est allé de ${v(d[k][3])} à ${v(d[k][2])}.`;
  Q.push({q:'Que dit la règle d’entrée ?',f:`${jour(i)} Sur les 20 jours d’avant, il était resté entre ${v(bas(d,i,20))} et ${v(haut(d,i,20))}.`,e:E(i),e2:E(i,[[c.seuil,A?'Haut des 20 jours':'Bas des 20 jours',Math.max(0,z(i)-20)]]),c:['Vendre','Attendre','Acheter'],r:A?2:0,s:`Le prix sort par le ${A?'haut':'bas'} de ses 20 jours : la règle ${A?'achète':'vend'} une unité, sans prévoir la suite.`,carte:'faith-cassure'});
  const st=en-s*2*N,ch=mele([st,en-s*N/2,en+s*2*N,en-s*4*N].map(v));
  Q.push({q:'Où va le stop ?',f:`Tu ${A?'achètes':'vends'} à ${v(en)}. N vaut ${v(N)}, une fois arrondi.`,e:E(i,[[en,'Entrée',z(i),!A]]),e2:E(i,[[en,'Entrée',z(i),!A],[st,'Stop',z(i),A]]),c:ch,r:ch.indexOf(v(st)),s:`Deux N de l’entrée, du côté où tu perds : ${v(en)} ${A?'moins':'plus'} deux fois ${v(N)}, soit ${v(st)}.`,carte:'faith-2n'});
  if(new Set(ch).size<4||en<2*N)continue;
  for(const e of q){
   const p=e.der+s*N/2,k=e.k,bord=A?'bas':'haut',lignes=[[e.stop,'Stop',Math.max(0,z(k)-9),A],[e.dix,A?'Bas des 10 jours':'Haut des 10 jours',Math.max(0,z(k)-10)]];
   const faits=`${jour(k)} Dernier ${A?'achat':'ordre de vente'} : ${v(e.der)}. N : ${v(N)}. Stop : ${v(e.stop)}. Plus ${bord} des 10 jours d’avant : ${v(e.dix)}. Tu as ${e.n} unité${e.n>1?'s':''} sur 4.`;
   const rep=e.f==='fin'?2:e.f==='plus'?0:1;
   const s2=e.f==='fin'?(e.par==='stop'?`Le stop à ${v(e.stop)} est touché : tout est fermé.`:`Le prix passe ${A?'sous':'au-dessus de'} ${v(e.dix)}, le plus ${bord} des 10 jours d’avant : tout est fermé, même si la tendance paraît intacte.`)
    :e.f==='plus'?`${v(e.der)} ${A?'plus':'moins'} un demi N donne ${v(p)}, et le prix y est allé. Tu ajoutes ${e.aj>1?e.aj+' unités, la dernière':'une unité'} à ${v(e.prix2)}, et tous les stops passent à ${v(e.stop2)}, deux N plus ${bord}.`
    :e.n>3?'Tu as déjà quatre unités, le maximum. Ni le stop ni le seuil des 10 jours n’est touché : tu gardes.':`Il fallait atteindre ${v(p)} pour ajouter. Ni le stop ni le seuil des 10 jours n’est touché : tu gardes.`;
   Q.push({q:`Jour ${k-i} : que fais-tu ?`,f:faits,e:E(k),e2:E(k,lignes),c:['Ajouter','Garder','Tout fermer'],r:rep,s:s2,carte:rep===0?'faith-ajouter':rep===2?'faith-sortie':'tortues-limites'});
  }
  const de=Math.max(0,i-20),a=fin.k;
  Q.fin={r:c.r,un:s*(c.px-en)/(2*N),u:c.u.length,sens:s,j:a-i,n,quand:`du ${date(d[i][0])} au ${date(d[a][0])}`,
   e:{n,u:'j',k:i-de,d:vue(d,de,a,date),l:[[en,'Entrée',i-de,!A],[c.px,'Sortie',a-de-1,A]]}};
  return Q;
 }
}
/* Cassure d'une zone de 15 jours : le prix touche-t-il d'abord le milieu (échec) ou une hauteur de zone plus loin (réussite) ? */
function cassure(serie,series,date){
 for(;;){
  const {n,d}=prix(serie,series,50,45),k=49,H=haut(d,k,15),B=bas(d,k,15),h=H-B,N=N20(d,k-1),c=d[k][4];
  if(h>4.5*N||!(c>H||c<B))continue;const s=c>H?1:-1,but=s>0?H+h:B-h,mi=(H+B)/2;
  if(s>0?d[k][2]>=but:d[k][3]<=but)continue;
  for(let i=k+1;i<d.length;i++){const [,o,hi,lo]=d[i],t=s>0?hi>=but:lo<=but,f=s>0?lo<=mi:hi>=mi;if(t&&f&&o!==but)break;
   if(t||f){const de=12,x=Math.min(d.length-1,i+3),D=vue(d,de,x,date);
    return{n,k:k-de,fin:x-de,tient:!!t,s,j:i-k,quand:date(d[k][0]),d:D,l:[[H,'Haut de la zone',k-15-de],[B,'Bas de la zone',k-15-de]]}}}
 }
}
/* Questions de lecture : une seule bonne réponse, la première. Tout vient d'un texte lu, jamais d'un souvenir. */
const LECTURE=[
['elder-6','Elder arrête le mois à partir de quel total de pertes et de risques ouverts ?',['6 % du compte','2 % du compte','10 % du compte','15 % du compte'],'2 % est le plafond d’un seul trade. 6 % est celui du mois, risques ouverts compris.'],
['elder-6','Dans l’ordre d’Elder, que vérifies-tu en premier ?',['La place qui reste sous les 6 %','Le graphique du jour','La taille de la position','L’objectif de gain'],'S’il ne reste pas de place, l’analyse ne sert à rien. La taille se calcule en dernier.'],
['elder-impulse','Le système Impulse d’Elder est vert. Que t’interdit-il ?',['De vendre','D’acheter','De garder une position','De trader le jour même'],'C’est un filtre. Le vert interdit de vendre, le rouge interdit d’acheter.'],
['elder-ecrans','Chez Elder, qui décide du sens du trade ?',['L’unité de temps la plus grande','L’unité de temps la plus petite','La dernière bougie','Le volume'],'La grande unité donne le sens. La tienne sert à trouver le bon moment.'],
['faith-n','Pour les Tortues, une unité est calculée pour que 1N vaille combien ?',['1 % du compte','2 % du compte','5 % du compte','Un contrat, toujours'],'Avec un stop à 2N, une unité perdante coûte donc environ 2 %.'],
['faith-cassure','Quand les Tortues sautaient-elles une cassure de 20 jours ?',['Si la précédente aurait gagné','Si la précédente aurait perdu','Si le marché était agité','Le vendredi'],'Une cassure de 55 jours servait ensuite de rattrapage.'],
['faith-ajouter','Tous les combien une Tortue ajoutait-elle une unité ?',['Un demi N','Un N','Deux N','Dix jours'],'Jusqu’à quatre unités, avec tous les stops ramenés à 2N du dernier achat.'],
['tortues-limites','Combien d’unités au plus sur un seul marché, pour les Tortues ?',['4','2','6','12'],'6 est le plafond de marchés très liés, 12 celui d’un même sens.'],
['tortues-baisse','Le compte d’une Tortue perd 10 %. De combien baisse sa base de calcul ?',['20 %','10 %','5 %','50 %'],'La taille baisse plus vite que le compte.'],
['tharp-esperance','Combien de trades l’institut de Tharp demande-t-il au minimum pour estimer une espérance ?',['30','10','5','20'],'Et plutôt 100 à 200 pour un chiffre solide.'],
['tharp-r','Tu achètes à 8, ton stop est à 6, tu vends à 28. Combien de R ?',['+10R','+20R','+3,5R','+2R'],'Le risque est de 2, le gain de 20 : dix fois le risque.'],
['tharp-suiveur','Un stop suiveur de 25 % est à 45, après un sommet à 60. Le prix retombe à 50. Où est le stop ?',['45','37,50','50','40'],'Un stop suiveur monte avec le prix et ne redescend jamais.'],
['brooks-range','Dans un marché sans direction, combien de cassures échouent, selon l’équipe de Brooks ?',['Environ 80 %','Environ 50 %','Environ 20 %','Presque aucune'],'C’est une estimation de praticien. Le jeu « Casse ou piège ? » te laisse compter toi-même.'],
['brooks-equation','Brooks accepte de perdre un retournement sur deux. À quelle condition ?',['Un gain bien plus grand que le risque','Une taille doublée après une perte','Un stop plus loin que l’objectif','Aucun stop'],'Avec un succès sur deux ou moins, seul un gain plus grand que la perte laisse quelque chose.'],
['brooks-test','Que veut voir Brooks avant de parier contre une tendance ?',['Sa ligne cassée, puis un test du sommet ou du creux','Trois bougies rouges de suite','Un indicateur en zone extrême','Une mauvaise nouvelle'],'Sans cassure nette de la ligne de tendance, il considère que la tendance tient.'],
['orb-actions','Dans l’étude de 2024 sur les actions, que devient le résultat sans le tri par volume ?',['Il tombe de 1 637 % à 29 %','Il double','Il ne change pas','Il passe de 1 637 % à 1 200 %'],'Presque tout vient du choix des actions, et presque rien de la cassure.'],
['orb-actions','Quelle part des trades gagne, dans cette étude aux 1 637 % ?',['48 %','72 %','85 %','25 %'],'Moins d’un sur deux. Les gains sont plus grands que les pertes.'],
['orb-refait','Un test indépendant refait la première bougie sur le Nasdaq. Que reste-t-il après les frais ?',['À peu près rien','La moitié du gain','Les trois quarts du gain','Tout le gain'],'0,13R par trade avant frais, 0,002R après.'],
['zone-normale','L’étude de la zone normale gagne combien de ses trades ?',['37 %','51 %','63 %','78 %'],'Elle perd presque deux fois sur trois, et compte sur la taille des gains.'],
['zone-normale','À quel moment cette étude autorise-t-elle une décision ?',['À l’heure pile et à la demie','À chaque minute','À l’ouverture seulement','Après trois bougies vertes'],'Regarder moins souvent évite de réagir au bruit.'],
['chuk-point','Sur le Nasdaq, un seul point de glissement au stop enlève quelle part de l’avantage, chez Chuk ?',['22 %','2 %','5 %','70 %'],'Et seuls 2 essais sur 144 avaient passé le tri.'],
['chague-300','Au Brésil, après plus de 300 jours de day trading, combien avaient perdu de l’argent ?',['97 %','50 %','75 %','88 %'],'L’étude suit des particuliers qui ont débuté entre 2013 et 2015.'],
['douglas-hasard','Pour Mark Douglas, que prouve une série de pertes ?',['Rien : c’est du hasard normal','Que la méthode est morte','Qu’il faut doubler la taille','Que le marché est truqué'],'Il la compare à une série de piles ou faces. Celui qui n’y croit pas change de règles au mauvais moment.'],
['douglas-savoir','Selon Douglas, une méthode juste moins de 40 % du temps peut gagner. Avec quel rapport gain sur risque ?',['Environ 3 pour 1','1 pour 1','Environ 1 pour 2','C’est impossible'],'À 40 % de réussite et 3 pour 1, il reste 0,6R par trade avant frais.'],
['douglas-revanche','Quel état Douglas juge-t-il dangereux après une série de gains ?',['L’euphorie','L’ennui','La fatigue','Le doute'],'Tu ne perçois plus le risque, et tu prends la position de trop.'],
['aziz-volume','À quoi Aziz compare-t-il le volume d’une action ?',['À son volume habituel','À celui de l’indice','À celui de la veille au soir','À un chiffre fixe'],'Un gros volume pour une action est un volume banal pour une autre.'],
['donnelly-prix','Une histoire est à la une partout. Qu’en conclut Donnelly ?',['Elle est déjà dans le prix','Il faut acheter vite','Elle est forcément fausse','Elle va durer un an'],'Ceux qui voulaient agir l’ont déjà fait.'],
['fed-veille','Entre 2011 et 2018, avant quelles réunions de la Fed les actions montaient-elles encore ?',['Celles suivies d’une conférence de presse','Toutes','Celles de décembre','Aucune'],'Un avantage connu peut se réduire, ou se déplacer.']
];
function lecture(n){const vus=new Set();return mele(LECTURE).filter(q=>!vus.has(q[0])&&vus.add(q[0])).slice(0,n).map(([carte,q,c,s])=>{const m=mele(c);return{q,c:m,r:m.indexOf(c[0]),s,carte}})}
/* Filtre Impulse : pente de la moyenne exponentielle à 13 et de l'histogramme du MACD 12, 26, 9 */
function impulse(d,k){
 const x=d.slice(0,k+1).map(b=>b[4]),E=(a,n)=>{let e=a[0];return a.map(z=>e+=(z-e)*2/(n+1))},m=E(x,13),a=E(x,12),b=E(x,26),q=a.map((z,i)=>z-b[i]),g=E(q,9),h=q.map((z,i)=>z-g[i]),u=m[k]-m[k-1],w=h[k]-h[k-1];
 return u>0&&w>0?1:u<0&&w<0?-1:0;
}
return{tortue,cassure,lecture,impulse,campagne,N20,LECTURE};
})();
