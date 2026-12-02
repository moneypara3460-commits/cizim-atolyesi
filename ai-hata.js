// Yapay zekâ isteklerinde sunucudan gelen hatayı kullanıcının anlayacağı cümleye çevirir.
// Sunucu zaten Türkçe açıklama gönderiyorsa o kullanılır; yalnız ham durum kodu ("… (400)") ya da kod gelirse açıklanır.
const UST = {
  400: 'Yapay zekâ isteği kabul etmedi. Hizmetin kullanım bakiyesi bitmiş olabilir ya da fotoğraf okunamadı; biraz sonra farklı bir fotoğrafla tekrar dene.',
  401: 'Yapay zekâ hizmetine bağlanılamadı (sunucu anahtarı). Lütfen bize bildir.',
  403: 'Yapay zekâ hizmetine bağlanılamadı (sunucu anahtarı). Lütfen bize bildir.',
  404: 'Yapay zekâ modeli bulunamadı. Lütfen bize bildir.',
  413: 'Fotoğraf yapay zekâ için çok büyük. Daha küçük bir fotoğraf dene.',
  429: 'Yapay zekâ şu an çok yoğun. 1–2 dakika sonra tekrar dene.',
  500: 'Yapay zekâ hizmetinde geçici bir sorun var. Biraz sonra tekrar dene.',
  529: 'Yapay zekâ şu an çok yoğun. 1–2 dakika sonra tekrar dene.',
};
const SUNUCU = {
  400: 'İstek geçersiz. Fotoğrafları yeniden seçip tekrar dene.',
  401: 'Oturumun sona ermiş. Çıkış yapıp Google ile yeniden giriş yap.',
  404: 'Sunucu fonksiyonu bulunamadı (henüz yüklenmemiş olabilir). Lütfen bize bildir.',
  413: 'Fotoğrafların toplam boyutu çok büyük. Daha az ya da daha küçük fotoğraf dene.',
  429: 'Bugünkü yapay zekâ kullanım sınırına ulaşıldı. Yarın tekrar dene.',
  500: 'Sunucuda bir hata oluştu. Biraz sonra tekrar dene.',
  502: 'Sunucu şu an yanıt vermiyor. Biraz sonra tekrar dene.',
  503: 'Yapay zekâ şu an kapalı. Biraz sonra tekrar dene.',
  504: 'Yapay zekâ çok uzun sürdü, zaman aşımı oldu. Daha az fotoğrafla tekrar dene.',
  546: 'Yapay zekâ çok uzun sürdü, zaman aşımı oldu. Daha az fotoğrafla tekrar dene.',
};
export function aiHata(status, j) {
  const m = j && typeof j.error === 'string' ? j.error : '';
  const u = /yanıt vermedi \((\d{3})\)/.exec(m);
  if (u) {
    const k = +u[1];
    return (UST[k] || (k >= 500 ? UST[500] : UST[400])) + ' (kod ' + k + ')';
  }
  if (m) return m;
  const s = +status || 0;
  return (SUNUCU[s] || (s >= 500 ? SUNUCU[502] : 'Beklenmeyen bir hata oluştu.')) + (s ? ' (kod ' + s + ')' : '');
}
export const AG_HATASI = 'İnternet bağlantısı yok ya da sunucuya ulaşılamadı';
