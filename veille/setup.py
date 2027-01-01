"""Le setup de Dorian : gros sweep, départ, retour d'au moins 50 % sans repasser la mèche, clôture de confirmation. Aucun ordre n'est passé.
Une bougie = (t en ms, ouverture, haut, bas, clôture, volume). Seules des bougies terminées entrent ici."""
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
PARIS,NY,LONDRES=map(ZoneInfo,('Europe/Paris','America/New_York','Europe/London'))
MIN=60000
# sweep vu en : bougies dominées, départ minimum (en bougies moyennes), âge maximum (en bougies), bougie de confirmation (règle du 29/12/2026)
VUES={'1h':(48,4,96,'5m'),'15m':(96,8,200,'5m'),'5m':(120,10,200,'5m'),'1m':(120,10,180,'1m')}
DUREE={'1m':1,'5m':5,'15m':15,'1h':60}
RETOUR,LOIN,ATTENTE=.5,.35,8

def heure(t,z=PARIS):return datetime.fromtimestamp(t/1000,z)
def vente(b,sens):
  """Retourne les prix pour qu'un long se lise comme un short."""
  return b if sens>0 else [(x[0],-x[1],-x[3],-x[2],-x[4],x[5]) for x in b]

def meches(b,vue):
  """Sommets jamais repassés depuis, plus hauts que les D bougies d'avant : (indice, prix, bougie moyenne)."""
  D,_,mx,_=VUES[vue];r=[];haut=float('-inf')
  for j in range(len(b)-1,max(D,len(b)-1-mx)-1,-1):
    h=b[j][2]
    if h<=haut:continue
    haut=h
    if h>=max(x[2] for x in b[j-D:j]):r.append((j,h,sum(x[2]-x[3] for x in b[j-60:j])/min(60,j)))
  return r

def confirme(c,t0,t1,H,moy,dep,mini=3):
  """La dernière bougie de c confirme-t-elle le retour vers la mèche H, faite entre t0 et t1 ?"""
  dans=[i for i,x in enumerate(c) if t0<=x[0]<t1]
  if not dans:return None
  i=max(dans,key=lambda k:c[k][2]);e=len(c)-1;s=c[i+1:]
  if e-i<5 or max(x[2] for x in s)>H:return None
  ib=min(range(i,e),key=lambda k:c[k][3]);B=c[ib][3];d=H-B
  if d<dep*moy or e-ib<mini:return None
  ip=max(range(ib+1,e+1),key=lambda k:c[k][2]);P=c[ip][2];x=c[e]
  if e-ip>ATTENTE or ip-ib<mini-1 or P<B+RETOUR*d:return None
  if not(x[4]<c[e-1][3] and x[4]<x[1]) or (P-x[4])/d>LOIN:return None
  v=sorted(y[5] for y in c[max(0,e-20):e]);m=v[len(v)//2]
  return dict(tmeche=c[i][0],meche=H,bas=B,tbas=c[ib][0],depart=d,taille=d/moy,retour=(P-B)/d,pic=P,prix=x[4],t=x[0],volume=x[5]/m if m else 0)

def cherche(S):
  """S : bougies terminées par unité. Renvoie les setups confirmés par la toute dernière bougie, le plus grand départ d'abord."""
  r=[]
  for vue,(D,dep,_,conf) in VUES.items():
    if len(S[vue])<D+1 or len(S[conf])<30:continue
    for sens in(1,-1):
      b,c=vente(S[vue],sens),vente(S[conf],sens)
      for j,H,moy in meches(b,vue):
        if not moy:continue
        q=confirme(c,b[j][0],b[j][0]+DUREE[vue]*MIN,H,moy,dep)
        if q:
          for k in('meche','bas','pic','prix'):q[k]*=sens
          r.append(dict(q,sens=sens,vue=vue,conf=conf))
  r.sort(key=lambda q:-q['depart']);return r

def oppose(S,q):
  """Plus grand setup inverse dont la zone de retour (50 % et plus) contient le prix : le plus grand départ prime."""
  for vue in('1h','15m','5m'):
    D,dep,_,_=VUES[vue];b=vente(S[vue],-q['sens'])
    for j,H,moy in meches(b,vue):
      if len(b)-j<4:continue
      B=min(x[3] for x in b[j:]);d=H-B;p=-q['sens']*q['prix']
      if d>=dep*moy and d>q['depart'] and p>=B+RETOUR*d:return dict(depart=d,meche=-q['sens']*H,vue=vue)
  return None

def paques(a):
  g,c=a%19,a//100;h=(c-c//4-(8*c+13)//25+19*g+15)%30;i=h-h//28*(1-29//(h+1)*((21-g)//11));l=i-(a+a//4+i+2-c+c//4)%7
  m=3+(l+40)//44;return datetime(a,m,l+28-31*(m//4)).date()
def ouvert(t):
  """La veille notifie du lundi au vendredi, de 7 h à 22 h (Paris), hors grands jours fériés de la bourse."""
  d=heure(t);j=d.date()
  return d.weekday()<5 and 7<=d.hour<22 and (j.month,j.day) not in((1,1),(12,25)) and j!=paques(j.year)-timedelta(days=2)

def silence(t,m1):
  """Raison de se taire à l'instant t : ouverture, clôture de Wall Street, ou news qui secoue le marché (même règle que dans les essais)."""
  n,l,p=(heure(t,z) for z in(NY,LONDRES,PARIS));n,l,p=(x.hour*60+x.minute for x in(n,l,p))
  if p<15:return'reprise de minuit'
  if 480<=l<495:return'ouverture de Londres'
  if 570<=n<585:return'ouverture de New York'
  if 950<=n<965:return'clôture de Wall Street'
  if 505<=n<520:return'chiffres de 8 h 30 à New York'
  for h,d in((510,30),(600,30),(840,60),(870,60)):
    if h<=n<h+d:
      t0=t//MIN*MIN-(n-h)*MIN;av=sorted(x[2]-x[3] for x in m1 if t0-63*MIN<=x[0]<t0-3*MIN);ap=[x[2]-x[3] for x in m1 if t0<=x[0]<t0+2*MIN]
      if len(av)>=20 and ap and max(ap)>=4*av[len(av)//2]:return'news'
  return None

def vwap(m1,depuis):
  w=[x for x in m1 if x[0]>=depuis];v=sum(x[5] for x in w)
  return sum((x[2]+x[3]+x[4])/3*x[5] for x in w)/v if v else None
