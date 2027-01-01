"""Le setup de Dorian (gros sweep, départ, retour, confirmation) rejoué bougie par bougie, avec des réglages qu'on peut changer.
Rien ne regarde le futur : chaque décision est prise à la clôture d'une bougie de 1 minute. Aucun ordre réel."""
import numpy as np,pandas as pd
from numba import njit
MIN=60000;FRAIS=7e-5 # aller-retour, écart compris
# réglage -> valeurs possibles. Les listes sont fermées : le chercheur combine, il n'invente pas.
CHOIX=dict(
 D=[60,120,240,480],dep=[7,8,10,12,15,20],depmax=[20,30,99],ret=[.4,.5,.6,.7,.8],retmax=[.7,.8,.9,1.],loin=[.2,.35,.5],
 att=[4,8,15],mx=[90,180,300],conf=[1,5,15],sl=[0,1],marge=[.2,.5,1.,2.],tp=[1.5,2.,2.5,3.,4.,5.,6.,-1.,-2.],be=[0.,1.,1.5,2.],
 duree=[120,240,480,900],heures=[0,1,2,3,4],tend=[0,1,2,3,4],vite=[0,20,45],agite=[0,1,2],gex=[0,1,2],dom=[0,1],sens=[0]) # toujours short et long : sinon il suffirait de suivre la hausse de ces années
CLES=list(CHOIX)
BASE=dict(D=120,dep=10,depmax=99,ret=.5,retmax=1.,loin=.35,att=8,mx=180,conf=1,sl=0,marge=.2,tp=3.,be=0.,duree=480,heures=0,tend=0,vite=0,agite=0,gex=0,dom=1,sens=0)
vec=lambda p:np.array([float(p[k]) for k in CLES])

def propre(a):
  """Enlève le week-end et la pause de 17 h à New York, pour que toutes les sources se ressemblent."""
  n=pd.DatetimeIndex(pd.to_datetime(a[:,0],unit='ms',utc=True)).tz_convert('America/New_York');h,j=n.hour,n.dayofweek
  return a[np.asarray(~((h==17)|(j==5)|((j==4)&(h>=17))|((j==6)&(h<18))))]
def faux(a,graine):
  """Le même marché à pile ou face : chaque bougie garde sa taille et son heure, mais son sens est tiré au sort. Aucun setup ne peut y marcher."""
  s=np.random.default_rng(graine).integers(0,2,len(a))*2-1;l=np.log(a[:,1:5]);p=np.r_[l[0,0],l[:-1,3]];p=np.where(np.r_[True,np.diff(a[:,0])>20*MIN],l[:,0],p)
  g=l-p[:,None];c=np.cumsum(g[:,3]*s)+l[0,0];av=np.r_[l[0,0],c[:-1]];o=av+g[:,0]*s;h=np.where(s>0,av+g[:,1],av-g[:,2]);b=np.where(s>0,av+g[:,2],av-g[:,1])
  return np.column_stack([a[:,0],np.exp(np.column_stack([o,h,b,c])),a[:,5:]])
def prepare(a,gex=None):
  """Tout ce qui ne dépend pas des réglages. a : lignes [t, o, h, b, c]. gex : {jour UTC: rang de la veille}."""
  t=a[:,0];i=pd.DatetimeIndex(pd.to_datetime(t,unit='ms',utc=True));pa=i.tz_convert('Europe/Paris');ny=i.tz_convert('America/New_York');lo=i.tz_convert('Europe/London')
  m=lambda x:np.asarray(x.hour*60+x.minute);M,N,L=m(pa),m(ny),m(lo);O,H,B,C=a[:,1:5].T;r=pd.Series(H-B);A=r.ewm(span=60).mean().values
  # moments interdits : 15 minutes aux ouvertures, clôture de Wall Street, et les publications qui secouent vraiment le marché
  bad=((L>=480)&(L<495))|((N>=570)&(N<585))|((N>=1080)&(N<1095))|((N>=950)&(N<965));md=r.rolling(60,min_periods=20).median().shift(3).values
  for h,d in((510,30),(600,30),(840,60),(870,60)):
    for j in np.flatnonzero(N==h):
      if r.values[j:j+2].max()>=4*md[j]:
        k=np.arange(j,min(j+d,len(t)));bad[k[t[k]<t[j]+d*MIN]]=True
  ses=np.zeros(len(t),np.int64) # 1 matin (9 h - 14 h 30), 2 après-midi de New York (jusqu'à 18 h), 3 soir, 0 nuit ; heures de Paris
  ses[(M>=540)&(M<870)]=1;ses[(M>=870)&(M<1080)]=2;ses[(M>=1080)&(M<1320)]=3
  s=pd.Series(C);moy=[s.rolling(k,min_periods=k//2).mean().values for k in(480,1440)]
  v=pd.Series(A);ag=(v/v.rolling(7200,min_periods=600).median()).fillna(1).values
  g=np.full(len(t),-1.)
  if gex:
    j=(t//86400000).astype(int);u,inv=np.unique(j,return_inverse=True);d=sorted(gex);z=np.searchsorted(d,u)-1;g=np.array([gex[d[k]] if k>=0 and x-d[k]<6 else -1. for k,x in zip(z,u)])[inv]
  cass={}
  for c in(1,5,15):
    k=t//(c*MIN);fin=np.r_[k[1:]!=k[:-1],True] if c>1 else np.ones(len(t),bool)
    if c>1:fin&=(t//MIN)%c==c-1
    de=np.flatnonzero(np.r_[True,k[1:]!=k[:-1]]);q=np.cumsum(np.r_[True,k[1:]!=k[:-1]])-1;o=O[de][q];lb=np.minimum.reduceat(B,de);hh=np.maximum.reduceat(H,de);pb=np.r_[-np.inf,lb][q];ph=np.r_[np.inf,hh][q]
    cass[c]=(fin&(C<pb)&(C<o),fin&(C>ph)&(C>o))
  trou=np.r_[False,np.diff(t)>180*MIN];X=[] # week-end ou jour férié : le setup est oublié
  for x in(1,-1):
    o,h,b,c=(O,H,B,C) if x>0 else(-O,-B,-H,-C);k=pd.Series(h)
    hm={D:k.rolling(D,min_periods=D).max().values for D in CHOIX['D']}
    X.append(dict(x=x,o=o,h=h,b=b,c=c,hm=hm,cf={q:cass[q][0 if x>0 else 1] for q in cass},moy=[y*x for y in moy]))
  return dict(t=t,A=A,bad=bad,ses=ses,ag=ag,g=g,trou=trou,X=X,an=np.asarray(pa.year*2+(pa.month>6)))

@njit(cache=True,nogil=True)
def _joue(t,o,h,b,c,A,hm,cf,bad,ses,ag,g,trou,m0,m1,p,x,debut):
  D,dep,depmax,ret,retmax,loin,att,mx,_,sl,marge,tp,be,duree,heures,tend,vite,agite,gex,dom,_2=p
  n=len(c);I=[];F=[];R=[];K=[];der=-1;D=int(D)
  for j in range(max(debut,D),n-2):
    if h[j]<hm[j] or h[j+1]>h[j]:continue
    H=h[j];bas=b[j];ib=j;pic=-1e18;ip=j;at=A[j]
    for q in range(j+1,min(j+int(mx),n)):
      if h[q]>H or trou[q]:break
      if b[q]<bas:bas=b[q];ib=q;pic=-1e18;ip=q;continue
      if h[q]>pic:pic=h[q];ip=q
      d=H-bas
      if d<dep*at or q-ib<3 or pic<bas+ret*d or not cf[q] or q-ip>att:continue
      if q<=der:break
      # première confirmation : on prend ou on laisse, une seule chance par mèche
      der=q
      if d>depmax*at or pic>bas+retmax*d or (pic-c[q])/d>loin or bad[q]:break
      s=ses[q]
      if (heures==1 and s==0) or (heures==2 and s!=1) or (heures==3 and s!=2) or (heures==4 and s!=2 and s!=3):break
      if tend==1 and c[q]>m1[q] or tend==2 and c[q]<m1[q] or tend==3 and c[q]>m0[q] or tend==4 and c[q]<m0[q]:break
      if vite>0 and ib-j>vite:break
      if agite==1 and ag[q]>1 or agite==2 and ag[q]<1:break
      if gex>0 and g[q]>=0 and (gex==1 and g[q]>=.5 or gex==2 and g[q]<.5):break
      if dom>0: # un creux plus dominant que le sommet, c'est le setup inverse
        a1=0
        while a1<1500 and j-1-a1>=0 and h[j-1-a1]<=H:a1+=1
        a2=0
        while a2<1500 and ib-1-a2>=0 and b[ib-1-a2]>=bas:a2+=1
        if a2>a1:break
      e=c[q];st=(H if sl==0 else pic)+marge*A[q];px=abs(e);rk=st-e;mini=1.6e-4*px
      if rk<mini:
        if sl==0:break
        rk=mini;st=e+rk
      ob=e-tp*rk if tp>0 else (bas if tp==-1 else bas-.27*d)
      if e-ob<.5*rk:ob=e-.5*rk
      y=-99.;cur=st;k=q
      for k in range(q+1,min(q+1+int(duree),n)):
        if h[k]>=cur:y=(e-max(cur,o[k]))/rk;break
        if b[k]<=ob:y=(e-ob)/rk;break
        if be>0 and b[k]<=e-be*rk:cur=min(cur,e)
      if y==-99. and k-q>=int(duree):y=(e-c[k])/rk
      I.append(q);F.append(k);R.append(y-FRAIS*px/rk if y>-99. else -99.);K.append(rk);break
  return np.array(I,dtype=np.int64),np.array(F,dtype=np.int64),np.array(R,dtype=np.float64),np.array(K,dtype=np.float64)
def joue(P,p,debut=0):
  """-> (indice d'entrée, R net, sens, indice de sortie, risque en points). R = -99 : pas encore fini."""
  v=vec(p);l=[]
  for X in P['X']:
    if p['sens'] and (p['sens']==1)!=(X['x']>0):continue
    i,f,r,k=_joue(P['t'],X['o'],X['h'],X['b'],X['c'],P['A'],X['hm'][p['D']],X['cf'][p['conf']],P['bad'],P['ses'],P['ag'],P['g'],P['trou'],X['moy'][0],X['moy'][1],v,X['x'],debut);l.append((i,r,np.full(len(i),X['x']),f,k))
  z=[np.concatenate(q) for q in zip(*l)];o=np.argsort(z[0],kind='stable');return tuple(q[o] for q in z)
def bilan(t,r):
  """Nombre, gain moyen, marge d'erreur. Les trades d'un même jour se ressemblent : on compte la marge par jour, pas par trade."""
  n=len(r)
  if n<2:return n,float(r.mean()) if n else 0.,9.
  m=r.mean();_,j=np.unique(t//86400000,return_inverse=True);s=np.bincount(j,r-m);return n,float(m),float(np.sqrt((s*s).sum())/n)
