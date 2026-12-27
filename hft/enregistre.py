"""Enregistre le carnet d'ordres public d'Hyperliquid : python3 hft/enregistre.py <dossier> <minutes>
Un fichier compressé par marché, une ligne par message : [heure de réception en ns, canal, données]. Lecture seule : aucun compte, aucun ordre."""
import asyncio,gzip,json,os,sys,time,urllib.request,websockets
DOS,MIN=sys.argv[1],float(sys.argv[2]);os.makedirs(DOS,exist_ok=True)
MARCHES=['BTC','ETH','SOL','HYPE','xyz:XYZ100','xyz:SP500','xyz:GOLD'];URL='https://api.hyperliquid.xyz/info'
def info(q):
    t=time.time();r=json.load(urllib.request.urlopen(urllib.request.Request(URL,json.dumps(q).encode(),{'content-type':'application/json'}),timeout=20));return r,time.time()-t
def fiche():
    """Pas de cotation, frais et état de chaque marché, tels que la plateforme les annonce"""
    F={'debut':time.time()}
    for dex in('','xyz'):
        (m,ctx),d=info({'type':'metaAndAssetCtxs','dex':dex})
        for u,x in zip(m['universe'],ctx):
            if u['name'] in MARCHES:F[u['name']]={**u,'volume24h':x.get('dayNtlVlm'),'prix':x.get('midPx')}
    try:F['dex']=[{k:v for k,v in(x or{}).items() if k!='assetToStreamingOiCap'} for x in info({'type':'perpDexs'})[0] if x and x.get('name')=='xyz']
    except Exception as e:F['dex']=repr(e)
    F['aller_retour_ms']=sorted(round(info({'type':'allMids'})[1]*1e3) for _ in range(9));return F
async def main():
    f={m:gzip.open(f"{DOS}/{m.replace(':','_')}.jsonl.gz",'at',compresslevel=6) for m in MARCHES};fin=time.time()+MIN*60;n={};coupures=0
    F=fiche();json.dump(F,open(f'{DOS}/fiche.json','w'),indent=1);print({k:v for k,v in F.items() if k!='dex'},flush=True)
    async def photos():
        # le canal en direct n'envoie la profondeur que toutes les 20 s : on demande une photo du carnet de chaque marché toutes les 3 s environ
        while time.time()<fin:
            for m in MARCHES:
                try:
                    d,_=await asyncio.to_thread(info,{'type':'l2Book','coin':m});f[m].write(json.dumps([time.time_ns(),'l',[d['time'],*[[[l['px'],l['sz'],l['n']] for l in c2] for c2 in d['levels']]]],separators=(',',':'))+'\n');n[m,'photo']=n.get((m,'photo'),0)+1
                except Exception as e:n['photo','ratée']=n.get(('photo','ratée'),0)+1;await asyncio.sleep(3)
                await asyncio.sleep(.4)
    ph=asyncio.create_task(photos())
    while time.time()<fin:
        try:
            async with websockets.connect('wss://api.hyperliquid.xyz/ws',max_size=2**24,ping_interval=None) as w:
                for m in MARCHES:
                    for t in('l2Book','bbo','trades'):await w.send(json.dumps({'method':'subscribe','subscription':{'type':t,'coin':m}}))
                ping=time.time()
                while time.time()<fin:
                    s=await asyncio.wait_for(w.recv(),30);r=time.time_ns();x=json.loads(s);c=x.get('channel');d=x.get('data')
                    if time.time()-ping>30:ping=time.time();await w.send('{"method":"ping"}')
                    if c not in('l2Book','bbo','trades') or not d:continue
                    m=d[0]['coin'] if c=='trades' else d['coin']
                    if c=='trades':d=[[t['side'],t['px'],t['sz'],t['time'],t['tid']] for t in d]
                    elif c=='bbo':d=[d['time'],*[b and[b['px'],b['sz'],b['n']] for b in d['bbo']]]
                    else:d=[d['time'],*[[[l['px'],l['sz'],l['n']] for l in c2] for c2 in d['levels']]]
                    f[m].write(json.dumps([r,c[0],d],separators=(',',':'))+'\n');n[m,c]=n.get((m,c),0)+1
        except Exception as e:
            coupures+=1;print('coupure',repr(e)[:120],flush=True)
            for g in f.values():g.write(json.dumps([time.time_ns(),'x',None])+'\n')
            await asyncio.sleep(2)
    await ph
    for g in f.values():g.close()
    print('messages',{f'{a} {b}':v for(a,b),v in sorted(n.items())},'coupures',coupures);print({k:os.path.getsize(f'{DOS}/{k}')>>10 for k in os.listdir(DOS)},'Ko')
asyncio.run(main())
