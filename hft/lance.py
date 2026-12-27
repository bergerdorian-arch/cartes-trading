"""Apprentissage du robot HFT, séance après séance : python3 hft/lance.py <dossier des enregistrements> <état et résultat.json>
1. Le meilleur réglage d'hier est jugé sur la séance du jour, qu'il n'a jamais vue. 2. La séance rejoint le passé, où l'on cherche mieux : réglages gardés, un peu modifiés, ou neufs. 3. On recommence demain.
La toute première séance est coupée en deux : 60 % pour apprendre, 40 % pour juger."""
import sys,os,json,glob,math,time,contextlib,io,random,numpy as np
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import banc
from convertit import convertit
DELAIS=[50,200,500];REF=200;MONTANT=100.;PASSE=10;GARDE=6
NOMS={'BTC':'Bitcoin','ETH':'Ether','SOL':'Solana','HYPE':'Hype','xyz:XYZ100':'Nasdaq','xyz:SP500':'S&P 500','xyz:GOLD':'Or'}
GENES={'teneur':[[0.,.3,.5,1.,1.5,2.,3.,5.,8.,12.],[0.,.1,.3,.6,1.2],[1.,2.,4.],[2.,.8,.5,.2],[.1,.3,.8,2.]],'suiveur':[[.3,.45,.6,.75,.9],[2.,5.,15.,30.,60.,120.,300.],[1.,-1.]]}
NAIF=(0.,.1,1.,2.,.3);cle=lambda m:m.replace(':','_')
def regles(F,m):
    """Pas de cotation (5 chiffres au plus), plus petite quantité, frais du palier de départ. Marchés « xyz » : part du créateur, et frais réduits de 90 % en mode croissance."""
    u=F[m];p=float(u['prix']);s=u['szDecimals'];pas=min(1.,max(10.**(math.floor(math.log10(p))-4),10.**-(6-s)));k=1.
    if ':' in m:x=float(u.get('deployerFeeScale') or 1.);k=(x+1 if x<1 else 2*x)*(.1 if u.get('growthMode')=='enabled' else 1.)
    return pas,10.**-s,.00015*k,.00045*k
def photo(d,c,pas):
    """Données à partir de l'instant c, précédées du carnet tel qu'il était"""
    from hftbacktest import DEPTH_EVENT,DEPTH_CLEAR_EVENT,BUY_EVENT,SELL_EVENT,LOCAL_EVENT,EXCH_EVENT
    a=d[d['local_ts']<c];K=[{},{}]
    for ev,px,q in zip(a['ev'],a['px'],a['qty']):
        ev=int(ev)
        if not ev&int(LOCAL_EVENT):continue
        s=0 if ev&int(BUY_EVENT) else 1;y=ev&0xff
        if y==int(DEPTH_EVENT)&0xff:
            if q>0:K[s][round(px/pas)]=q
            else:K[s].pop(round(px/pas),None)
        elif y==int(DEPTH_CLEAR_EVENT)&0xff:K[s]={}
    b=d[d['local_ts']>=c];z=np.zeros(len(K[0])+len(K[1]),d.dtype);j=0
    for s in(0,1):
        for t,q in K[s].items():z[j]=(int(DEPTH_EVENT)|int(LOCAL_EVENT)|int(EXCH_EVENT)|int(SELL_EVENT if s else BUY_EVENT),0,0,t*pas,q,0,0,0.);j+=1
    z['exch_ts']=min(int(b['exch_ts'][b['exch_ts']>0].min()),int(b['local_ts'][0])-1);z['local_ts']=b['local_ts'][0];return np.concatenate([z,b])
def tache(a):
    f,R,delai,nom,p=a
    try:return a,banc.bilan(banc.joue(np.load(f)['data'],*R,delai,banc.teneur if nom!='suiveur' else banc.suiveur,*((p[0],p[1],p[2],p[3],MONTANT,p[4]) if nom!='suiveur' else(p[0],p[1],p[2],MONTANT))))
    except Exception as e:print('raté',os.path.basename(f),nom,p,repr(e)[:120],flush=True);return a,None
def somme(L):
    L=[x for x in L if x and x.get('n')]
    if not L:return None
    v=sum(x['volume'] for x in L);r={k:sum(x[k]*x['volume'] for x in L)/v for k in('brut_pb','frais_pb','net_pb','capte_pb','a5s_pb','a30s_pb')};r.update(n=sum(x['n'] for x in L),volume=v,net=sum(x['net'] for x in L),h=sum(x['h'] for x in L),pos_max=max(x['pos_max'] for x in L));r['err_pb']=(sum((x['err_pb']*x['volume'])**2 for x in L)**.5/v) if all(x.get('err_pb') for x in L) else None;return r
note=lambda r:-99. if not r or r['n']<30 else r['net_pb']-(r['err_pb'] or 1.)
def court(r):return None if not r else[r['n'],round(r['volume']),*[round(r[k],3) for k in('net_pb','capte_pb','a5s_pb','frais_pb')],round(r['err_pb'],3) if r['err_pb'] else None,round(r['h'],2)]
def prepare(x):
    """Une séance : un fichier par marché, avec ce qu'on sait du marché ce jour-là"""
    F=json.load(open(x+'/fiche.json'));s=os.path.basename(x);O={}
    for m in NOMS:
        f=f'{x}/{cle(m)}.jsonl.gz'
        if m not in F or not os.path.exists(f):continue
        R=regles(F,m)
        with contextlib.redirect_stdout(io.StringIO()):
            try:d,B=convertit(f,R[0],R[1])
            except Exception as e:print(m,repr(e),file=sys.stderr);continue
        if len(B)<500:continue
        e=(B[:,2]-B[:,1])/(B[:,1]+B[:,2])*2e4;w=np.diff(B[:,0],append=B[-1,0]);mi=(B[:,1]+B[:,2])/2;g=np.interp(np.arange(B[0,0],B[-1,0],5e9),B[:,0],mi);h=f'/tmp/hd/{s}~{cle(m)}';np.savez(h+'.npz',data=d);ok=(d['local_ts']>0)&(d['exch_ts']>0)
        O[m]=dict(f=h+'.npz',R=R,B=(B[0,0],B[-1,0]),heures=(B[-1,0]-B[0,0])/36e11,ecart=float((e*w).sum()/w.sum()),bouge=float(np.abs(np.diff(g)/g[:-1]).mean()*1e4),recu=float(np.median((d['local_ts']-d['exch_ts'])[ok])/1e6),vol=float(F[m].get('volume24h') or 0),t=int(B[0,0]//10**6))
        print(s,m,f"{O[m]['heures']:.1f} h, {len(d)} événements, écart {O[m]['ecart']:.2f} pb, bouge de {O[m]['bouge']:.2f} pb en 5 s, frais {R[2]*1e4:.2f}/{R[3]*1e4:.2f} pb",flush=True)
    return O
def main():
    dos,etat=sys.argv[1:3];t0=time.time();os.makedirs('/tmp/hd',exist_ok=True);E={}
    try:E=json.load(open(etat))
    except Exception:pass
    if E.get('v')!=2:E=dict(v=2,vus=[],marches={},essais=0)
    al=random.Random(len(E['vus'])*7919+1);S=sorted({os.path.dirname(f) for f in glob.glob(dos+'/**/fiche.json',recursive=True)},key=lambda x:json.load(open(x+'/fiche.json')).get('debut',0) or os.path.basename(x));S=[(x,prepare(x)) for x in S];S=[(os.path.basename(x),o) for x,o in S if o]
    with Pool(os.cpu_count()) as P:
        def lot(T):
            T=list(dict.fromkeys(T));E['essais']+=len(T);return dict(P.imap_unordered(tache,T,chunksize=4))
        for q,(s,O) in enumerate(S):
            if s in E['vus']:continue
            app=[o for x,o in S[max(0,q-PASSE+1):q+1]];neuf=not E['vus'];juge={}
            if neuf:
                for m,o in O.items():
                    d=np.load(o['f'])['data'];c=o['B'][0]+(o['B'][1]-o['B'][0])*.6;np.savez(o['f'][:-4]+'-a.npz',data=d[d['local_ts']<c]);np.savez(o['f'][:-4]+'-b.npz',data=photo(d,c,o['R'][0]));juge[m]=o['f'][:-4]+'-b.npz'
            else:juge={m:o['f'] for m,o in O.items()}
            passe={m:([O[m]['f'][:-4]+'-a.npz'] if neuf else[o[m]['f'] for o in app[:-1] if m in o]) for m in O} # ce que le robot connaissait avant cette séance
            def cherche(fichiers):
                """Fait évoluer les réglages gardés sur les séances données"""
                C={(m,r):[tuple(c['p']) for c in E['marches'].get(m,{}).get('robots',{}).get(r,{}).get('C',[])] for m in O for r in GENES}
                for tour in range(3):
                    N={k:list(v) for k,v in C.items()}
                    for (m,r),v in N.items():
                        g=GENES[r]
                        if tour==0:v+=[tuple(al.choice(x) for x in g) for _ in range(40)]+([NAIF] if r=='teneur' else[])
                        for p in list(C[m,r])[:GARDE]:
                            for _ in range(4):
                                z=list(p);k=al.randrange(len(g));i=g[k].index(z[k]) if z[k] in g[k] else 0;z[k]=al.choice(g[k]) if al.random()<.3 else g[k][max(0,min(len(g[k])-1,i+al.choice((-1,1))))];v.append(tuple(z))
                        N[m,r]=list(dict.fromkeys(v))
                    D=lot([(f,O[m]['R'],REF,r,p) for (m,r),v in N.items() for p in v for f in fichiers[m][-3:]])
                    for (m,r),v in N.items():C[m,r]=sorted(v,key=lambda p:-note(somme([D.get((f,O[m]['R'],REF,r,p)) for f in fichiers[m][-3:]])))[:GARDE*2]
                D=lot([(f,O[m]['R'],REF,r,p) for (m,r),v in C.items() for p in v for f in fichiers[m]])
                for (m,r),v in C.items():
                    X=sorted(((somme([D.get((f,O[m]['R'],REF,r,p)) for f in fichiers[m]]),p) for p in v),key=lambda x:-note(x[0]));X=[x for x in X if note(x[0])>-99][:GARDE]
                    E['marches'].setdefault(m,dict(nom=NOMS[m],robots={}))['robots'].setdefault(r,dict(C=[],jours=[]))['C']=[dict(p=p,a=court(a)) for a,p in X]
            if neuf:cherche(passe)
            # Jugement : le réglage choisi avant la séance, rejoué une seule fois dessus, avec trois délais
            T={}
            for m in O:
                Z=E['marches'].setdefault(m,dict(nom=NOMS[m],robots={}))
                Z.update(maker=O[m]['R'][2]*1e4,taker=O[m]['R'][3]*1e4);Z['heures']=Z.get('heures',0)+O[m]['heures'];Z.setdefault('mesures',[]).append([O[m]['t'],round(O[m]['heures'],2),round(O[m]['ecart'],3),round(O[m]['bouge'],3),round(O[m]['recu']),round(O[m]['vol'])]);Z['mesures']=Z['mesures'][-60:]
                Z['robots'].setdefault('naif',dict(C=[dict(p=NAIF)],jours=[]))
                for r,x in Z['robots'].items():
                    if x['C']:T[m,r]=tuple(x['C'][0]['p'])
            D=lot([(juge[m],O[m]['R'],dl,'teneur' if r=='naif' else r,p) for (m,r),p in T.items() for dl in DELAIS])
            for (m,r),p in T.items():
                y=[somme([D.get((juge[m],O[m]['R'],dl,'teneur' if r=='naif' else r,p))]) for dl in DELAIS];J=E['marches'][m]['robots'][r]['jours'];J.append([O[m]['t'],list(p),*[court(z) for z in y]]);E['marches'][m]['robots'][r]['jours']=J[-60:]
            E['vus'].append(s);E['vus']=E['vus'][-200:];cherche({m:[o[m]['f'] for o in app if m in o] for m in O});print(f'séance {s} jugée puis apprise, {time.time()-t0:.0f} s',flush=True)
    # Bilan de tout ce qui a été jugé sans avoir été vu
    for m,Z in E['marches'].items():
        for r,x in Z['robots'].items():
            t=[]
            for k in range(3):
                L=[j[2+k] for j in x['jours'] if j[2+k]];v=sum(l[1] for l in L)
                if not v:t.append(None);continue
                e=[l[2] for l in L];w=np.array([l[1] for l in L])/v;mo=float((w*e).sum());er=float((w**2*(np.array(e)-mo)**2).sum()**.5*(len(L)/max(1,len(L)-1))**.5) if len(L)>2 else(L[0][6] if len(L)==1 else None);t.append([sum(l[0] for l in L),v,round(mo,3),*[round(sum(l[c]*l[1] for l in L)/v,3) for c in(3,4,5)],round(er,3) if er else None,len(L)])
            x['total']=t
        print(f"\n== {Z['nom']} : {Z['heures']:.1f} h, frais {Z['maker']:.2f}/{Z['taker']:.2f} pb")
        for r,x in Z['robots'].items():print(' ',r,x['C'][0]['p'] if x['C'] else'aucun réglage','| appris',x['C'][0].get('a') if x['C'] else None,'| jamais vu 50/200/500 ms',x['total'])
    E.update(t=int(time.time()*1e3),delais=DELAIS,seances=len(E['vus']));json.dump(E,open(etat,'w'),separators=(',',':'),default=float);print(f"\n{E['essais']} essais, {time.time()-t0:.0f} s, {os.path.getsize(etat)>>10} Ko")
if __name__=='__main__':main()
