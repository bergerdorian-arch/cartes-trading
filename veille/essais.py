from setup import *
import guetteur as G
from datetime import date
T0=int(datetime(2026,12,30,11,0,tzinfo=PARIS).timestamp()*1000)
def suite(points,pas=MIN,fin=T0):
  """Bougies de 4 points d'amplitude qui passent par ces clôtures, la dernière commençant à fin."""
  n=len(points);return[(fin-(n-1-i)*pas,a,max(a,c)+2,min(a,c)-2,c,10.) for i,(a,c) in enumerate(zip([points[0]]+points,points))]
ligne=lambda a,b,n:[a+(b-a)*(i+1)/n for i in range(n)]
plat=[1000+(i%2) for i in range(200)]
base=plat+ligne(1000,1060,10)+ligne(1060,960,20)
def etat(p):
  m=suite(p);v=lambda d:suite([1000.]*200,d*MIN);return{'1m':m,'5m':v(5),'15m':v(15),'1h':v(60)}
bon=base+ligne(960,1025,12)+[1015]
r=G.cherche(etat(bon));assert len(r)==1 and r[0]['sens']==1 and r[0]['vue']=='1m' and r[0]['meche']==1062 and .6<r[0]['retour']<.8,r
assert not G.cherche(etat(bon[:-1])),'pas de confirmation'
assert not G.cherche(etat(base+ligne(960,1000,12)+[990])),'retour trop petit'
assert not [q for q in G.cherche(etat(base+ligne(960,1070,16)+[1058])) if q['meche']==1062],'mèche repassée'
assert not G.cherche(etat(plat+ligne(1000,1060,10)+ligne(1060,1040,8)+ligne(1040,1052,6)+[1046])),'départ trop petit'
l=G.cherche(etat([2000-x for x in bon]));assert len(l)==1 and l[0]['sens']==-1 and l[0]['meche']==938 and l[0]['prix']==985,l
assert G.cle(l[0])!=G.cle(r[0])
t,m,u=G.message(r[0],etat(bon),280,.3);assert'SHORT'in t and'1 342'in m and'GEX bas'in m and u.endswith(G.cle(r[0]))
t,m,u=G.message(l[0],etat([2000-x for x in bon]),None,None);assert'LONG'in t and'Prix Hyperliquid'in m
h=lambda *a:int(datetime(*a,tzinfo=PARIS).timestamp()*1000)
assert ouvert(h(2026,12,30,7)) and not ouvert(h(2026,12,30,22)) and not ouvert(h(2027,1,1,15)) and not ouvert(h(2027,1,2,15)) and not ouvert(h(2027,3,26,15))
assert paques(2027)==date(2027,3,28) and paques(2026)==date(2026,4,5)
assert silence(h(2026,12,30,15,35),[])and silence(h(2026,12,30,9,14),[]) and not silence(h(2026,12,30,15,45),[]) and not silence(h(2026,12,30,9,15),[])
assert silence(h(2027,3,16,14,35),[])=='ouverture de New York','les deux semaines où New York est à 5 heures de Paris'
n=suite([1000.]*120,fin=h(2026,12,30,16,2));assert silence(h(2026,12,30,16,3),n) is None
n[-2]=(n[-2][0],1000,1030,990,1000,9);assert silence(h(2026,12,30,16,3),n)=='news' and silence(h(2026,12,30,16,31),n) is None
G.lit=lambda u:'{"chart":{"result":[{"meta":{"regularMarketTime":%d,"regularMarketPrice":1300}}]}}'%(T0//1000-600)
m=suite([1020.]*60);assert G.ecart(m)==280 and G.ecart([(b[0]+60*MIN,*b[1:]) for b in m]) is None
# la boucle : une seule alerte, pas de répétition après un relais, un envoi raté est retenté
import types
envois=[];hor=[T0/1000+61];G.SUJET='x';E=etat(bon);rate=[1]
G.time=types.SimpleNamespace(time=lambda:hor[0],sleep=lambda s:hor.__setitem__(0,hor[0]+s))
G.bougies=lambda i,n,now=None:E[i];G.ecart=lambda m:280;G.gex=lambda:.3
def faux(t,m,l,p=4):
  if p==4 and rate:rate.pop();raise OSError
  envois.append((t,l.split('#')[1]))
G.envoie=faux;G.deja=lambda:{c for _,c in envois}
G.veille(4);assert [t for t,_ in envois]==['Veille en route','SHORT Nasdaq : setup confirmé'],envois
hor[0]=T0/1000+61;G.veille(3);assert len(envois)==2
print('essais de la veille : bons')
