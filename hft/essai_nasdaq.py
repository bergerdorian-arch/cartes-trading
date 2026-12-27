"""Essai à part, Nasdaq seul : les achats et ventes récents et le S&P 500 annoncent-ils le prix, et assez pour payer les frais ?
python3 hft/essai_nasdaq.py <dossier des enregistrements> <résultat.json>
On apprend sur le début (toutes les séances, sauf les 40 % de fin de la dernière), on choisit un réglage par famille, puis on le juge une seule fois sur cette fin."""
import sys,os,json,glob,gzip,contextlib,io,numpy as np
from multiprocessing import Pool
from numba import njit
from hftbacktest import BUY,GTX,GTC,LIMIT
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import banc
from convertit import convertit,lit
from lance import regles,photo
MS=1_000_000;PAS=100*MS;NQ,SP='xyz:XYZ100','xyz:SP500';HORIZONS=[1,5,30,60];DELAIS=[50,200,500];REF=200;PART=.6
BLOCS={'carnet':[0,1],'echanges':[2,3,4],'sp500':[5,6,7],'tout':list(range(8))};NOMS=['carnet','carnet 5 s','échanges 1 s','échanges 5 s','échanges 30 s','S&P 1 s','S&P 5 s','retard sur le S&P 30 s']
def suite(f):
    """Ce qui a été reçu, à l'heure de réception : meilleurs prix et quantités, puis échanges signés en dollars"""
    P=[];T=[];vu=set();ex=0
    for l,c,d in lit(f):
        if c=='t':
            for s,p,q,t,tid in d:
                if tid in vu or t*10**6<l-5*10**9:continue
                vu.add(tid);T.append((l,(1 if s=='B' else -1)*float(p)*float(q)))
        elif c in('l','b'):
            if d[0]<ex or not d[1] or not d[2]:continue
            ex=d[0];b,a=(d[1][0],d[2][0]) if c=='l' else(d[1],d[2]);P.append((l,float(b[0]),float(b[1]),float(a[0]),float(a[1])))
    return np.array(P),np.array(T or [(0,0.)])
def tableau(fn,fs):
    """Toutes les 100 ms : 8 mesures connues à cet instant, et le prix du milieu"""
    P,T=suite(fn);S,_=suite(fs);g=np.arange(max(P[0,0],S[0,0])+PAS,min(P[-1,0],S[-1,0]),PAS)
    v=lambda A,x:A[np.searchsorted(A[:,0],x,'right')-1];p=v(P,g);m=(p[:,1]+p[:,3])/2;s=v(S,g);ms=(s[:,1]+s[:,3])/2;im=(p[:,2]-p[:,4])/(p[:,2]+p[:,4])
    def recul(x,n):return np.concatenate([np.full(min(n,len(x)),x[0]),x[:-n]]) if n<len(x) else np.full(len(x),x[0])
    ci=np.cumsum(im);ct=np.concatenate([[0.],np.cumsum(T[:,1])]);F=lambda sec:ct[np.searchsorted(T[:,0],g,'right')]-ct[np.searchsorted(T[:,0],g-sec*1e9,'right')]
    ech=lambda sec:np.sign(F(sec))*np.log1p(np.abs(F(sec))/1e3);r=lambda x,n:np.log(x/recul(x,n))*1e4
    X=np.stack([im,(ci-recul(ci,50))/50,ech(1),ech(5),ech(30),r(ms,10),r(ms,50),r(ms,300)-r(m,300)],1);X[:300]=0.
    return g,X,m
def futur(m,h):
    """Mouvement en pb entre l'arrivée de l'ordre (200 ms) et h secondes plus tard"""
    n=len(m);i=np.minimum(np.arange(n)+2,n-1);j=np.minimum(i+h*10,n-1);y=np.log(m[j]/m[i])*1e4;y[max(0,n-h*10-2):]=np.nan;return y
def apprend(L,col,h):
    """Régression linéaire amortie. L : tableaux d'entraînement"""
    X=np.concatenate([x[:,col] for _,x,_ in L]);y=np.concatenate([futur(m,h) for *_,m in L]);k=np.isfinite(y);X=X[k];y=y[k];e=X.std(0);e[e==0]=1.;Z=X/e;w=np.linalg.solve(Z.T@Z+.01*len(Z)*np.eye(len(col)),Z.T@y);return w/e
def signal(t,col,w,accord):
    _,X,_=t;s=X[:,col]@w
    if accord:s=np.where((np.sign(X[:,3])==np.sign(s))&(np.sign(X[:,7])==np.sign(s)),s,0.) # échanges ET S&P 500 dans le même sens
    return s
@njit
def patient(h,rec,t0,sig,seuil,coupe,montant):
    """Ordres qui attendent. Entre au meilleur prix du côté du signal, sort au meilleur prix en face quand le signal n'y est plus. Au bout de `coupe` secondes, sort tout de suite."""
    tk=h.depth(0).tick_size;lot=h.depth(0).lot_size;n=0;debut=0;attente=0
    while h.elapse(100*MS)==0:
        h.clear_inactive_orders(0);d=h.depth(0);b=d.best_bid_tick;a=d.best_ask_tick;t=h.current_timestamp;k=(t-t0)//(100*MS)
        if a<=b or b<=0 or a>2**40 or t<attente:rec.record(h);continue
        s=sig[k] if 0<=k<len(sig) else 0.;m=(b+a)/2.;pos=h.position(0);q=max(np.round(montant/(m*tk)/lot)*lot,lot);cote=0;qq=q
        if abs(pos)<lot/2:
            debut=0
            if s>seuil:cote=1
            elif s<-seuil:cote=-1
        else:
            if debut==0:debut=t
            qq=abs(pos)
            if pos>0 and s<=seuil:cote=-1
            elif pos<0 and s>=-seuil:cote=1
        presse=debut>0 and t-debut>coupe*1000*MS;ouvert=False;o=h.orders(0).values()
        while o.has_next():
            x=o.get();sens=1 if x.side==BUY else -1;ouvert=True
            if (presse or sens!=cote or x.price_tick!=(b if sens>0 else a)) and x.cancellable:h.cancel(0,x.order_id,False)
        if not ouvert:
            n+=1
            if presse:
                e=int(m*.002)+1;attente=t+1500*MS
                if pos>0:h.submit_sell_order(0,np.uint64(n),(b-e)*tk,qq,GTC,LIMIT,False)
                else:h.submit_buy_order(0,np.uint64(n),(a+e)*tk,qq,GTC,LIMIT,False)
            elif cote>0:h.submit_buy_order(0,np.uint64(n),b*tk,qq,GTX,LIMIT,False)
            elif cote<0:h.submit_sell_order(0,np.uint64(n),a*tk,qq,GTX,LIMIT,False)
        rec.record(h)
    return True
@njit
def presse(h,rec,t0,sig,seuil,tenue,montant):
    """Ordres immédiats : entre dès que le signal dépasse le seuil, sort `tenue` secondes après"""
    tk=h.depth(0).tick_size;lot=h.depth(0).lot_size;n=0;sortie=0;attente=0
    while h.elapse(100*MS)==0:
        h.clear_inactive_orders(0);d=h.depth(0);b=d.best_bid_tick;a=d.best_ask_tick;t=h.current_timestamp;k=(t-t0)//(100*MS)
        if a<=b or b<=0 or a>2**40 or t<attente:rec.record(h);continue
        s=sig[k] if 0<=k<len(sig) else 0.;m=(b+a)/2.;pos=h.position(0);q=max(np.round(montant/(m*tk)/lot)*lot,lot);e=int(m*.002)+1;v=0
        if abs(pos)>lot/2:
            if t>=sortie:v=-1 if pos>0 else 1;q=abs(pos)
        elif abs(s)>seuil:v=1 if s>0 else -1;sortie=t+int(tenue*1000)*MS
        if v:
            n+=1;attente=t+1500*MS
            if v>0:h.submit_buy_order(0,np.uint64(n),(a+e)*tk,q,GTC,LIMIT,False)
            else:h.submit_sell_order(0,np.uint64(n),(b-e)*tk,q,GTC,LIMIT,False)
        rec.record(h)
    return True
ALGO={'patient':patient,'presse':presse}
def tache(a):
    f,R,delai,algo,sig,t0,seuil,duree=a
    return banc.bilan(banc.joue(np.load(f)['data'],*R,delai,ALGO[algo],t0,sig,seuil,duree,100.))
def tache_base(a):
    f,R,delai,p=a;return banc.bilan(banc.joue(np.load(f)['data'],*R,delai,banc.teneur,p[0],p[1],p[2],p[3],100.,p[4]))
def somme(L):
    L=[x for x in L if x and x.get('n')]
    if not L:return None
    v=sum(x['volume'] for x in L);r={k:round(sum(x[k]*x['volume'] for x in L)/v,3) for k in('net_pb','brut_pb','frais_pb','capte_pb','a5s_pb','a30s_pb')};e=[x.get('err_pb') for x in L]
    r.update(n=sum(x['n'] for x in L),net=round(sum(x['net'] for x in L),3),err_pb=round(sum((y*x['volume'])**2 for y,x in zip(e,L))**.5/v,3) if all(e) else None);return r
note=lambda r:-99. if not r or r['n']<30 else r['net_pb']-(r['err_pb'] or 1.)
def morceau(fn,fs,R,nom,c0=None,c1=None):
    """Données du banc et tableau, entre deux instants. L'heure du banc peut être décalée : on recale le tableau dessus."""
    with contextlib.redirect_stdout(io.StringIO()):d,B=convertit(fn,R[0],R[1])
    dec=int(d['local_ts'][d['local_ts']>0].min()-B[0,0]);g,X,m=tableau(fn,fs);k=np.ones(len(g),bool)
    if c1:d=d[d['local_ts']<c1+dec];k&=g<c1
    if c0:d=photo(d,c0+dec,R[0]);k&=g>=c0
    f=f'/tmp/en/{nom}.npz';np.savez(f,data=d);return dict(f=f,t0=int(g[k][0])+dec,t=(g[k],X[k],m[k]))
def etudie(app,jug,R,P):
    """Rend la mesure des signaux et le jugement des robots"""
    out=dict(signaux={},robots={});S={}
    LA=[x['t'] for x in app];J=jug['t']
    for nom,col in BLOCS.items():
        for h in HORIZONS:
            w=apprend(LA,col,h);s=signal(J,col,w,False);y=futur(J[2],h);k=np.isfinite(y);s1=s[k];y=y[k];q=np.quantile(np.abs(s1),.99);f=np.abs(s1)>=q
            out['signaux'][f'{nom} {h}s']=dict(corr=round(float(np.corrcoef(s1,y)[0,1]),3) if s1.std()>0 and y.std()>0 else None,fort1pct_pb=round(float((np.sign(s1)*y)[f].mean()),3),bouge_pb=round(float(np.abs(y).mean()),3),poids={NOMS[c]:round(float(z),4) for c,z in zip(col,w)} if nom=='tout' else None)
            if h in(5,30):S[nom,h]=(col,w,False)
            if h in(5,30) and nom=='tout':S['accord',h]=(col,w,True)
    T=[]
    for (nom,h),(col,w,ac) in S.items():
        a=np.concatenate([np.abs(signal(t,col,w,ac)) for t in LA]);a=a[a>0]
        for u in(.5,.8,.95,.99):
            z=float(np.quantile(a,u)) if len(a) else 1.
            for al,du in [('patient',60),('patient',300),('presse',30),('presse',120)]:T.append((nom,h,u,z,al,du))
    A=[(x['f'],R,REF,al,signal(x['t'],*S[nom,h]),x['t0'],z,du) for nom,h,u,z,al,du in T for x in app];r=P.map(tache,A,chunksize=2);n=len(app);out['essais']=len(T);M={}
    for i,p in enumerate(T):
        y=somme(r[i*n:i*n+n]);c=(p[0],p[4])
        if c not in M or note(y)>note(M[c][0]):M[c]=(y,p)
    # chaque famille est jugée une fois, avec trois délais, puis avec le même signal décalé dans le temps, 8 décalages réunis (hasard)
    V=[];cles=list(M)
    for c in cles:
        nom,h,u,z,al,du=M[c][1];s=signal(J,*S[nom,h]);V+=[(jug['f'],R,dl,al,s,jug['t0'],z,du) for dl in DELAIS]+[(jug['f'],R,REF,al,np.roll(s,len(s)*j//9),jug['t0'],z,du) for j in range(1,9)]
    r=P.map(tache,V)
    for i,c in enumerate(cles):
        L=r[11*i:11*i+11];y=[somme([x]) for x in L[:3]]+[somme(L[3:])];out['robots'][' '.join(c)]=dict(reglage=M[c][1],appris=M[c][0],juge=dict(zip(map(str,DELAIS),y[:3])),hasard=y[3])
    B=[(0.,.1,1.,2.,.3),(1.,.1,4.,.8,2.)];out['robot_actuel']=[dict(reglage=p,juge=somme([x])) for p,x in zip(B,P.map(tache_base,[(jug['f'],R,REF,p) for p in B]))]
    return out
def invente(dos,avance,graine):
    """Marché inventé : le S&P 500 bouge, le Nasdaq suit `avance` ms plus tard (0 : aucun lien)"""
    al=np.random.default_rng(graine);os.makedirs(dos,exist_ok=True);T0=1_800_000_000_000;n=36000;sp=np.cumsum(al.choice([-4,0,0,0,0,0,0,0,0,4],n));au=np.cumsum(al.choice([-4,0,0,0,0,0,0,0,0,4],n));k=avance//250;nq=np.concatenate([np.zeros(k,int),sp[:n-k]]) if avance else au
    for nom,x in((NQ,nq),(SP,sp)):
        with gzip.open(f"{dos}/{nom.replace(':','_')}.jsonl.gz",'wt') as g:
            for i in range(n):
                t=T0+i*250;m=20000+int(x[i])*5;r=(t+50)*10**6;g.write(json.dumps([r,'l',[t,[[str(m-1-j),'1',1] for j in range(5)],[[str(m+1+j),'1',1] for j in range(5)]]])+'\n')
                g.write(json.dumps([r+10**6,'t',[['BA'[i%2],str(m+1 if i%2==0 else m-1),'2',t+1,i]]])+'\n')
    return dos
def fichiers(x):return[f"{x}/{m.replace(':','_')}.jsonl.gz" for m in(NQ,SP)]
def seances(S,R,P):
    app=[]
    for i,x in enumerate(S):
        fn,fs=fichiers(x);n=f'{i}'
        if i<len(S)-1:app.append(morceau(fn,fs,R,n));continue
        g=tableau(fn,fs)[0];c=int(g[0]+(g[-1]-g[0])*PART);app.append(morceau(fn,fs,R,n+'a',None,c));jug=morceau(fn,fs,R,n+'b',c,None)
    return app,jug,etudie(app,jug,R,P)
def verifie(P):
    """Le robot doit gagner quand le S&P 500 annonce vraiment le Nasdaq, et rien trouver quand il n'y a aucun lien"""
    R=(1.,.001,.00003,.00009);o=[seances([invente(f'/tmp/en/inv{a}',a,7)],R,P)[2] for a in(2000,0)]
    a,b=[x['robots']['sp500 presse'] for x in o];c=[x['signaux']['sp500 1s']['corr'] for x in o]
    print('marché inventé, lien puis aucun lien : corrélation',c,'net',a['juge']['200'],b['juge']['200'],'hasard',a['hasard'])
    assert c[0]>.3 and abs(c[1])<.1 and a['juge']['200']['net_pb']>1 and a['hasard']['net_pb']<0 and (not b['juge']['200'] or b['juge']['200']['net_pb']<.5)
def main():
    dos,res=sys.argv[1:3];os.makedirs('/tmp/en',exist_ok=True)
    S=sorted({os.path.dirname(f) for f in glob.glob(dos+'/**/fiche.json',recursive=True)},key=lambda x:json.load(open(x+'/fiche.json')).get('debut',0.))
    S=[x for x in S if all(os.path.exists(f) for f in fichiers(x))];R=regles(json.load(open(S[-1]+'/fiche.json')),NQ)
    with Pool(os.cpu_count()) as P:
        verifie(P);app,jug,o=seances(S,R,P)
    o.update(seances=len(S),frais_pb=[round(R[2]*1e4,2),round(R[3]*1e4,2)],heures_apprises=round(sum(len(x['t'][0]) for x in app)/36000,2),heures_jugees=round(len(jug['t'][0])/36000,2),debut_jugement=int(jug['t'][0][0]//10**6),fin_jugement=int(jug['t'][0][-1]//10**6))
    json.dump(o,open(res,'w'),indent=1,ensure_ascii=False);print(json.dumps(o,ensure_ascii=False))
if __name__=='__main__':main()
