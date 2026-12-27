"""Les mêmes mesures du robot en ligne donnent-elles le même résultat selon la version de Python ? python3 hft/compare_python.py <dossier>"""
import sys,os,json,glob,platform,contextlib,io,hashlib
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import numpy as np,banc
from convertit import convertit
from lance import regles,photo,prepare
def f(n,h):
    i=np.minimum(np.arange(n)+2,n-1);j=np.minimum(i+h,n-1);return int(i.max())==n-1 # faux si Python et numpy écrasent i en calculant j
print('PYTHON',platform.python_version(),'numpy',np.__version__,'calcul simple juste :',f(54000,50));os.makedirs('/tmp/hd',exist_ok=True)
for x in sorted({os.path.dirname(p) for p in glob.glob(sys.argv[1]+'/**/fiche.json',recursive=True)}):
    with contextlib.redirect_stdout(io.StringIO()):O=prepare(x)
    for m,o in O.items():
        d=np.load(o['f'])['data'];r=[hashlib.md5(d.tobytes()).hexdigest()[:8],round(o['ecart'],9),round(o['bouge'],9)]
        d=photo(d,o['B'][0]+(o['B'][1]-o['B'][0])*.6,o['R'][0])
        for al,p in((banc.teneur,(1.,.1,4.,.8,100.,2.)),(banc.suiveur,(.6,120.,1.,100.))):
            b=banc.bilan(banc.joue(d,*o['R'],200,al,*p));r.append({k:round(v,9) if v is not None else None for k,v in b.items()} if b else None)
        print(m,json.dumps(r))
