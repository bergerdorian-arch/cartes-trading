"""Cours pour le test de rotation : python3 -I outils/rotation-cours.py <mt5.xz> <dossier de sortie>
Prix du courtier (4 marchés) et archives publiques de Binance (3 cryptos), bougies de 5 min regroupées en 15 min, 1 h, 4 h et 1 jour (heure UTC).
Même nettoyage que labo/cours.py. Sortie : <marché>-<bougie>.bin, six colonnes de nombres à la suite."""
import sys,os,io,lzma,time,zipfile,requests,numpy as np,pandas as pd
from concurrent.futures import ThreadPoolExecutor
MT,DOS=sys.argv[1:3];os.makedirs(DOS,exist_ok=True);M=60000;PAS={'5m':5*M,'15m':15*M,'1h':60*M,'4h':240*M,'1d':1440*M}
FIN=pd.Timestamp('2026-12-01',tz='UTC').timestamp()*1000 # dernier mois entier : novembre 2026
SEAU='https://s3-ap-northeast-1.amazonaws.com/data.binance.vision/data/spot/monthly/klines'
def net(a):
    a=a[np.isfinite(a).all(1)];a=a[(a[:,1:5].min(1)>0)&(a[:,0]<FIN)];a=a[np.argsort(a[:,0],kind='stable')];a=a[np.append(a[1:,0]!=a[:-1,0],True)]
    a[:,2]=a[:,1:5].max(1);a[:,3]=a[:,1:5].min(1);a=a[(a[:,2]>a[:,3])|(a[:,5]>0)];m=pd.Series(a[:,4]).rolling(5,center=True,min_periods=1).median().to_numpy();s=.06
    return a[(abs(a[:,4]/m-1)<s)&(a[:,2]/m<1+2*s)&(a[:,3]/m>1-2*s)]
def groupe(a,p):
    g=a[:,0]//p*p;d=np.flatnonzero(np.append(True,g[1:]!=g[:-1]));f=np.append(d[1:],len(a))-1
    return np.column_stack([g[d],a[d,1],np.maximum.reduceat(a[:,2],d),np.minimum.reduceat(a[:,3],d),a[f,4],np.add.reduceat(a[:,5],d)])
def pose(k,a,volume):
    a=net(a)
    for i,p in PAS.items():
        x=a if i=='5m' else groupe(a,p);x=x.copy()
        if not volume:x[:,5]=1
        x.T.astype(float).tofile(f'{DOS}/{k}-{i}.bin')
    j=np.diff(a[:,0]);print(k,len(a),pd.Timestamp(a[0,0],unit='ms'),pd.Timestamp(a[-1,0],unit='ms'),'plus grand trou (jours)',round(j.max()/864e5,1),flush=True)
def mois(s,j):
    for z in range(4):
        r=requests.get(f'{SEAU}/{s}/5m/{s}-5m-{j}.zip',timeout=60)
        if r.status_code in(403,404):return None
        if r.ok:
            Z=zipfile.ZipFile(io.BytesIO(r.content));a=pd.read_csv(Z.open(Z.namelist()[0]),header=None,usecols=range(6),dtype=str);a=a[a[0].str.isdigit()].astype(float).to_numpy();a[a[:,0]>1e14,0]//=1000;return a
        time.sleep(2**z)
    raise RuntimeError(s+j)
for k,r in np.load(io.BytesIO(lzma.open(MT).read())).items():
    t,o=np.cumsum(r[0],dtype='int64')*M,np.cumsum(r[1],dtype='int64');pose(k,np.column_stack([t,o/100,(o+r[2])/100,(o-r[3])/100,(o+r[4])/100,np.ones(len(t))]).astype(float),False)
MOIS=[f'{x:%Y-%m}' for x in pd.date_range('2017-08-01','2026-11-01',freq='MS')]
for k,s in dict(bt='BTCUSDT',et='ETHUSDT',so='SOLUSDT').items():
    with ThreadPoolExecutor(8) as ex:X=list(ex.map(lambda j:mois(s,j),MOIS))
    print(s,'mois absents',[j for j,x in zip(MOIS,X) if x is None and j>'2020-08']);pose(k,np.vstack([x for x in X if x is not None]),True)
