"""Transforme l'enregistrement brut en données HftBacktest : les photos du carnet (20 niveaux, environ deux par seconde), complétées par chaque changement du meilleur prix, et tous les échanges."""
import gzip,json,numpy as np
from hftbacktest import DEPTH_EVENT,DEPTH_CLEAR_EVENT,TRADE_EVENT,BUY_EVENT,SELL_EVENT,event_dtype
from hftbacktest.data import correct_event_order,correct_local_timestamp,validate_event_order
def lit(f):
    with gzip.open(f,'rt') as g:
        try:
            for l in g:
                try:yield json.loads(l)
                except ValueError:pass
        except EOFError:pass
def convertit(f,pas,lot,base=1_000_000):
    """Rend (données, meilleurs prix bruts vus). Une coupure vide le carnet : rien n'est exécuté sur un carnet périmé."""
    R=[];C=[{},{}];vu=set();B=[];der=0;ex=0;T=lambda p:round(float(p)/pas)
    def pose(k,t,q,e,l):
        q=round(float(q)/lot)*lot;c=C[k]
        if q>0:
            if c.get(t)!=q:c[t]=q;R.append((DEPTH_EVENT|(SELL_EVENT if k else BUY_EVENT),e,l,t*pas,q,0,0,0.))
        elif t in c:del c[t];R.append((DEPTH_EVENT|(SELL_EVENT if k else BUY_EVENT),e,l,t*pas,0.,0,0,0.))
    premier=True
    for l,c,d in lit(f):
        if c=='x':premier=True;continue
        if c=='t':
            if premier:continue # les échanges renvoyés à la connexion datent d'avant le carnet
            for s,p,q,t,tid in d:
                if tid in vu or t*10**6<der:continue
                vu.add(tid);R.append((TRADE_EVENT|(BUY_EVENT if s=='B' else SELL_EVENT),t*10**6,l,T(p)*pas,float(q),0,0,0.))
            continue
        e=d[0]*10**6
        if e<ex:continue # message en retard sur un plus récent
        ex=e
        if c=='l':
            if premier:
                for k in(0,1):
                    if C[k]:bout=min(C[k]) if k==0 else max(C[k]);R.append((DEPTH_CLEAR_EVENT|(SELL_EVENT if k else BUY_EVENT),e,l,bout*pas,0.,0,0,0.));C[k].clear()
                premier=False;der=e
            N=[{T(p):q for p,q,_ in d[1+k]} for k in(0,1)]
            for k in(0,1): # d'abord ce qui disparaît, pour que le carnet ne se croise jamais
                for t in [t for t in C[k] if t not in N[k]]:pose(k,t,0,e,l)
            for k in(0,1):
                for t,q in N[k].items():pose(k,t,q,e,l)
        elif c=='b' and not premier:
            for k in(0,1):
                x=d[1+k]
                if not x:continue
                t=T(x[0]);
                for y in [y for y in C[k] if(y>t if k==0 else y<t)]:pose(k,y,0,e,l)
                for y in [y for y in C[1-k] if(y<=t if k==0 else y>=t)]:pose(1-k,y,0,e,l)
                pose(k,t,x[1],e,l)
        if C[0] and C[1]:B.append((l,max(C[0])*pas,min(C[1])*pas))
    a=np.array(R,dtype=event_dtype);correct_local_timestamp(a,base);a=correct_event_order(a,np.argsort(a['exch_ts'],kind='mergesort'),np.argsort(a['local_ts'],kind='mergesort'));validate_event_order(a);return a,np.array(B)
