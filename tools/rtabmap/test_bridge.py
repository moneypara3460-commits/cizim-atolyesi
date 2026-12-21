import tempfile
import unittest
from pathlib import Path
import numpy as np
from rtabmap_bridge import normalize_mesh, header_check, export_db, read_mesh

def sample(p,face="3 0 1 2",count=1):
    p.write_text("ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\n"
                 f"element face {count}\nproperty list uchar int vertex_indices\nend_header\n"
                 "1 2 3\n2 2 3\n1 2 4\n"+(face+"\n" if count else ""),encoding="ascii")

class BridgeTest(unittest.TestCase):
    def test_units_axes(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);sample(p/"src.ply")
            r=normalize_mesh(p/"src.ply",p/"out.ply","z")
            self.assertEqual(r["boyut_mm"],[1000.,1000.,0.])
            self.assertEqual(r["dunya_konum_farki_mm"],[1000.,3000.,-2000.])
            self.assertEqual(r["dogruluk"],"DOGRULANMADI")
            self.assertEqual(header_check(p/"out.ply"),{"vertex":3,"face":1})
            a,f=read_mesh(p/"out.ply")
            np.testing.assert_array_equal(a[:,0],[0,1000,0])
            np.testing.assert_array_equal(a[:,1],[0,0,1000])
            np.testing.assert_array_equal(f,[[0,1,2]])
    def test_invalid(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)
            for face in ("3 0 1 99","3 0 0 2","4 0 1 2 0"):
                sample(p/"src.ply",face)
                with self.assertRaises(ValueError): normalize_mesh(p/"src.ply",p/"out.ply","y")
            sample(p/"src.ply",count=0)
            with self.assertRaises(ValueError): header_check(p/"src.ply")
            self.assertFalse((p/"out.ply").exists())
    def test_db_guard(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);(p/"bad.db").write_bytes(b"invalid")
            with self.assertRaises(ValueError): export_db(p/"bad.db",p/"out",p/"exe","z")
            self.assertFalse((p/"out").exists())

if __name__=="__main__": unittest.main()
