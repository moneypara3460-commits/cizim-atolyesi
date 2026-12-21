import unittest
import numpy as np
from optik_model import ucluler, pozlama, sinifla, gozlem_sinifi

class OptikTest(unittest.TestCase):
    def test_tam_uclu(self):
        def k(rol,n): return {'rol':rol,'olcum':n}
        a=[k('KAPALI_ONCE',0),k('ACIK',0),k('KAPALI_SONRA',1)]
        self.assertEqual(len(list(ucluler(a))),1)
        self.assertEqual(len(list(ucluler(a[:2]))),0)
        a[1]['olcum']=5
        self.assertEqual(len(list(ucluler(a))),0)

    def test_pozlama(self):
        self.assertEqual(pozlama({'pozlama_ns':2,'iso':3},{}),(6,False))
        self.assertEqual(pozlama({}, {'pozlama_kilidi':True,'kilit_pozlama_ns':2,'kilit_iso':3}),(6,True))
        with self.assertRaises(ValueError): pozlama({}, {})
        with self.assertRaises(ValueError): pozlama({'pozlama_ns':0,'iso':1},{})

    def test_sinif(self):
        a=np.full((64,64),60,np.uint8); b=np.full_like(a,100); c=a.copy()
        b[5,5]=255; c[20,20]=150
        m=sinifla(a,b,c)
        self.assertEqual(m[40,40],1)
        self.assertEqual(m[5,5],2)
        self.assertEqual(m[20,20],4)
        self.assertEqual(sinifla(a,a,a)[40,40],0)

    def test_gozlem(self):
        self.assertEqual(gozlem_sinifi([1]),0)
        self.assertEqual(gozlem_sinifi([1,2]),0)
        self.assertEqual(gozlem_sinifi([1,1,1,2]),1)
        self.assertEqual(gozlem_sinifi([2,2,0]),2)

if __name__=='__main__': unittest.main()
