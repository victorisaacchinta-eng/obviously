# how dark, how bright: darkest 2 percent, middle, brightest 2 percent of a picture (0 to 255). Aim for 10 to 22, 45 to 95, 195 to 230. range.py picture...
import sys,numpy as np
from PIL import Image
for f in sys.argv[1:]:
    a=np.asarray(Image.open(f).convert('RGB'),float); l=a@[.2126,.7152,.0722]; print(f.split('/')[-1],*np.percentile(l,[2,50,98]).round().astype(int))
