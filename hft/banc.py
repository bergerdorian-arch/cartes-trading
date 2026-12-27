"""Banc d'essai : rejoue le carnet et mesure ce qu'un petit robot aurait vraiment gagné. Délai de l'ordre, place dans la file et frais compris.
Toutes les mesures sont en points de base (pb) : 1 pb = 0,01 %, soit 1 centime pour 100 $ échangés."""
import numpy as np
from numba import njit
from hftbacktest import BacktestAsset,HashMapMarketDepthBacktest,Recorder,BUY,SELL,GTX,GTC,LIMIT
VENTE=1<<40;MS=1_000_000
@njit
def teneur(h,rec,mi_pb,biais,maxi,deseq,montant,garde):
    """Teneur de marché : un achat sous le prix, une vente au-dessus. mi_pb : distance au milieu (0 = au meilleur prix). biais : décalage par unité détenue, pour se vider (Avellaneda et Stoikov).
    deseq : ne cote pas du côté où le carnet pousse contre nous. garde : ne déplace un ordre que s'il est à plus de garde pb de sa place."""
    tk=h.depth(0).tick_size;lot=h.depth(0).lot_size
    while h.elapse(100*MS)==0:
        h.clear_inactive_orders(0);d=h.depth(0);b=d.best_bid_tick;a=d.best_ask_tick
        if a<=b or b<=0 or a>2**40:rec.record(h);continue
        m=(b+a)/2.;pos=h.position(0);q=max(np.round(montant/(m*tk)/lot)*lot,lot);u=pos/q
        r=m-biais*u*m/1e4;e=mi_pb*m/1e4;B=min(np.floor(r-e+1e-9),a-1.);A=max(np.ceil(r+e-1e-9),b+1.)
        if mi_pb==0.:B=min(B,float(b));A=max(A,float(a))
        qb=d.bid_qty_at_tick(b);qa=d.ask_qty_at_tick(a);im=(qb-qa)/(qb+qa) if qb+qa>0 else 0.
        fB=u<maxi-1e-6 and im>=-deseq;fA=u>-maxi+1e-6 and im<=deseq;okB=False;okA=False;g=garde*m/1e4;o=h.orders(0).values()
        while o.has_next():
            x=o.get()
            if x.side==BUY:
                if fB and abs(x.price_tick-B)<=g:okB=True
                elif x.cancellable:h.cancel(0,x.order_id,False);okB=True
                else:okB=True
            else:
                if fA and abs(x.price_tick-A)<=g:okA=True
                elif x.cancellable:h.cancel(0,x.order_id,False);okA=True
                else:okA=True
        if fB and not okB:h.submit_buy_order(0,np.uint64(int(B)),B*tk,q,GTX,LIMIT,False)
        if fA and not okA:h.submit_sell_order(0,np.uint64(int(A)+VENTE),A*tk,q,GTX,LIMIT,False)
        rec.record(h)
    return True
@njit
def suiveur(h,rec,seuil,tenue,sens,montant):
    """Preneur : quand le carnet penche fort d'un côté, le suit (sens 1) ou parie contre lui (sens -1) tout de suite, puis sort après `tenue` secondes."""
    tk=h.depth(0).tick_size;lot=h.depth(0).lot_size;n=0;sortie=0;attente=0
    while h.elapse(100*MS)==0:
        h.clear_inactive_orders(0);d=h.depth(0);b=d.best_bid_tick;a=d.best_ask_tick;t=h.current_timestamp
        if a<=b or b<=0 or a>2**40 or t<attente:rec.record(h);continue
        m=(b+a)/2.;pos=h.position(0);q=max(np.round(montant/(m*tk)/lot)*lot,lot);x=int(m*.002)+1
        if abs(pos)>lot/2:
            if t>=sortie:
                n+=1;attente=t+1500*MS
                if pos>0:h.submit_sell_order(0,np.uint64(n),(b-x)*tk,pos,GTC,LIMIT,False)
                else:h.submit_buy_order(0,np.uint64(n),(a+x)*tk,-pos,GTC,LIMIT,False)
        else:
            sb=0.;sa=0.
            for k in range(5*max(1,a-b)):sb+=d.bid_qty_at_tick(b-k);sa+=d.ask_qty_at_tick(a+k)
            im=(sb-sa)/(sb+sa) if sb+sa>0 else 0.
            if abs(im)>seuil:
                n+=1;attente=t+1500*MS;sortie=t+int(tenue*1000)*MS
                if im*sens>0:h.submit_buy_order(0,np.uint64(n),(a+x)*tk,q,GTC,LIMIT,False)
                else:h.submit_sell_order(0,np.uint64(n),(b-x)*tk,q,GTC,LIMIT,False)
        rec.record(h)
    return True
def joue(data,pas,lot,maker,taker,delai_ms,algo,*p,montant=100.):
    """Un essai. delai_ms : aller de l'ordre ; la réponse met autant. File d'attente prudente : les annulations devant nous ne nous font avancer qu'en partie."""
    a=BacktestAsset().data(data).linear_asset(1.0).constant_order_latency(int(delai_ms*MS),int(delai_ms*MS)).power_prob_queue_model(2.0).no_partial_fill_exchange().trading_value_fee_model(maker,taker).tick_size(pas).lot_size(lot)
    h=HashMapMarketDepthBacktest([a]);dur=(data['local_ts'].max()-data['local_ts'][data['local_ts']>0].min())/1e9;r=Recorder(1,int(dur*10)+1000)
    try:algo(h,r.recorder,*p)
    finally:h.close()
    return r.get(0)
def bilan(x,montant=100.):
    """Par ordre exécuté : ce que l'écart rapporte, ce que le prix reprend 5 s et 30 s après, les frais, et le résultat net."""
    x=x[np.isfinite(x['price'])&(x['price']>0)]
    if len(x)<100:return None
    pos=x['position'];d=np.diff(pos);i=np.flatnonzero(np.abs(d)>1e-12)+1;v=float(x['trading_value'][-1]-x['trading_value'][0]);n=int(x['num_trades'][-1]-x['num_trades'][0]);s=(x['timestamp'][-1]-x['timestamp'][0])/1e9
    eq=x['balance']+pos*x['price']-x['fee'];net=float(eq[-1]-eq[0]);fr=float(x['fee'][-1]-x['fee'][0])
    if not n or not v:return dict(n=0,h=s/3600,net=0.,net_pb=0.)
    m=x['price'];sg=np.sign(d[i-1]);q=np.abs(d[i-1]);cash=-(x['balance'][i]-x['balance'][i-1]);px=np.abs(cash/d[i-1]);R=dict(n=n,h=s/3600,volume=v,brut_pb=(net+fr)/v*1e4,frais_pb=fr/v*1e4,net_pb=net/v*1e4,net=net,pos_max=float(np.abs(pos*m).max()))
    for k,nom in((0,'capte'),(50,'a5s'),(300,'a30s')):
        j=np.minimum(i+k,len(m)-1);R[nom+'_pb']=float(np.average(sg*(m[j]-px)/px*1e4,weights=q))
    # erreur type : résultats par tranche de 5 minutes, seules les tranches comptent comme indépendantes
    p=eq[::3000];w=np.diff(p);R['tranches']=len(w);R['err_pb']=float(w.std(ddof=1)*len(w)**.5/v*1e4) if len(w)>3 else None;return R
