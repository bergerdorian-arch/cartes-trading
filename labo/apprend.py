"""Machine learning du labo : un modèle (arbres de décision, LightGBM) apprend dans les cours passés de tous les marchés, puis il est jugé sur la suite.
python3 labo/apprend.py <dossier des cours> <résultat.json> [résultat précédent.json]

Règles d'honnêteté :
- le passé est découpé dans l'ordre du temps ; le modèle qui juge une période n'a vu que ce qui la précède, avec un trou entre les deux pour qu'aucun trade ne déborde ;
- les réglages du modèle sont fixés d'avance, jamais choisis sur la période de contrôle ;
- mêmes trades que le labo : entrée à l'ouverture suivante, stop 2 ATR, objectif 2:1, stop en premier dans le doute, frais compris ;
- la note est comparée à des entrées au hasard dans le même sens, au même moment."""
import sys,os,json,time,math,subprocess,numpy as np,lightgbm as lgb
from numba import njit
ICI=os.path.dirname(os.path.abspath(__file__));J=864e5;H=36e5;STOP=2.;G=2.
M=json.loads(subprocess.run(['node','--input-type=module','-e',f"import*as M from'{ICI}/moteur.mjs';console.log(JSON.stringify({{m:M.MARCHES,s:M.STYLES,p:M.PAS,po:M.PORTAGE,lo:M.LOURD}}))"],capture_output=True,text=True,check=True).stdout)
NOMS=['Marché','Élan court (3 bougies)','Élan moyen (8 bougies)','Élan long (20 bougies)','Élan très long (55 bougies)','RSI 2','RSI 14','Place dans les 20 dernières bougies','Place dans les 55 dernières bougies','Distance à la moyenne 20','Distance à la moyenne 50','Distance à la moyenne 200','Pente de la moyenne 20','Volatilité du moment','Volume du moment','Taille de la bougie','Place de la clôture dans la bougie','Heure','Jour de la semaine','Distance au plus haut de la veille','Distance au plus bas de la veille','Distance à l’ouverture du jour','Élan du Nasdaq','Élan de l’or','Élan du dollar (euro)','Élan du bitcoin']
def lis(d,k,i):
    p=M['p'][i][0]
    try:
        if i in('1h','1d','4h'):
            a=np.array(json.load(open(f"{d}/{k}-{'1h' if i=='4h' else i}.json")),float)
            if i=='4h':
                g=a[:,0]//p*p;q=np.flatnonzero(np.append(True,g[1:]!=g[:-1]));f=np.append(q[1:],len(a))-1;a=np.column_stack([g[q],a[q,1],np.maximum.reduceat(a[:,2],q),np.minimum.reduceat(a[:,3],q),a[f,4],np.add.reduceat(a[:,5],q)]);a=a[a[:,0]+p<=time.time()*1e3]
        else:a=np.fromfile(f'{d}/{k}-{i}.bin').reshape(6,-1).T
        return a if len(a)>1200 else None
    except(OSError,ValueError,IndexError):return None
@njit(cache=True)
def ema(x,n):
    r=np.empty(len(x));e=x[0]
    for i in range(len(x)):e+=(x[i]-e)*2./(n+1);r[i]=e
    return r
@njit(cache=True)
def rsi(c,n):
    r=np.full(len(c),50.);g=p=0.
    for i in range(1,len(c)):
        d=c[i]-c[i-1];g+=(max(d,0.)-g)/n;p+=(max(-d,0.)-p)/n;r[i]=100-100/(1+g/(p if p>0 else 1e-12))
    return r
@njit(cache=True)
def extr(a,n,s):
    r=np.full(len(a),np.nan)
    for i in range(n-1,len(a)):
        m=a[i]
        for j in range(i-n+1,i):
            if s*(a[j]-m)>0:m=a[j]
        r[i]=m
    return r
@njit(cache=True)
def suites(o,h,l,c,A,t,frais,port,pas,maxi,stop,G,lourd):
    """Résultat en R d'un achat et d'une vente décidés à la clôture de chaque bougie, et bougie de sortie"""
    n=len(c);R=np.full((n,2),np.nan);F=np.zeros((n,2),np.int64)
    for i in range(n-1):
        q=stop*A[i];e=o[i+1]
        if not q>0 or frais*c[i]>lourd*q:continue
        for k in range(2):
            d=1. if k==0 else -1.;st=e-d*q;ob=e+d*q*G
            for j in range(i+1,min(n,i+maxi+1)):
                if t[j]-t[j-1]>12*864e5:break # trou dans les cours
                if j>i+1 and d*(o[j]-st)<=0:r=d*(o[j]-e)/q
                elif (l[j]<=st if k==0 else h[j]>=st):r=-1.
                elif (h[j]>=ob if k==0 else l[j]<=ob):r=G
                elif j-i>=maxi:r=d*(c[j]-e)/q
                else:continue
                R[i,k]=r-(frais+port*(j-i)*pas/864e5)*e/q;F[i,k]=j;break
    return R,F
def traits(a,pas):
    """Ce que le modèle regarde : seulement des bougies finies, tout est rapporté à l'agitation du marché pour comparer des marchés différents"""
    t,o,h,l,c,v=a.T;pc=np.append(c[0],c[:-1]);tr=np.maximum(h,pc)-np.minimum(l,pc);A=ema(tr,27);A[:120]=np.nan;L=lambda n:(c-np.append(np.full(n,np.nan),c[:-n]))/(A*n**.5)
    e20,e50,e200=ema(c,20),ema(c,50),ema(c,200);x=np.maximum(h-l,1e-12);rel=A/c;vm=ema(v,20)
    h20,l20,h55,l55=extr(h,20,1.),extr(l,20,-1.),extr(h,55,1.),extr(l,55,-1.)
    ny=t-5*H;j=np.floor(ny/J);he=(ny-j*J)/H;d=np.flatnonzero(np.append(True,j[1:]!=j[:-1]));no=np.cumsum(np.append(True,j[1:]!=j[:-1]))-1
    hj=np.maximum.reduceat(h,d);lj=np.minimum.reduceat(l,d);oj=o[d];hv=np.append(np.nan,hj[:-1])[no];lv=np.append(np.nan,lj[:-1])[no]
    X=np.column_stack([np.zeros(len(c)),L(3),L(8),L(20),L(55),rsi(c,2),rsi(c,14),(c-l20)/np.maximum(h20-l20,1e-12),(c-l55)/np.maximum(h55-l55,1e-12),(c-e20)/A,(c-e50)/A,(c-e200)/A,(e20-np.append(np.full(5,np.nan),e20[:-5]))/A,rel/ema(np.nan_to_num(rel),200),np.where(vm>0,v/np.maximum(vm,1e-12),1),x/A,(c-l)/x,he,(j+4)%7,(hv-c)/A,(c-lv)/A,(c-oj[no])/A]).astype(np.float32)
    return X,A
def autres(t,pas,refs):
    """Élan des grands marchés, lu sur leur dernière bougie déjà finie"""
    r=[]
    for a in refs:
        if a is None:r.append(np.full(len(t),np.nan,np.float32));continue
        c=a[:,4];e=(c/np.append(np.full(8,np.nan),c[:-8])-1);e/=np.nanstd(e);k=np.searchsorted(a[:,0],t,side='right')-1;ok=(k>=0);x=np.where(ok,e[np.maximum(k,0)],np.nan);x[ok&(t-a[np.maximum(k,0),0]>3*J)]=np.nan;r.append(x.astype(np.float32))
    return np.column_stack(r)
P=dict(objective='regression',learning_rate=.03,num_leaves=15,min_data_in_leaf=400,feature_fraction=.6,bagging_fraction=.6,bagging_freq=1,lambda_l2=20.,max_bin=127,verbosity=-1,seed=7,deterministic=True,force_row_wise=True,num_threads=os.cpu_count());TOURS=250;GROS=900_000;PLIS=6
PART={'1d':.05,'4h':.05,'1h':.03,'15m':.02,'5m':.01,'1m':.007} # part des meilleures notes que le modèle a le droit de jouer, fixée d'avance
def entraine(X,y,w):
    ok=np.isfinite(y)
    if ok.sum()<4000:return None
    i=np.flatnonzero(ok)
    if len(i)>GROS:i=i[-GROS:]
    m=min(400,max(60,len(i)//150));return lgb.train({**P,'min_data_in_leaf':m},lgb.Dataset(X[i],y[i],weight=w[i],categorical_feature=[0],free_raw_data=True),TOURS)
def style(d,i,frais_max=9.):
    pas,maxi=M['p'][i];refs=[lis(d,k,i) for k in('nq','or','eu','bt')];L=[]
    for m,(k,n,_,fr) in enumerate(M['m']):
        a=lis(d,k,i)
        if a is None:continue
        X,A=traits(a,pas);X[:,0]=m;X=np.hstack([X,autres(a[:,0],pas,refs)]);t=a[:,0]
        R,F=suites(*(a[:,q].copy() for q in(1,2,3,4)),A,t.copy(),fr,M['po'],float(pas),maxi,STOP,G,M['lo']);ok=np.isfinite(A)&(np.arange(len(t))>250);fin=np.where(F>0,t[np.maximum(F,0)]+pas,np.inf);L.append((X[ok],R[ok],t[ok],fin[ok],np.full(ok.sum(),m),np.arange(len(t))[ok],F[ok]))
    if len(L)<3:return None
    X,R,t,fin,mk,ix,F=(np.concatenate([x[q] for x in L]) for q in range(7));o=np.argsort(t,kind='stable');X,R,t,fin,mk,ix,F=(x[o] for x in(X,R,t,fin,mk,ix,F));nb=np.bincount(mk,minlength=len(M['m']));w=(1/np.sqrt(nb[mk])).astype(np.float32);w/=w.mean()
    # les 40 % les plus récents sont jugés en tranches successives ; chaque tranche est jugée par un modèle entraîné sur tout ce qui la précède
    b=t[(np.linspace(.6,1,PLIS+1)*(len(t)-1)).astype(int)];T=[];imp=np.zeros(X.shape[1]);cour=[]
    for q in range(PLIS):
        a0,a1=b[q],b[q+1];te=np.flatnonzero((t>=a0)&(t<a1 if q<PLIS-1 else t<=a1))
        z=[]
        for k in(0,1):
            tr=np.flatnonzero((t<a0)&(fin[:,k]<a0)&np.isfinite(R[:,k])) # trades finis avant la période jugée
            mo=entraine(X[tr],R[tr,k],w[tr])
            if mo is None:return None
            g=mo.feature_importance('gain');imp+=g/max(g.sum(),1e-9);v=tr[-min(len(tr),150_000):];z.append((mo.predict(X[te]),np.quantile(mo.predict(X[v]),1-PART[i])))
        S=np.where(z[0][0]-z[0][1]>=z[1][0]-z[1][1],0,1);s=np.maximum(z[0][0]-z[0][1],z[1][0]-z[1][1]);pr=np.where(S==0,z[0][0],z[1][0]);libre={};pris=[]
        for y in np.flatnonzero(s>0):
            e=te[y];k=S[y];m=mk[e]
            if ix[e]<libre.get(m,-1) or not np.isfinite(R[e,k]):continue
            libre[m]=F[e,k];pris.append((t[e],m,k,R[e,k],pr[y]))
        base=[np.array([np.nanmean(R[te][mk[te]==m,k]) if (mk[te]==m).any() else np.nan for k in(0,1)]) for m in range(len(M['m']))]
        for x in pris:T.append((*x,base[x[1]][x[2]]))
        l=[x[3] for x in pris];cour.append([int(a0),len(l),float(np.mean(l)) if l else None])
    if not T:return dict(n=0)
    T.sort();T=np.array(T,float);res=note(T);ms=[]
    for m in np.unique(T[:,1]):
        x=T[T[:,1]==m]
        if len(x)>=30:ms.append([int(m),*[note(x)[c] for c in('n','ev','se','p')]])
    cap=np.cumprod(np.maximum(0,1+.01*T[:,3]))*1000;g=np.unique(np.linspace(0,len(cap)-1,30).astype(int));o=np.argsort(-imp)[:6]
    return dict(**res,i=i,bougies=int(len(t)),marches=int(len(L)),de=int(b[0]),depuis=int(t[0]),plis=cour,ms=sorted(ms,key=lambda x:-x[2]),eq=[1000,*[int(cap[y]) for y in g]],imp=[[NOMS[y],round(float(imp[y]/imp.sum()),3)] for y in o],achats=round(float((T[:,2]==0).mean()),2))
def note(T):
    """Gain moyen, marge d'erreur par journée (les trades d'un même jour se ressemblent), et chance de faire aussi bien au hasard"""
    r=T[:,3];ex=r-T[:,5];j=np.floor(T[:,0]/J);_,k=np.unique(j,return_inverse=True);n=len(r);s=np.bincount(k,r-r.mean());se=math.sqrt((s**2).sum())/n;s2=np.bincount(k,ex-ex.mean());se2=math.sqrt((s2**2).sum())/n;z=ex.mean()/max(se2,1e-9)
    return dict(n=int(n),ev=round(float(r.mean()),4),se=round(se,4),base=round(float(T[:,5].mean()),4),p=round(.5*math.erfc(z/2**.5),4),w=round(float((r>0).mean()),3),jours=int(k.max()+1))
def main():
    d,sortie=sys.argv[1:3];av={}
    try:av=json.load(open(sys.argv[3]))
    except Exception:pass
    S={}
    for st in M['s'][:3]:
        for i in st['i']:
            t=time.time()
            try:r=style(d,i)
            except Exception as e:print(i,'raté',repr(e)[:200],flush=True);r=None
            if r:S[i]=r;print(st['n'],i,{k:r.get(k) for k in('n','ev','se','base','p','w','jours','bougies','marches','achats')},f'{time.time()-t:.0f} s',flush=True);print('   ',r.get('plis'),r.get('imp'),r.get('ms',[])[:4],flush=True)
    h=(av.get('h') or[])[-120:];h.append([int(time.time()*1e3),{i:[x['n'],x.get('ev'),x.get('se'),x.get('p')] for i,x in S.items() if x['n']}])
    json.dump(dict(v=1,t=int(time.time()*1e3),styles=S,h=h,stop=STOP,G=G),open(sortie,'w'),separators=(',',':'));print(os.path.getsize(sortie)>>10,'Ko')
if __name__=='__main__':main()
