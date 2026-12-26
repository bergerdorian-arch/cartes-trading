/* Le jeu de rotation sur des stratégies inventées : il doit voir un effet « du moment » quand il existe, et n'en voir aucun quand il n'existe pas. */
import assert from'assert';import{alea}from'../labo/moteur.mjs';import{joue}from'./rotation-jeu.mjs';
const N=112,D=53;
const monde=(duree,ampl,graine)=>{const al=alea(graine),C=[];for(let m=0;m<7;m++)for(let s=0;s<10;s++)for(const G of[2,5]){const f=new Float32Array(N*6),L=[];let e=0;for(let t=0;t<N;t++){if(t%duree===0)e=(al()*2-1)*ampl;const n=10;let S=0,Q=0;for(let i=0;i<n;i++){const R=al()<(1+e+.05)/(G+1)?G:-1;S+=R;Q+=R*R;L.push(R)}f.set([S,n,S,Q,n],t*6)}
 for(let t=0;t<N;t++){const l=L.slice(0,t*10),n=l.length;if(n<100){f[t*6+5]=-9;continue}const my=a=>a.reduce((x,y)=>x+y,0)/a.length,x=my(l),v=my(l.map(y=>y*y))-x*x;f[t*6+5]=Math.min(...[0,1,2].map(k=>my(l.slice(k*n/3|0,(k+1)*n/3|0))))*.5+.5*(x-1.5*Math.sqrt(v/(n-1)))}C.push({m,s,G,f})}return C};
const lit=(C)=>{const r=joue(C,{DEBUT:D,NMOIS:N,tirages:40}).V.find(v=>v.nom==='Du moment, 3 mois, gain prudent');return r.dh};
const oui=[1,2,3].map(g=>lit(monde(12,.5,g))),non=Array.from({length:12},(_,g)=>lit(monde(999,0,g+10)));
console.log('effet réel :',oui.map(x=>x[0]),'aucun effet :',non.map(x=>x[0]),'fausses alertes',non.filter(x=>x[3]<=.05).length,'/12');
assert(oui.every(x=>x[3]<=.05),'un vrai effet doit être vu');assert(non.filter(x=>x[3]<=.05).length<=3,'trop de fausses alertes');
/* Le résultat du mois en cours et des suivants ne change jamais un choix : on brouille le mois 80 et après, les 27 premiers mois joués restent identiques */
{const a=monde(12,.5,5),b=a.map(x=>({...x,f:x.f.map((v,i)=>i>=80*6&&!(i<81*6&&i%6===5)?v*-3+1:v)})),A=joue(a,{DEBUT:D,NMOIS:N,tirages:5}).V,B=joue(b,{DEBUT:D,NMOIS:N,tirages:5}).V;A.forEach((v,k)=>{if(!/hasard/.test(v.nom))assert.deepEqual(v.mo.slice(0,27),B[k].mo.slice(0,27),v.nom);if(v.nom.startsWith('Du moment, 3 mois, gain'))assert.equal(v.mo[27][1]*-3+v.mo[27][2],B[k].mo[27][1],'choix du mois 80')})}
console.log('Rotation vérifiée');
