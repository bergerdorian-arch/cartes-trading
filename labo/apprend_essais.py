"""Vérifications du machine learning : python3 labo/apprend_essais.py
Sur des cours au hasard il ne doit rien trouver ; sur des cours où l'on a caché une habitude il doit la trouver ; et le futur ne doit jamais entrer dans ce qu'il regarde."""
import json,os,shutil,numpy as np,apprend as A
now=1_798_300_800_000;D='/tmp/ml-essai'
def cours(graine,habitude,n=16000,k=('nq','es','or','ag','eu','bt')):
    r=np.random.default_rng(graine);shutil.rmtree(D,ignore_errors=True);os.makedirs(D)
    for c in k:
        z=r.standard_t(5,n)*.0016;
        if habitude: # après 3 bougies de hausse le prix continue un peu, et l'inverse
            for i in range(3,n):
                s=np.sign(z[i-3:i]).sum()
                if abs(s)==3:z[i]+=s/3*.0007
        p=100*np.exp(np.cumsum(z));o=np.append(100,p[:-1]);h=np.maximum(o,p)*(1+abs(r.normal(0,.0005,n)));l=np.minimum(o,p)*(1-abs(r.normal(0,.0005,n)));t=now-(n-np.arange(n))*36e5
        json.dump(np.column_stack([t,o,h,l,p,r.gamma(2,50,n)]).tolist(),open(f'{D}/{c}-1h.json','w'))
P=[]
for g in range(4):
    cours(g,False);x=A.style(D,'1h');P.append(x['p']);assert abs(x['ev']-x['base'])<4*x['se'],x
assert sum(p<.05 for p in P)<=1,('le modèle voit des gains dans le hasard',P)
cours(9,True);x=A.style(D,'1h');assert x['p']<.01 and x['ev']-x['base']>.05,x
a=A.lis(D,'nq','1h');X,_=A.traits(a,36e5);Y,_=A.traits(a[:9000],36e5);assert np.allclose(X[:9000],Y,equal_nan=True),'futur visible'
t=a[8000:9000,0];refs=[A.lis(D,k,'1h') for k in('es','or')];b=A.autres(t,36e5,refs);r2=[np.vstack([q[q[:,0]<=t[-1]],q[q[:,0]>t[-1]]*[1,3,3,3,3,1]]) for q in refs];c=A.autres(t,36e5,r2)
for k in(0,1):q=np.nanmedian(b[:,k]/c[:,k]);assert np.allclose(b[:,k],c[:,k]*q,rtol=1e-3,atol=1e-4),'futur visible chez les autres marchés' # à un facteur d'échelle près
print(f"Machine learning vérifié : rien trouvé dans le hasard (chances {P}), habitude cachée trouvée ({x['ev']:+.2f}R contre {x['base']:+.2f}R au hasard)")
