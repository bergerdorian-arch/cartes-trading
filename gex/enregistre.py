"""Garde chaque relevé de gamma publié par FlowMonkey (SPY, QQQ, IWM, 15 minutes de retard), pour pouvoir tester le GEX plus tard.
python3 gex/enregistre.py gex.jsonl : ajoute une ligne si un des carnets d'options a changé. vu : heure de lecture (UTC, ms), la seule à utiliser dans un test, car les niveaux n'étaient pas connus avant."""
import sys,json,time,urllib.request
URL='https://api.flowmonkey.net/api/public/gamma-watch'
CHAMPS=('last','prev_close','net_gex','gamma','call_wall','put_wall','apex','flip','flip_note','priced_low','priced_high','book_as_of','sealed')
nombre=lambda x:isinstance(x,(int,float)) and not isinstance(x,bool) and x>0
def releve(d,vu):
    """Une ligne propre, ou une erreur si la source a changé de forme : mieux vaut un programme rouge qu'un historique faux"""
    s={}
    for x in d.get('symbols') or []:
        if x.get('book_as_of') and nombre(x.get('prev_close')) and isinstance(x.get('net_gex'),(int,float)):
            s[x['symbol']]={**{c:x.get(c) for c in CHAMPS},'ladder':[[q['strike'],q['gex']] for q in x.get('ladder') or []]}
    if not {'SPY','QQQ'}<=set(s):raise ValueError('SPY ou QQQ illisible : '+json.dumps(d)[:300])
    return {'vu':int(vu),'jour':(d.get('sealed') or {}).get('day'),'seance':d.get('session'),'s':s}
def nouveau(avant,r):
    cle=lambda q:{k:(v['book_as_of'],v['sealed']) for k,v in q['s'].items()}
    return not avant or cle(avant[-1])!=cle(r)
def lire(f):
    try:return [json.loads(l) for l in open(f) if l.strip()]
    except FileNotFoundError:return []
def telecharge():
    for z in range(4):
        try:return json.load(urllib.request.urlopen(urllib.request.Request(URL,headers={'User-Agent':'Mozilla/5.0'}),timeout=30))
        except Exception as e:err=e;time.sleep(10)
    raise err
if __name__=='__main__':
    f=sys.argv[1];avant=lire(f);r=releve(telecharge(),time.time()*1000);n=nouveau(avant,r)
    if n:open(f,'a').write(json.dumps(r,separators=(',',':'))+'\n')
    print('nouveau relevé' if n else 'déjà gardé',len(avant)+n,'relevés,',len({q['jour'] for q in avant+[r]}),'jours')
