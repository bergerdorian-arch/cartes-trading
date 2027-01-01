"""Cherche sans arrêt de meilleurs réglages pour le setup de Dorian. Gratuit : aucune IA, aucun ordre réel.
Usage : chercheur.py DOSSIER_COURS avant.json apres.json MINUTES
1. Il apprend sur le Nasdaq de janvier 2023 à décembre 2025. C'est la seule période qui sert à choisir.
2. La même recherche, aussi longue, tourne sur trois faux marchés à pile ou face : ce qu'elle y trouve mesure la chance pure.
3. L'examen, depuis janvier 2026, est affiché mais ne choisit jamais. 4. Le direct compte les trades simulés pris après le choix."""
import sys,os,json,time,io,zipfile,random,urllib.request as U,datetime as dt
from multiprocessing import get_context
from moteur import *
ms=lambda *a:int(dt.datetime(*a,tzinfo=dt.timezone.utc).timestamp()*1000)
DEBUT,COUPE=ms(2023,1,1),ms(2026,1,1);MINI=450;PRIX=.01;FAUX=3;DEB=1600
def lit(u,corps=None):return U.urlopen(U.Request(u,None if corps is None else json.dumps(corps).encode(),{'Content-Type':'application/json','User-Agent':'Mozilla/5.0'}),timeout=40).read()

# ----- Cours
def histdata(y,m=None):
  """Un mois, ou une année entière. None si le site ne l'a pas encore."""
  import requests,re
  u=f'https://www.histdata.com/download-free-forex-historical-data/?/ascii/1-minute-bar-quotes/nsxusd/{y}'+(f'/{m}' if m else'');S=requests.Session();S.headers['User-Agent']='Mozilla/5.0'
  q=re.search(r'id="tk" value="([^"]+)"',S.get(u,timeout=60).text)
  if not q:return None
  r=S.post('https://www.histdata.com/get.php',headers={'Referer':u},timeout=120,data=dict(tk=q[1],date=y,datemonth=f'{y}{m:02d}' if m else y,platform='ASCII',timeframe='M1',fxpair='NSXUSD'));r.raise_for_status();Z=zipfile.ZipFile(io.BytesIO(r.content))
  return lignes(pd.read_csv(Z.open([n for n in Z.namelist() if n.endswith('.csv')][0]),header=None,sep=';',usecols=range(5)))
def lignes(x):
  """Les fichiers du Nasdaq sont à l'heure de New York, été compris (vérifié sur l'ouverture de Wall Street)."""
  t=pd.to_datetime(x[0],format='%Y%m%d %H%M%S').dt.tz_localize('America/New_York',ambiguous='NaT',nonexistent='NaT').dt.tz_convert('UTC').dt.tz_localize(None);k=t.notna().values
  return np.column_stack([t[k].astype('datetime64[ms]').astype('int64').values.astype(float),x[[1,2,3,4]].values[k]])
def trie(a):a=a[np.argsort(a[:,0],kind='stable')];return a[np.append(a[1:,0]!=a[:-1,0],True)]
def cours(dos):
  os.makedirs(dos,exist_ok=True);f=f'{dos}/nq1.npy';g=f'{dos}/vu.json';vu=json.load(open(g)) if os.path.exists(g) and os.path.exists(f) else {};a=np.load(f) if vu else np.zeros((0,5))
  an=dt.datetime.now(dt.timezone.utc);jour=an.strftime('%F');fait=set(vu.get('f',[]));X=[a]
  if vu.get('j')==jour:return a
  def prend(y,m=None):
    c=f'{y}-{m or 0}'
    if c in fait:return True
    for z in range(3):
      try:
        x=histdata(y,m)
        if x is None:return False
        X.append(x);print('HistData',c,len(x),flush=True)
        if not m or (an.year*12+an.month-y*12-m)>1:fait.add(c) # un mois récent sera repris
        return True
      except Exception as e:print('HistData',c,repr(e)[:80]);time.sleep(3)
    if y<an.year-1:raise RuntimeError('historique incomplet')
    return False
  for y in range(2022,an.year+1):
    if y<an.year and prend(y):continue
    for m in range(1,13):
      if (y,m)<=(an.year,an.month) and y>=an.year-1:prend(y,m)
  a=trie(np.vstack(X));a=a[a[:,0]>=DEBUT-20*864e5];np.save(f,a);json.dump({'j':jour,'f':sorted(fait)},open(g,'w'));return a
def gex():
  try:
    x=pd.read_csv(io.BytesIO(lit('https://squeezemetrics.com/monitor/static/DIX.csv')),parse_dates=['date']).dropna(subset=['gex']).sort_values('date');x['r']=x.gex.rolling(252).rank(pct=True);x=x.dropna(subset=['r']);return{int(d.value//(864*10**11)):float(r) for d,r in zip(x.date,x.r)}
  except Exception as e:print('GEX absent',repr(e)[:80]);return None
def recents():
  """Les 5 000 dernières minutes d'Hyperliquid, environ trois jours et demi."""
  n=int(time.time()*1000);q=json.loads(lit('https://api.hyperliquid.xyz/info',{'type':'candleSnapshot','req':{'coin':'xyz:XYZ100','interval':'1m','startTime':n-5000*MIN,'endTime':n}}))
  return propre(trie(np.array([[x['t'],*(float(x[k]) for k in'ohlc')] for x in q if x['t']+MIN<=n])))

# ----- Recherche
cle=lambda p:','.join(f'{p[k]:g}' for k in CLES)
def note(P,p):
  """Note d'entraînement : gain moyen moins deux fois sa marge d'erreur, moins une pénalité si un semestre est mauvais,
  moins 0,01R par réglage changé : une version compliquée doit le mériter. None : trop peu de trades."""
  i,r,*_=joue(P,p,DEB);t=P['t'][i];k=(t>=DEBUT)&(t<COUPE)&(r>-99);i,r,t=i[k],r[k],t[k];n,m,se=bilan(t,r)
  if n<MINI:return None
  s=P['an'][i];u,j=np.unique(s,return_inverse=True);c=np.bincount(j);g=np.bincount(j,r)/c
  if len(u)<5 or c.min()<15:return None
  return float(m-2*se-.25*max(0.,-g.min())-PRIX*sum(p[k]!=BASE[k] for k in CLES))
def hasard(h):return{k:h.choice(v) for k,v in CHOIX.items()}
def mute(p,h):
  p=dict(p)
  for k in h.sample(CLES,h.choice([1,1,2,3])):
    v=CHOIX[k];i=v.index(p[k]);p[k]=v[max(0,min(len(v)-1,i+h.choice([-1,1])))] if len(v)>3 and h.random()<.7 else h.choice(v)
  return p
def cherche(a):
  """Un marché, vrai ou faux, sur un cœur. Renvoie son état après `sec` secondes."""
  P,E,sec,graine=a;h=random.Random(graine);V={};pool=[(s,p) for s,p in E['pool']];fin=time.time()+sec;n=0
  if not pool:
    s=note(P,BASE);pool=[(s if s is not None else -9,BASE)]
  vus={cle(p) for _,p in pool}
  while time.time()<fin:
    x=h.random()
    if x<.3:p=hasard(h)
    elif x<.85 or len(pool)<2:p=mute(pool[min(int(h.expovariate(.15)),len(pool)-1)][1],h)
    else:
      u,v=h.sample(pool,2);p={k:(u if h.random()<.5 else v)[1][k] for k in CLES}
    c=cle(p)
    if c in vus:continue
    vus.add(c);s=note(P,p);n+=1
    if s is None or (len(pool)>=40 and s<=pool[-1][0]):continue
    pool.append((s,p));pool.sort(key=lambda q:-q[0]);del pool[40:]
  return{'n':E['n']+n,'pool':[[round(s,5),p] for s,p in pool]}
def _monde(a):
  f,g,sec,E,graine=a;x=np.load(f);return cherche((prepare(faux(x,g) if g else x,json.load(open(f+'.gex'),object_hook=lambda d:{int(k):v for k,v in d.items()})),E,sec,graine))

# ----- Jugement
def fiche(P,p):
  i,r,x,f,k=joue(P,p,DEB);t=P['t'][i];o=(t>=DEBUT)&(r>-99);t,r=t[o],r[o];y=pd.to_datetime(t,unit='ms').year;e=t>=COUPE;z=lambda q:[round(v,4) if isinstance(v,float) else v for v in bilan(t[q],r[q])]
  return{'en':z(~e),'ex':z(e),'mois':round(float(len(r)/max(1,(t[-1]-t[0])/2.63e9)),1) if len(r) else 0,'gagn':round(float((r[e]>0).mean()),3) if e.any() else 0,'ans':[[int(q),*z(y==q)[:2]] for q in sorted(set(y))]}
def duel(P,p,b):
  """À l'examen, chance que l'avance du champion sur la version de base vienne du hasard : on retire des semaines au sort 4 000 fois."""
  S=[]
  for q in(p,b):
    i,r,*_=joue(P,q,DEB);t=P['t'][i];o=(t>=COUPE)&(r>-99);S.append(((t[o]-COUPE)//(7*86400000),r[o]))
  n=int(max(s[0].max() if len(s[0]) else 0 for s in S))+1;M=[(np.bincount(s[0].astype(int),s[1],n),np.bincount(s[0].astype(int),minlength=n)) for s in S];w=np.random.default_rng(1).integers(0,n,(4000,n));g=[m[0][w].sum(1)/np.maximum(1,m[1][w].sum(1)) for m in M]
  return round(float((g[0]<=g[1]).mean()),3)
def direct(E,Q):
  """Ajoute les trades simulés finis, pris par la version en place à ce moment-là."""
  if Q is None:return
  for nom,vs in(('champ',E['places']),('base',[{'p':BASE,'de':E['ne'],'a':None,'v':0}])):
    l=E['direct'].setdefault(nom,[]);deja={(z[0],z[1]) for z in l}
    for w in vs:
      i,r,x,f,k=joue(Q,w['p'],min(1500,len(Q['t'])//2))
      for a,b,c,d,e in zip(i,r,x,f,k):
        t=int(Q['t'][a])+MIN
        if b>-99 and t>=w['de'] and (not w['a'] or t<w['a']) and (t,int(c)) not in deja:l.append([t,int(c),round(float(b),2),w['v']]);deja.add((t,int(c)))
    l.sort();del l[:-3000]
def juge(E,P,now):
  """Le champion est le meilleur à l'entraînement ; il ne change que pour une avance nette."""
  s,p=E['vrai']['pool'][0];c=E.get('champ')
  if not c or s>c['note']+.004:
    if E['places']:E['places'][-1]['a']=now
    v=(c['v'] if c else 0)+1;E['champ']=c={'v':v,'p':p,'note':s,'de':now};E['places'].append({'p':p,'de':now,'a':None,'v':v})
  E['places']=[w for w in E['places'] if not w['a'] or w['a']>now-4*864e5]
  c.update(fiche(P,c['p']));c['ch']=duel(P,c['p'],BASE);b=E['base']=fiche(P,BASE);b['note']=round(note(P,BASE),5);b['p']=BASE
  E['chance']=[round(w['pool'][0][0],4) for w in E['faux']]
def principal(dos,avant,apres,minutes):
  now=int(time.time()*1000)
  try:E=json.load(open(avant))
  except Exception:E={}
  if E.get('regle')!=REGLE:E={'regle':REGLE,'ne':now,'vrai':{'n':0,'pool':[]},'faux':[{'n':0,'pool':[]} for _ in range(FAUX)],'places':[],'direct':{},'hist':[]} # les règles du jeu ont changé : tout repart
  a=propre(cours(dos));g=gex() or E.get('_gex') or {};f='/tmp/monde.npy';np.save(f,a);json.dump(g,open(f+'.gex','w'));P=prepare(a,g);note(P,BASE) # compile une fois pour tous
  try:Q=prepare(recents(),g)
  except Exception as e:print('direct absent',repr(e)[:80]);Q=None
  direct(E,Q);n0=E['vrai']['n']
  T=[(f,0,minutes*60,E['vrai'],now)]+[(f,k+1,minutes*60,E['faux'][k],now+k+1) for k in range(FAUX)]
  with get_context('spawn').Pool(FAUX+1) as B:R=B.map(_monde,T,1)
  E['vrai'],E['faux']=R[0],R[1:];juge(E,P,now);E.update(t=int(time.time()*1000),fin=int(a[-1,0]),passe=E['vrai']['n']-n0)
  c=E['champ'];E['hist']=(E['hist']+[[now,E['vrai']['n'],c['note'],max(E['chance']),c['v']]])[-400:]
  json.dump(E,open(apres,'w'),separators=(',',':'));print(f"{E['passe']} essais, {[w['n'] for w in E['faux']]} sur les faux marchés");print('base',E['base']);print('champion',c);print('chance pure',E['chance'],'direct',{k:len(v) for k,v in E['direct'].items()})
REGLE=1 # à augmenter quand le moteur ou les choix changent
if __name__=='__main__':principal(sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]))
