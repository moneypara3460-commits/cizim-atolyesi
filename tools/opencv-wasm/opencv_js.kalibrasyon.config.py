# Çizim Atölyesi — kalibrasyon için daraltılmış OpenCV.js beyaz listesi
# Kaynak: OpenCV 4.14.0 platforms/js/opencv_js.config.py (Apache-2.0). Yalnız
# tools/kalibrasyon-v0/calibrate.py adımlarının ihtiyaç duyduğu sınıf ve işlevler bırakıldı.
# build_js.py --config bu dosyayı embindgen içinde çalıştırır (makeWhiteList orada tanımlı).

core = {
    '': ['norm', 'mean', 'meanStdDev', 'minMaxLoc', 'transpose', 'setLogLevel', 'getLogLevel'],
    'Algorithm': [],
}

imgproc = {
    '': ['cvtColor', 'resize', 'equalizeHist', 'warpPerspective'],
}

objdetect = {
    '': ['getPredefinedDictionary', 'drawDetectedCornersCharuco'],
    'aruco_PredefinedDictionaryType': [],
    'aruco_Dictionary': ['Dictionary'],
    'aruco_Board': ['Board', 'matchImagePoints', 'generateImage'],
    'aruco_CharucoParameters': ['CharucoParameters'],
    'aruco_CharucoBoard': ['CharucoBoard', 'generateImage', 'getChessboardCorners',
                           'checkCharucoCornersCollinear', 'matchImagePoints',
                           'getLegacyPattern', 'setLegacyPattern'],
    'aruco_DetectorParameters': ['DetectorParameters'],
    'aruco_RefineParameters': ['RefineParameters'],
    'aruco_CharucoDetector': ['CharucoDetector', 'setBoard', 'setCharucoParameters',
                              'setDetectorParameters', 'setRefineParameters', 'detectBoard'],
}

calib3d = {
    '': ['calibrateCameraExtended', 'projectPoints', 'Rodrigues', 'solvePnP',
         'undistort', 'initUndistortRectifyMap', 'getDefaultNewCameraMatrix'],
}

white_list = makeWhiteList([core, imgproc, objdetect, calib3d])
