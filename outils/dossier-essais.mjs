/* Le jeu du dossier sur des stratégies inventées : il doit voir un effet du moment quand il existe, ne pas en inventer, et ne jamais lire la suite. */
import assert from'assert';import{alea}from'../labo/moteur.mjs';import{joue,moments,lire,bilan,ecart,JOUR}from'./dossier-jeu.mjs';
const N=112,D=53,T0=Date.UTC(2017,7,1),debuts=Array.from({length:N+1},(_,i)=>T0+i*30*JOUR);
const marche=al=>{let p=100,pente=0;const t=[],c=[];for(let i=0;i<N*30;i++){if(i%120===0)pente=al()<.5?.003:-.003;p*=1+pente+(al()-.5)*.02;t.push(T0+i*JOUR);c.push(p)}return moments(t,c,'sens')};
const monde=(ampl,graine)=>{const al=alea(graine),MO=Array.from({length:7},()=>marche(al)),C=[];for(let m=0;m<7;m++)for(let s=0;s<12;s++){const gout=s%2?1:-1,tr=[];for(let j=0;j<N*30-3;j+=3){const o=T0+j*JOUR+JOUR/2,k=lire(MO[m],o),e=k<0?0:ampl*gout*(k<2?-1:1),R=al()<(1.15+e)/3?2:-1;tr.push([o,j/30|0,(j+1)/30|0,R])}
 const no=new Float32Array(N);let S=0,n=0,i=0;for(let t=0;t<N;t++){while(i<tr.length&&tr[i][2]<t){S+=tr[i++][3];n++}no[t]=n>99?S/n:-9}C.push({m,s,G:2,no,gagne:new Set(Array.from({length:N},(_,t)=>t)),tr})}return[C,MO]};
const o={DEBUT:D,NMOIS:N,debuts,tirages:3},v=(a,g)=>{const[C,MO]=monde(a,g),r=joue(C,MO,o),E=r.find(x=>x.nom.startsWith('Équipe')).mo;return r.filter(x=>x.nom.startsWith('Moment')).map(x=>ecart([x.mo],[E],alea(3),400)[0])};
const oui=[1,2].flatMap(g=>v(.35,g)),non=[...Array(10).keys()].flatMap(g=>v(0,g+20));console.log('effet réel',oui.map(x=>x[0]).join(' '),'| aucun effet',non.map(x=>x[0]).join(' '),'| fausses alertes',non.filter(x=>x[3]<=.05).length,'/',non.length);
assert(oui.every(x=>x[3]<=.05),'un vrai effet doit être vu');assert(non.filter(x=>x[3]<=.05).length<=5,'trop de fausses alertes');
/* On change le résultat de tout ce qui se ferme à partir du mois 80 : les choix jusqu'au mois 80 compris ne bougent pas (nombre de trades suivis et poids) */
{const[a,MO]=monde(.35,5),b=a.map(x=>({s:x.s,m:x.m,G:x.G,no:x.no,gagne:x.gagne,tr:x.tr.map(y=>[y[0],y[1],y[2],y[2]>=80?-y[3]*2:y[3]])})),A=joue(a,MO,o),B=joue(b,MO,o);A.forEach((r,k)=>{for(let i=0;i<=80-D;i++){assert(Math.abs(r.mo[i][1]-B[k].mo[i][1])<1e-9,r.nom+' lit la suite, mois '+(D+i));if(i<79-D)assert(Math.abs(r.mo[i][0]-B[k].mo[i][0])<1e-9)}})
 /* Le moment lu à une date ne dépend que des jours finis */
 const al=alea(9),t=[],c=[];let p=100;for(let i=0;i<900;i++){t.push(i*JOUR);c.push(p*=1+(al()-.5)*.03)}for(const d of['sens','allure']){const x=moments(t,c,d),y=moments(t.slice(0,600),c.slice(0,600),d);for(let i=0;i<600;i++)assert.equal(x.r[i],y.r[i]);assert.equal(lire(x,500*JOUR+JOUR/2),x.r[499])}}
console.log('Dossier vérifié');
