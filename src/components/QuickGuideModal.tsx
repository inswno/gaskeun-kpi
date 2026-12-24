import { BookOpen, X } from 'lucide-react';

interface QuickGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const GUIDE_SECTIONS = [
  {
    num: '01',
    title: 'Masuk Tanpa Ribet',
    body: 'Nggak perlu daftar akun atau ribet login. Tinggal ketik nama panggilan kamu, terus pilih mau main bareng di satu layar plus bot atau bikin room online biar semua bestie bisa gabung dari HP masing-masing pakai kode 4 huruf atau link invite.',
  },
  {
    num: '02',
    title: 'Host Bebas Atur Vibe & Kategori',
    body: 'Sebelum tombol mulai dipencet, host bebas centang kategori kuis apa aja yang mau dimainin, mulai dari Akuntansi, Keuangan & Pajak, Procurement, Pengetahuan Umum, Matematika, Agama Islam, sampai kategori bonus Gen Z. Jumlah ronde, hadiah juara satu sampai tiga, plus tantangan lucu juga bisa di-custom sesuka hati.',
  },
  {
    num: '03',
    title: 'Urutan Diacak, Dadu Jalan',
    body: 'Begitu game dimulai, urutan giliran langsung diacak otomatis biar adil no debat. Di tiap giliran, lempar dadu buat keliling 24 petak papan: ada Kuis, Kas Masuk, Kartu Klaim, Audit Mendadak, Misi Kedekatan, dan Lelang Tender Kilat buat rebutan vendor paling green flag.',
  },
  {
    num: '04',
    title: 'Kuis Rebutan & Plot Twist Comeback',
    body: 'Tiap akhir ronde bakal muncul Kuis Rebutan yang bisa dijawab semua pemain barengan. Siapa paling cepet dan bener, auto panen poin! Tenang aja, pemain yang lagi di posisi paling bawah juga dapet Bonus Comeback dua kali lipat biar drama salip-menyalip tetap seru.',
  },
  {
    num: '05',
    title: 'Naik Podium & Roda Juru Kunci',
    body: 'Pas semua ronde kelar, pemilik poin paling slay bakal naik podium dan klaim hadiah dari host. Buat yang finis paling bawah, jangan overthinking dulu — tinggal putar Roda Tantangan dengan sportif biar acara makin pecah dan jadi core memory bareng tim.',
  },
];

export function QuickGuideModal({ open, onClose }: QuickGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#051410]/82 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
    >
      <div
        className="w-full max-w-xl bg-[#F7F5EE] text-[#1D2521] rounded-2xl border-2 border-[#D99B26]/55 shadow-2xl overflow-hidden animate-modal-enter my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Rule */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0E2F26] via-[#D99B26] to-[#0E2F26]" />

        {/* Header */}
        <div className="px-6 sm:px-8 pt-6 pb-4 border-b border-[#DCD4C1] flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0E2F26] text-[#ECC062] flex items-center justify-center shrink-0 mt-0.5">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 id="quick-guide-title" className="font-display text-xl sm:text-2xl font-extrabold text-[#0E2F26] leading-tight">
                Panduan Singkat Main
              </h2>
              <p className="text-xs sm:text-sm text-[#5B6760] mt-0.5">
                Baca bentar biar nggak bingung pas dadu udah muter.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="p-2 rounded-lg text-[#5B6760] hover:text-[#0E2F26] hover:bg-[#ECE7DA] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clean Justified Editorial Body */}
        <div className="px-6 sm:px-8 py-5 max-h-[62vh] overflow-y-auto divide-y divide-[#E4DDD0]">
          {GUIDE_SECTIONS.map((sec) => (
            <section key={sec.num} className="py-4 first:pt-1 last:pb-1">
              <div className="flex items-baseline gap-2.5 mb-1.5">
                <span className="font-mono text-xs font-bold text-[#B87D16] tabular-nums">
                  {sec.num}
                </span>
                <h3 className="font-display text-sm sm:text-base font-bold text-[#0E2F26]">
                  {sec.title}
                </h3>
              </div>
              <p
                lang="id"
                className="font-sans text-[13.5px] sm:text-[14.5px] leading-[1.72] text-[#2F3A34] text-justify hyphens-auto pl-6"
              >
                {sec.body}
              </p>
            </section>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 sm:px-8 py-4 bg-[#EFEAE0] border-t border-[#DCD4C1] flex items-center justify-between gap-3">
          <span className="text-[11px] sm:text-xs font-medium text-[#5B6760]">
            Kerja Pelan · Iya-in Aja · Valid no debat
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl font-display font-bold text-sm bg-[#0E2F26] hover:bg-[#1C5242] text-[#FCFBF7] transition-colors cursor-pointer whitespace-nowrap"
          >
            Gas, Paham!
          </button>
        </div>
      </div>
    </div>
  );
}
