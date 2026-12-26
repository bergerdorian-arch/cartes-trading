/* Terminal : l'écran à lire avant une séance. Il réutilise le calendrier et les calculs de graphe.js, le journal et les cartes.
   Tendance : bougies d'un jour d'Hyperliquid. Positions des fonds : rapport COT de la CFTC, publié chaque vendredi.
   TERMINAL.calculs se teste avec node, sans la page. */
const TERMINAL=(()=>{
 const J=864e5,MN=6e4,API='https://api.hyperliquid.xyz/info';
 /* clé de graphe.js → nom, contrat, code du contrat à la CFTC, décimales */
 const ACTIFS={nq:['Nasdaq 100','xyz:XYZ100','209742',0],es:['S&P 500','xyz:SP500','13874A',1],or:['Or','xyz:GOLD','088691',1],eu:['Euro-dollar','xyz:EUR','099741',4]};
 /* Secours : positions nettes du 30 décembre 2025 au 21 décembre 2026, de la plus ancienne à la plus récente */
 const SECOURS={d:'2026-12-21',v:{"nq":[-25674,-18451,-22748,-27012,-16838,-11380,-8601,-9316,-16554,-21789,-25167,-31462,-39379,-37103,-38828,-49667,-39000,-35950,-36100,-52042,-45371,-51679,-53650,-34306,-28154,-51062,-68617,-55013,-64163,-74690,-58298,-78333,-89125,-61771,-41232,-14092,-31872,-6387,-30683,-24723,-19212,-11593,950,2301,10073,13967,-10928,-8937,-18061,-830,-3173,6566,-9957],"es":[-366841,-415904,-445980,-414085,-427002,-448125,-423704,-464292,-475380,-406340,-349989,-340507,-344127,-233412,-244483,-420356,-412321,-407490,-405875,-432438,-401554,-457780,-500732,-451586,-515520,-373468,-360469,-361875,-365002,-322865,-297476,-329999,-280446,-281402,-315204,-317564,-341104,-293143,-375574,-372489,-415087,-408726,-371245,-400604,-372318,-303060,-234978,-232437,-248360,-228878,-158377,-176284,-376183],"eu":[52662,50600,25392,10236,26361,42055,50204,43549,36797,29632,5231,-6952,-13538,3947,882,25382,20317,11594,11846,18003,16317,7296,12027,-17388,-8926,-15410,-32644,-45461,-53691,-56671,-65198,-52205,-60600,-57716,-38359,-38173,-33285,-28156,-26694,-39265,-44261,-68001,-68840,-71574,-78559,-71676,-76587,-56223,-62701,-81580,-76438,-79224,-80125],"or":[126040,123213,134745,137444,118159,92072,92022,95893,95974,97917,98399,102043,91621,92814,90032,95141,92976,89752,94254,98015,93540,97446,112179,105863,113721,115395,120091,116161,120779,124831,119795,130766,137662,141648,144747,136771,134972,133116,127389,120318,110987,107089,104206,105562,103614,112341,102942,101411,92294,98851,107629,106910,105651]}};
 /* Tendance : quatre constats sur les bougies d'un jour, week-ends retirés. Chacun vaut +1 ou −1. */
 function tendance(b,K,crypto){
  if(!crypto)b=b.filter(x=>![0,6].includes(new Date(x[0]).getUTCDay()));if(b.length<55)return null;
  const c=b.map(x=>x[4]),i=c.length-1,m20=K.mme(c,20)[i],m50=K.mme(c,50)[i],[,p,m]=K.adx(b),s=x=>x>0?1:x<0?-1:0;
  const l=[['Prix et moyenne 20',s(c[i]-m20),'au-dessus','en dessous'],['Moyennes 20 et 50',s(m20-m50),'20 au-dessus','20 en dessous'],['Depuis 20 séances',s(c[i]-c[i-20]),'en hausse','en baisse'],['Force des mouvements',s(p[i]-m[i]),'côté hausse','côté baisse']];
  const n=l.reduce((a,x)=>a+x[1],0);return{n,l,nom:n>=2?'Haussière':n<=-2?'Baissière':'Partagée'}}
 /* Où se place la dernière position entre le plus bas (0) et le plus haut (100) d'un an */
 function place(v){const a=v.slice(-53),hi=Math.max(...a),lo=Math.min(...a),x=a[a.length-1];return a.length<10||hi===lo?null:{x,hi,lo,p:Math.round((x-lo)/(hi-lo)*100),dv:x-a[a.length-2]}}
 /* Lignes de la CFTC {d, c code, n} → {d date commune, v:{clé:[…]}}. null si un marché manque. */
 function lisCot(l){const v={},dates=[];for(const [k,a] of Object.entries(ACTIFS)){const q=l.filter(x=>x.c===a[2]&&/^\d{4}-\d\d-\d\d/.test(x.d)&&x.n!=null&&Number.isFinite(+x.n)).sort((x,y)=>x.d<y.d?-1:1);if(q.length<10)return null;v[k]=q.map(x=>+x.n);dates.push(q[q.length-1].d.slice(0,10))}return{d:dates.sort()[0],v}}
 const duree=ms=>{const m=Math.max(0,Math.round(ms/MN)),j=Math.floor(m/1440),h=Math.floor(m%1440/60);return j?`${j} j${h?` ${h} h`:''}`:h?`${h} h${m%60?` ${String(m%60).padStart(2,'0')}`:''}`:`${m} min`};
 /* La séance à regarder : celle d'aujourd'hui tant qu'elle n'est pas finie, sinon la prochaine */
 const seance=(t,K)=>{const e=K.etat(t),o=e.ouvert?e.debut:e.prochaine;return{o,f:K.etat(o+MN).fin,ouvert:e.ouvert}};
 const calculs={tendance,place,lisCot,duree,seance,ACTIFS,SECOURS};

 function ecran({$,esc,store,plur,byId,vifs,clos,finJ,argent,net,mon,APPLI,ouvrir,ecartDe,depeches,voirTV,poste}){
  const K=CALCULS,large=matchMedia('(min-width:1100px)'),grand=()=>APPLI&&large.matches;let PO=null,enPro=false;let actif=false,tM,tP,pris={},tend={},lu=0,etat='attente',cot=SECOURS,cotE='secours',jeton=0;
  {const c=store.get('cot');if(c?.d>=SECOURS.d&&c.v&&Object.keys(ACTIFS).every(k=>Array.isArray(c.v[k])&&c.v[k].length>=10)){cot=c;cotE='garde'}}
  const z=x=>String(x).padStart(2,'0'),heure=t=>{const d=new Date(t);return d.getHours()+'\u00a0h'+(d.getMinutes()?'\u00a0'+z(d.getMinutes()):'')},
   jour=(t,o={weekday:'long',day:'numeric',month:'long'})=>new Date(t).toLocaleDateString('fr-FR',o),iso=t=>{const d=new Date(t);return`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`},
   nb=(x,d=0)=>{const [e,f]=Math.abs(x).toFixed(d).split('.');return(x<0?'−':'')+e.replace(/\B(?=(\d{3})+(?!\d))/g,'\u202f')+(f?','+f:'')},sg=(x,d)=>(x>0?'+':'')+nb(x,d);
  const vu={},met=(id,h)=>{if(vu[id]!==h){vu[id]=h;$(id).innerHTML=h}};
  const lit=async(u,o,ms=15000)=>{const a=new AbortController(),t=setTimeout(()=>a.abort(),ms);try{const r=await fetch(u,{credentials:'omit',referrerPolicy:'no-referrer',...o,signal:a.signal});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}};
  const hyper=o=>lit(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)});

  /* --- La journée : un ruban de 24 h, la séance, les annonces et l'heure qu'il est --- */
  function peinsJour(){
   if(enPro)return;
   const t=Date.now(),{o,f,ouvert}=seance(t,K),d0=new Date(o);d0.setHours(0,0,0,0);const a=+d0,d1=new Date(d0);d1.setDate(d1.getDate()+1);const L=d1-a,X=x=>Math.max(0,Math.min(100,(x-a)/L*100)).toFixed(2);
   const an=K.ANNONCES.filter(q=>q.t>=a&&q.t<+d1),ici=t>=a&&t<+d1,m15=ouvert&&t<o+15*MN;
   $('tChiffre').textContent=duree(ouvert?f-t:o-t);
   $('tQuoi').textContent=ouvert?'avant la fermeture de Wall Street':'avant l’ouverture de Wall Street';
   $('tJour').textContent=(ici?'Aujourd’hui, ':'')+jour(o);
   met('tRuban',`<div class="rb" role="img" aria-label="${esc(`Séance de ${heure(o)} à ${heure(f)}${an.length?', '+an.map(q=>`${q.n} à ${heure(q.t)}`).join(', '):', aucune grande annonce'}`)}"><i class="se" style="left:${X(o)}%;width:${(X(f)-X(o)).toFixed(2)}%"></i><i class="ou" style="left:${X(o)}%"></i>${an.map(q=>`<i class="an" style="left:${X(q.t)}%"></i>`).join('')}${ici?`<i class="mt" style="left:${X(t)}%"></i>`:''}</div><div class="rh" aria-hidden="true">${[0,6,12,18,24].map(h=>`<span>${h} h</span>`).join('')}</div><p class="rl"><span><i class="se"></i>Séance, ${heure(o)} à ${heure(f)}</span>${an.map(q=>`<span><i class="an"></i>${esc(q.n)}, ${heure(q.t)}</span>`).join('')||'<span><i class="an non"></i>Aucune grande annonce</span>'}</p>`);
   const pr=K.ANNONCES.filter(q=>q.t>t-10*MN).slice(0,3);
   met('tAnn',pr.map(q=>{const r=q.t-t,pres=r<J;return`<li class="${pres?'pres':''}"><b>${r<=0?'Maintenant':duree(r)}</b><span>${esc(q.n)}<small>${esc(jour(q.t,{weekday:'short',day:'numeric',month:'short'}))}, ${heure(q.t)}</small></span></li>`}).join(''));
   peinsFeux(t)}

  /* --- Trois voyants, et la carte qui va avec le plus important --- */
  function feux(t){
   const {o,f,ouvert}=seance(t,K),m15=ouvert&&t<o+15*MN,q=K.ANNONCES.find(q=>q.t>t-10*MN);
   const l=vifs(),auj=iso(t),nu=l.filter(x=>!clos(x)&&(x.sa??x.st)==null),F=l.filter(x=>clos(x)&&finJ(x).slice(0,10)===auj),R=F.filter(x=>x.r!=null),tot=R.reduce((s,x)=>s+x.r,0),der=[...F].sort((x,y)=>finJ(x)<finJ(y)?1:-1)[0],lim=store.get('limite'),r=q?q.t-t:1/0,V=[];
   V.push(m15?['a','Séance','L’ouverture secoue, 15 premières minutes','aziz-ouverture']:ouvert?['v','Séance','Wall Street est ouverte','']:['n','Séance',`Fermée, ouverture ${iso(o)===auj?'':jour(o,{weekday:'long'})+' '}à ${heure(o)}`,'faits-nuit']);
   V.push(r<=30*MN?['r','Annonce',r<=0?`${q.n} vient de tomber`:`${q.n} dans ${duree(r)}`,r<=0?'donnelly-reaction':'faits-calendrier']:r<J?['a','Annonce',`${q.n} dans ${duree(r)}`,'faits-calendrier']:['v','Annonce','Rien de majeur dans les 24 h','']);
   const plein=lim>0&&tot<=-lim;
   V.push(nu.length?['r','Journal',plur(nu.length,'trade en cours sans SL','trades en cours sans SL'),'tharp-sortie']:plein?['r','Journal','Ta limite de perte du jour est atteinte','douglas-revanche']:der&&net(der)<0?['a','Journal','Ton dernier trade du jour est perdant','douglas-revanche']:['v','Journal',F.length?plur(F.length,'trade fermé aujourd’hui','trades fermés aujourd’hui'):'Aucun trade fermé aujourd’hui','']);
   const id=(['r','a','n'].map(c=>V.find(v=>v[0]===c&&byId[v[3]])).find(Boolean)||[])[3]||(byId['elder-stop']?'elder-stop':'');
   return{V,F,R,tot,lim,plein,carte:id}}
  function peinsFeux(t){const {V,R,tot,lim,plein,carte:id}=feux(t),c=byId[id];
   const NOM={r:'Stop',a:'Prudence',v:'Calme',n:'En attente'};
   met('tFeux',V.map(([c,n,x])=>`<li class="${c}"><i aria-hidden="true"></i><span><b>${n}</b>${esc(x)}</span><em>${NOM[c]}</em></li>`).join(''));
   met('tCarte',c?`<button type="button" class="t tc ${c.r}" data-open="${id}" data-deck="${c.r}"><small>La carte à relire maintenant</small><b>${esc(c.t)}</b></button>`:'');
   const pc=lim>0?Math.min(100,Math.max(0,-tot)/lim*100):0;
   met('tLim',`<div class="lt"><span>Résultat du jour</span><b class="${tot>0?'or':tot<0?'feu':''}">${R.length?esc(argent(tot)):'–'}</b></div>${lim>0?`<div class="lb" role="img" aria-label="${Math.round(pc)} % de ta limite utilisés"><i style="width:${pc.toFixed(1)}%"></i></div><p class="note">${plein?'Limite atteinte : la journée est finie.':`Il reste ${esc(argent(lim+Math.min(0,tot)).replace('+',''))} avant ta limite de ${esc(argent(lim).replace('+',''))}.`}</p>`:'<p class="note">Note la perte à ne pas dépasser dans la journée : la barre se remplit avec tes trades fermés.</p>'}`)}

  /* --- Tendance --- */
  const angle=n=>n/4*80;
  const cadran=n=>{const P=(a,r)=>{const x=(a-90)*Math.PI/180;return`${(60+r*Math.cos(x)).toFixed(1)} ${(58+r*Math.sin(x)).toFixed(1)}`},arc=(a,b,c)=>`<path d="M${P(a,46)}A46 46 0 0 1 ${P(b,46)}" stroke="${c}"/>`;
   return`<svg viewBox="0 0 120 66" aria-hidden="true"><g fill="none" stroke-width="9" stroke-linecap="round">${arc(-82,-34,'#e8541d')}${arc(-22,22,'#6b4a3e')}${arc(34,82,'#e9b13a')}</g>${n==null?'':`<g class="ai" style="transform:rotate(${angle(n)}deg)"><path d="M60 58V22" stroke="#fbeddb" stroke-width="4" stroke-linecap="round"/></g><circle cx="60" cy="58" r="6" fill="#fbeddb"/>`}</svg>`};
  function peinsTend(){
   if(!APPLI){met('tTend',`<div class="vide"><p>La tendance a besoin des cours en direct, que Claude bloque sur cette page. Elle s’affiche dans l’application installée.</p><a class="bouton" href="https://bergerdorian-arch.github.io/cartes-trading/#terminal" target="_blank" rel="noopener">Ouvrir le terminal</a></div>`);$('tTendN').textContent='';return}
   met('tTend',Object.entries(ACTIFS).map(([k,[n,,,d]])=>{const q=tend[k],p=pris[k],o=ecartDe(k)||0,v=p&&p.h>0?(p.p/p.h-1)*100:null;
    return`<button type="button" class="ta" data-tm="${k}"><span class="tn"><b>${esc(n)}</b>${p?`<span>${nb(p.p+o,d)}</span>`:'<span>…</span>'}</span>${cadran(q?q.n:null)}<strong class="${q?q.n>=2?'or':q.n<=-2?'feu':'':''}">${q?q.nom:q===null?'Historique trop court':etat==='panne'?'Pas de cours':'…'}</strong><small>${v==null?'':`${sg(v,2)} % sur 24 h`}</small>${q?`<span class="cs">${q.l.map(([t,s,h,b])=>`<span class="${s>0?'or':s<0?'feu':''}"><i aria-hidden="true">${s>0?'▲':s<0?'▼':'◆'}</i><span class="vh">${esc(t)} : ${s>0?h:s<0?b:'égalité'}. </span></span>`).join('')}</span>`:''}</button>`}).join(''));
   $('tTendN').textContent=etat==='panne'?(navigator.onLine?'Hyperliquid ne répond pas. Je réessaie dans une minute.':'Pas de connexion. La tendance a besoin d’Internet.'):'Les quatre flèches, dans l’ordre : prix et moyenne 20, moyennes 20 et 50, prix et niveau d’il y a 20 séances, force des hausses et des baisses. Bougies d’un jour. C’est un constat sur le passé, pas un signal d’achat ou de vente. Touche un marché pour ouvrir son graphique.'}
  async function lireTend(){
   if(!APPLI||!actif||enPro||document.hidden)return;clearTimeout(tP);const n=jeton;tP=setTimeout(lireTend,MN);
   if(!navigator.onLine){if(!Object.keys(tend).length)etat='panne';peinsTend();return}
   const plein=Date.now()-lu>10*MN,A=Object.entries(ACTIFS);let bon=0;
   await Promise.all([hyper({type:'metaAndAssetCtxs',dex:'xyz'}).then(([u,c])=>{for(const [k,a] of A){const i=u.universe.findIndex(x=>x.name===a[1]),p=+c[i]?.markPx;if(p>0)pris[k]={p,h:+c[i].prevDayPx}}bon++}).catch(()=>{}),
    ...(plein?A.map(async([k,a])=>{try{const r=await hyper({type:'candleSnapshot',req:{coin:a[1],interval:'1d',startTime:Date.now()-260*J,endTime:Date.now()+MN}});tend[k]=tendance(r.map(x=>[+x.t,+x.o,+x.h,+x.l,+x.c,+x.v]).filter(x=>x.every(Number.isFinite)&&x[4]>0),K);bon++}catch{}}):[])]);
   if(plein&&bon>=A.length)lu=Date.now();etat=bon||Object.keys(tend).length?'ok':'panne';if(actif&&n===jeton)peinsTend()}

  /* --- Positions des fonds --- */
  function peinsCot(){
   if(enPro)return PO.cot();
   met('tCot',Object.entries(ACTIFS).map(([k,[n]])=>{const v=cot.v[k],q=place(v);if(!q)return'';const a=v.slice(-53),X=i=>2+i*116/(a.length-1),Y=x=>32-(x-q.lo)/(q.hi-q.lo)*28;
    return`<li><div class="ch1"><b>${esc(n)}</b><span class="${q.x>0?'or':'feu'}">${q.x>0?'Acheteurs':'Vendeurs'} <em>${sg(q.x)}</em></span></div><div class="cj" role="img" aria-label="${q.p} sur 100 entre le plus bas et le plus haut d’un an"><i style="left:${q.p}%"></i></div><div class="cl2"><span>Le plus vendeur</span><span>Le plus acheteur</span></div><div class="ch1 bas"><svg viewBox="0 0 120 36" aria-hidden="true">${q.lo<0&&q.hi>0?`<path d="M2 ${Y(0).toFixed(1)}H118" stroke="#6b4a3e" stroke-dasharray="2 3"/>`:''}<path d="M${a.map((x,i)=>X(i).toFixed(1)+' '+Y(x).toFixed(1)).join('L')}" fill="none" stroke="#f2b632" stroke-width="2" stroke-linejoin="round"/><circle cx="118" cy="${Y(q.x).toFixed(1)}" r="2.500" fill="#fbeddb"/></svg><span>${q.p>=90?'Extrême acheteur':q.p<=10?'Extrême vendeur':`${q.p} sur 100`}<small>${q.dv?'Variation '+sg(q.dv):'Sans changement'}</small></span></div></li>`}).join(''));
   $('tCotN').textContent=`Contrats achetés moins contrats vendus par les fonds, sur un an. Relevé du ${jour(cot.d+'T12:00',{day:'numeric',month:'long',year:'numeric'})}${cotE==='direct'?'':cotE==='panne'?', la mise à jour n’a pas répondu':', gardé dans l’application'}. Source : CFTC, le régulateur américain, en général le vendredi. La variation compare aux chiffres du relevé d’avant. Les fonds vendent souvent le S&P 500 pour se couvrir : regarde la place dans l’année plus que le signe.`}
  async function lireCot(){
   if(!APPLI||!navigator.onLine||Date.now()-(store.get('cotT')||0)<6*36e5&&(cotE==='garde'||cotE==='direct'))return;
   const u=(jeu,a,b,codes)=>`https://publicreporting.cftc.gov/resource/${jeu}.json?`+new URLSearchParams({$select:`report_date_as_yyyy_mm_dd as d,cftc_contract_market_code as c,${a} - ${b} as n`,$where:`cftc_contract_market_code in(${codes.map(c=>`'${c}'`).join()})`,$order:'report_date_as_yyyy_mm_dd DESC',$limit:codes.length*53});
   try{const [a,b]=await Promise.all([lit(u('gpe5-46if','lev_money_positions_long','lev_money_positions_short',['209742','13874A','099741'])),lit(u('72hh-3qpy','m_money_positions_long_all','m_money_positions_short_all',['088691']))]),c=lisCot([...a,...b]);if(!c||c.d<cot.d)throw 0;cot=c;cotE='direct';store.set('cot',c);store.set('cotT',Date.now())}catch{cotE='panne'}
   if(actif)peinsCot()}

  $('tTend').addEventListener('click',e=>{const b=e.target.closest('[data-tm]');if(b)ouvrir(b.dataset.tm)});
  $('tAgenda').onclick=()=>voirTV('agenda');$('tNouv').onclick=()=>voirTV('nouvelles');
  $('tLimF').addEventListener('submit',e=>{e.preventDefault();const i=$('tLimI'),x=parseFloat(i.value.replace(/[\s$€]/g,'').replace(',','.'));if(i.value.trim()&&!(x>0)){$('tLimM').textContent='Écris un montant, par exemple 50.';return}store.set('limite',x>0?x:null);$('tLimM').textContent=x>0?'Limite enregistrée.':'Limite retirée.';i.blur();peinsJour()});
  const reprend=()=>{if(!actif||enPro||document.hidden)return;peinsJour();lireTend()};
  large.addEventListener('change',()=>{if(actif&&grand()!==enPro){this_.sort();this_.entre()}});document.addEventListener('visibilitychange',reprend);addEventListener('online',reprend);
  const this_={rafraichis(){if(actif&&enPro)PO.panneaux()},
   entre(){actif=true;jeton++;enPro=grand();document.documentElement.classList.toggle('pro',enPro);
    if(enPro){PO??=POSTE.ecran({$,esc,store,plur,byId,vifs,clos,finJ,argent,net,hyper,feux,seance,duree,tendance,ecartDe,depeches,ouvrir,voirTV,...poste(),cadreCot:()=>({cot,place,ACTIFS,direct:cotE==='direct'}),gardeLimite:x=>store.set('limite',x)});PO.entre();lireCot();return}
    const l=store.get('limite');$('tLimI').value=l>0?String(l).replace('.',','):'';$('tLimM').textContent='';$('tLimU').textContent=mon();peinsJour();peinsTend();peinsCot();clearInterval(tM);tM=setInterval(()=>{if(!document.hidden)peinsJour()},20000);lireTend();lireCot();depeches($('tFil'))},
   sort(){actif=false;if(enPro)PO.sort();clearInterval(tM);clearTimeout(tP);$('tFil').innerHTML=''}};
  return this_
 }
 return{calculs,ecran};
})();
if(typeof module!=='undefined')module.exports=TERMINAL;
