// three.js 0.160 + three-mesh-bvh 0.6.0 uyumsuzluğu için yama (vendor dosyalarına dokunmadan).
// three 0.160'ta Triangle.getInterpolation sıfır alanlı (dejenere) üçgende null döndürür; three-mesh-bvh 0.6.0 ışın
// kesişiminde dönen değeri denetlemeden kullanır (intersection.normal.dot …). CSG (three-bvh-csg) iç/dış yönünü rastgele
// sapmalı ışınlarla bulduğu için, modelde dejenere bir üçgen varsa yeniden çizim ara sıra "Cannot read properties of null
// (reading 'dot')" hatasıyla durur. Yama: null yerine three'nin zaten doldurduğu sıfır hedefi döndürülür (sıfır alanlı üçgenin
// enterpolasyonu tanımsızdır; sıfır normal ışın yönüyle 0 verir, iç/dış sayımını etkilemez).
export function threeYama(THREE) {
  const T = THREE && THREE.Triangle;
  if (!T || T.__yamali) return false;
  const asil = T.getInterpolation;
  T.getInterpolation = function (point, p1, p2, p3, v1, v2, v3, target) {
    const r = asil.call(this, point, p1, p2, p3, v1, v2, v3, target);
    return r === null ? target : r;
  };
  T.__yamali = true;
  return true;
}
