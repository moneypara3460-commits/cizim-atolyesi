import unittest
import cv2 as cv
import numpy as np
from calibrate import board_create, calibrate_observations, detect
class CalibrationTest(unittest.TestCase):
    def setUp(self):
        self.b=board_create(20,14);self.size=(1280,960)
        self.K=np.array([[1000.,0,640],[0,1020,480],[0,0,1]])
        self.D=np.array([-.08,.02,.001,-.001,0.])
        self.ids=np.arange(len(self.b.getChessboardCorners()),dtype=np.int32)
        self.obs=[]
        for i in range(20):
            r=np.array([.32*np.sin(i),.32*np.cos(i),.08*np.sin(i*2)])
            t=np.array([-65.+100*np.sin(i*1.7),-45.+80*np.cos(i*1.2),420.+45*np.cos(i)])
            p,_=cv.projectPoints(self.b.getChessboardCorners(),r,t,self.K,self.D)
            self.obs.append((p,self.ids))
    def run_cal(self,obs):return calibrate_observations(self.b,obs,self.size,'synthetic','main','fixed')
    def test_recovery(self):
        r=self.run_cal(self.obs);self.assertLess(r['rmsPx'],.001);self.assertLess(abs(r['cameraMatrix'][0][0]-1000),.1);self.assertTrue(r['screeningPassed']);self.assertFalse(r['scaleVerified']);self.assertFalse(r['physicalAccuracyVerified'])
    def test_too_few(self):
        with self.assertRaises(ValueError):self.run_cal(self.obs[:3])
    def test_repeated_pose(self):
        with self.assertRaises(ValueError):self.run_cal([self.obs[0]]*12)
    def test_bad_board(self):
        with self.assertRaises(ValueError):board_create(20,21)
    def test_detection(self):
        im=self.b.generateImage((1000,750),marginSize=30);obs,size=detect(self.b,[im]);self.assertEqual(len(obs),1);self.assertEqual(size,(1000,750))
    def test_mixed_resolution(self):
        with self.assertRaises(ValueError):detect(self.b,[np.zeros((100,100),np.uint8),np.zeros((200,200),np.uint8)])
    def test_bad_corner(self):
        obs=list(self.obs);p,ids=obs[0];p=p.copy();p[0]=np.nan;obs[0]=(p,ids)
        with self.assertRaises(ValueError):self.run_cal(obs)
if __name__=='__main__':unittest.main(verbosity=2)
