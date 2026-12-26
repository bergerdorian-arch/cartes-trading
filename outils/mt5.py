"""Prépare l'historique MetaTrader pour le labo : python3 outils/mt5.py <dossier des CSV> <fichier de sortie>
Lit les bougies de 5 minutes de chaque marché (heure GMT) et les range en un seul fichier compact, lu par labo/cours.py. Seulement des prix, jamais de trades."""
import sys,lzma,numpy as np,pandas as pd
NOMS=dict(US_TECH100='nq',US_500='es',US_30='dj',XAUUSD='or');S,L=sys.argv[1:3];X={}
for n,k in NOMS.items():
    d=pd.read_csv(f'{S}/{n}/{n}_M5.csv',sep='\t');d.columns=[c.strip('<>') for c in d.columns]
    t=pd.to_datetime(d.DATE+' '+d.TIME,format='mixed').to_numpy('datetime64[m]').astype('int64');p=np.rint(d[['OPEN','HIGH','LOW','CLOSE']].to_numpy(float)*100).astype('int64')
    o,h,b,c=p.T;r=np.stack([np.diff(t,prepend=0),np.diff(o,prepend=0),h-o,o-b,c-o]).astype('int32')
    # relu et comparé avant d'être gardé
    q=np.cumsum(r[1],dtype='int64');assert (np.cumsum(r[0],dtype='int64')==t).all() and (np.stack([q,q+r[2],q-r[3],q+r[4]])==p.T).all()
    X[k]=r;print(n,k,len(t),d.DATE.iloc[0],d.DATE.iloc[-1])
with lzma.open(L,'wb',preset=9) as f:np.savez(f,**X)
