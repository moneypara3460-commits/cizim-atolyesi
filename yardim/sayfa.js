// Tekstil, ayakkabı ve ana ekran sayfalarına "🔎 Nasıl yaparım?" düğmesini ekler. Bölüm, betik adresindeki ?b= ile gelir.
// <script type="module" src="./yardim/sayfa.js?b=tekstil&v=…"></script>
import { openYardim, adrestenYardim } from './ui.js?v=20261204b';

const bolum = new URL(import.meta.url).searchParams.get('b') || null;
const $ = (s) => document.querySelector(s);
function bildir(m) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = m; t.style.opacity = '1'; t.classList.add('on', 'show');
  clearTimeout(bildir.z); bildir.z = setTimeout(() => { t.style.opacity = ''; t.classList.remove('on', 'show'); }, 3000);
}
// "Beni oraya götür": tekstilde proje sekmesi, ayakkabıda sayfa
function git(g) {
  if (!g) return;
  if (g.tx) {
    const b = document.querySelector(`[data-a="tab"][data-v="${g.tx}"]`);
    if (b) b.click(); else bildir('Önce bir proje aç ya da yeni proje oluştur; sonra bu sekme açılır.');
  }
  if (g.ayk) {
    const b = document.querySelector(`#nav [data-page="${g.ayk}"]`);
    if (b) b.click(); else bildir('Bu sayfa bulunamadı.');
  }
}
const ac = (o = {}) => openYardim({ bolum, git, ...o });
function dugme() {
  const yer = $('#to-guide') || $('#to-home');
  const ust = yer ? yer.parentElement : $('#top') || $('#pick header') || $('header');
  if (!ust || $('#b-yardim')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'b-yardim'; b.className = 'btn';
  b.title = 'Nasıl yaparım? Ne yapmak istediğini yaz'; b.setAttribute('aria-label', 'Nasıl yaparım?');
  b.textContent = bolum ? '🔎' : '🔎 Nasıl yaparım?';
  b.addEventListener('click', () => ac());
  if (!bolum) Object.assign(b.style, { display: 'block', margin: '12px auto 0', padding: '11px 16px', borderRadius: '12px', border: '1px solid #0284c7', background: '#0c4a6e', color: '#e0f2fe', font: '600 15px system-ui,sans-serif', cursor: 'pointer' });
  if (yer) ust.insertBefore(b, yer); else ust.appendChild(b);
}
dugme();
adrestenYardim({ bolum, git });
export { ac as yardimAc };
