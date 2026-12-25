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
['kelly-ruine','Que devient Kelly complet avec un modèle un peu moins bon que le bookmaker ?',['La ruine, au basket et au football','Un gain plus lent','Rien ne change','Un gain plus rapide'],'La formule suppose des chances exactes. Personne ne les connaît.'],
['kelly-moitie','Quelle façon de miser finit première ou presque dans l’étude tchèque ?',['Une fraction de Kelly','Kelly complet','Doubler après une perte','Toujours la même somme'],'Miser une fraction, souvent la moitié, est aussi la version la plus simple.'],
['cfm-siecles','Pourquoi le suivi de tendance est-il si régulier sur deux siècles ?',['Il porte sur un panier de marchés','Il suit surtout le Nasdaq','Il change de règle chaque année','Il ne prend que des achats'],'Indices, taux, devises et matières premières se relaient. Un seul marché n’a pas cette régularité.'],
['cfm-creux','Avec un Sharpe d’environ 0,7, combien dure souvent une période de perte ?',['Deux ans','Deux semaines','Deux mois','Dix ans'],'Même quatre ans restent normaux, d’après les auteurs.'],
['cfm-trois','Que rapportent les tendances de trois jours depuis 2003 ?',['Plus rien','Autant qu’avant','Deux fois plus','Plus que les longues'],'Elles faiblissent depuis 1990. Celles de quelques mois ont tenu.'],
['quantopian-test','Sur 888 stratégies, que valait le ratio de Sharpe du test pour prévoir la suite ?',['Presque rien','La moitié du résultat','Tout ou presque','Il prévoyait l’inverse'],'Il expliquait moins de 2,5 % des écarts. La baisse maximale en disait plus.'],
['algos-moins','En Inde, comment s’en sortaient les trades passés par un programme ?',['Moins de pertes que les ordres à la main','De gros gains','Plus de pertes que les ordres à la main','Exactement pareil'],'−0,15 % contre −0,26 à −0,30 % face au marché, après dix jours.'],
['mit-avis','Que change l’avis de cinq IA dans l’expérience du MIT ?',['On passe beaucoup moins son tour','On devient plus prudent','On gagne plus de paris','On suit mieux le marché'],'De 15 tours passés sur 100 à 2. Agir plus n’a pas aidé à gagner.'],
['hsbc-obligations','Qu’ont prédit HSBC et IBM avec un ordinateur quantique ?',['Si un client accepterait un prix','Le cours du Nasdaq','La prochaine crise','Le taux de la banque centrale'],'C’est une question de teneur de marché sur des obligations, pas une prévision de cours.'],
['agents-crypto','Quelle part des portefeuilles a perdu avec les agents crypto étudiés ?',['Environ 62 %','Environ 10 %','Environ 30 %','Environ 95 %'],'Et 1 % des gagnants a pris 81 % des gains.'],
['statman-tennis','Pourquoi répéter ne suffit-il pas pour progresser en trading ?',['Un adversaire joue en face','Les frais sont trop élevés','Les marchés ferment le soir','Les graphiques sont faux'],'Le plombier lutte contre un tuyau qui ne se défend pas. Toi, tu affrontes quelqu’un.'],
['statman-cent','Selon Statman, combien de trades suffisent pour juger une méthode ?',['Même cent sont trop peu','Dix','Trente','Cinquante'],'Le hasard pèse trop lourd. Une personne sur 1 024 obtient dix faces de suite avec une pièce.'],
['statman-cases','Après son signal d’achat, que faisait l’indicateur des lettres pessimistes ?',['Autant de hausses que de baisses','Presque toujours une hausse','Presque toujours une baisse','Deux hausses pour une baisse'],'54 hausses contre 55 baisses sur quatre semaines. On se souvenait surtout des réussites.'],
['statman-souvenir','De combien des amateurs surestimaient-ils leur rendement ?',['3,4 points en moyenne','0,1 point','15 points','Ils le sous-estimaient'],'Les gains restent en mémoire, les pertes s’effacent. Le relevé tranche.'],
['statman-responsable','Quand garde-t-on surtout une position perdante ?',['Quand on l’a choisie soi-même','Quand un autre l’a choisie','Quand elle est toute petite','Quand elle vient d’être ouverte'],'Dans l’expérience citée, l’erreur disparaît chez ceux qui n’ont pas choisi.'],
['statman-united','D’où venait la nouvelle qui a fait chuter United Airlines en 2008 ?',['Elle datait de 2002','D’un vrai accident','D’un mauvais trimestre','D’une grève'],'L’action a perdu 76 % en quelques minutes sur une vieille information.'],
['klement-guerres','Sur 28 conflits, combien ont fait nettement bouger l’indice mondial ?',['Cinq','Quinze','Vingt-deux','Tous'],'Deux baisses et trois hausses nettes, la semaine du déclenchement.'],
['klement-annoncee','En 2003, quand les actions américaines ont-elles touché leur plus bas ?',['Une semaine avant l’invasion','Le jour de l’invasion','Un mois après','À la fin de l’année'],'Le marché attendait cette guerre depuis des mois. La baisse était déjà faite.'],
['klement-or','Quand l’or monte-t-il, selon l’étude citée par Klement ?',['Quand la guerre menace','Quand la guerre commence','Quand la paix est signée','Jamais'],'Environ 2 % quand la menace grimpe, presque rien une fois la guerre commencée.'],
['klement-petrole','Quelle hausse du pétrole menace le plus les actions ?',['Celle qui vient de la peur de manquer','Celle d’une économie forte','Celle d’une courte panne','Aucune'],'Elle pousse à stocker et peut durer. Une économie forte fait plutôt monter les deux.'],
['ibbotson-bulle','Après +50 % en trois ans, que montre l’histoire américaine ?',['Plus souvent encore +50 % que l’effacement','Un krach presque à chaque fois','Toujours une hausse','Un marché qui ne bouge plus'],'144 épisodes contre 50, dans les cinq ans. Aucune garantie, mais la hauteur seule ne dit pas de vendre.'],
['ibbotson-secousses','Qu’annonce surtout l’envolée d’un secteur ?',['Des secousses dans les deux sens','Une baisse certaine','Une hausse certaine','Le retour au calme'],'Nouvelles envolées et krachs deviennent tous deux plus fréquents.'],
['coqueret-essais','Que faut-il donner avec le résultat de son meilleur test ?',['Le nombre de versions essayées','Le nom du logiciel','La plus belle courbe','L’avis d’un ami'],'Avec assez d’essais, une belle courbe finit toujours par arriver.'],
['coqueret-hasard','À quoi comparer un signal d’achat juste 55 fois sur 100 ?',['À la fréquence des hausses','À 50 %','À 100 %','Au signal du voisin'],'Dans les données des auteurs, les actions montaient déjà 55,6 % du temps.'],
['lefevre-tester','Chez Livingston, quand achètes-tu le deuxième morceau ?',['Quand le premier gagne','Quand le premier perd','Le lendemain, dans tous les cas','Quand la presse en parle'],'Si le premier achat ne gagne pas, il n’ajoute rien.'],
['lefevre-dormir','Quelle mesure de la taille donne l’ami du trader trop chargé ?',['Vendre jusqu’à pouvoir dormir','Ne jamais dépasser cent titres','Vendre la moitié chaque soir','Suivre la taille des autres'],'Une position qui occupe tes nuits est trop grosse.'],
['lefevre-hearne','Où Pat Hearne plaçait-il son stop ?',['Un point sous le dernier achat','Dix points sous le premier achat','Sous le plus bas de l’année','Il n’en avait pas'],'Le stop remontait avec chaque ajout.'],
['lefevre-tuyau','Selon Lefèvre, à quoi sert souvent un tuyau ?',['À trouver des acheteurs','À prévenir ses amis','À faire baisser le prix','À corriger une erreur'],'Celui qui veut vendre une grosse position a besoin de monde en face.'],
['selden-panique','Selon Selden, qui vend au plus bas d’une panique ?',['Ceux qui y sont obligés','Les plus riches','Les débutants seulement','Ceux qui ont lu la nouvelle'],'On leur réclame de l’argent, ils n’ont plus le choix. Quand ils ont fini, la baisse s’essouffle.'],
['selden-entree','Quel chiffre Selden te conseille-t-il d’oublier ?',['Ton prix d’entrée','Le volume','Le plus haut du jour','La taille du compte'],'Le marché ne sait pas à quel prix tu as acheté.'],
['harper-moinscher','Un titre passe de 150 à 140. Que répond Harper à celui qui le trouve bon marché ?',['Il compare au sommet, pas à la valeur','Il a raison d’acheter','Il faut attendre 145','Il faut en prendre deux fois plus'],'Le même raisonnement marche encore à 130, et ainsi de suite jusqu’à 75.'],
['harper-limite','L’ami de Harper respecte sa limite dix fois. Que perd-il ensuite ?',['20 000 $ en trois heures','200 $ comme d’habitude','Rien, il arrête','2 000 $ en un mois'],'La volonté a tenu dix fois et lâché une fois. Une limite automatique ne se fatigue pas.'],
['butler-stop','Pourquoi Butler se méfie-t-il des stops ?',['Beaucoup sont au même prix','Ils coûtent trop cher','Ils sont interdits','Ils ne marchent qu’à la hausse'],'Une baisse peut les déclencher en chaîne. Harper et Lefèvre montrent le danger inverse : la perte jamais coupée.'],
['gibson-comptes','Sur les 957 000 $ perdus par 500 comptes, quelle part vient des frais ?',['275 000 $','Tout','900 000 $','Rien'],'Le reste vient des décisions, sur un titre revenu à son prix de départ.'],
['gibson-options','Les acheteurs d’options suivis par Gibson ont récupéré combien de leurs primes ?',['Environ 35 %','Environ 90 %','Environ 150 %','Rien du tout'],'Ses chiffres datent de 1907. Ils invitent surtout à compter les tiens.'],
['gibson-scalp','Quel test Gibson propose-t-il à celui qui multiplie les allers-retours ?',['Comparer à un seul trade tenu','Compter ses trades gagnants','Doubler sa vitesse','Changer de courtier'],'Si un seul trade gardé rapportait plus, l’activité t’a coûté de l’argent.'],
['crump-dehors','Selon Crump, comment partager ton temps ?',['Peu dedans, beaucoup dehors','Toujours dedans','Moitié moitié','Dedans dès l’ouverture'],'Celui qui est dehors au moment de la chute choisit ses prix.'],
['crump-panier','Pourquoi les trois emprunts du débutant de Crump tombent-ils ensemble ?',['La même nouvelle les touche','Ils viennent du même pays','Le courtier les a vendus','Ils étaient tous à crédit'],'Trois lignes qui dépendent de la même cause forment un seul pari.'],
['mackay-merdusud','En 1720, que pensaient beaucoup d’acheteurs, selon Mackay ?',['Qu’ils revendraient plus haut','Que l’action valait bien 1 000','Que le roi les rembourserait','Que la baisse avait commencé'],'Ils ne croyaient pas à la valeur, seulement à l’acheteur suivant.'],
['mackay-tulipes','Qu’a trouvé l’historienne Anne Goldgar sur le krach des tulipes ?',['Aucune faillite due au krach','Des milliers de ruinés','Un seul acheteur','Que Mackay avait raison'],'Elle compte 37 personnes ayant payé plus de 300 florins un bulbe. Le récit de Mackay grossit les faits.'],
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
/* « À leur place » : scènes racontées dans les classiques lus. [carte, question, situation, [réponse du livre, deux autres], suite et leçon, schéma sans la fin].
   La bonne réponse suit la règle du livre ; Livingston est un personnage de roman inspiré d'un vrai spéculateur. */
const SCENES=[
['statman-united','United Airlines perd 76 % en quelques minutes. Que fais-tu ?','Septembre 2008. Une dépêche annonce la faillite de la compagnie. Tu détiens des titres.',['Vérifier la date et la source','Vendre tout, avant les autres','Vendre à découvert, la chute continue'],'La dépêche datait de 2002. La bourse suspend le titre, l’erreur est connue, et il finit la journée 11,2 % plus bas. Ceux qui ont vendu au fond ont payé la vieille nouvelle.',{p:[82,81,82,20],m:[[3,'−76 %',1]],alt:'Chute brutale'}],
['klement-annoncee','La guerre paraît certaine. Que fais-tu de tes actions ?','Mars 2003. On parle de l’invasion de l’Irak depuis des mois et les actions ont déjà beaucoup baissé.',['Ne pas vendre pour cette seule raison','Vendre le jour de l’invasion','Vendre tout de suite, le pire arrive'],'Le plus bas est venu le 13 mars, une semaine avant l’invasion, puis les actions ont monté. La peur était déjà dans le prix. Avec une guerre surprise, la suite est souvent inverse.',{p:[74,66,58,62,44,34,24],alt:'Baisse pendant les menaces'}],
['statman-cases','Un signal « fonctionne », dit un expert. Que lui demandes-tu ?','Il montre plusieurs grands creux où les lettres boursières étaient pessimistes, juste avant une hausse.',['Les fois où il s’est trompé','Un autre exemple réussi','La date du prochain signal'],'Statman a compté tous les cas : 54 hausses et 55 baisses après le signal. Des exemples réussis ne montrent que la moitié de l’histoire.',{b:[['Exemples montrés',5]],muet:1,alt:'Seulement des exemples réussis'}],
['coqueret-essais','La 84e version de ta stratégie est superbe. Et maintenant ?','Tu as changé les réglages jusqu’à obtenir cette courbe sur le passé.',['La tester sur des données jamais vues','La lancer avec tout le compte','Chercher une 85e version'],'Les auteurs ont testé 84 stratégies : même la meilleure ne se distingue pas assez du hasard. Des données jamais vues et le nombre d’essais t’en disent plus que la courbe.',{p:[14,22,20,34,42,40,56,66,80],alt:'Courbe très régulière'}],
['lefevre-assis','Tu gagnes déjà quatre points. Que fais-tu ?','Larry Livingston, le narrateur de Lefèvre, pense qu’une grande hausse commence. Rien n’a changé dans son idée.',['Garder la position','Encaisser et racheter plus bas','Tout vendre, un gain est un gain'],'Il encaisse et attend un repli qui ne vient pas : 2 000 $ au lieu de 20 000. Il en tire sa règle : garder tant que l’idée tient. Crump, lui, conseille de prendre ses gains. Aucun des deux n’a toujours raison.',{p:[10,22,18,34],m:[[1,'Achat'],[3,'+4']],alt:'Début de hausse'}],
['lefevre-anaconda','Anaconda passe 300, puis revient à 301. Que fais-tu ?','Livingston s’attendait à voir le prix filer jusqu’à 310 sans s’arrêter. Il est monté à 302 ¾ seulement.',['Tout vendre maintenant','Attendre de voir si 300 tient','Racheter, c’est moins cher'],'Il vend tout. Le prix ne fait pas ce qui était prévu, donc le mouvement est faux. Le titre continue ensuite de baisser.',{p:[20,34,48,62,66,58],l:[[92,'310 attendu'],[54,'300']],m:[[5,'301',1]],alt:'Le prix dépasse 300 puis recule'}],
['lefevre-ligne','Le blé tourne entre 1,10 $ et 1,20 $. Quel ordre passes-tu ?','Livingston pense que le prix finira par bouger fort, sans savoir de quel côté.',['Acheter s’il dépasse 1,20 $','Acheter tout de suite, à 1,15 $','Vendre à 1,20 $, il va redescendre'],'Il achète à 1,20 ½, une fois la borne passée. Il paie plus cher, mais le marché a choisi pour lui.',{p:[52,34,54,32,53,36,50],l:[[56,'1,20 $'],[28,'1,10 $']],alt:'Prix enfermé entre deux bornes'}],
['lefevre-ble-coton','Trop de positions : laquelle vends-tu ?','Le coton te fait perdre. Le blé te fait gagner. Tu dois alléger.',['Le coton, qui perd','Le blé, pour prendre le gain','La moitié de chacun'],'Livingston vend le blé et garde le coton. Le blé monte encore de 20 cents, et le coton aggrave sa perte. Il appelle ça l’erreur exactement inverse de la bonne décision.',{b:[['Coton',-4],['Blé',4]],muet:1,alt:'Une position perd, l’autre gagne'}],
['lefevre-tester','Ton premier achat ne gagne rien. Et la suite ?','Livingston prévoit une grosse ligne de coton. Il en achète d’abord un cinquième, et le prix ne monte pas.',['Ne rien ajouter','Acheter le deuxième cinquième, comme prévu','Doubler pour baisser le prix moyen'],'Sa règle est de s’arrêter là. L’idée peut être bonne, mais le moment ne l’est pas. Il n’ajoute que si le morceau précédent gagne.',{p:[40,46,42,45,40,42],l:[[45,'Premier achat']],alt:'Le prix stagne après le premier achat'}],
['lefevre-hearne','Tu ajoutes 100 titres un point plus haut. Où va ton stop ?','C’est la méthode de Pat Hearne : 100 titres de plus à chaque point gagné.',['Un point sous le dernier achat','Un point sous le premier achat','Nulle part, la position gagne'],'Hearne remonte son stop à chaque ajout. Un client copie la méthode et gagne plus de cent mille dollars. Il cesse un jour de couper ses pertes, et tout repart.',{p:[20,34,30,48,44,62],m:[[1,'+100'],[3,'+100'],[5,'+100']],alt:'Trois ajouts dans une hausse'}],
['lefevre-chester','Toutes les autos montent, sauf Chester. Que fais-tu ?','Le marché est très favorable. Autour de toi, on achète Chester en pensant qu’elle va rattraper les autres.',['Ne pas l’acheter, et s’en méfier','L’acheter, elle est en retard','Vendre celles qui ont monté pour l’acheter'],'Livingston la vend même à découvert. Si ceux qui la connaissent le mieux ne la soutiennent pas dans un marché aussi facile, il y a une raison.',{b:[['Titre A',9],['Titre B',8],['Titre C',10],['Chester',-2]],muet:1,alt:'Trois titres montent, Chester baisse'}],
['lefevre-manteau','Il te faut 10 000 $ pour un manteau. Que fais-tu ?','Dans le bureau du courtier, un collègue décide que le marché va le payer. Il vise deux points et demi sur 5 000 titres.',['Aucun trade pour cette raison','Le même trade, avec un stop serré','Un trade plus petit, répété'],'Le collègue coupe à un point et demi de perte : 7 500 $. Un autre essaie, et perd 1 800 $. Un gain dont tu as besoin te fait prendre des trades que tu refuserais.',{b:[['Le manteau',10]],u:' k$',alt:'Dépense visée de 10 000 dollars'}],
['lefevre-titre','Un journal annonce que tu as acheté tout le coton. Que fais-tu ?','Tu détiens 140 000 balles, bien trop pour les vendre sans faire baisser le prix. L’article attire une foule d’acheteurs.',['Vendre tout, à ces acheteurs','Racheter, la foule pousse le prix','Démentir l’article et garder'],'Livingston vend tout en dix minutes. Pour lui, une grosse ligne se ferme quand le marché peut l’absorber, pas quand on en a envie.',{p:[24,32,30,40,44,86],m:[[5,'La une']],alt:'Le prix bondit le jour de l’article'}],
['lefevre-dormir','Ta position en coton t’empêche de dormir. Que fais-tu ?','Un homme pose la question à son ami. Il croit toujours à son idée.',['En vendre jusqu’à pouvoir dormir','Tout garder, l’idée est bonne','Tout vendre et changer de marché'],'C’est le conseil de l’ami, et la meilleure mesure de la taille : elle ne demande aucun calcul.',{b:[['Ta position',8]],muet:1,alt:'Une grosse position'}],
['harper-regret','Union Pacific monte sans toi. Tu fais quoi ?','Tu as vendu à 212, avec plus de cent mille dollars de gain. L’action vaut 215 et une rumeur annonce un gros dividende.',['Rester dehors','En racheter 5 000','En racheter un peu, pour ne pas tout rater'],'Le trader de Harper en rachète 5 000, entre 215 et 219. C’était le sommet. La chute efface tout son gain. Racheter un peu aurait coûté moins cher, pour la même mauvaise raison.',{p:[12,28,42,56,68,80],m:[[3,'Vendu',1],[5,'215']],alt:'Le prix monte après la vente'}],
['harper-lakecopper','Lake Copper passe de 5 $ à 94,50 $. Que fais-tu ?','Tu as repoussé ton objectif à 100 $. Tu as 3 200 titres, et tu as annulé tes stops après une sortie qui t’avait vexé.',['Remettre un stop sous le prix','Attendre 100 $, c’est tout près','Repousser l’objectif à 150 $'],'L’homme de Harper attend 100 $. À 75 $, le courtier réclame de l’argent, puis ferme le compte. L’action finira à 90 cents.',{p:[8,12,22,38,58,80],m:[[0,'5 $'],[5,'94,50 $']],alt:'Montée de 5 à 94,50 dollars'}],
['harper-impot','Plus d’un million de gain, et l’impôt à payer. Que fais-tu ?','Septembre 1929. Tu as 53 000 titres, achetés en partie à crédit. Vendre veut dire payer l’impôt.',['Vendre au moins une partie','Garder, pour ne pas payer l’impôt','Acheter encore, le marché est fort'],'L’ami de Harper garde tout. Le 13 novembre, les courtiers ont fermé son compte, et il leur doit près de 15 000 $.',{p:[14,26,38,52,66,84],m:[[5,'Sept. 1929']],alt:'Longue hausse jusqu’en septembre 1929'}],
['mackay-gay','Ta part vaut 20 000 £. Tes amis te disent de vendre.','Londres, 1720. Cette somme te ferait vivre longtemps. L’action de la Compagnie des Mers du Sud monte encore.',['Vendre au moins de quoi vivre','Tout garder, vendre serait renoncer','Tout garder, avec un prix de sortie en tête'],'Le poète John Gay garde tout et perd le gain comme la mise, selon Mackay. Un prix de sortie gardé en tête est rarement respecté dans une chute pareille.',{p:[12,26,24,33,45,72,52,80],alt:'L’action monte fortement en 1720'}],
['crump-panier','Emprunts turcs, espagnols et égyptiens : es-tu réparti ?','Tu as 250 £ et tu achètes 5 000 £ de chacun. Les trois se négocient surtout à Paris.',['Non, c’est un seul gros pari','Oui, ce sont trois pays','Oui, si tu surveilles les trois'],'Le gouvernement français tombe, Paris vend, les trois baissent ensemble. La perte atteint 300 £, plus que l’argent disponible.',{b:[['Turquie',5],['Espagne',5],['Égypte',5]],u:' k£',alt:'Trois positions de 5 000 livres'}],
['crump-debut','Ton premier coup rapporte 6 000 £. Et le deuxième ?','1872. Tu as gagné sur 30 000 tonnes de fer. Tu te sens prêt.',['Garder la même taille, ou moins','Passer à 40 000 tonnes','Tout miser tant que la chance dure'],'L’homme de Crump achète 40 000 tonnes. Le prix baisse d’une livre la tonne, il perd tout et s’enfuit. Un seul gain ne prouve rien.',{b:[['1er coup',6]],u:' k£',alt:'Premier gain de 6 000 livres'}],
['selden-reaction','Bonne nouvelle, et le prix ne bouge pas. Qu’en penses-tu ?','Le titre monte depuis des mois. Tout le monde attendait cette annonce, et elle est excellente.',['Je me méfie de la hausse','J’achète, le marché est en retard','J’attends une autre bonne nouvelle'],'Selden y voit un titre déjà plein d’acheteurs : il ne reste presque personne pour le faire monter. C’est un signe à surveiller, pas une preuve.',{p:[12,28,24,46,42,66,78,80,79,80],m:[[8,'Annonce']],alt:'Longue hausse puis plateau'}],
['butler-aujourdhui','Tu perds, et ton courtier dit que « ça remontera ». Que te demandes-tu ?','Tu as acheté plus haut. Butler propose une seule question pour décider.',['L’achèterais-je aujourd’hui ?','À quel prix serai-je remboursé ?','Combien ai-je déjà perdu ?'],'Les deux autres questions parlent de toi, pas du titre. Si tu ne l’achèterais pas et qu’il existe mieux ailleurs, Butler conseille de vendre à perte.',{p:[80,72,76,60,54,58,44],l:[[80,'Ton prix']],alt:'Le prix baisse sous ton entrée'}]
];
function scenes(n){return mele(SCENES).slice(0,n).map(([carte,q,f,c,s,d])=>{const m=mele(c);return{q,f,d,c:m,r:m.indexOf(c[0]),s,carte}})}
/* « Encaisser ou tenir ? » : un trade pris à la cassure de 20 jours, arrivé pour la première fois à +1R (2N) en clôture.
   Ensuite, trois issues : tout encaisser à l'ouverture suivante, la moitié, ou tout garder avec le stop sur l'extrême des 10 jours. */
function gain(d,i){
 const H=d[i][2]>haut(d,i,20),B=d[i][3]<bas(d,i,20);if(H===B)return null;
 const s=H?1:-1,seuil=H?haut(d,i,20):bas(d,i,20),N=N20(d,i-1),en=H?Math.max(d[i][1],seuil):Math.min(d[i][1],seuil),st=en-s*2*N,R=2*N,lim=k=>H?Math.max(st,bas(d,k,10)):Math.min(st,haut(d,k,10));
 let k=i;for(;;k++){if(k>=d.length-1)return null;if(k>i&&(H?d[k][3]<=lim(k):d[k][2]>=lim(k)))return null;if(s*(d[k][4]-en)>=R)break}
 const r=px=>(s*(px-en)-en*2e-4)/R,tot=r(d[k+1][1]);
 for(let j=k+1;j<d.length;j++){const l=lim(j),o=d[j][1];if(H?d[j][3]<=l:d[j][2]>=l){const px=H?Math.min(o,l):Math.max(o,l);return{s,i,k,fin:j,en,st,px,tot,tenu:r(px),max:Math.max(...d.slice(k,j+1).map(b=>r(H?b[2]:b[3])))}}}
 return null;
}
function tenir(serie,series,date){
 for(;;){
  const {n,d}=prix(serie,series,45,170);let i=45;while(i<60&&!(d[i][2]>haut(d,i,20)!==d[i][3]<bas(d,i,20)))i++;if(i===60)continue;
  const g=gain(d,i);if(!g||g.k-i>50)continue;
  const de=i-22,x=Math.min(d.length-1,g.fin+2);
  return{...g,n,quand:`du ${date(d[i][0])} au ${date(d[g.fin][0])}`,e:{n,u:'j',k:g.k-de,d:vue(d,de,x,date),l:[[g.en,'Entrée',i-de,g.s<0]]},film:g.fin-de,sortie:[g.px,'Sortie',g.fin-de,g.s>0]};
 }
}
/* « Tu connais la fin » : l'expérience de Gibson. Le prix perdra 10 % avant de revoir son niveau de départ, et le joueur le sait.
   Compte de 10 000 $, exposition jusqu'à vingt fois le compte, le plafond européen des particuliers sur un grand indice. */
const BAISSE=.1;
function futur(serie,series,date){
 for(;;){
  const {n,d}=prix(serie,series,40,75),k=39,p0=d[k][4];let f=k+1;while(f<d.length&&d[f][2]<=p0&&d[f][3]>p0*(1-BAISSE))f++;
  if(f===d.length||d[f][2]>p0||f-k<12)continue;
  const T=7,pas=Array.from({length:T+1},(_,i)=>k+Math.round(i*(f-k)/T));
  return{n,d,k,f,p0,but:p0*(1-BAISSE),pas,quand:`du ${date(d[k][0])} au ${date(d[f][0])}`,vue:(a,x)=>vue(d,k-20,a,x?date:null)};
 }
}
const compte0=()=>({cash:1e4,q:0,pm:0});
const valeur=(c,p)=>c.cash+c.q*(c.pm-p); // vente à découvert : q titres vendus au prix moyen pm
function vendre(c,p,levier){const v=valeur(c,p),q=levier*v/p;if(q>c.q){c.pm=(c.pm*c.q+p*(q-c.q))/q;c.q=q}}
function racheter(c,p,part){const q=c.q*part;c.cash+=q*(c.pm-p);c.q-=q}
/* Règle européenne des CFD pour particuliers : marge de 5 % sur un grand indice, fermeture d'office quand le compte tombe à la moitié de cette marge */
function tenue(c,g,de,a){let n=0;for(let i=de+1;i<=a;i++){if(!c.q)break;const x=(c.cash+c.q*c.pm)/(1.025*c.q);if(g.d[i][2]>=x){racheter(c,Math.max(x,g.d[i][1]),1);c.cash=Math.max(0,c.cash);n=i}}return n} // jour de la fermeture, ou 0
/* Ramène l'exposition à « levier » fois le compte : 0 pour tout racheter */
function viser(c,p,levier){const q=levier*valeur(c,p)/p;if(q>c.q)vendre(c,p,levier);else if(c.q)racheter(c,p,1-q/c.q)}
function modele(g,levier,renforce){const c=compte0();let n=0;for(let i=0;i<g.pas.length-1;i++){if(!i||renforce)vendre(c,g.d[g.pas[i]][4],levier);if(tenue(c,g,g.pas[i],g.pas[i+1]))n++}return{v:valeur(c,Math.min(g.but,g.d[g.f][1])),n}}
/* Filtre Impulse : pente de la moyenne exponentielle à 13 et de l'histogramme du MACD 12, 26, 9 */
function impulse(d,k){
 const x=d.slice(0,k+1).map(b=>b[4]),E=(a,n)=>{let e=a[0];return a.map(z=>e+=(z-e)*2/(n+1))},m=E(x,13),a=E(x,12),b=E(x,26),q=a.map((z,i)=>z-b[i]),g=E(q,9),h=q.map((z,i)=>z-g[i]),u=m[k]-m[k-1],w=h[k]-h[k-1];
 return u>0&&w>0?1:u<0&&w<0?-1:0;
}
/* « Combien miser ? » : pièce qui gagne 60 fois sur 100, à gain égal. n manches de dix lancers, mêmes lancers pour toutes les mises. */
const piece=n=>Array.from({length:n},()=>Array.from({length:10},()=>Math.random()<.6));
/* « Vrai marché ou hasard ? » : 60 bougies réelles, ou les mêmes types de bougies dans le désordre */
function vrai(serie,series,date){
 const i=Math.random()*series.length|0,s=serie(i),T=s.t.length,x=Math.random()*(T-60)|0,reel=Math.random()<.5;
 const net=q=>{const [a,h,b,c]=s.v.slice(q*4,q*4+4);return h-Math.max(a,c)<500&&Math.min(a,c)-b<500}; // écarte les mèches de plus de 5 %, souvent des erreurs dans les fichiers
 let o=Array.from({length:60},(_,q)=>x+q);
 if(o.some(q=>!net(q)))return vrai(serie,series,date);
 if(!reel)o=o.map(()=>{let q;do q=Math.random()*T|0;while(!net(q));return q}); // tirées dans toute la série : l'enchaînement et les phases calmes ou agitées disparaissent
 let c=100;const d=o.map((q,j)=>{const b=s.v.slice(q*4,q*4+4).map(z=>c*(1+z/1e4));c=b[3];return[reel?date(s.t[q]):'',...b]});
 return{n:s.n,d,reel,quand:reel?`du ${d[0][0]} au ${d[59][0]}`:''};
}
return{SCENES,scenes,viser,gain,tenir,futur,compte0,valeur,vendre,racheter,tenue,modele,haut,bas,tortue,cassure,lecture,impulse,campagne,N20,LECTURE,piece,vrai};
})();
