import enregistre as E
x=lambda s,h='a',**k:dict(symbol=s,prev_close=700.,net_gex=-5,book_as_of=h,sealed={'flip':1},ladder=[{'strike':1.,'gex':2}],**k)
d=lambda *s:dict(symbols=list(s),session='open',sealed={'day':'2026-12-28'})
a=E.releve(d(x('SPY'),x('QQQ')),5)
assert a['vu']==5 and a['s']['SPY']['ladder']==[[1.,2]] and a['s']['QQQ']['net_gex']==-5 and a['s']['SPY']['flip'] is None
assert E.nouveau([],a) and not E.nouveau([a],E.releve(d(x('SPY'),x('QQQ')),9)) and E.nouveau([a],E.releve(d(x('SPY','b'),x('QQQ')),9))
for mauvais in ({},d(x('SPY')),d(x('SPY'),dict(x('QQQ'),net_gex=None))):
    try:E.releve(mauvais,1)
    except ValueError:continue
    raise AssertionError('forme inconnue acceptée')
print('essais du GEX : bons')
