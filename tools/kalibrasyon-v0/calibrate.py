"""Offline ChArUco camera calibration prototype. Not a physical accuracy certificate.

Claude denetimi (17 Aralık 2026) değişiklikleri:
- calibrateCamera → calibrateCameraExtended: parametre standart sapmaları (intrinsicsStd) çıktıya yazılır ve elemeye girer.
  Gerekçe: "en büyük eğim açısı ≥ 15°" kuralı 11 eğimsiz + 1 eğik görüntüden oluşan seti geçiriyordu; o sette
  fx %10, cx/cy 22–25 px yanlıştı ama rms 0,38 px ve screeningPassed True idi. σfx/fx o sette %5,4, iyi sette %0,9.
  calibrateCameraExtended opencv.js beyaz listesinde de vardır (WASM geçişi aynı fonksiyonla yapılır).
- Çıktıya tahta tanımı (board) eklendi: sonuç hangi fiziksel hedefle alındığını taşımazsa doğrulanamaz.
- Eleme gerekçeleri (screeningReasons) çıktıya yazılır.
"""
import cv2 as cv
import numpy as np
import math


def board_create(square_mm, marker_mm):
    if not (math.isfinite(square_mm) and math.isfinite(marker_mm) and 0 < marker_mm < square_mm):
        raise ValueError('Invalid physical board dimensions')
    return cv.aruco.CharucoBoard((7, 5), float(square_mm), float(marker_mm), cv.aruco.getPredefinedDictionary(cv.aruco.DICT_4X4_50))


def calibrate_observations(board, observations, size, device, lens, focus):
    if not all(isinstance(v,str) and v.strip() for v in (device,lens,focus)):
        raise ValueError('Device, lens and focus identifiers required')
    if len(size)!=2 or min(size)<=0 or len(observations)<12:
        raise ValueError('At least 12 observations and valid image size required')
    obj=[]; img=[]
    for corners, ids in observations:
        corners=np.asarray(corners,dtype=np.float32).reshape(-1,2)
        ids=np.asarray(ids,dtype=np.int32).reshape(-1,1)
        if len(ids)<12 or len(ids)!=len(corners) or len(np.unique(ids))!=len(ids) or not np.isfinite(corners).all():
            raise ValueError('Invalid or incomplete observation')
        if np.any(ids<0) or np.any(ids>=len(board.getChessboardCorners())) or np.any(corners<0) or np.any(corners>=np.array(size)):
            raise ValueError('Corner outside valid range')
        o,i=board.matchImagePoints(corners.reshape(-1,1,2),ids)
        obj.append(o);img.append(i)
    # Reject repeated poses and poorly distributed observations. These are screening checks, not metrology proof.
    centers=np.array([x.reshape(-1,2).mean(axis=0) for x in img]); spread=np.ptp(centers,axis=0)/np.array(size)
    if min(spread)<.12: raise ValueError('Insufficient image coverage / pose diversity')
    rms,K,D,rv,tv,std_int,_std_ext,per_view=cv.calibrateCameraExtended(obj,img,tuple(size),None,None)
    std_int=std_int.ravel()
    if not np.isfinite(K).all() or not np.isfinite(D).all() or not math.isfinite(rms) or min(K[0,0],K[1,1])<=0:
        raise ValueError('Invalid calibration result')
    normals=np.array([cv.Rodrigues(r)[0][:,2] for r in rv]); angles=np.arccos(np.clip(normals@normals.T,-1,1))
    if float(angles.max())<math.radians(15): raise ValueError('Insufficient board tilt diversity')
    errors=[]
    for o,i,r,t in zip(obj,img,rv,tv):
        projected,_=cv.projectPoints(o,r,t,K,D)
        errors.append(float(np.sqrt(np.mean(np.sum((projected.reshape(-1,2)-i.reshape(-1,2))**2,axis=1)))))
    names=['fx','fy','cx','cy','k1','k2','p1','p2','k3']
    std={n:float(v) for n,v in zip(names,std_int[:len(names)])}
    if not all(math.isfinite(v) and v>=0 for v in std.values()): raise ValueError('Invalid parameter uncertainty')
    reasons=[]
    if rms>.5: reasons.append('RMS_ABOVE_0_5_PX')
    if max(errors)>1.0: reasons.append('VIEW_RMS_ABOVE_1_PX')
    # Parametre belirsizliği eşikleri (deneysel, eleme amaçlı; fiziksel doğruluk kanıtı değil)
    if std['fx']/K[0,0]>.02 or std['fy']/K[1,1]>.02: reasons.append('FOCAL_UNCERTAINTY_ABOVE_2_PERCENT')
    if std['cx']>.015*size[0] or std['cy']>.015*size[1]: reasons.append('PRINCIPAL_POINT_UNCERTAINTY_ABOVE_1_5_PERCENT')
    sq=board.getChessboardSize()
    return {'schema':'camera-calibration/0','device':device,'lens':lens,'focus':focus,'imageSize':list(size),
            'board':{'type':'charuco','squaresX':int(sq[0]),'squaresY':int(sq[1]),'squareMm':float(board.getSquareLength()),'markerMm':float(board.getMarkerLength()),'dictionary':'DICT_4X4_50'},
            'cameraMatrix':K.tolist(),'distortion':D.ravel().tolist(),'intrinsicsStd':std,'rmsPx':float(rms),'perViewRmsPx':errors,'views':len(obj),
            'screeningPassed':not reasons,'screeningReasons':reasons,'scaleVerified':False,'physicalAccuracyVerified':False}


def detect(board, images):
    detector=cv.aruco.CharucoDetector(board); observations=[]; size=None
    for im in images:
        if im is None or im.ndim not in (2,3): raise ValueError('Invalid image')
        current=(im.shape[1],im.shape[0])
        if size is not None and current!=size: raise ValueError('Mixed resolutions')
        size=current
        corners,ids,_,_=detector.detectBoard(im)
        if ids is not None and len(ids)>=12: observations.append((corners,ids))
    return observations,size
