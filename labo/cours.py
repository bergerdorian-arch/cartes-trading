"""Cours du labo, gardés dans le dossier donné : <marché>-1h.json et <marché>-1d.json, lignes [t, o, h, b, c, v], heure UTC.
Yahoo Finance (contrats à terme, devises), archives publiques de Binance (cryptos), ejtraderLabs/historical-data (or et devises, 2012-2022, licence Apache 2.0)."""
import sys,os,json,time,io,csv,math,zipfile,urllib.request,datetime as dt
from zoneinfo import ZoneInfo
DOS=sys.argv[1];os.makedirs(DOS,exist_ok=True);NOW=time.time()*1000;H=3600000;J=24*H
YF=dict(nq='NQ=F',es='ES=F',jp='NKD=F',ag='SI=F',cu='HG=F',pt='PL=F',pd='PA=F',cl='CL=F',bz='BZ=F',ng='NG=F',ho='HO=F',eu='EURUSD=X',gb='GBPUSD=X',jy='JPY=X');YF['or']='GC=F'
BIN=dict(bt='BTCUSDT',et='ETHUSDT',so='SOLUSDT');EJ={'eu':'EURUSD','gb':'GBPUSD','jy':'USDJPY','or':'XAUUSD'};DEBUT=dt.datetime(2008,1,1,tzinfo=dt.timezone.utc).timestamp()*1000
def lis(k,i):
    try:return json.load(open(f'{DOS}/{k}-{i}.json'))
    except Exception:return []
def net(l,pas):
    d={}
    for t,o,h,b,c,v in l:
        if not all(map(math.isfinite,(o,h,b,c))) or min(o,h,b,c)<=0 or t+pas>NOW:continue
        h=max(o,h,c);b=min(o,b,c)
        if h==b and not v:continue
        d[int(t)]=[int(t),*(float(f'{x:.7g}') for x in(o,h,b,c)),float(f'{v:.5g}')]
    r=[d[t] for t in sorted(d)];q=[]
    for x in r: # une bougie isolée qui s'écarte de plus de 25 % puis revient est une erreur de cours
        if len(q)>1 and abs(x[4]/q[-1][4]-1)>.25 and q[-1][0]>x[0]-10*J:
            q.append(x+['?']);continue
        if q and len(q[-1])==7:
            y=q.pop()
            if not(q and abs(x[4]/q[-1][4]-1)<.12):q.append(y[:6])
        q.append(x)
    return [x[:6] for x in q]
def pose(k,i,l,pas):
    l=net(l,pas)
    if l:json.dump(l,open(f'{DOS}/{k}-{i}.json','w'),separators=(',',':'))
    return l
def telecharge(u):
    for z in range(3):
        try:return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=40).read()
        except urllib.error.HTTPError as e:
            if e.code==404:return None
        except Exception:pass
        time.sleep(3)
def yahoo(s,per,i,fx):
    import yfinance as yf
    for z in range(4):
        try:
            x=yf.Ticker(s).history(period=per,interval=i,auto_adjust=False)
            if len(x):return[[a.timestamp()*1000,r.Open,r.High,r.Low,r.Close,1. if fx else float(r.Volume)] for a,r in zip(x.index,x.itertuples())]
        except Exception as e:print(s,str(e)[:90])
        time.sleep(8*(z+1))
    return[]
NY=ZoneInfo('America/New_York');panne=[]
for k,s in YF.items():
    fx=s.endswith('=X');a,b=lis(k,'1h'),lis(k,'1d');plein=len(a)<3000 or len(b)<1000 or a[-1][0]<NOW-50*J
    h=yahoo(s,'730d' if plein else '60d','1h',fx);d=yahoo(s,'max' if plein else '6mo','1d',fx)
    if not h or not d:panne.append(k)
    if plein and k in EJ and h:
        t=telecharge(f'https://raw.githubusercontent.com/ejtraderLabs/historical-data/main/{EJ[k]}/{EJ[k]}h1.csv')
        if t:
            r=[(dt.datetime.fromisoformat(x['Date']),*(float(x[c]) for c in('open','high','low','close','tick_volume'))) for x in csv.DictReader(io.StringIO(t.decode()))];e=10**round(math.log10(r[-1][4]/h[0][4]))
            # heure du courtier : New York + 7 h
            a=[[(x[0]-dt.timedelta(hours=7)).replace(tzinfo=NY).timestamp()*1000,*(y/e for y in x[1:5]),1. if fx else x[5]] for x in r]+a
    a=pose(k,'1h',a+h,H);b=pose(k,'1d',[x for x in b+d if x[0]>=DEBUT],J);time.sleep(.8)
    print(k,len(a),a and dt.datetime.fromtimestamp(a[0][0]/1000).date(),len(b),b and dt.datetime.fromtimestamp(b[0][0]/1000).date(),flush=True)
for k,s in BIN.items():
    a=lis(k,'1h');co=dict(bt='BTC',et='ETH',so='SOL')[k];y,m=(2017,8) if not a else(lambda q:(q.year,q.month))(dt.datetime.fromtimestamp(a[-1][0]/1000,dt.timezone.utc)-dt.timedelta(days=35));n=dt.datetime.now(dt.timezone.utc)
    while a==[] or (y,m)<(n.year,n.month):
        if (y,m)>=(n.year,n.month):break
        z=telecharge(f'https://data.binance.vision/data/spot/monthly/klines/{s}/1h/{s}-1h-{y}-{m:02d}.zip')
        if z:
            for x in csv.reader(io.TextIOWrapper(zipfile.ZipFile(io.BytesIO(z)).open(zipfile.ZipFile(io.BytesIO(z)).namelist()[0]))):
                if x[0].isdigit():t=int(x[0]);a.append([t/1000 if t>1e14 else t,*map(float,x[1:6])])
        y,m=(y,m+1) if m<12 else(y+1,1)
    try:
        q=urllib.request.Request('https://api.hyperliquid.xyz/info',data=json.dumps(dict(type='candleSnapshot',req=dict(coin=co,interval='1h',startTime=int(NOW-60*J),endTime=int(NOW)))).encode(),headers={'content-type':'application/json'});f=max((x[0] for x in a),default=0)
        a+=[[x['t'],*(float(x[c]) for c in'ohlcv')] for x in json.load(urllib.request.urlopen(q,timeout=30)) if x['t']>f or x['t']>NOW-3*J]
    except Exception as e:print(k,e);panne.append(k)
    a=pose(k,'1h',a,H);g={}
    for x in a:
        t=x[0]//J*J;w=g.get(t)
        if w:w[2]=max(w[2],x[2]);w[3]=min(w[3],x[3]);w[4]=x[4];w[5]+=x[5]
        else:g[t]=[t,*x[1:]]
    b=pose(k,'1d',list(g.values()),J);print(k,len(a),dt.datetime.fromtimestamp(a[0][0]/1000).date() if a else'',len(b),flush=True)
json.dump(panne,open(f'{DOS}/panne.json','w'))
