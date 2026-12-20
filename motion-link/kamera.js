// Camera-only adapter; never dispatch synthetic pointer events or mutate geometry.
export function cameraRotate(app,delta){
  const {camera,controls,THREE}=app||{};
  if(!camera||!controls?.enabled||!THREE||!Array.isArray(delta)||delta.length!==4||!delta.every(Number.isFinite))return false;
  const q=new THREE.Quaternion(...delta).normalize();
  // Convert device-local rotation into the current camera frame.
  const basis=camera.quaternion.clone();
  const world=basis.clone().multiply(q).multiply(basis.clone().invert());
  const offset=camera.position.clone().sub(controls.target);
  if(!Number.isFinite(offset.lengthSq())||offset.lengthSq()<1e-8)return false;
  offset.applyQuaternion(world);
  camera.position.copy(controls.target).add(offset);
  // OrbitControls retains its up direction and polar limits (no camera roll).
  controls.update();
  return true;
}
