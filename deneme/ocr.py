import subprocess,sys,csv,io,collections
from PIL import Image,ImageOps
im=Image.open(sys.argv[1]).convert('L'); g=collections.OrderedDict()
def oku(r,tur):
    r.save('/tmp/ocr.png'); t=subprocess.run(['tesseract','/tmp/ocr.png','-','-l','tur','--psm','11','tsv'],capture_output=True,text=True,errors='replace').stdout
    sat=collections.OrderedDict()
    for w in csv.DictReader(io.StringIO(t),delimiter='\t',quoting=csv.QUOTE_NONE):
        if w['text'].strip() and float(w['conf'])>25: sat.setdefault((w['block_num'],w['par_num'],w['line_num']),[]).append((int(w['left']),int(w['top']),int(w['width']),int(w['height']),w['text']))
    for ws in sat.values():
        k=[[ws[0]]]
        for w in ws[1:]:
            p=k[-1][-1]
            if w[0]-p[0]-p[2]>45: k.append([w])
            else: k[-1].append(w)
        for p in k:
            x=(p[0][0]+p[-1][0]+p[-1][2])/2; y=sum(q[1]+q[3]/2 for q in p)/len(p); m=' '.join(q[4] for q in p)
            g.setdefault((m,round(y/60)),(x,y))
oku(im,0); oku(ImageOps.invert(im),1)
for (m,_),(x,y) in g.items(): print(int(x),int(y),m)
