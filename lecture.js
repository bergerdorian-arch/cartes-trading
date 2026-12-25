/* Lecture des captures d'écran d'un courtier (Vantage, MetaTrader 5), sur l'appareil.
   Le texte est reconnu par Tesseract (dossier ocr/, chargé seulement au premier usage). LECTURE.trades se teste avec node.
   Entrée : lignes [{x, y, h, mots:[{t, x, l}]}] de haut en bas. Sortie : trades proposés, toujours relus par la personne avant d'être notés. */
const LECTURE=(()=>{
 const NB=/[-+−–]?\s?(?:\d{1,3}(?:[ \u00a0\u202f,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)/g;
 const nombre=s=>{s=s.replace(/[−–]/g,'-').replace(/[\s\u00a0\u202f+]/g,'');const p=s.lastIndexOf('.'),v=s.lastIndexOf(',');
  if(p>=0&&v>=0)s=p>v?s.replace(/,/g,''):s.replace(/\./g,'').replace(',','.');else if(v>=0)s=/^-?\d{1,3}(,\d{3})+$/.test(s)&&!/^-?0/.test(s)?s.replace(/,/g,''):s.replace(',','.');
  const x=parseFloat(s);return isFinite(x)?x:null};
 const DT=/(20\d\d)[.\/-](\d\d)[.\/-](\d\d)|(\d\d)[.\/-](\d\d)[.\/-](20\d\d)/g,HR=/([01]?\d|2[0-3])[:;]([0-5]\d)(?:[:;][0-5]\d)?/;
 const nombres=(s,tout)=>[...s.replace(DT,' | ').replace(new RegExp(HR,'g'),' | ').replace(tout?/#\s?\d+/g:/#\s?\d+|\b\d{7,}\b/g,' | ').matchAll(NB)].map(m=>({v:nombre(m[0]),i:m.index,s:/^[-+−–]/.test(m[0]),d:(m[0].match(/[.,](\d+)$/)||[])[1]?.length||0})).filter(n=>n.v!=null);
 const dates=s=>{const r=[];for(const m of s.matchAll(DT)){const [a,mo,j]=m[1]?[m[1],m[2],m[3]]:[m[6],m[5],m[4]];if(+mo<1||+mo>12||+j<1||+j>31)continue;const h=s.slice(m.index+m[0].length,m.index+m[0].length+12).match(HR);r.push({d:`${a}-${mo}-${j}`,h:h?h[1].padStart(2,'0')+':'+h[2]:'',serveur:/^20\d\d\./.test(m[0])})}return r};
 const ACHAT=/\b(buy|achat|acheter|acheté|long)\b/i,VENTE=/\b(sell|vente|vendre|vendu|short)\b/i;
 const SYM=/\b((?:NAS|SP|US|DJ|GER|DE|FRA|UK|EU|JPN|JP|HK|CHINA|AUS|USTEC|SPX|NDX)\d{2,4}(?:\s?ft|cash)?|X(?:AU|AG|PT|PD)[A-Z]{3}|(?:EUR|GBP|USD|AUD|NZD|CAD|CHF|JPY|BTC|ETH|SOL|XRP|LTC|ADA|DOGE)(?:USD[T]?|EUR|GBP|JPY|CHF|CAD|AUD|NZD)|CL-?OIL|U[KS]OUSD(?:ft)?|USOIL|UKOIL|USTEC|USDX|VIX|EUB\d{1,2}Y|[A-Z][A-Za-z]{2,9}-C|GOLD|SILVER)((?:[.+][A-Za-z]{0,4})?)(?![A-Za-z0-9])/;
 /* Un nom lu avec une lettre fausse ou en trop (GERA40ft) : on cherche le plus proche dans la liste */
 const NOMS='NAS100ft NAS100 SP500ft SP500 DJ30ft DJ30 GER40ft GER40 FRA40ft FRA40 UK100ft UK100 JPN225ft JPN225 HK50ft HK50 CHINA50ft US2000 EU50 CL-OIL UKOUSDft UKOUSD USOUSD XAUUSD XAGUSD XPTUSD XPDUSD EURUSD GBPUSD USDJPY AUDUSD USDCAD USDCHF NZDUSD EURGBP EURJPY GBPJPY BTCUSD ETHUSD SOLUSD USDX EUB10Y'.split(' ');
 const ecart=(a,b)=>{if(Math.abs(a.length-b.length)>1)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}return p[b.length]};
 const symbole=s=>{const m=s.match(SYM);if(m)return{n:m[1].replace(/\s/g,'').replace(/^CLOIL$/,'CL-OIL')};for(const w of s.split(/[\s|,()\[\]]+/))if(w.length>=5&&/[A-Z]{2}/.test(w)){const k=NOMS.find(n=>n.length>=5&&ecart(w,n)<=1);if(k)return{n:k,flou:1}}return null};
 /* Étiquettes, de la plus précise à la plus vague */
 const ETI=[['r',/\S*ture du p ?n ?l\b/i],['td',/open(?:ing)? time|time open(?:ed)?|heure d.ouverture|date d.ouverture|ouvert le/i],['tf',/clos(?:e|ing) time|time closed|heure de (?:\S*ture)|date de (?:cl[oô]ture|fermeture)|ferm[ée] le/i],
  ['e',/(?:avg\.? )?open(?:ing)?(?: price)?|entry(?: price)?|prix d.(?:ouverture|entr[ée]e|ex[ée]cution)|ouverture|entr[ée]e/i],['x',/clos(?:e|ing) price|exit(?: price)?|(?:moy\.? )?fermer le prix|prix de (?:cl[oô]ture|fermeture|sortie)|cl[oô]ture|fermeture|\bclose\b/i],
  ['cur',/current(?: price)?|market price|prix (?:actuel|du march[ée])/i],['st',/s\s?\/\s?l\b|\bs[il]\b|stop[- ]?loss/i],['tp',/t\s?\/\s?p\b|\btp\b|take[- ]?profit/i],
  ['net',/net (?:p\s?[&\/]?\s?l|profit)|p\s?[&\/]?\s?l net|profit net|r[ée]sultat net|gain net/i],['w',/\bswaps?\b|overnight|frais de (?:nuit|swap)/i],['c',/commissions?|charges|\bfees?\b|\bfrais\b/i],
  ['r',/(?:realised |realized |gross )?p\s?[&\/]\s?l\b|\bpnl\b|\bprofits?\b|r[ée]sultat|b[ée]n[ée]fice|\bgain\b/i],['q',/volumes?|\bvol\b|\blots?\b|\bsize\b|\btaille\b/i]];
 const texte=l=>l.mots.map(m=>m.t).join(' ');
 /* x d'un caractère de la ligne, pour relier une étiquette à la valeur écrite dessous */
 const xDe=(l,i)=>{let k=0;for(const m of l.mots){if(i<=k+m.t.length)return m.x+m.l*Math.max(0,Math.min(1,(i-k)/m.t.length));k+=m.t.length+1}return l.mots.at(-1).x+l.mots.at(-1).l};
 const etiquettes=l=>{const s=texte(l),r=[];for(const [k,re] of ETI)for(const m of s.matchAll(new RegExp(re.source,'gi'))){const a=m.index,b=a+m[0].length;if(m[0]&&!r.some(q=>a<q.b&&b>q.a))r.push({k,a,b})}return r.sort((p,q)=>p.a-q.a)};
 const cote=s=>{const a=ACHAT.test(s),v=VENTE.test(s);return a===v?0:a?1:-1};
 function bloc(L){
  const o={},put=(k,v)=>{if(o[k]==null)o[k]=v},T=L.map(texte),kc=T.findIndex(cote),ks=kc<0?0:kc,s0=T[ks],m=T.map(symbole).find(Boolean);
  o.m=m?.n||'';o.s=cote(s0);
  const E=L.map(etiquettes);let etiq=0;
  {const q=T.join('\n').match(/(\d+(?:[.,]\d+)?)(?: ?\/ ?\d+(?:[.,]\d+)?)? ?lots?\b/i);if(q)o.q=nombre(q[1])} // « 0.1/0.3 lots » : fermé, puis total
  L.forEach((l,i)=>{const s=T[i],et=E[i];et.forEach((q,j)=>{
   const fin=et[j+1]?.a??s.length,seg=s.slice(q.b,fin),tmp=q.k==='td'||q.k==='tf';let v=tmp?dates(seg)[0]:nombres(seg,1)[0];
   if(v==null&&!(q.k==='st'||q.k==='tp')||v==null&&!/[-—–]/.test(seg)){ // valeur sous l'étiquette, dans la même colonne
    const x0=xDe(l,q.a),x1=et[j+1]?xDe(l,et[j+1].a)-4:1e9,d=L[i+1];
    if(d&&!E[i+1].length){const w=d.mots.filter(m=>{const c=m.x+m.l/2;return c>=x0-m.l&&(c<x1||j===et.length-1)}).map(m=>m.t).join(' ');v=tmp?dates(w)[0]:nombres(w,1)[0]}
   }
   if(v!=null){put(q.k,tmp?v:v.v);etiq++;if(!tmp)q.pris=1}})});
  // ligne du sens : lots, puis résultat à droite
  {const i0=o.s?s0.search(o.s>0?ACHAT:VENTE):s0.indexOf(o.m)+o.m.length,n=nombres(s0.slice(i0));
   const lib=n.filter(q=>!(E[ks].some(z=>z.k!=='q'&&z.a<i0+q.i&&z.b<=i0+q.i+1&&z.a>i0)));
   if(o.q==null&&lib[0]&&!lib[0].s&&lib[0].v>0&&lib[0].v<=500)o.q=lib[0].v;
   if(o.r==null&&o.net==null&&lib.length&&(lib.length>1||lib[0].s&&lib[0].d))o.r=lib.at(-1).v}
  // deux prix côte à côte : ouverture puis fermeture
  if(o.e==null||o.x==null&&o.cur==null)for(let i=0;i<L.length;i++){if(i===ks&&!/→|->|>/.test(T[i]))continue;if(E[i].some(q=>q.k!=='q')||/\d ?lots?\b/i.test(T[i])&&/\d ?\/ ?\d/.test(T[i]))continue;const n=nombres(T[i]).filter(q=>!q.s||/[-—–=]\s*\d/.test(T[i])).map(q=>Math.abs(q.v)),k=n.findIndex((v,j)=>n[j+1]&&v>0&&Math.abs(n[j+1]/v-1)<.25);
   if(k>=0){put('e',n[k]);if(o.x==null)o.x=n[k+1];o.fleche=1;break}}
  // virgule perdue par la lecture : 2814715 à côté de 28102,35
  for(const k of['x','cur','st','tp'])if(o.e>0&&o[k]>0)for(const z of[10,100,1e3,1e4,1e5])if(Math.abs(o[k]/z/o.e-1)<.05){o[k]=+(o[k]/z).toFixed(5);o.repare=1}
  if(o.x>0&&o.e>0)for(const z of[10,100,1e3,1e4,1e5])if(Math.abs(o.e/z/o.x-1)<.05){o.e=+(o.e/z).toFixed(5);o.repare=1}
  // résultat : montant signé ou suivi d'une monnaie
  if(o.r==null&&o.net==null)for(const s of T){const q=s.replace(DT,' ').match(/([-+−–]\s?[$€]?\s?\d[\d ,.\u202f]*)(?!\s?%)|(\d[\d ,.\u202f]*)\s?(?:USD|EUR|[$€])/);if(q&&!/%/.test(s)){const v=nombre((q[1]||q[2]).replace(/[$€]/g,''));if(v!=null&&v!==o.e&&v!==o.x&&v!==o.q){o.r=v;break}}}
  const D=T.flatMap(dates).sort((a,b)=>a.d+a.h<b.d+b.h?-1:1),td=o.td||(D.length>1?D[0]:null),tf=o.tf||D.at(-1)||null,t=td||tf;
  const net=o.net!=null?o.net:o.r!=null?+(o.r+(o.w||0)+(o.c||0)).toFixed(2):null;
  const u={m:o.m,s:o.s};if(m?.flou)u.flou=1;if(o.e>0)u.e=o.e;if(o.x>0)u.x=o.x;else if(o.cur>0)u.x=o.cur;if(o.st>0)u.st=o.st;if(o.tp>0)u.tp=o.tp;if(o.q>0)u.q=o.q;if(net!=null)u.r=net;if(t){u.d=t.d;if(t.h)u.h=t.h}if(tf?.h&&o.cur==null){u.fd=tf.d;u.fh=tf.h}
  u.ouvert=o.cur!=null&&o.x==null;u.date=!!D.length;u.serveur=D.some(q=>q.serveur);u.fin=!td&&!!tf;u.repare=!!o.repare;u.euro=/€|\d ?EUR\b/.test(T.join(' '));
  if(!u.s){u.sans=1;u.s=net&&u.e&&u.x&&u.e!==u.x&&Math.sign(net*(u.x-u.e))||1} // fin : seule l'heure de fermeture est visible
  return u}
 function trades(L){
  const T=L.map(texte),A=[];
  /* Un trade commence à la ligne qui porte son marché : le sens est dessus, ou juste dessous. Sens illisible : il faut des lots. */
  const sy=T.map(symbole);T.forEach((s,i)=>{if(!sy[i]&&!(cote(s)&&/\b(?:ferm[ée]|closed)(?![\p{L}\/])/iu.test(s)))return;const pres=[0,1,2].filter(k=>i+k<T.length&&(!k||!sy.slice(i+1,i+k+1).some(Boolean)));if(pres.some(k=>cote(T[i+k]))||/\d ?lots?\b/i.test(s))A.push(i)});
  const g=T.join(' '),mt=/\b(?:equity|free margin|margin level|marge libre|niveau de marge)\b/i.test(g),enC=/\b(?:equity|free margin|margin level|marge libre|[ée]quit[ée]|open positions|positions ouvertes)\b/i.test(g),H=/\b(?:history|historique|closed|ferm[ée]e?s?)\b/i.test(g);
  return A.map((a,j)=>{const z=L.slice(a,Math.min(A[j+1]??L.length,a+14)),u=bloc(z);u.alt=z.flatMap(l=>l.mots.filter(m=>m.alt&&/\d/.test(m.t)&&!symbole(m.t)&&!/^#/.test(m.t)&&!m.t.replace(/\D/g,'').endsWith(m.alt.replace(/\D/g,''))).map(m=>[m.t,m.alt]));u.y0=z[0].y-z[0].h*1.2;u.y1=Math.max(...z.filter((l,i)=>i<2||/\d/.test(texte(l))&&l.y-z[i-1].y<z[0].h*6).map(l=>l.y+l.h));if(!u.ouvert)u.ouvert=mt?!u.fd||u.fin:enC&&!H&&!u.date;if(u.ouvert){u.fin=false;delete u.fd;delete u.fh}return u}).filter(u=>u.e||u.x||u.r!=null)}
 /* Ce qui cloche dans un trade lu : à montrer, jamais à corriger tout seul */
 function doutes(u){const r=[];if(u.flou||!u.m)r.push('m');if(u.sans)r.push('s');if(u.alt?.length)r.push('alt');if(!u.e)r.push('e');if(!u.ouvert&&u.x==null&&u.r==null)r.push('x');if(!u.d)r.push('d');if(u.euro&&u.r!=null)r.push('euro');if(u.repare)r.push('virgule');
  {const n=v=>(String(v).split('.')[1]||'').length;if(u.e&&u.x&&u.e<1e3&&Math.abs(n(u.e)-n(u.x))===1&&String(u.e)[0]===String(u.x)[0])r.push('decimale')}if(u.q==null)r.push('q');
  if(!u.ouvert&&u.e&&u.x&&u.r&&Math.abs(u.x-u.e)>u.e*2e-4&&Math.sign(u.r)!==Math.sign(u.s*(u.x-u.e)))r.push('sens');if(u.e&&u.x&&Math.abs(u.x/u.e-1)>.1)r.push('ecart');
  if(u.e&&u.st&&(u.s*(u.e-u.st)<=0)&&u.ouvert)r.push('st');if(u.e&&u.tp&&u.s*(u.tp-u.e)<=0)r.push('tp');return r}
 /* Image vers gris, texte sombre sur fond clair, assez grande pour être lue. fin : fond estimé par petites cases, pour les étiquettes colorées */
 async function prepare(f,fin){const u=URL.createObjectURL(f);try{const i=new Image();i.src=u;await i.decode();const k=Math.min(2.5,Math.max(.5,1800/i.naturalWidth),Math.sqrt(9e6/(i.naturalWidth*i.naturalHeight))),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(i,0,0,c.width,c.height);
  const D=x.getImageData(0,0,c.width,c.height),d=D.data,g=new Uint8ClampedArray(d.length/4),W=c.width,B=fin?40:160;
   /* distance au fond de chaque bande : garde le rouge, le vert et le bleu bien lisibles, en clair comme en sombre */
   const nc=Math.ceil(W/B);for(let y0=0;y0<c.height;y0+=B)for(let cx=0;cx<nc;cx++){const R=new Uint32Array(4096);let mx=0,f=0;const xa=cx*B,xb=Math.min(W,xa+B),yb=Math.min(c.height,y0+B);for(let y=y0;y<yb;y+=2)for(let X=xa;X<xb;X+=2){const p=(y*W+X)*4,q=(d[p]>>4)<<8|(d[p+1]>>4)<<4|d[p+2]>>4;if(++R[q]>mx){mx=R[q];f=q}}
    const fr=(f>>8)*17,fg=(f>>4&15)*17,fb=(f&15)*17;for(let y=y0;y<yb;y++)for(let X=xa;X<xb;X++){const p=(y*W+X)*4,v=Math.max(Math.abs(d[p]-fr),Math.abs(d[p+1]-fg),Math.abs(d[p+2]-fb));g[p/4]=255-Math.max(0,Math.min(255,(v-20)*1.7))}}
   for(let p=0;p<g.length;p++){d[p*4]=d[p*4+1]=d[p*4+2]=g[p];d[p*4+3]=255}x.putImageData(D,0,0);return c}finally{URL.revokeObjectURL(u)}}
 let W=null,suit=null;
 async function lecteur(){return W??=(async()=>{const b=new URL('ocr/',document.baseURI).href;if(!window.Tesseract)await new Promise((ok,non)=>{const s=document.createElement('script');s.src=b+'tesseract.min.js';s.onload=ok;s.onerror=()=>{s.remove();non(Error('réseau'))};document.head.append(s)});
   const w=await Tesseract.createWorker('eng',1,{workerPath:b+'worker.min.js',corePath:b.slice(0,-1),langPath:b.slice(0,-1),workerBlobURL:false,logger:m=>suit?.(m)});await w.setParameters({preserve_interword_spaces:'1'});return w})().catch(e=>{W=null;throw e})}
 /* Mots vers lignes : même hauteur à une demi-lettre près, quelle que soit la colonne */
 function lignes(mots){const L=[];for(const m of mots.sort((a,b)=>a.y-b.y)){const l=L.findLast(q=>Math.abs(q.y-m.y)<Math.min(q.h,m.h)*.6);if(l)l.mots.push(m);else L.push({y:m.y,h:m.h,mots:[m]})}for(const l of L){l.mots.sort((a,b)=>a.x-b.x);l.x=l.mots[0].x}return L.sort((a,b)=>a.y-b.y)}
 async function lis(f,av){let n=0;suit=m=>av?.(m.status==='recognizing text'?(n+m.progress)/2:null);const w=await lecteur(),mots=[];
  /* Deux lectures, avec deux réglages : la seconde ajoute les mots manqués, et signale les chiffres qu'elle lit autrement */
  for(const [fin,mode] of[[true,'11'],[false,'6']]){const c=await prepare(f,fin);await w.setParameters({tessedit_pageseg_mode:mode});const {data}=await w.recognize(c,{},{blocks:true,text:false});LECTURE.k=c.width;c.width=0;n++;
  for(const b of data.blocks||[])for(const p of b.paragraphs)for(const l of p.lines)for(const m of l.words)if(m.text.trim()&&m.confidence>(n>1?45:15)){const q={t:m.text.trim(),c:m.confidence,x:m.bbox.x0,l:m.bbox.x1-m.bbox.x0,y:(m.bbox.y0+m.bbox.y1)/2,h:m.bbox.y1-m.bbox.y0};
   const A=mots.filter(z=>Math.abs(z.y-q.y)<Math.max(z.h,q.h)*.6&&Math.min(z.x+z.l,q.x+q.l)-Math.max(z.x,q.x)>Math.min(z.l,q.l)*.3);if(!A.length){mots.push(q);continue}if(n<2)continue;
   const net=t=>t.replace(/[^\p{L}\d.,-]|[.,]+$/gu,''),ta=net(A.map(z=>z.t).join('')),tq=net(q.t);if(ta===tq)continue;
   const chiffres=/\d/.test(ta)&&/\d/.test(tq)&&ta.replace(/\D/g,'').length>1,va=symbole(ta),vq=symbole(tq),mieux=(Math.max(...A.map(z=>z.c))<40&&q.c>70&&!va||vq&&!vq.flou&&(!va||va.flou))&&A.every(z=>z.x>=q.x-q.h&&z.x+z.l<=q.x+q.l+q.h);
   if(mieux){for(const z of A)mots.splice(mots.indexOf(z),1);mots.push(q);if(chiffres)q.alt=ta}else if(chiffres&&A.length===1&&ta.replace(/\D/g,'')!==tq.replace(/\D/g,''))A[0].alt=tq}}
  return lignes(mots)}
 const ferme=async()=>{const w=W;W=null;try{(await w)?.terminate()}catch{}};
 return{trades,doutes,lis,ferme,texte,lignes}})();
if(typeof module!=='undefined')module.exports=LECTURE;
