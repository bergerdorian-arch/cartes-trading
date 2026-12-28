"""Cours du labo, gardés dans le dossier donné, heure UTC.
<marché>-1h.json et -1d.json : lignes [t, o, h, b, c, v]. <marché>-1m, -5m, -15m, -5s, -15s .bin : six colonnes de nombres à la suite.
HistData.com (bougies d'une minute depuis 2010, et chaque prix acheteur et vendeur pour les bougies de 5 s), Yahoo Finance (contrats à terme, devises, et tout ce qui est récent), archives publiques de Binance (cryptos), Hyperliquid (cryptos, dernières heures).
S'il est là, mt5.xz (prix du courtier de Dorian, voir outils/mt5.py, chiffré dans labo/mt5.enc) remplace HistData sur sa période, à partir de 5 minutes."""
import sys,os,json,time,io,math,zipfile,lzma,datetime as dt,requests,numpy as np,pandas as pd
DOS=sys.argv[1];os.makedirs(DOS,exist_ok=True);NOW=time.time()*1000;H=3600000;J=24*H;U=dt.timezone.utc;AN=dt.datetime.now(U)
YF=dict(nq='NQ=F',es='ES=F',dj='YM=F',jp='NKD=F',ag='SI=F',cu='HG=F',pt='PL=F',pd='PA=F',cl='CL=F',bz='BZ=F',ng='NG=F',ho='HO=F',eu='EURUSD=X',gb='GBPUSD=X',jy='JPY=X');YF['or']='GC=F'
HD=dict(nq='NSXUSD',es='SPXUSD',ag='XAGUSD',cl='WTIUSD',bz='BCOUSD',eu='EURUSD',gb='GBPUSD',jy='USDJPY');HD['or']='XAUUSD'
BIN=dict(bt='BTCUSDT',et='ETHUSDT',so='SOLUSDT')
MAXI={'5s':300000,'15s':150000,'1m':220000,'5m':300000,'15m':230000,'1h':10**7,'1d':10**7};PAS={'5s':5000,'15s':15000,'1m':60000,'5m':300000,'15m':900000,'1h':H,'1d':J}
VIDE=np.zeros((0,6));panne=[];ME={}
try:ME=json.load(open(f'{DOS}/meta.json'))
except Exception:pass
def lis(n):
    try:
        if os.path.exists(f'{DOS}/{n}.bin'):return np.fromfile(f'{DOS}/{n}.bin').reshape(6,-1).T
        return np.array(json.load(open(f'{DOS}/{n}.json')),float).reshape(-1,6)
    except Exception:return VIDE
def net(a,i,tout=False):
    """Trie, enlève les doublons (le dernier gagne), les bougies pas finies, les bougies vides et les prix absurdes isolés"""
    p=PAS[i];a=a[np.isfinite(a).all(1)];a=a[(a[:,1:5].min(1)>0)&(a[:,0]+p<=NOW)]
    if not len(a):return a
    a=a[np.argsort(a[:,0],kind='stable')];a=a[np.append(a[1:,0]!=a[:-1,0],True)];a[:,2]=a[:,1:5].max(1);a[:,3]=a[:,1:5].min(1);a=a[(a[:,2]>a[:,3])|(a[:,5]>0)]
    m=pd.Series(a[:,4]).rolling(5,center=True,min_periods=1).median().to_numpy();s=.25 if i in('1h','1d') else .06;return a[(abs(a[:,4]/m-1)<s)&(a[:,2]/m<1+2*s)&(a[:,3]/m>1-2*s)][0 if tout else -MAXI[i]:]
def pose(n,a,i,js=False):
    a=net(a,i)
    if len(a):
        if js:json.dump([[int(x[0]),*(float(f'{y:.7g}') for y in x[1:])] for x in a],open(f'{DOS}/{n}.json','w'),separators=(',',':'))
        else:a.T.astype(float).tofile(f'{DOS}/{n}.bin')
    return a
def groupe(a,i):
    if not len(a):return a
    g=a[:,0]//PAS[i]*PAS[i];d=np.flatnonzero(np.append(True,g[1:]!=g[:-1]));f=np.append(d[1:],len(a))-1
    return np.column_stack([g[d],a[d,1],np.maximum.reduceat(a[:,2],d),np.minimum.reduceat(a[:,3],d),a[f,4],np.add.reduceat(a[:,5],d)])
def telecharge(u):
    for z in range(3):
        try:
            r=requests.get(u,headers={'User-Agent':'Mozilla/5.0'},timeout=60)
            if r.status_code==404:return None
            if r.ok:return r.content
        except Exception:pass
        time.sleep(3)
def yahoo(s,per,i,fx):
    import yfinance as yf
    for z in range(3):
        try:
            x=yf.Ticker(s).history(period=per,interval=i,auto_adjust=False)
            if len(x):return np.column_stack([np.array([t.timestamp()*1000 for t in x.index]),x[['Open','High','Low','Close']].to_numpy(float),np.ones(len(x)) if fx else x.Volume.to_numpy(float)])
        except Exception as e:print(s,i,str(e)[:90])
        time.sleep(6*(z+1))
    return VIDE
def histdata(p,y,m,tick=False):
    from histdata import download_hist_data as dl
    from histdata.api import TimeFrame as T
    for z in range(2):
        try:
            f=dl(year=str(y),month=str(m) if m else None,pair=p.lower(),time_frame=T.TICK_DATA if tick else T.ONE_MINUTE,verbose=False,output_directory='/tmp/hd');Z=zipfile.ZipFile(f);x=pd.read_csv(Z.open([n for n in Z.namelist() if n.endswith('.csv')][0]),header=None,sep=',' if tick else ';');os.remove(f)
            t=pd.to_datetime(x[0],format='%Y%m%d %H%M%S%f' if tick else '%Y%m%d %H%M%S').to_numpy('datetime64[ms]').astype('int64')+5*H # heure de New York sans heure d'été
            return (t,x[1].to_numpy(float),x[2].to_numpy(float)) if tick else np.column_stack([t,x[[1,2,3,4]].to_numpy(float),np.ones(len(x))])
        except AssertionError:return None
        except Exception as e:print(p,y,m,repr(e)[:90])
        time.sleep(3)
def dec(y,m,n):q=y*12+m-1+n;return q//12,q%12+1
# --- HistData : tout une fois, puis le mois en cours une fois par jour
hd={}
for k,p in HD.items():
    B={i:lis(f'hd-{k}-{i}') for i in('1m','5m','15m','1h')};deb=time.time();vu=ME.get('hd-'+k)
    fe=f'{DOS}/ec-{k}.bin';sans=not os.path.exists(fe) # écarts de chaque bougie de 5 s : [heure, écart]
    if not vu or sans or NOW-vu['t']>22*H:
        L=[]if vu else[(y,None) for y in range(2010,AN.year)]
        y,m=(AN.year,1) if not vu else dec(AN.year,AN.month,-2)
        while(y,m)<=(AN.year,AN.month):L.append((y,m) if y==AN.year else(y,None));y,m=dec(y,m,1)
        for y,m in dict.fromkeys(L):
            x=histdata(p,y,m)
            if x is None:continue
            x=net(x,'1m')
            for i in B:
                g=x if i=='1m' else groupe(x,i);g=np.array(g);g[:,5]=1;B[i]=np.vstack([B[i],g])[-MAXI[i]-400000:] if i!='1h' else np.vstack([B[i],g])
        B={i:pose(f'hd-{k}-{i}',a,i) for i,a in B.items()};ME['hd-'+k]={'t':NOW}
        # chaque prix : bougies de 5 s au prix milieu, volume = nombre de changements de prix, et l'écart réel
        S=[lis(k+'-5s')];ec=ME.get('ecart',{});EC=[] if sans else [np.fromfile(fe).reshape(-1,2)]
        for n in((-2,-1,0) if not vu or sans else(-1,0)):
            y,m=dec(AN.year,AN.month,n);x=histdata(p,y,m,True)
            if x is None:continue
            t,b,a=x;ok=(b>0)&(a>=b);t,b,a=t[ok],b[ok],a[ok];mi=(a+b)/2;r=(a-b)/mi;ec[k]=float(np.median(r));g=t//5000*5000;q=np.argsort(g,kind='stable');g,r=g[q],r[q];c=np.flatnonzero(np.append(True,g[1:]!=g[:-1]));EC.append(np.column_stack([g[c],np.add.reduceat(r,c)/np.diff(np.append(c,len(g)))]).astype(float));S.append(groupe(np.column_stack([t,mi,mi,mi,mi,np.ones(len(t))]),'5s'))
        ME['ecart']=ec;s=pose(k+'-5s',np.vstack(S),'5s');s15=pose(k+'-15s',groupe(s,'15s'),'15s')
        if EC:
            e=np.vstack(EC);e=e[np.argsort(e[:,0],kind='stable')];e=e[np.append(e[1:,0]!=e[:-1,0],True)][-MAXI['5s']-50000:];e.tofile(fe)
            for i,y in(('5s',s),('15s',s15)): # moyenne des écarts dans chaque bougie, 0 si inconnu
                g=e[:,0]//PAS[i]*PAS[i];c=np.flatnonzero(np.append(True,g[1:]!=g[:-1]));m=np.add.reduceat(e[:,1],c)/np.diff(np.append(c,len(g)));z=np.searchsorted(g[c],y[:,0]).clip(0,len(c)-1);np.where(g[c][z]==y[:,0],m[z],0.).astype(float).tofile(f'{DOS}/{k}-{i}-e.bin')
        print('HistData',k,{i:len(a) for i,a in B.items()},'5s',len(s),'écart réel',f"{ec.get(k,0)*100:.4f} %",f'{time.time()-deb:.0f} s',flush=True)
    hd[k]=B
# --- Prix du courtier : ils remplacent HistData sur leur période ; avant et après, HistData est ramené à leur niveau
def jonction(a,m,i):
    if not len(a):return m
    c,ia,im=np.intersect1d(a[:,0],m[:,0],return_indices=True);n=max(50,14*J//PAS[i]);X=[m]
    for g,x in((0,a[a[:,0]<m[0,0]]),(1,a[a[:,0]>m[-1,0]])):
        if not len(x):continue
        z=slice(-n,None) if g else slice(0,n);x=x.copy();x[:,1:5]*=np.median(m[im[z],4]/a[ia[z],4]) if len(c)>50 else 1.;X.append(x) if g else X.insert(0,x)
    return np.vstack(X)
try:
    for k,r in(np.load(io.BytesIO(lzma.open('mt5.xz').read())).items() if os.path.exists('mt5.xz') else ()):
        t,o=np.cumsum(r[0],dtype='int64')*60000,np.cumsum(r[1],dtype='int64');m=np.column_stack([t,o/100,(o+r[2])/100,(o-r[3])/100,(o+r[4])/100,np.ones(len(t))]).astype(float);B=hd.setdefault(k,{})
        for i in('5m','15m','1h'):x=groupe(m,i) if i!='5m' else m;x[:,5]=1;B[i]=jonction(B.get(i,VIDE),x,i)
        print('MetaTrader',k,len(m),{i:len(a) for i,a in B.items()},flush=True)
except Exception as e:print('MetaTrader illisible',repr(e)[:120]);panne.append('mt5')
# --- Yahoo
for k,s in YF.items():
    fx=s.endswith('=X');B=hd.get(k,{});R={};h0,d0=lis('yf-'+k+'-1h'),lis(k+'-1d');plein=len(h0)<3000 or len(d0)<1000 or h0[-1,0]<NOW-50*J
    for i,long,court in(('1h','730d','60d'),('5m','60d','5d'),('1m','8d','5d')):
        a=lis(f'yf-{k}-{i}');vide=len(a)<1000 or a[-1,0]<NOW-4*J;x=yahoo(s,long if (plein if i=='1h' else vide) else court,i,fx)
        if not len(x):panne.append(k)
        R[i]=pose(f'yf-{k}-{i}',np.vstack([a,x]),i);time.sleep(.4)
    R['15m']=groupe(R['5m'],'15m');d=yahoo(s,'max' if plein else '6mo','1d',fx);d=np.vstack([d0,d]);d=pose(k+'-1d',d[d[:,0]>=dt.datetime(2008,1,1,tzinfo=U).timestamp()*1000],'1d',True)
    for i,y in R.items():
        b=B.get(i,VIDE)
        if len(b) and len(y) and len(B.get('1h',VIDE)): # les deux sources n'ont pas le même niveau de prix (comptant et contrat à terme) : on aligne l'ancienne sur la récente
            q=R['1h'];c,ia,ib=np.intersect1d(B['1h'][:,0],q[:,0],return_indices=True);r=np.median(q[ib[-300:],4]/B['1h'][ia[-300:],4]) if len(c)>50 else 1.;b=b.copy();b[:,1:5]*=r;y=y[y[:,0]>b[-1,0]].copy();y[:,5]=1;y=np.vstack([b,y])
        y=pose(f'{k}-{i}',y,i,i=='1h');R[i]=y
    print(k,*(f"{i} {len(a)} {dt.date.fromtimestamp(a[0,0]/1000) if len(a) else ''}" for i,a in R.items()),'1d',len(d),flush=True)
# --- Sweep du Nasdaq (labo/sweep.mjs) : la minute depuis 2023 (quelques mois de plus pour la tendance), gardée à part car MAXI coupe nq-1m
try:
    a,m=lis('sweep-1m'),lis('nq-1m');d0=dt.datetime(2022,10,1,tzinfo=U).timestamp()*1000
    if len(m) and(not len(a) or a[0,0]>d0+30*J or a[-1,0]<m[0,0]):
        X=[a]
        for y in range(2022,AN.year+1):
            for q in(range(1,AN.month+1) if y==AN.year else(None,)):
                x=histdata('NSXUSD',y,q)
                if x is not None:X.append(net(x,'1m',True))
        a=np.vstack(X)
    if len(m) and len(a):
        a=a[a[:,0]>=d0];a=a[np.argsort(a[:,0],kind='stable')];a=a[np.append(a[1:,0]!=a[:-1,0],True)];a=jonction(a,m,'1m');a.T.astype(float).tofile(f'{DOS}/sweep-1m.bin');print('sweep',len(a),*(dt.date.fromtimestamp(a[z,0]/1000) for z in(0,-1)),flush=True)
except Exception as e:print('sweep',repr(e)[:200]);panne.append('sweep')
# --- Cryptos
def bina(s,i,j):
    z=telecharge(f'https://data.binance.vision/data/spot/{"monthly" if len(j)==7 else "daily"}/klines/{s}/{i}/{s}-{i}-{j}.zip')
    if not z:return VIDE
    Z=zipfile.ZipFile(io.BytesIO(z));a=pd.read_csv(Z.open(Z.namelist()[0]),header=None,usecols=range(6),dtype=str);a=a[a[0].str.isdigit()].astype(float).to_numpy();a[a[:,0]>1e14,0]//=1000;return a
co=dict(bt='BTC',et='ETH',so='SOL')
for k,s in BIN.items():
    B={}
    for i,mois in(('1h',120),('5m',36),('1m',6)):
        a=lis(f'{k}-{i}');der=dt.datetime.fromtimestamp((a[-1,0] if len(a) else 0)/1000,U);X=[a]
        for n in range(-mois,0):
            y,m=dec(AN.year,AN.month,n)
            if (y,m)>=(der.year,der.month):X.append(bina(s,i,f'{y}-{m:02d}'))
        for n in range(1,AN.day):
            if dt.datetime(AN.year,AN.month,n,tzinfo=U).date()>=der.date():X.append(bina(s,i,f'{AN.year}-{AN.month:02d}-{n:02d}'))
        try:
            r=requests.post('https://api.hyperliquid.xyz/info',json=dict(type='candleSnapshot',req=dict(coin=co[k],interval=i,startTime=int(NOW-3*J),endTime=int(NOW))),timeout=30).json();f=max((x[-1,0] for x in X if len(x)),default=0);r=np.array([[x['t'],*(float(x[c]) for c in'ohlcv')] for x in r if x['t']>f])
            if len(r):r[:,5]*=np.median(X[-1][-500:,5])/max(1e-9,np.median(r[:,5])) if len(X[-1]) else 1;X.append(r) # volumes ramenés à l'échelle de Binance
        except Exception as e:print(k,repr(e)[:90]);panne.append(k)
        B[i]=pose(f'{k}-{i}',np.vstack(X),i,i=='1h')
    pose(k+'-15m',groupe(B['5m'],'15m'),'15m');pose(k+'-1d',groupe(B['1h'],'1d'),'1d',True)
    a=lis(k+'-5s');der=a[-1,0] if len(a) else 0;X=[a]
    for n in range(-18,0):
        j=AN+dt.timedelta(days=n)
        if j.replace(hour=23,minute=0).timestamp()*1000>der+J*.9:x=bina(s,'1s',f'{j:%Y-%m-%d}');X.append(groupe(x,'5s'))
    a=pose(k+'-5s',np.vstack(X),'5s');pose(k+'-15s',groupe(a,'15s'),'15s');print(k,{i:len(x) for i,x in B.items()},'5s',len(a),flush=True)
# --- GEX du S&P 500 : un chiffre par jour depuis 2011 (SqueezeMetrics). gex.json : [numéro du jour, place parmi les 252 derniers, de 0 à 1]. En cas de panne, l'ancien fichier reste.
try:
    x=pd.read_csv(io.BytesIO(telecharge('https://squeezemetrics.com/monitor/static/DIX.csv')),parse_dates=['date']).dropna(subset=['gex']).drop_duplicates('date',keep='last').sort_values('date');x['r']=x.gex.rolling(252).rank(pct=True);x=x.dropna(subset=['r'])
    if len(x)<3000:raise ValueError(f'{len(x)} jours seulement')
    json.dump([[int(d.value//(J*10**6)),round(float(r),4)] for d,r in zip(x.date,x.r)],open(f'{DOS}/gex.json','w'),separators=(',',':'));print('GEX',len(x),'jours, dernier',x.date.iloc[-1].date())
except Exception as e:print('GEX illisible, ancien fichier gardé',repr(e)[:120])
json.dump(sorted(set(panne)),open(f'{DOS}/panne.json','w'));json.dump(ME,open(f'{DOS}/meta.json','w'))
print('écarts réels',{k:f'{v*100:.4f}%' for k,v in ME.get('ecart',{}).items()},'dossier',sum(os.path.getsize(f'{DOS}/{f}') for f in os.listdir(DOS))>>20,'Mo')
