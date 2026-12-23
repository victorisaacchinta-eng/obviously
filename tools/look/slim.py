# numbers with fewer digits: positions to about a millimetre, directions to 1/127, picture places to 1/8192. Nobody can see it, and the file travels in half the time. slim.py file...
import sys,json,struct,gzip,numpy as np
for f in sys.argv[1:]:
    b=bytearray(open(f,'rb').read()); n=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+n]); o=28+n; was=len(gzip.compress(bytes(b),6)); done=set()
    for m in J['meshes']:
        for p in m['primitives']:
            for k,i in p['attributes'].items():
                a=J['accessors'][i]
                if i in done or a['componentType']!=5126: continue
                done.add(i); v=J['bufferViews'][a['bufferView']]; c={'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; assert 'byteStride' not in v or v['byteStride']==4*c; q=np.frombuffer(b,np.float32,a['count']*c,o+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
                if k=='POSITION': s=2.**np.floor(np.log2(np.ptp(q,axis=0).max()/9000)); q[:]=np.round(q/s)*s; a['min']=q.min(0).tolist(); a['max']=q.max(0).tolist()
                elif k=='NORMAL': r=np.round(q*127)/127.; q[:]=np.where(np.abs(r).max(1)[:,None]>0,np.round(r*1024)/1024,q)
                elif k.startswith('TEXCOORD'): q[:]=np.round(q*8192)/8192
    j=json.dumps(J,separators=(',',':')).encode()
    j+=b' '*(-len(j)%4); body=bytes(b[o:]); out=b'glTF'+struct.pack('<II',2,28+len(j)+len(body))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(body),0x004E4942)+body; open(f,'wb').write(out); print(f.split('/')[-1],len(out),'travels',was,'->',len(gzip.compress(out,6)))
