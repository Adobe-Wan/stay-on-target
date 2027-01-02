# CostBench-shown.csv: how many different pictures reached the screen, and how evenly.
import csv,sys,itertools,statistics as st
rows=[(r['rate'],r['pairs'],float(r['ms']),int(r['picture'])) for r in csv.DictReader(open(sys.argv[1]))]
for k,g in itertools.groupby(rows,key=lambda r:r[:2]):
    g=list(g); first=[g[0]]
    for r in g[1:]:
        if r[3]!=first[-1][3]: first.append(r)
    drawn=(g[-1][3]-g[0][3])%4096+1; s=(g[-1][2]-g[0][2])/1000; gaps=[b[2]-a[2] for a,b in zip(first,first[1:])]
    print(k,f"{s:.1f} s, screen updates {len(g)/s:.0f}/s, drawn {drawn/s:.0f}/s, shown {len(first)/s:.0f}/s ({100*len(first)/drawn:.0f}%), gap median {st.median(gaps):.1f} ms, 90% {sorted(gaps)[int(len(gaps)*.9)]:.1f}")
