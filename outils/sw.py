import re,json,hashlib,pathlib
d=pathlib.Path(__file__).resolve().parent.parent;s=(d/'sw.js').read_text();F=json.loads(re.search(r'F=(\{.*?\});',s).group(1))
N={k:hashlib.sha256((d/('index.html' if k=='./' else k)).read_bytes()).hexdigest() for k in F};v='cartes-'+hashlib.sha256(json.dumps(N).encode()).hexdigest()[:10]
(d/'sw.js').write_text(re.sub(r"V='[^']+',F=\{.*?\};",lambda m:f"V='{v}',F={json.dumps(N)};",s,count=1));print(v,len(N))
