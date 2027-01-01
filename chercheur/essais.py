"""Vérifie le chercheur sans internet : python3 chercheur/essais.py"""
from chercheur import *
import chercheur as Ch
def marche(n,t0,graine):
  """Un marché inventé, bougies d'une minute sans week-end."""
  h=np.random.default_rng(graine);t=t0+np.arange(int(n*1.6))*MIN;a=propre(np.column_stack([t]+[t]*4).astype(float))[:n];v=h.normal(0,1,(len(a),6))*2e-4*(1+.8*np.sin(np.arange(len(a))/230))[:,None];c=np.log(15000)+np.cumsum(v[:,:4].sum(1));o=np.r_[np.log(15000),c[:-1]];m=abs(v[:,4:])
  return np.column_stack([a[:,0],np.exp(np.column_stack([o,np.maximum(o,c)+m[:,0],np.minimum(o,c)-m[:,1],c]))])
# 1. un setup dessiné à la main : montée, mèche, départ, retour à 60 %, cassure
t0=ms(2024,3,5,9,0)-3000*MIN;p=[15000+(i%2) for i in range(3000)]
p+=[15000+6*i for i in range(1,11)]+[15060-5*i for i in range(1,21)]+[14960+5*i for i in range(1,13)]+[15008,15000]+[15000-5*i for i in range(1,60)];p=np.array(p,float);o=np.r_[p[0],p[:-1]]
a=np.column_stack([t0+np.arange(len(p))*MIN,o,np.maximum(o,p)+2,np.minimum(o,p)-2,p]);P=prepare(a);i,r,x,f,k=joue(P,{**BASE,'dom':0,'conf':1,'D':60})
assert len(i)==1 and x[0]==1 and a[i[0],4]==15008 and 2.9<r[0]<3,(i,r,x)
b=a.copy();b[:,1:]=30000-a[:,[1,3,2,4]];i2,r2,x2,*_=joue(prepare(b),{**BASE,'dom':0,'D':60});assert x2[0]==-1 and i2[0]==i[0],'le miroir donne un achat'
b=a.copy();b[3050:,1:]+=0;b[3041:3043,2]=15100;assert len(joue(prepare(b),{**BASE,'dom':0,'D':60})[0])==0,'mèche repassée : plus de setup'
# 2. aucun regard vers le futur : en cachant la suite, les entrées d'avant ne bougent pas
M=marche(160000,ms(2024,1,2),3);P=prepare(M);h=random.Random(5);cas=[BASE]+[{**mute(mute(BASE,h),h),'dep':7} for _ in range(40)]+[hasard(h) for _ in range(20)];Q=prepare(M[:121000]);vu=0
for q in cas:
  A,B=joue(P,q,DEB),joue(Q,q,DEB);e=A[0][A[0]<121000];assert np.array_equal(e,B[0]),q;z=B[1]>-99;assert np.allclose(A[1][:len(e)][z],B[1][z]),q;vu+=len(e)
assert vu>300,vu
# 3. les faux marchés gardent la taille des bougies, et leur sens est tiré au sort
F=faux(M,1);assert np.allclose(np.log(F[:,2]/F[:,3]),np.log(M[:,2]/M[:,3])) and (F[:,2]>=F[:,[1,4]].max(1)-1e-6).all() and (F[:,3]<=F[:,[1,4]].min(1)+1e-6).all()
assert .45<(np.sign(F[:,4]-F[:,1])==np.sign(M[:,4]-M[:,1])).mean()<.55
# 4. l'examen ne sert jamais à choisir
Ch.DEBUT,Ch.COUPE,Ch.MINI=M[2000,0],M[120000,0],20;N=M.copy();N[120600:,1:]=N[120600:,1:]**.9*3;t=note(P,BASE);P2=prepare(N);P2['an'][:]=P['an'][:]=np.arange(len(M))//24000;q={**BASE,'D':60,'dep':7,'dom':0,'ret':.4,'loin':.5,'att':15};n1,n2=note(P,q),note(P2,q);assert n1 is not None and n1==n2,(n1,n2)
# 5. la recherche avance, reste dans les listes, et reprend où elle était
E=cherche((P,{'n':0,'pool':[]},3,1));assert E['n']>20 and all(v in CHOIX[k] for _,p in E['pool'] for k,v in p.items()) and [s for s,_ in E['pool']]==sorted([s for s,_ in E['pool']],reverse=True);assert cherche((P,E,1,2))['pool'][0][0]>=E['pool'][0][0]
# 6. en direct, chaque trade va à la version en place à ce moment, une seule fois
G={'ne':M[0,0],'direct':{},'places':[{'p':BASE,'de':0,'a':M[90000,0],'v':1},{'p':{**BASE,'dep':7},'de':M[90000,0],'a':None,'v':2}]};direct(G,P);n=len(G['direct']['champ']);direct(G,P)
assert n==len(G['direct']['champ'])>5 and all((z[0]<M[90000,0])==(z[3]==1) for z in G['direct']['champ']) and {z[3] for z in G['direct']['champ']}=={1,2}
# 7. heure de New York, été compris
l=lignes(pd.DataFrame({0:['20240110 093000','20240710 093000'],1:[1.,1],2:[1.,1],3:[1.,1],4:[1.,1]}));assert [time.gmtime(q/1000).tm_hour for q in l[:,0]]==[14,13]
print('essais du chercheur : bons')
