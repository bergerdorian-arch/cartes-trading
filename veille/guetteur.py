"""Surveille le Nasdaq et notifie le téléphone par ntfy quand le setup se confirme. Usage : guetteur.py MINUTES | rejoue | essai"""
import json,os,sys,time,urllib.request as U
from setup import *
NOM='xyz:XYZ100';SUJET=os.environ.get('NTFY_SUJET','').strip();NTFY='https://ntfy.sh'
GRAPHE='https://www.tradingview.com/chart/?symbol=VANTAGE%3ANAS100FT&interval='
def lit(u,corps=None,t=15):
  r=U.Request(u,None if corps is None else json.dumps(corps).encode(),{'Content-Type':'application/json','User-Agent':'Mozilla/5.0'})
  return U.urlopen(r,timeout=t).read().decode()
def bougies(i,n,now=None):
  now=now or int(time.time()*1000);d=DUREE[i]*MIN
  q=json.loads(lit('https://api.hyperliquid.xyz/info',{'type':'candleSnapshot','req':{'coin':NOM,'interval':i,'startTime':now-n*d,'endTime':now}}))
  return [(x['t'],*(float(x[k]) for k in'ohlcv')) for x in q if x['t']+d<=now]
def ecart(m1,ref=None):
  """Écart entre le contrat NQ de Chicago (à 1 ou 2 points de Vantage, 10 min de retard) et Hyperliquid, aux mêmes minutes."""
  try:
    ref=ref or m1[-1][0];f=ref//1000
    r=json.loads(lit(f'https://query1.finance.yahoo.com/v8/finance/chart/NQ%3DF?interval=1m&period1={f-5400}&period2={f+60}'))['chart']['result'][0]
    nq={t*1000:c for t,c in zip(r.get('timestamp',[]),r['indicators']['quote'][0].get('close',[])) if c}
    d=sorted(nq[x[0]]-x[4] for x in m1 if ref-45*MIN<=x[0]<=ref and x[0] in nq)
    return d[len(d)//2] if len(d)>=8 else None
  except Exception as e:print('écart indisponible',type(e).__name__);return None
def gex():
  """Rang du GEX de la veille sur un an : bas = le mouvement peut pousser."""
  try:
    v=[float(l.split(',')[3]) for l in lit('https://squeezemetrics.com/monitor/static/DIX.csv').strip().split('\n')[-252:]]
    return sum(x<v[-1] for x in v[:-1])/(len(v)-1)
  except Exception as e:print('GEX indisponible',type(e).__name__);return None
def p(x):return f'{x:,.0f}'.replace(',',' ')
def hm(t,ref):
  d=heure(t);return f'{d.hour} h {d.minute:02d}'+('' if d.date()==heure(ref).date() else f' le {d.day}/{d.month}')
def message(q,S,ec,g):
  o=ec or 0;m1=S['1m'];s=q['sens'];fin=q['t']+DUREE[q['conf']]*MIN
  sl=q['meche']+s*3;r=abs(sl-q['prix']);f=s*(q['prix']-q['bas'])
  L=[f"Mèche {p(q['meche']+o)} ({hm(q['tmeche'],fin)}), vue en {q['vue'].replace('m',' min').replace('1h','1 h')}",
     f"Départ {p(q['depart'])} points ({q['taille']:.0f} bougies moyennes), retour {q['retour']*100:.0f} %",
     f"Clôture {q['conf'].replace('m',' min')} à {p(q['prix']+o)}",
     f"SL derrière la mèche : {p(sl+o)} ({p(r)} points). Bout du départ : {p(q['bas']+o)} ({f/r:.1f}R)".replace('.',',')]
  v=q['volume'];L.append(('✅' if v>=2 else'⚠️')+f" Volume {v:.1f} fois la normale".replace('.',','))
  d=heure(fin);w=vwap(m1,int(d.replace(hour=0,minute=0,second=0,microsecond=0).timestamp()*1000));n=heure(fin,NY)
  if (n.hour,n.minute)>=(9,45):w=vwap(m1,int(n.replace(hour=9,minute=30,second=0,microsecond=0).timestamp()*1000)) or w
  if w:L.append(('✅' if s*(w-q['prix'])>0 else'⚠️')+f" VWAP {p(w+o)}")
  if g is not None:L.append('✅ GEX bas : ça peut pousser' if g<.5 else'⚠️ GEX haut : mouvement souvent freiné')
  a=oppose(S,q)
  if a:L.append(f"❌ Setup inverse plus grand ({p(a['depart'])} points, mèche {p(a['meche']+o)}) : prudence")
  L.append('Prix ramenés vers Vantage, à quelques points près.' if ec is not None else'Prix Hyperliquid : Vantage est souvent 270 à 290 points plus haut, regarde les heures.')
  return f"{'SHORT' if s>0 else'LONG'} Nasdaq : setup confirmé",'\n'.join(L),f"{GRAPHE}{DUREE[q['conf']]}#{cle(q)}"
def cle(q):return f"{'S' if q['sens']>0 else'L'}{q['tmeche']//(5*MIN)}"
def envoie(titre,texte,lien,prio=4):
  lit(NTFY,{'topic':SUJET,'title':titre,'message':texte,'click':lien,'priority':prio})
def deja():
  """Les alertes des 12 dernières heures, relues chez ntfy : un relais ne répète pas la même."""
  return {json.loads(l).get('click','').split('#')[-1] for l in lit(f'{NTFY}/{SUJET}/json?poll=1&since=12h').splitlines() if l}
N={'1m':1600,'5m':1300,'15m':330,'1h':170}
def veille(minutes):
  if not SUJET:print('::warning::secret NTFY_SUJET absent : la veille ne démarre pas');return
  fin=time.time()+minutes*60
  while not ouvert(int(time.time()*1000)):
    if not ouvert(int((time.time()+150*60)*1000)):print('marché fermé ou nuit');return
    time.sleep(60)
  try:vus=deja()
  except Exception as e:print('historique ntfy',type(e).__name__);vus=set()
  jour=heure(time.time()*1000).strftime('J%Y%m%d')
  if jour not in vus:
    try:envoie('Veille en route',"Je surveille ton setup sur le Nasdaq jusqu'à 22 h.",f'{GRAPHE}5#{jour}',1)
    except Exception as e:print('envoi',type(e).__name__)
  S={};g=gex();panne=0;prevenu=False;attente=[]
  while time.time()<fin and ouvert(int(time.time()*1000)):
    time.sleep(max(1,60-time.time()%60+4))
    try:
      for i in DUREE:
        if not S.get(i) or S[i][-1][0]+2*DUREE[i]*MIN<=time.time()*1000:S[i]=bougies(i,N[i]) or S.get(i,[])
      panne=0
      if time.time()*1000-S['1m'][-1][0]>10*MIN:raise ValueError('bougies arrêtées')
    except Exception as e:
      panne+=1;print('prix',type(e).__name__)
      if panne>=15 and not prevenu:
        try:envoie('Veille aveugle','Je ne reçois plus les prix depuis 15 minutes. Regarde toi-même en attendant.',f'{GRAPHE}5#panne',3);prevenu=True
        except Exception as e:print('envoi',type(e).__name__)
      continue
    if prevenu:prevenu=False
    now=int(time.time()*1000);tu=silence(now,S['1m'])
    for q in cherche(S):
      if now-q['t']-DUREE[q['conf']]*MIN>2*MIN or cle(q) in vus:continue # confirmation trop vieille ou déjà dite
      if tu:print(hm(now,now),'setup pendant',tu,': ignoré');continue
      vus.add(cle(q));attente.append((now,message(q,S,ecart(S['1m']),g)));print(hm(now,now),'alerte',q['vue'],cle(q))
    for a in attente[:]: # un envoi raté est retenté pendant 5 minutes
      try:envoie(*a[1]);attente.remove(a)
      except Exception as e:
        print('envoi',type(e).__name__)
        if now-a[0]>5*MIN:attente.remove(a)
def rejoue():
  """Repasse les derniers jours bougie par bougie, comme en direct, sans rien envoyer. Limite : environ 3,5 jours de M1."""
  A={i:bougies(i,5000) for i in DUREE};vus=set();r=[];t0=A['1m'][0][0]+300*MIN
  for x in A['5m']:
    for k in range(5):
      now=x[0]+(k+1)*MIN
      if not ouvert(now) or (k<4 and now<t0):continue
      S={}
      for i,b in A.items():
        d=DUREE[i]*MIN;f=min(len(b),max(0,(now-b[0][0])//d)) # bougies continues
        while f and b[f-1][0]+d>now:f-=1
        while f<len(b) and b[f][0]+d<=now:f+=1
        S[i]=b[max(0,f-N[i]):f]
      for q in cherche(S):
        if q['t']+DUREE[q['conf']]*MIN!=now or cle(q) in vus or silence(now,S['1m']):continue
        vus.add(cle(q));r.append((now,q,message(q,S,None,None)))
  return r,t0
if __name__=='__main__':
  a=sys.argv[1]
  if a=='essai':
    if not SUJET:sys.exit('secret NTFY_SUJET absent')
    m=bougies('1m',200);e=ecart(m);print('écart Vantage trouvé' if e is not None else'écart indisponible')
    envoie('Essai réussi',"Ton téléphone est bien branché. La prochaine alerte sera un vrai setup.",f'{GRAPHE}5#essai')
  elif a=='ecart':
    m=bougies('1m',4900);print('gex',gex())
    for h in(6,26,30,50):print('écart il y a',h,'h :',ecart(m,m[-1][0]-h*60*MIN))
  elif a=='rejoue':
    r,t0=rejoue();print('M1 depuis',heure(t0))
    for t,q,m in r:print('\n',heure(t).strftime('%a %d/%m %H:%M'),q['vue'],m[0]);print(m[1])
    print(len(r))
  else:veille(float(a))
  if a=='ecart':
    f=m[-1][0]//1000
    for n,q in(('NQ%3DF',f'interval=1m&period1={f-172800}&period2={f}'),('NQ%3DF',f'interval=5m&period1={f-400000}&period2={f}'),('NQH27.CME',f'interval=1m&period1={f-172800}&period2={f}'),('NQH27.CME','interval=1m&range=5d'),('QQQ','interval=1m&range=5d'),('MNQ%3DF',f'interval=1m&period1={f-172800}&period2={f}')):
      for hote in('query1','query2'):
        try:
          z=json.loads(lit(f'https://{hote}.finance.yahoo.com/v8/finance/chart/{n}?{q}'))['chart']['result'][0];t=z.get('timestamp',[]);print('DIAG',hote,n,q[:22],len(t),t[:1],t[-1:],z['meta'].get('regularMarketPrice'),z['meta'].get('exchangeDataDelayedBy'))
        except Exception as e:print('DIAG',hote,n,repr(e))
