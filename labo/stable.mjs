/* Le classement par stabilité : les stratégies qui gagnent à peu près autant à l'entraînement et sur la période jamais vue.
   Règle : ce tri regarde la période jamais vue. Il sert à l'affichage seulement, jamais à la recherche, à Qwen ni à Claude. */
export const TRADES=80,ACCORD=5; // trades au moins, à l'entraînement et ensuite ; objectifs qui doivent gagner aussi
const prudent=x=>x.ev-x.se;
/* R : les couples contrôlés du cycle. Rend un objectif par couple, celui au meilleur gain prudent, du plus petit au plus grand écart.
   ec : écart entre les deux gains, en part du plus grand ; ob : objectifs au gain prudent positif, sur su essayés */
export function stables(R){const P=new Map();for(const x of R){if(x.st>2)continue;const k=`${x.st}.${x.s}.${x.m}`;P.has(k)?P.get(k).push(x):P.set(k,[x])}
 return[...P.values()].flatMap(l=>{const ob=l.filter(x=>x.r!=='×'&&prudent(x)>0).length;if(ob<ACCORD)return[];
  const x=l.filter(x=>'SAB'.includes(x.r)&&x.n>=TRADES&&x.nn>=TRADES&&x.en>0&&prudent(x)>0).sort((a,b)=>prudent(b)-prudent(a))[0];
  return x?[{st:x.st,s:x.s,m:x.m,G:x.G,ec:+(1-Math.min(x.en,x.ev)/Math.max(x.en,x.ev)).toFixed(3),ob,su:l.length}]:[]}).sort((a,b)=>a.ec-b.ec)}
