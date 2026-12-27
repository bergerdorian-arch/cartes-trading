/* Le champion : l'équipe de stratégies et le risque qui font grossir le plus vite un capital simulé. Aucune limite de 1 %.
   À chaque cycle, des équipes de toutes tailles et de tous styles le défient ; la meilleure prend sa place.
   Règle : le choix (équipe, taille, risque) se fait à l'entraînement seulement. La période jamais vue et le capital en direct ne servent qu'à juger.
   Le gain de l'entraînement est compté pour moitié : dans outils/gagner.mjs, il fondait au moins de moitié ensuite, et le risque réglé sur le gain entier ruinait le compte. */
import{lien}from'./mix.mjs';
export const PLACES=[3,5,8,15,30],RISQUES=[.5,1,1.5,2,3,4,5,6,8,10,12,15],EQUIPES=[[0],[1],[2],[0,1],[0,1,2]],AVANCE=1.05,J=864e5,SEM=7*J,AN=365*J; // RISQUES : risque total en %, partagé entre les places
const ar=(x,d=3)=>+(+x).toFixed(d);
export const clef=x=>[x.st,x.s,x.m,x.G,JSON.stringify(x.g)].join('|');
/* Du mieux noté au moins bien noté, sans deux qui gagnent et perdent ensemble, avec au moins deux ans d'entraînement en commun */
export function compose(l,K){const r=[],par=Math.max(2,Math.ceil(K/4));let a=0,c=1/0;for(const x of l){if(r.length>=K)break;const a2=Math.max(a,x.a),c2=Math.min(c,x.c);if(c2-a2<2*AN||r.filter(y=>y.m===x.m).length>=par||r.some(y=>y.m===x.m&&y.s===x.s&&y.st===x.st)||r.some(y=>lien(x,y)>.5))continue;r.push(x);a=a2;c=c2}return r}
/* Gain d'une équipe par semaine, en R pour une place entière */
export function semaines(e,K){const a=Math.max(...e.map(x=>x.a)),z=Math.min(...e.map(x=>x.c)),n=Math.floor((z-a)/SEM);if(n<52)return null;const r=new Float64Array(n);for(const x of e)for(const[t,q,R]of x.tr){const i=Math.floor((q-a)/SEM);if(t>=a&&i<n)r[i]+=R/K}return r}
/* Croissance par an attendue, gain compté pour moitié (moins encore s'il est mal établi) */
export function croissance(r,f){const n=r.length;let m=0,v=0;for(const x of r)m+=x/n;for(const x of r)v+=(x-m)**2/(n-1);const d=m-Math.min(m/2,m-Math.sqrt(v/n));let s=0;for(const x of r){const y=1+f*(x-d)/100;if(y<=0)return-1;s+=Math.log(y)}return Math.exp(s/n*AN/SEM)-1}
const regle=(e,K)=>{const r=e.length&&semaines(e,K);if(!r)return null;let b=null;for(const f of RISQUES){const no=croissance(r,f);if(!b||no>b.no)b={f,no}}return{K,e,...b}};
/* Le meilleur défi du moment ; null si rien ne gagne à l'entraînement */
export function defi(l){const t=l.filter(x=>x.no>0).sort((a,b)=>b.no-a.no||(clef(a)<clef(b)?-1:1));let b=null,n=0;for(const st of EQUIPES)for(const K of PLACES){const e=compose(t.filter(x=>st.includes(x.st)),K);if(e.length<Math.min(3,K))continue;const x=regle(e,K);if(x){n++;if(!b||x.no>b.no)b=x}}return b&&b.no>0?{...b,n}:n?{n,no:0}:null}
/* Capital, pire baisse : trades [entrée, sortie, R], risque p en % par trade, dans l'ordre des sorties */
export function joue(l,p){let c=1000,h=1000,b=0;for(const x of l.slice().sort((a,b)=>a[1]-b[1])){c*=Math.max(0,1+p*x[2]/100);h=Math.max(h,c);b=Math.max(b,1-c/h)}return[c,b]}
const juge=(e,p)=>{const a=Math.max(...e.map(x=>x.c)),z=Math.min(...e.map(x=>x.z)),l=e.flatMap(x=>x.te.filter(y=>y[0]>=a&&y[1]<=z));if(!(z>a)||!l.length)return null;const[c,b]=joue(l,p);return{de:a,a:z,n:l.length,fin:Math.round(c),cr:ar(b)}};
/* Ce que les ateliers doivent recalculer : les membres en place, et les sortis dont un trade peut être ouvert */
export const suivis=E=>E.champ?[...E.champ.l,...E.champ.so]:[];
/* E : état du labo. cand : couples bien notés {st,s,m,G,g,no,a,c,z,tr,te}. vus : clef → {no,a,c,z,tr,te,neufs} pour les membres suivis. */
export function champion(E,cand,vus,now){const C=E.champ;
 /* 1. Le direct : trades entrés après l'arrivée du membre, à des prix que le labo n'avait pas quand il l'a choisi */
 if(C){const neufs=[];for(const x of[...C.l,...C.so]){const v=vus.get(clef(x));if(!v)continue;for(const[t,q,R,d]of v.neufs)if(t>x.de&&(!x.fin||t<x.fin)&&q>x.fait&&q<=now)neufs.push([q,R,x,t,d])}
  neufs.sort((a,b)=>a[0]-b[0]);for(const[q,R,x,t,d]of neufs){C.cap*=Math.max(0,1+x.p*R/100);C.haut=Math.max(C.haut,C.cap);C.cr=Math.max(C.cr,1-C.cap/C.haut);C.n++;if(R>0)C.g++;x.fait=q;C.der=[[x.st,x.s,x.m,x.G,d,ar(R,2),q,ar(x.p,3)],...C.der].slice(0,12)}
  if(neufs.length)C.eq=[...C.eq,[now,ar(C.cap,2)]].slice(-200);C.so=C.so.filter(x=>now-x.fin<130*J)}
 /* 2. Le défi */
 const D=defi(cand);if(!D)return;let no=null,ici=null;
 if(C?.l.length){ici=C.l.map(x=>vus.get(clef(x)));if(ici.every(Boolean)){delete C.pan;const r=semaines(ici,C.K);no=r?croissance(r,C.f):null}else{C.pan??=now;if(now-C.pan<3*J)return}} // cours en panne : on attend trois jours avant de changer
 const change=D.e&&(no===null||D.no>Math.max(0,no)*AVANCE&&D.no-Math.max(0,no)>.005),arret=!D.e&&C?.l.length&&!(no>0);
 const N=E.champ??={cap:1000,haut:1000,cr:0,n:0,g:0,de:now,v:0,defis:0,l:[],so:[],der:[],h:[],eq:[[now,1000]]};N.defis+=D.n;
 if(change||arret){const p=change?D.f/D.K:0,vieux=new Map(N.l.map(x=>[clef(x),x])),l=(change?D.e:[]).map(x=>{const k=clef(x),v=vieux.get(k);if(v){vieux.delete(k);return{...v,p}}return{st:x.st,s:x.s,m:x.m,G:x.G,g:x.g,...(x.idee?{idee:x.idee}:{}),p,de:now,fait:now}});
  N.so=[...N.so,...[...vieux.values()].map(x=>({...x,fin:now}))].slice(-60);N.l=l;N.v++;N.K=change?D.K:0;N.f=change?D.f:0;N.dep=now;N.h=[[now,N.K,N.f,ar(Math.max(0,no||0)),ar(change?D.no:0)],...N.h].slice(0,30);ici=change?D.e:null;no=change?D.no:0}
 N.no=ar(Math.max(-1,no||0));if(ici){const p=N.f/N.K;N.vu=juge(ici,p);N.un=juge(ici,1/N.K);const r=ici.flatMap(x=>x.tr.filter(y=>y[0]>=Math.max(...ici.map(z=>z.a))&&y[1]<=Math.min(...ici.map(z=>z.c))));N.en={n:r.length,cr:ar(joue(r,p)[1])}}else{N.vu=N.un=N.en=null}}
