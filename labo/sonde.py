import io,zipfile,time,sys
from histdata import download_hist_data as dl
from histdata.api import TimeFrame as T
for p in['nsxusd','spxusd','jpxusd','xauusd','xagusd','wtiusd','bcousd','eurusd','gbpusd','usdjpy']:
    for y,m,tf in[('2026','11',T.TICK_DATA),('2026','11',T.ONE_MINUTE),('2024',None,T.ONE_MINUTE)]:
        t=time.time()
        try:
            f=dl(year=y,month=m,pair=p,time_frame=tf,verbose=False,output_directory='/tmp/h');z=zipfile.ZipFile(f);n=[x for x in z.namelist() if x.endswith('.csv')][0];d=z.read(n);L=d.split(b'\n')
            print('HD',p,y,m,tf,len(d)>>20,'Mo',len(L),'lignes',f'{time.time()-t:.0f}s',L[0][:60],L[-2][:60],flush=True)
        except Exception as e:print('HD',p,y,m,tf,'ERR',repr(e)[:120],flush=True)
