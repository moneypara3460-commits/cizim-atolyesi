// MULTIMODAL CONTROL — kontrol yöntemleri arasında hakem (saf JS).
// Öncelik: dokunma / fare (en yüksek) > parmakla kontrol (kamera) > sesli komut > bilek hareketi (en düşük).
//  - Parmakla kontrol açıkken bilek hareketi sahneye hiç komut vermez (ikisi aynı işaretçiyi kullanır).
//  - Sesli komut dinlenirken bilek susar (komut sırasında model kaymasın).
//  - Kullanıcı ekrana dokununca / fareyi kullanınca bilek DOKUNMA_SURESI boyunca susar.
//  - Bilek komutları yalnız görünüm işlemleridir (döndür / taşı / yakınlaştır / seç); proje değiştirmez.
export const DOKUNMA_SURESI = 1500;

export class KontrolHakemi {
  constructor({ simdi = () => Date.now() } = {}) { this.simdi = simdi; this.sonDokunma = -Infinity; this.parmakAktif = false; this.sesAktif = false; this.bilekAcik = false; }
  dokunma(t = this.simdi()) { this.sonDokunma = t; }
  parmak(aktif) { this.parmakAktif = !!aktif; }
  ses(aktif) { this.sesAktif = !!aktif; }
  bilek(acik) { this.bilekAcik = !!acik; }
  bilekIzinli(t = this.simdi()) {
    if (!this.bilekAcik) return { izin: false, neden: 'Bilek kontrolü kapalı' };
    if (this.parmakAktif) return { izin: false, neden: 'Parmakla kontrol açık' };
    if (this.sesAktif) return { izin: false, neden: 'Sesli komut dinleniyor' };
    if (t - this.sonDokunma < DOKUNMA_SURESI) return { izin: false, neden: 'Ekran kullanılıyor' };
    return { izin: true, neden: '' };
  }
}
