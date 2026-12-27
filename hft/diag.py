import sys,time,platform,numpy as np,numba
print(platform.python_version(),np.__version__,numba.__version__,open('/proc/cpuinfo').read().split('model name')[1].split('\n')[0],flush=True)
n=53998;t=time.time();c=0
for k in range(6000):
    h=(10,50,300,600)[k%4];i=np.minimum(np.arange(n)+2,n-1);j=np.minimum(i+h,n-1)
    if j.max()!=n-1 or i.max()!=n-1:c+=1;print('faux',k,h,i.max(),j.max(),np.flatnonzero(j>n-1)[:5],flush=True)
    if c>5:break
print('erreurs',c,'sur',k+1,round(time.time()-t,1),'s')
