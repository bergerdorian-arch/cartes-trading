/* Le chef d'atelier : lance un atelier par style, enchaîne les cycles, rassemble les résultats et les publie.
   node labo/cycle.mjs <état précédent> <résultat> <dossier des cours> [idées neuves de l'IA] [idées de Claude]
   LABO_MIN = minutes de recherche par cycle, LABO_TOTAL = minutes pendant lesquelles les cycles s'enchaînent, LABO_SWEEP = secondes de défis du sweep par cycle, PUBLIE=1 pour envoyer chaque cycle */
import fs from 'fs';import{Worker}from'worker_threads';import{execFileSync}from'child_process';import * as M from './moteur.mjs';import{entre,trie,duel}from'./idees.mjs';import{relit}from'./claude.mjs';import{bilan}from'./mix.mjs';import{stables}from'./stable.mjs';import{champion,suivis,clef}from'./champion.mjs';import{jours,sweep}from'./sweep.mjs';
const [,,AV='labo.json',AP='labo.json',DOS='cours',NV='',CL='']=process.argv,MIN=+process.env.LABO_MIN||4,TOTAL=(+process.env.LABO_TOTAL||0)*6e4,H=36e5,DEP=Date.now(),NS=M.STRATS.length,NM=M.MARCHES.length,NT=M.STYLES.length,ar=(x,d=3)=>+(+x).toFixed(d),lisF=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return null}};
let E=lisF(AV)||{};if(E.v!==4)E={v:4,cyc:E.cyc||0,essais:E.essais||0,gardes:E.gardes||0,C:{},h:[],ap:{},jo:[],idees:{},jetees:[],inv:0};
/* L'ultra-rapide compte désormais en euros : ses anciens réglages, en R, repartent de zéro. */
if(!E.eu){for(const k in E.C)if(k.startsWith(M.VITE+'.'))delete E.C[k];delete E.ap[M.VITE];for(const x of Object.values(E.idees))x.no[M.VITE]=null;E.eu=1}
const panne=lisF(`${DOS}/panne.json`)||[];
/* Les idées neuves entrent : celles de Qwen, puis celles de Claude, dont le fichier est relu et vérifié. */
const neuves=lisF(NV)||[];entre(E,neuves);const nc=entre(E,relit(lisF(CL)),'c');if(nc)console.log(`Claude : ${nc} idées neuves`);
E.nv=neuves.length||E.nv||0;if(neuves.length)E.tnv=Date.now();
trie(E);
/* Le Nasdaq en bougies d'une minute depuis 2023, pour les sweeps. Sans lui, le sweep attend et le reste continue. */
const SW=(()=>{try{const b=fs.readFileSync(`${DOS}/sweep-1m.bin`),n=b.length/48|0,a=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+n*48));return jours({length:n,col:[0,1,2,3,4].map(k=>a.subarray(k*n,k*n+n))})}catch(e){console.log('Sweep : cours illisibles,',e.message);return null}})();
const AT=await Promise.all(M.STYLES.map((_,st)=>new Promise((ok,non)=>{const w=new Worker(new URL('./atelier.mjs',import.meta.url),{workerData:{st,DOS,sem:(Date.now()+st*7919)%1e9},resourceLimits:{maxOldGenerationSizeMb:4000}});w.once('message',()=>ok(w));w.once('error',non)})));
for(;;){const T0=Date.now();
 const X=await Promise.all(AT.map((w,st)=>new Promise((ok,non)=>{w.once('message',ok);w.once('error',non);w.postMessage({C:Object.fromEntries(Object.entries(E.C).filter(([k])=>k[0]===''+st)),ap:E.ap[st]||{},idees:E.idees,min:MIN,suivis:suivis(E)})})));
 const som=k=>X.reduce((a,x)=>a+x[k],0),cx=X.flatMap(x=>x.cx),val=cx.filter(x=>!x.non),enR=val.filter(x=>x.st!==M.VITE),moy=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:0,essais=som('essais'),gardes=som('gardes');if(!cx.length)throw Error('aucun cours');
 E.C=Object.assign({},...X.map(x=>x.C));X.forEach(x=>E.ap[x.st]=x.ap);for(const k in E.idees){E.idees[k].es=X.reduce((a,x)=>a+(x.no[k]?.[0]||0),0)||E.idees[k].es;X.forEach(x=>{if(x.no[k]&&x.no[k][1]!=null)E.idees[k].no[x.st]=x.no[k][1]})}
 for(const x of cx)if(x.s===11&&E.idees[E.C[`${x.st}.11.${x.m}.${x.G}`]?.g.n]?.o==='c')x.o='c';
 E.cyc++;E.essais+=essais;E.gardes+=gardes;
 const lettres=G=>Array.from({length:NT},(_,st)=>{const a=Array(NS*NM).fill('.');for(const x of cx)if(x.G===G&&x.st===st)a[x.s*NM+x.m]=x.r;return/[^.]/.test(a.join(''))?a.join(''):''}),avant=E.h[E.h.length-1],h={t:T0,n:E.cyc,es:essais,ga:gardes,en:ar(moy(enR.map(x=>x.en))),ct:ar(moy(enR.map(x=>x.ev))),b10:ar(moy([...enR].sort((a,b)=>b.en-a.en).slice(0,30).map(x=>x.ev)))};for(const G of M.TOUS)h[G]=lettres(G);
 const chg=[];if(avant)for(const G of M.TOUS)for(let st=0;st<NT;st++)for(let i=0;i<NS*NM;i++){const a=avant[G]?.[st]?.[i],b=h[G][st][i];if(a&&b&&a!==b&&('SAB'.includes(a)||'SAB'.includes(b)))chg.push([st,i/NM|0,i%NM,G,a,b])}
 /* Une étape par heure dans la frise, la plus récente remplaçant les précédentes */
 if(avant&&Math.floor(avant.t/H)===Math.floor(T0/H)){h.es+=avant.es;h.ga+=avant.ga;E.h.pop()}E.h=[...E.h,h].slice(-48);E.jo=[...X.flatMap(x=>x.jo).sort((a,b)=>b[5]-b[4]-a[5]+a[4]).slice(0,12).map(x=>[...x,T0]),...E.jo].slice(0,40);
 const S2=X.reduce((a,x)=>a.map((v,c)=>[v[0]+x.nw[c][0],v[1]+x.nw[c][1]]),[0,1,2].map(()=>[0,0])),S3=X.reduce((a,x)=>a.map((v,s)=>v.map((y,k)=>y+x.nwS[s][k])),Array.from({length:NS},()=>[0,0,0,0]));
 Object.assign(E,{t:Date.now(),strats:M.STRATS,styles:M.STYLES.map(x=>x.n),bougies:M.STYLES.map(x=>x.i),marches:M.MARCHES.map(x=>x[1]),frais:M.MARCHES.map(x=>x[3]),R:cx,ct:{faux:som('faux'),futur:som('futur'),val:val.length,tot:cx.length,p05:val.filter(x=>x.p<=.05).length,panne},parSt:X.map(x=>{const v=x.cx.filter(y=>!y.non);return[v.length,ar(moy(v.map(y=>y.ev*(x.st===M.VITE?y.G:1)))),v.filter(y=>y.p<=.05).length,x.essais]}),
  nw:{eff:X[1].eff,parA:S2.map(x=>[x[0],ar(x[1]/(x[0]||1))]),parS:S3.map(x=>[x[0],ar(x[1]/(x[0]||1)),x[2],ar(x[3]/(x[2]||1))]),suite:M.ANNONCES.filter(a=>a.t>T0-2*H).slice(0,5).map(a=>[a.t,a.n]),passe:M.ANNONCES.filter(a=>a.t<T0).length},prof:M.MARCHES.map((_,m)=>X.map(x=>x.prof[m])),ouv:X.flatMap(x=>x.ouv),mix:(a=>({b:bilan(a),ac:M.STYLES.flatMap((_,st)=>a.filter(x=>x.r&&x.st===st).sort((x,y)=>y.no-x.no).slice(0,12)),eq:X.flatMap(x=>x.eqs)}))(X.flatMap(x=>x.ac)),vite:X[M.VITE].vi,stab:stables(cx),chg:chg.slice(0,30),bg:som('bg')});
 champion(E,X.flatMap(x=>x.cand),new Map(X.flatMap(x=>x.suiv).map(x=>[clef(x),x])),Date.now());
 if(SW)try{sweep(E,SW,+process.env.LABO_SWEEP||20,Date.now())}catch(e){console.log('Sweep en panne :',e.stack)}
 trie(E);E.duel=duel(E);fs.writeFileSync(AP,JSON.stringify(E));
 console.log(`Cycle ${E.cyc} : ${essais} essais (${X.map(x=>M.STYLES[x.st].k+' '+x.essais+' en '+x.sec+' s').join(', ')}), ${gardes} améliorations, ${val.length}/${cx.length} validés, rangs ${['S','A','B','C','D','E','×'].map(r=>r+cx.filter(x=>x.r===r).length).join(' ')}, p≤5 % : ${E.ct.p05}, désaccords ${E.ct.faux}, futur ${E.ct.futur}, idées ${Object.keys(E.idees).length}, stables ${E.stab.length}, pannes ${panne}, ${(fs.statSync(AP).size/1024).toFixed(0)} Ko, mémoire ${(process.memoryUsage().rss/2**30).toFixed(1)} Go, entraînement ${h.en} contrôle ${h.ct}, par style ${JSON.stringify(E.parSt)}`);
 {const c=E.champ;console.log(c?`Champion n° ${c.v} : ${c.l.length} stratégies sur ${c.K} places, ${c.f} % de risque, ${c.defis} défis, capital en direct ${c.cap.toFixed(2)} € (${c.n} trades)${process.env.PUBLIE?'':`, note ${c.no}, jamais vu ${JSON.stringify(c.vu)}, à 1 % ${JSON.stringify(c.un)}, entraînement ${JSON.stringify(c.en)}, styles ${c.l.map(x=>x.st).join('')}`}`:'Pas encore de champion')}
 {const s=E.sweep;console.log(s?`Sweeps : ${SW?.n} jours, ${s.es} essais, ${s.t.filter(t=>t.eq&&!t.eq[1]).length} types sur ${s.t.length} dans l'équipe${process.env.PUBLIE?'':`, bilans ${JSON.stringify(s.b)}\n${s.t.map((t,k)=>`  ${k} note ${t.c.map(c=>c.no).join(' ')} vu ${JSON.stringify(t.vu)}`).join('\n')}`}`:'Pas encore de sweeps')}
 console.log(`Croisement en ${X.map(x=>(x.tmix/1e3).toFixed(0)).join('+')} s : ${JSON.stringify(E.mix.b)}${E.mix.eq.map(x=>`\n  équipe ${M.STYLES[x.st].k} ${x.G}:1 : ${JSON.stringify({...x,l:x.l.length})}`).join('')}`);
 {const v=val.filter(x=>x.st===M.VITE),e=x=>x&&`${(x[1]*100).toFixed(4)} % de frais, ${(x[2]*100).toFixed(4)} % en 5 min, au hasard ${x[3]} € et ${Math.round(x[4]*100)} % gagnants, ${Math.round(x[0]*100)} % du temps`;
  console.log('Ultra-rapide, calme | normal | beaucoup de volume');E.vite.t.forEach((x,m)=>x&&console.log(' ',M.MARCHES[m][1],':',x.map(e).join(' | ')));console.log('  stratégies selon le volume [ordres, euros] :',JSON.stringify(E.vite.r));
  for(const G of M.EUROS){const l=v.filter(x=>x.G===G);console.log(`  visé ${G} € : ${l.length} validés, ${l.filter(x=>x.ev>0).length} gagnants, ${l.filter(x=>x.p<=.05).length} battent le hasard, rangs ${['S','A','B','C','D','E'].map(r=>r+l.filter(x=>x.r===r).length).join(' ')}`)}
  /* À l'essai seulement, pour juger. Le journal en ligne reste muet : Claude ne doit pas voir la période jamais vue. */
  if(!process.env.PUBLIE)for(const x of v.sort((a,b)=>b.ev-b.se-a.ev+a.se).slice(0,12))console.log('  ',M.STRATS[x.s],M.MARCHES[x.m][1],x.G+' €',JSON.stringify({r:x.r,n:x.n,ev:x.ev,se:x.se,p:x.p,w:x.w,fin:x.fin,en:x.en,...x.eu}))}
 if(process.env.PUBLIE)try{execFileSync('bash',['labo/publie.sh',AP],{stdio:'inherit'})}catch{console.log('envoi raté, le prochain cycle réessaiera')}
 if(Date.now()-DEP+(Date.now()-T0)>TOTAL)break}
process.exit(0);
