"""Vérifications du banc sur des marchés inventés dont on connaît la réponse : python3 hft/essais.py"""
import gzip,json,os,tempfile,contextlib,io,numpy as np,banc
from convertit import convertit
T0=1_800_000_000_000
def fabrique(etapes):
    f=tempfile.mktemp(suffix='.gz')
    with gzip.open(f,'wt') as g:
        for l in etapes:g.write(json.dumps(l)+'\n')
    with contextlib.redirect_stdout(io.StringIO()):r=convertit(f,1.,.001)
    os.remove(f);return r
def livre(t,m,ec=1,q=1.):return[(t+100)*10**6,'l',[t,[[str(m-ec-i),str(q),1] for i in range(20)],[[str(m+ec+i),str(q),1] for i in range(20)]]]
def ech(t,s,p,q,k):return[(t+100)*10**6,'t',[[s,str(p),str(q),t,k]]]
# 1. Prix immobile, échanges plus gros que la file de chaque côté : on doit encaisser exactement le demi-écart moins les frais
E=[]
for i in range(1200):
    t=T0+i*500;E.append(livre(t,50000))
    if i>5:E.append(ech(t+200,'BA'[i%2],50001 if i%2==0 else 49999,3,i))
d,B=fabrique(E);b=banc.bilan(banc.joue(d,1.,.001,.00001,.0005,20,banc.teneur,0.,0.,1.,2.,100.,0.))
assert b['n']>500 and abs(b['capte_pb']-.2)<.005 and abs(b['frais_pb']-.1)<1e-6 and abs(b['net_pb']-.1)<.01,b
# 2. Personne n'échange : aucun ordre ne doit être exécuté
d,_=fabrique([livre(T0+i*500,50000,q=1+i%2) for i in range(600)]);assert banc.joue(d,1.,.001,0.,0.,20,banc.teneur,0.,0.,1.,2.,100.,0.)['num_trades'][-1]==0
# 3. Échanges trop petits pour vider la file devant nous : presque rien ne doit passer
E=[]
for i in range(600):
    t=T0+i*500;E.append(livre(t,50000,q=50.))
    if i>5:E.append(ech(t+200,'BA'[i%2],50001 if i%2==0 else 49999,.01,i))
d,_=fabrique(E);assert banc.joue(d,1.,.001,0.,0.,20,banc.teneur,0.,0.,1.,2.,100.,0.)['num_trades'][-1]==0
# 4. Le prix baisse sans arrêt : l'acheteur est servi juste avant chaque baisse, il doit perdre
E=[]
for i in range(600):
    t=T0+i*500;m=50000-i;E+=[livre(t,m),ech(t+200,'A',m-1,2,i)]
d,_=fabrique(E);b=banc.bilan(banc.joue(d,1.,.001,0.,0.,20,banc.teneur,0.,0.,3.,2.,100.,5.));assert b['a5s_pb']<-1 and b['net']<0,b
# 5. Preneur : aller-retour immobile = écart entier plus deux fois les frais
E=[]
for i in range(600):
    x=livre(T0+i*500,50000);x[2][1]=[[p,str(9+i%2),n] for p,q,n in x[2][1]];E.append(x)
d,_=fabrique(E);b=banc.bilan(banc.joue(d,1.,.001,.00015,.00045,20,banc.suiveur,.5,5.,1.,100.));assert b['n']>40 and abs(b['net_pb']+4.7)<.02,b
# 6. Conversion : le meilleur prix rejoué par l'outil est celui de l'enregistrement, même quand le prix saute et après une coupure
al=np.random.default_rng(3);E=[];m=50000
for i in range(3000):
    t=T0+i*250;m+=int(al.integers(-3,4))
    if i==1500:E.append([(t+50)*10**6,'x',None])
    if i%2==0 or 1500<=i<1502:E.append(livre(t,m,1+int(al.integers(0,2))))
    else:E.append([(t+100)*10**6,'b',[t,[str(m-1),'2',1],[str(m+1),'1',1]]])
d,B=fabrique(E)
from numba import njit
from hftbacktest import BacktestAsset,HashMapMarketDepthBacktest
@njit
def note(h,o):
    n=0
    while h.wait_next_feed(False,10**9) in(0,2) and n<len(o):
        x=h.depth(0);o[n,0]=h.current_timestamp;o[n,1]=x.best_bid;o[n,2]=x.best_ask;n+=1
    return o[:n]
h=HashMapMarketDepthBacktest([BacktestAsset().data(d).linear_asset(1.).constant_order_latency(0,0).risk_adverse_queue_model().no_partial_fill_exchange().trading_value_fee_model(0.,0.).tick_size(1.).lot_size(.001)]);o=note(h,np.full((len(d)+10,3),np.nan));h.close()
v={int(t):(a,b) for t,a,b in o};ok=sum(v.get(int(t)+0)==(a,b) or v.get(int(t))is not None and abs(v[int(t)][0]-a)<1e-6 and abs(v[int(t)][1]-b)<1e-6 for t,a,b in B);assert ok/len(B)>.999,(ok,len(B),o[:4],B[:3])
print('Banc HFT vérifié : 6 marchés inventés donnent la réponse attendue')
