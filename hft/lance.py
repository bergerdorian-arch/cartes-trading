"""Essaie les réglages du robot sur les enregistrements : python3 hft/lance.py <dossier des enregistrements> <résultat.json>
Les réglages sont choisis sur les 60 premiers pour cent de chaque marché, puis notés sur les 40 % suivants, jamais vus."""
import sys,os,json,glob,math,time,itertools,contextlib,io,numpy as np
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import banc
from convertit import convertit
DOS,SORTIE=sys.argv[1:3];DELAIS=[50,200,500];REF=200;MONTANT=100.
NOMS={'BTC':'Bitcoin','ETH':'Ether','SOL':'Solana','HYPE':'Hype','xyz:XYZ100':'Nasdaq','xyz:GOLD':'Or'}
ALGOS=[('teneur',banc.teneur,[(e,b,m,d,g) for e,b,m,d,g in itertools.product((0.,.5,1.,2.,4.,8.),(.1,.6),(1.,4.),(2.,.5),(.3,))]),('suiveur',banc.suiveur,list(itertools.product((.4,.6,.8),(5.,30.,120.))))]
def regles(fiche,m):
    """Pas de cotation (5 chiffres au plus), plus petite quantité, frais du palier de départ. Marchés « xyz » : part du créateur, et frais réduits de 90 % en mode croissance."""
    u=fiche[m];p=float(u['prix']);s=u['szDecimals'];pas=min(1.,max(10.**(math.floor(math.log10(p))-4),10.**-(6-s)));k=1.
    if ':' in m:
        d=(fiche.get('dex') or[{}])[0] if isinstance(fiche.get('dex'),list) and fiche['dex'] else{};x=float(d.get('deployerFeeScale') or u.get('deployerFeeScale') or 1.);k=(x+1 if x<1 else 2*x)*(.1 if u.get('growthMode')=='enabled' else 1.)
    return pas,10.**-s,.00015*k,.00045*k
def tache(a):
    f,pas,lot,mk,tk,delai,nom,p=a;d=np.load(f)['data'];al=dict((n,x) for n,x,_ in ALGOS)[nom]
    q=p if nom=='suiveur' else p[:4]
    try:return a,banc.bilan(banc.joue(d,pas,lot,mk,tk,delai,al,*((p[0],p[1],MONTANT) if nom=='suiveur' else(p[0],p[1],p[2],p[3],MONTANT,p[4]))))
    except Exception as e:return a,{'erreur':repr(e)[:120]}
def main():
    t0=time.time();S=sorted(glob.glob(DOS+'/**/fiche.json',recursive=True));T=[];M={};os.makedirs('/tmp/hd',exist_ok=True)
    for z,x in enumerate(S):
        F=json.load(open(x))
        for m in NOMS:
            f=os.path.join(os.path.dirname(x),m.replace(':','_')+'.jsonl.gz')
            if m not in F or not os.path.exists(f):continue
            R=regles(F,m)
            with contextlib.redirect_stdout(io.StringIO()):
                try:d,B=convertit(f,R[0],R[1])
                except Exception as e:print(m,repr(e),file=sys.stderr);continue
            if len(B)<500:continue
            e=(B[:,2]-B[:,1])/(B[:,1]+B[:,2])*2e4;w=np.diff(B[:,0],append=B[-1,0]);dur=(B[-1,0]-B[0,0])/36e11;mi=(B[:,1]+B[:,2])/2;g=np.interp(np.arange(B[0,0],B[-1,0],5e9),B[:,0],mi)
            i=M.setdefault(m,dict(nom=NOMS[m],heures=0.,ecart=[],bouge5s=[],lat=[],pas=R[0]/mi[-1]*1e4,maker=R[2]*1e4,taker=R[3]*1e4,volume24h=float(F[m].get('volume24h') or 0),essais=[]))
            i['heures']+=dur;i['ecart'].append(float((e*w).sum()/w.sum()));i['bouge5s'].append(float(np.abs(np.diff(g)/g[:-1]).mean()*1e4));i['lat'].append(float(np.median((d['local_ts']-d['exch_ts'])[(d['local_ts']>0)&(d['exch_ts']>0)])/1e6))
            # deux morceaux, chacun rejoué à part ; le second commence par une photo complète reconstruite en rejouant depuis le début du morceau
            c=B[0,0]+(B[-1,0]-B[0,0])*.6;lt=d['local_ts'];h=f'/tmp/hd/{z}-{m.replace(":","_")}'
            np.savez_compressed(h+'-0.npz',data=d[lt<c]);np.savez_compressed(h+'-1.npz',data=photo(d,c,R[0]))
            for nom,_,P in ALGOS:
                for p in P:T.append((h+'-0.npz',*R,REF,nom,p))
            print(m,f"{dur*60:.0f} min, {len(d)} événements, écart {i['ecart'][-1]:.2f} pb, bouge de {i['bouge5s'][-1]:.2f} pb en 5 s, frais {R[2]*1e4:.2f}/{R[3]*1e4:.2f} pb, pas {i['pas']:.2f} pb, réception {i['lat'][-1]:.0f} ms",flush=True)
    clef=lambda a:os.path.basename(a[0]).split('-')[1]
    def somme(L):
        L=[x for x in L if x and x.get('n')]
        if not L:return None
        v=sum(x['volume'] for x in L);r={k:sum(x[k]*x['volume'] for x in L)/v for k in('brut_pb','frais_pb','net_pb','capte_pb','a5s_pb','a30s_pb')};r.update(n=sum(x['n'] for x in L),net=sum(x['net'] for x in L),h=sum(x['h'] for x in L),pos_max=max(x['pos_max'] for x in L));E=[x for x in L if x.get('err_pb')];r['err_pb']=(sum((x['err_pb']*x['volume'])**2 for x in E)**.5/v) if len(E)==len(L) else None;return r
    with Pool(os.cpu_count()) as P:
        G={}
        for a,b in P.imap_unordered(tache,T,chunksize=2):
            if b and 'erreur' in b:print('raté',a[0],a[6:],b['erreur'],flush=True);continue
            G.setdefault((clef(a),a[6],a[7]),[]).append((a,b))
        T2=[]
        for m in M:
            k=m.replace(':','_')
            for nom,_,_ in ALGOS:
                C=[(somme([b for _,b in v]),x[2],v) for x,v in G.items() if x[0]==k and x[1]==nom];C=[c for c in C if c[0] and c[0]['n']>=30];C.sort(key=lambda c:-(c[0]['net_pb']-(c[0]['err_pb'] or 0)))
                for rg,c in enumerate(C[:3]):
                    M[m]['essais'].append(dict(robot=nom,p=c[1],rang=rg,appris=c[0],teste={}))
                    for dl in DELAIS:
                        for a,_ in c[2]:T2.append((a[0].replace('-0.npz','-1.npz'),*a[1:5],dl,nom,c[1]))
                # l'essai naïf sert toujours de repère : coller au meilleur prix, sans rien regarder
            z=next((v for x,v in G.items() if x==(k,'teneur',(0.,.1,1.,2.,.3))),None)
            if z and not any(tuple(e['p'])==(0.,.1,1.,2.,.3) for e in M[m]['essais']):
                M[m]['essais'].append(dict(robot='naif',p=(0.,.1,1.,2.,.3),rang=0,appris=somme([b for _,b in z]),teste={}))
                for dl in DELAIS:
                    for a,_ in z:T2.append((a[0].replace('-0.npz','-1.npz'),*a[1:5],dl,'teneur',a[7]))
        H={}
        for a,b in P.imap_unordered(tache,list(dict.fromkeys(T2))):
            if b and 'erreur' not in b:H.setdefault((clef(a),a[6],a[7],a[5]),[]).append(b)
    for m in M:
        i=M[m]
        for k in('ecart','bouge5s','lat'):i[k]=float(np.mean(i[k]))
        for e in i['essais']:
            for dl in DELAIS:e['teste'][dl]=somme(H.get((m.replace(':','_'),'suiveur' if e['robot']=='suiveur' else 'teneur',tuple(e['p']),dl),[]))
    json.dump(dict(v=1,t=int(time.time()*1e3),delais=DELAIS,ref=REF,seances=len(S),essais=len(T)+len(T2),marches=M),open(SORTIE,'w'),separators=(',',':'),default=float)
    for m,i in M.items():
        print(f"\n== {i['nom']} : {i['heures']:.1f} h, écart {i['ecart']:.2f} pb, frais {i['maker']:.2f}/{i['taker']:.2f} pb")
        for e in i['essais']:
            f=lambda r:'rien' if not r else f"n {r['n']}, capte {r['capte_pb']:+.2f}, après 5 s {r['a5s_pb']:+.2f}, frais {r['frais_pb']:.2f}, net {r['net_pb']:+.2f} ± {format(r['err_pb'],'.2f') if r['err_pb'] else '?'} pb"
            print(e['robot'],e['p'],'| appris',f(e['appris']),'| jamais vu',' / '.join(f"{dl} ms : {f(e['teste'][dl])}" for dl in DELAIS))
    print(f'\n{len(T)+len(T2)} essais en {time.time()-t0:.0f} s, {os.path.getsize(SORTIE)>>10} Ko')
def photo(d,c,pas):
    """Données à partir de l'instant c, précédées du carnet tel qu'il était"""
    from hftbacktest import DEPTH_EVENT,DEPTH_CLEAR_EVENT,BUY_EVENT,LOCAL_EVENT,EXCH_EVENT
    a=d[d['local_ts']<c];K=[{},{}]
    for ev,px,q in zip(a['ev'],a['px'],a['qty']):
        ev=int(ev)
        if not ev&int(LOCAL_EVENT):continue
        s=0 if ev&int(BUY_EVENT) else 1;y=ev&0xff
        if y==int(DEPTH_EVENT)&0xff:
            if q>0:K[s][round(px/pas)]=q
            else:K[s].pop(round(px/pas),None)
        elif y==int(DEPTH_CLEAR_EVENT)&0xff:K[s]={}
    b=d[d['local_ts']>=c];n=len(K[0])+len(K[1]);z=np.zeros(n,d.dtype);j=0;from hftbacktest import SELL_EVENT
    for s in(0,1):
        for t,q in K[s].items():z[j]=(int(DEPTH_EVENT)|int(LOCAL_EVENT)|int(EXCH_EVENT)|int(SELL_EVENT if s else BUY_EVENT),b['exch_ts'][0],b['local_ts'][0],t*pas,q,0,0,0.);j+=1
    lo=max(int(b['exch_ts'][0]),0);z['exch_ts']=min(int(b['exch_ts'][b['exch_ts']>0].min()),int(b['local_ts'][0])-1);z['local_ts']=b['local_ts'][0];return np.concatenate([z,b])
if __name__=='__main__':main()
