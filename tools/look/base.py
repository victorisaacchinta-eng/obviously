import sys,os,json,bpy,traceback
sys.path.insert(0,'/home/claude/look/mh/mpfb2/src'); os.environ['HOME']='/tmp/mpfbhome'; os.makedirs('/tmp/mpfbhome',exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
def epu(p,*,path='',create=False):
    d=os.path.join('/tmp/mpfbhome/ext',path); os.makedirs(d,exist_ok=True); return d
bpy.utils.extension_path_user=epu
import mpfb
PREF=dict(mpfb_shelf_label='MPFB',mpfb_second_root='/home/claude/look/mh/data')
mpfb.get_preference=lambda n:PREF.get(n,'')
try: mpfb.register()
except Exception: traceback.print_exc()
from mpfb.services.humanservice import HumanService; from mpfb.services.targetservice import TargetService; from mpfb.services.locationservice import LocationService; from mpfb.entities.objectproperties import HumanObjectProperties
