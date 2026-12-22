// server.ts
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";

// src/game/board.ts
var BOARD_TILES = [
  // Top row (left to right)
  { id: 0, type: "START", label: "Gajian", shortLabel: "START", gridCol: 1, gridRow: 1 },
  { id: 1, type: "KUIS_AKUNTANSI", label: "Kuis Akuntansi", shortLabel: "Akuntansi", gridCol: 2, gridRow: 1 },
  { id: 2, type: "BONUS", label: "Kas Masuk", shortLabel: "Bonus", gridCol: 3, gridRow: 1 },
  { id: 3, type: "KUIS_PROCUREMENT", label: "Kuis Procurement", shortLabel: "Procure", gridCol: 4, gridRow: 1 },
  { id: 4, type: "REIMBURSE", label: "Kartu Klaim", shortLabel: "Klaim", gridCol: 5, gridRow: 1 },
  { id: 5, type: "KUIS_KEUANGAN", label: "Kuis Keuangan", shortLabel: "Keuangan", gridCol: 6, gridRow: 1 },
  { id: 6, type: "TENDER", label: "Tender Kilat", shortLabel: "Tender", gridCol: 7, gridRow: 1 },
  // Right column (top to bottom)
  { id: 7, type: "AUDIT", label: "Audit Mendadak", shortLabel: "Audit", gridCol: 7, gridRow: 2 },
  { id: 8, type: "KUIS_UMUM", label: "Pengetahuan Umum", shortLabel: "Umum", gridCol: 7, gridRow: 3 },
  { id: 9, type: "CHALLENGE", label: "Misi Kedekatan", shortLabel: "Kompak", gridCol: 7, gridRow: 4 },
  { id: 10, type: "KUIS_SOSIAL", label: "Pengetahuan Sosial", shortLabel: "Sosial", gridCol: 7, gridRow: 5 },
  { id: 11, type: "BONUS", label: "Dividen Mini", shortLabel: "Dividen", gridCol: 7, gridRow: 6 },
  // Bottom row (right to left)
  { id: 12, type: "TENDER", label: "Tender Kilat", shortLabel: "Tender", gridCol: 7, gridRow: 7 },
  { id: 13, type: "KUIS_KEUANGAN", label: "Kuis Keuangan", shortLabel: "Keuangan", gridCol: 6, gridRow: 7 },
  { id: 14, type: "REIMBURSE", label: "Kartu Klaim", shortLabel: "Klaim", gridCol: 5, gridRow: 7 },
  { id: 15, type: "AUDIT", label: "Audit Mendadak", shortLabel: "Audit", gridCol: 4, gridRow: 7 },
  { id: 16, type: "KUIS_AKUNTANSI", label: "Kuis Akuntansi", shortLabel: "Akuntansi", gridCol: 3, gridRow: 7 },
  { id: 17, type: "KUIS_UMUM", label: "Pengetahuan Umum", shortLabel: "Umum", gridCol: 2, gridRow: 7 },
  { id: 18, type: "KUIS_PROCUREMENT", label: "Kuis Procurement", shortLabel: "Procure", gridCol: 1, gridRow: 7 },
  // Left column (bottom to top)
  { id: 19, type: "CHALLENGE", label: "Misi Kedekatan", shortLabel: "Kompak", gridCol: 1, gridRow: 6 },
  { id: 20, type: "KUIS_SOSIAL", label: "Pengetahuan Sosial", shortLabel: "Sosial", gridCol: 1, gridRow: 5 },
  { id: 21, type: "TENDER", label: "Tender Kilat", shortLabel: "Tender", gridCol: 1, gridRow: 4 },
  { id: 22, type: "CHALLENGE", label: "Misi Kedekatan", shortLabel: "Kompak", gridCol: 1, gridRow: 3 },
  { id: 23, type: "AUDIT", label: "Audit Mendadak", shortLabel: "Audit", gridCol: 1, gridRow: 2 }
];
var BOARD_SIZE = BOARD_TILES.length;
var TEAMS = [
  { id: "neraca", name: "Tim Neraca", color: "#2563EB", bgSoft: "rgba(37, 99, 235, 0.16)" },
  { id: "kas", name: "Tim Arus Kas", color: "#D99B26", bgSoft: "rgba(217, 155, 38, 0.16)" },
  { id: "tender", name: "Tim Tender", color: "#0D9488", bgSoft: "rgba(13, 148, 136, 0.16)" },
  { id: "audit", name: "Tim Audit", color: "#DC4C4C", bgSoft: "rgba(220, 76, 76, 0.16)" }
];
var PLAYER_COLORS = [
  "#E05A47",
  // Coral Vermilion
  "#3B82F6",
  // Cobalt
  "#E5A93B",
  // Brass Amber
  "#14B8A6",
  // Jade Teal
  "#EC4899",
  // Berry Rose
  "#A855F7"
  // Royal Plum
];
var TOKEN_SHAPES = [
  "crown",
  "gem",
  "hex",
  "shield",
  "star",
  "coin"
];
var BOT_NAMES = ["Budi Excel", "Sari Jurnal", "Raka PO", "Dina Audit", "Tono Cash", "Lia RFP"];

// src/game/data.ts
var DEFAULT_REWARDS = [
  "Traktir Kopi Susu + Gelar Sultan Cashflow",
  "Bebas Bikin Notulen Rapat 1 Minggu",
  "Voucher Gorengan & Es Teh Jumbo"
];
var DEFAULT_CHALLENGES = [
  // Misi Kedekatan & Icebreaker Tim
  "Sebutkan 1 hal yang kamu kagumi dari teman di sebelah kananmu (atau pemain di atasmu).",
  "Ceritakan momen paling lucu atau memalukan saat pertama kali masuk kerja/gabung tim ini.",
  "Tebak makanan favorit atau minuman wajib pagi salah satu pemain \u2014 kalau tepat, tos bareng!",
  "Ajak 1 pemain lain melakukan tos / gaya foto kompak paling keren dalam hitungan 3-2-1.",
  "Bagikan 1 impian liburan atau hal kecil yang selalu bikin mood kamu langsung naik.",
  "Ucapkan terima kasih singkat & tulus ke 1 teman yang paling sering bantu kamu bulan ini.",
  "Pilih 1 pemain dan kompak sebutkan 3 kata yang paling menggambarkan tim ini secara serentak!",
  "Ceritakan 1 lagu favorit yang selalu kamu putar pas lagi butuh semangat.",
  "Tunjuk 1 teman yang menurutmu paling cocok jadi CEO 10 tahun lagi, jelaskan alasan kocaknya.",
  "Sebutkan 1 kebiasaan unik kamu di rumah/kantor yang mungkin belum diketahui teman-teman.",
  "Main sambung kalimat bareng 1 teman: buat 1 cerita positif tentang liburan tim impian!",
  "Berikan 1 saran healing atau tempat makan enak buat semua pemain di ruangan ini.",
  // Tantangan Seru Khas Kantor & Tim
  "Jualan pulpen bekas selama 25 detik pakai gaya CFO meyakinkan investor.",
  'Bacakan pantun dadakan yang ada kata "Invoice" dan "Kopi Susu".',
  "Pragakan adegan vendor lagi nego harga dengan muka paling melas selama 20 detik.",
  "Sebutkan 3 alasan telat kirim PO sambil gaya presenter berita TV.",
  'Pimpin tepuk tangan meriah untuk Juara 1 sambil teriak "Mantap Balance!".',
  "Ceritakan drama salah input nol di Excel dalam 2 kalimat super dramatis.",
  "Buat yel-yel 1 baris buat tim sendiri yang bikin semua orang senyum.",
  'Ucapkan "Three-Way Matching itu penting!" 3 kali super cepat tanpa salah.'
];
var QUIZ_BANK = [
  // ===================== AKUNTANSI (16) =====================
  {
    id: "ak-1",
    category: "AKUNTANSI",
    difficulty: "MUDAH",
    question: "Persamaan dasar akuntansi yang wajib selalu seimbang adalah...",
    options: [
      "Aset = Liabilitas + Ekuitas",
      "Aset = Pendapatan - Beban",
      "Kas = Utang + Modal",
      "Laba = Aset - Utang"
    ],
    correctIndex: 0,
    explanation: "Kalau Aset tidak sama dengan Liabilitas + Ekuitas, siap-siap begadang cari selisih di Excel!"
  },
  {
    id: "ak-2",
    category: "AKUNTANSI",
    difficulty: "MUDAH",
    question: "Saat perusahaan membeli laptop kantor secara tunai, jurnal yang benar adalah...",
    options: [
      "Debit Kas, Kredit Peralatan",
      "Debit Peralatan, Kredit Kas",
      "Debit Beban Kantor, Kredit Utang",
      "Debit Modal, Kredit Kas"
    ],
    correctIndex: 1,
    explanation: "Aset Peralatan bertambah (Debit) dan Aset Kas berkurang (Kredit). Total aset tetap sama."
  },
  {
    id: "ak-3",
    category: "AKUNTANSI",
    difficulty: "MUDAH",
    question: 'Saldo normal untuk akun "Beban Gaji" berada di sisi...',
    options: ["Kredit", "Debit", "Ekuitas", "Tidak bersaldo"],
    correctIndex: 1,
    explanation: "Ingat mantra sakti: Aset & Beban bersaldo normal Debit. Liabilitas, Ekuitas, Pendapatan = Kredit."
  },
  {
    id: "ak-4",
    category: "AKUNTANSI",
    difficulty: "SEDANG",
    question: "Pendapatan diterima di muka (Unearned Revenue) masuk ke kelompok akun...",
    options: ["Pendapatan Lain-lain", "Aset Lancar", "Liabilitas (Utang)", "Ekuitas"],
    correctIndex: 2,
    explanation: "Uang sudah diterima tapi barang/jasa belum dikirim, artinya kita masih punya kewajiban kepada pelanggan."
  },
  {
    id: "ak-5",
    category: "AKUNTANSI",
    difficulty: "SEDANG",
    question: "Apa tujuan utama mencatat penyusutan (depresiasi) aset tetap?",
    options: [
      "Mengurangi saldo kas bank setiap bulan",
      "Mengalokasikan biaya aset sepanjang masa manfaatnya",
      "Menaikkan nilai jual aset di neraca",
      "Menghindari pembayaran gaji lembur"
    ],
    correctIndex: 1,
    explanation: "Depresiasi adalah beban non-kas agar biaya aset sesuai dengan periode manfaatnya (matching principle)."
  },
  {
    id: "ak-6",
    category: "AKUNTANSI",
    difficulty: "SEDANG",
    question: "Pada metode accrual basis, pendapatan diakui ketika...",
    options: [
      "Uang tunai sudah masuk ke rekening bank",
      "Barang/jasa sudah diserahkan atau hak tagih timbul",
      "Kontrak baru mulai dibahas di chat",
      "Faktur pajak dicetak akhir tahun"
    ],
    correctIndex: 1,
    explanation: "Accrual basis mengakui transaksi saat kejadian ekonomi terjadi, bukan hanya saat kas berpindah tangan."
  },
  {
    id: "ak-7",
    category: "AKUNTANSI",
    difficulty: "SEDANG",
    question: "Jika persediaan akhir dinilai terlalu tinggi (overstated), maka Laba Bersih periode itu akan...",
    options: [
      "Terlalu rendah (understated)",
      "Terlalu tinggi (overstated)",
      "Tidak berpengaruh sama sekali",
      "Langsung berubah jadi rugi"
    ],
    correctIndex: 1,
    explanation: "Persediaan akhir tinggi membuat HPP (COGS) terlihat kecil, sehingga laba terlihat membengkak semu."
  },
  {
    id: "ak-8",
    category: "AKUNTANSI",
    difficulty: "MUDAH",
    question: "Laporan yang menunjukkan posisi Aset, Liabilitas, dan Ekuitas pada tanggal tertentu adalah...",
    options: [
      "Laporan Laba Rugi",
      "Laporan Arus Kas",
      "Neraca (Laporan Posisi Keuangan)",
      "Catatan atas Rekonsiliasi Bank"
    ],
    correctIndex: 2,
    explanation: 'Neraca adalah "foto snapshot" kekayaan perusahaan pada satu tanggal spesifik.'
  },
  {
    id: "ak-9",
    category: "AKUNTANSI",
    difficulty: "MENANTANG",
    question: "Dalam metode penilaian persediaan FIFO saat harga barang naik terus, maka HPP (COGS) cenderung...",
    options: [
      "Lebih rendah dibanding rata-rata tertimbang",
      "Lebih tinggi dari harga pasar terbaru",
      "Selalu sama dengan nol",
      "Tidak mempengaruhi laba kotor"
    ],
    correctIndex: 0,
    explanation: "First-In First-Out membebankan stok lama (yang lebih murah) lebih dulu ke HPP saat inflasi."
  },
  {
    id: "ak-10",
    category: "AKUNTANSI",
    difficulty: "SEDANG",
    question: "Rekonsiliasi bank dilakukan setiap bulan terutama untuk...",
    options: [
      "Mencari siapa yang paling sering beli kopi",
      "Menyelaraskan saldo kas di buku perusahaan dengan rekening koran bank",
      "Mengajukan kenaikan plafon kartu kredit",
      "Menghitung bonus akhir tahun otomatis"
    ],
    correctIndex: 1,
    explanation: "Perbedaan sering muncul karena cek beredar, setoran dalam perjalanan, atau biaya admin bank."
  },
  {
    id: "ak-11",
    category: "AKUNTANSI",
    difficulty: "MUDAH",
    question: 'Akun "Akumulasi Penyusutan" memiliki sifat sebagai...',
    options: [
      "Kontra-aset (mengurangi nilai tercatat aset tetap)",
      "Pendapatan ditangguhkan",
      "Kas kecil kantor",
      "Modal disetor tambahan"
    ],
    correctIndex: 0,
    explanation: "Saldo normalnya Kredit, berlawanan dengan aset tetap sehingga menghasilkan nilai buku bersih."
  },
  {
    id: "ak-12",
    category: "AKUNTANSI",
    difficulty: "SEDANG",
    question: "Beban yang sudah terjadi bulan ini tapi baru dibayar bulan depan harus dicatat sebagai...",
    options: [
      "Beban Dibayar di Muka",
      "Beban yang Masih Harus Dibayar (Accrued Expense)",
      "Aset Tidak Lancar",
      "Laba Ditahan"
    ],
    correctIndex: 1,
    explanation: "Jurnal penyesuaiannya: Debit Beban, Kredit Utang Beban agar laporan bulan ini tetap akurat."
  },
  {
    id: "ak-13",
    category: "AKUNTANSI",
    difficulty: "MUDAH",
    question: "Bukti transaksi yang muncul akibat penjualan barang secara kredit ke pelanggan akan menambah akun...",
    options: ["Utang Usaha", "Piutang Usaha", "Modal Saham", "Persediaan"],
    correctIndex: 1,
    explanation: "Piutang Usaha (Accounts Receivable) adalah hak tagih perusahaan kepada pelanggan."
  },
  {
    id: "ak-14",
    category: "AKUNTANSI",
    difficulty: "MENANTANG",
    question: "Prinsip materialitas dalam akuntansi berarti...",
    options: [
      "Semua transaksi wajib dicetak di kertas tebal",
      "Informasi penting yang dapat memengaruhi keputusan pengguna laporan wajib disajikan tepat",
      "Selisih Rp500 selalu wajib membentuk tim investigasi khusus",
      "Aset tetap tidak boleh dipindahkan dari gedung"
    ],
    correctIndex: 1,
    explanation: "Fokus pada angka dan fakta yang benar-benar berdampak bagi pengambil keputusan."
  },
  {
    id: "ak-15",
    category: "AKUNTANSI",
    difficulty: "SEDANG",
    question: 'Manakah di bawah ini yang termasuk transaksi dari "Jurnal Penutup" akhir tahun?',
    options: [
      "Memindahkan saldo pendapatan dan beban ke Ikhtisar Laba Rugi / Laba Ditahan",
      "Membeli ATK untuk rapat Januari",
      "Membayar DP vendor pameran",
      "Menerima tagihan listrik bulan berjalan"
    ],
    correctIndex: 0,
    explanation: "Akun nominal (pendapatan & beban) di-reset ke nol setiap akhir periode agar siap dipakai tahun baru."
  },
  {
    id: "ak-16",
    category: "AKUNTANSI",
    difficulty: "MENANTANG",
    question: "Cadangan Kerugian Piutang (Allowance for Doubtful Accounts) dibuat untuk menerapkan prinsip...",
    options: ["Konservatisme / Kehati-hatian", "Entitas Bisnis", "Kelangsungan Usaha saja", "Basis Kas"],
    correctIndex: 0,
    explanation: "Piutang tidak boleh disajikan terlalu optimis jika ada risiko sebagian pelanggan gagal bayar."
  },
  // ===================== KEUANGAN (16) =====================
  {
    id: "keu-1",
    category: "KEUANGAN",
    difficulty: "MUDAH",
    question: "Perusahaan bisa mencatat Laba Besar tapi tetap bangkrut karena kekurangan...",
    options: ["Logo baru", "Arus Kas (Cashflow)", "Jumlah printer", "Ruang rapat kaca"],
    correctIndex: 1,
    explanation: "Cash is king! Laba di atas kertas tidak bisa dipakai bayar gaji kalau uangnya masih nyangkut di piutang."
  },
  {
    id: "keu-2",
    category: "KEUANGAN",
    difficulty: "MUDAH",
    question: "Biaya sewa gedung kantor dan tagihan listrik bulanan termasuk kategori...",
    options: ["Capex (Belanja Modal)", "Opex (Belanja Operasional)", "Dividen", "Ekuitas"],
    correctIndex: 1,
    explanation: "Opex adalah biaya rutin untuk menjalankan operasional bisnis sehari-hari."
  },
  {
    id: "keu-3",
    category: "KEUANGAN",
    difficulty: "MUDAH",
    question: "Break-Even Point (BEP) adalah titik di mana...",
    options: [
      "Total pendapatan sama dengan total biaya (laba = 0)",
      "Utang perusahaan sama dengan nol",
      "Gaji karyawan naik dua kali lipat",
      "Persediaan di gudang habis total"
    ],
    correctIndex: 0,
    explanation: "Di titik BEP, bisnis tidak untung dan tidak rugi alias balik modal operasional."
  },
  {
    id: "keu-4",
    category: "KEUANGAN",
    difficulty: "SEDANG",
    question: "Jika Aset Lancar Rp600 juta dan Liabilitas Lancar Rp300 juta, berapa Current Ratio-nya?",
    options: ["0,5x", "1,5x", "2,0x", "3,0x"],
    correctIndex: 2,
    explanation: "Current Ratio = Aset Lancar / Liabilitas Lancar = 600 / 300 = 2,0x. Artinya likuiditas cukup sehat!"
  },
  {
    id: "keu-5",
    category: "KEUANGAN",
    difficulty: "SEDANG",
    question: "Modal Kerja Bersih (Net Working Capital) dihitung dengan rumus...",
    options: [
      "Total Aset - Total Utang",
      "Aset Lancar - Liabilitas Lancar",
      "Pendapatan - Pajak",
      "Kas + Aset Tetap"
    ],
    correctIndex: 1,
    explanation: "Working capital menunjukkan napas finansial jangka pendek perusahaan untuk berputar setiap bulan."
  },
  {
    id: "keu-6",
    category: "KEUANGAN",
    difficulty: "MUDAH",
    question: 'Konsep "Time Value of Money" menyatakan bahwa...',
    options: [
      "Uang Rp1 juta hari ini lebih bernilai daripada Rp1 juta tahun depan",
      "Uang tahun depan pasti lebih tebal dari hari ini",
      "Nilai uang tidak pernah terpengaruh inflasi",
      "Menyimpan uang di laci memberi bunga majemuk"
    ],
    correctIndex: 0,
    explanation: "Karena potensi imbal hasil (investasi) dan inflasi, uang di tangan hari ini bernilai lebih tinggi."
  },
  {
    id: "keu-7",
    category: "KEUANGAN",
    difficulty: "SEDANG",
    question: "Pembelian mesin produksi baru senilai Rp2 miliar yang dipakai 8 tahun termasuk...",
    options: ["Opex", "Capex (Capital Expenditure)", "Petty Cash", "Biaya Entertain"],
    correctIndex: 1,
    explanation: "Capex digunakan untuk membeli atau meningkatkan aset produktif jangka panjang."
  },
  {
    id: "keu-8",
    category: "KEUANGAN",
    difficulty: "MENANTANG",
    question: "Apa kepanjangan dan fungsi umum dari metrik EBITDA?",
    options: [
      "Earnings Before Interest, Taxes, Depreciation, and Amortization",
      "Estimasi Budget Internal Tahunan Departemen Aset",
      "Evaluasi Beban Investasi Tanpa Dividen Akhir",
      "Ekuitas Bersih Investor Triwulan Dua Akhir"
    ],
    correctIndex: 0,
    explanation: "EBITDA membantu membandingkan performa laba operasional inti antar perusahaan tanpa bias struktur utang/pajak."
  },
  {
    id: "keu-9",
    category: "KEUANGAN",
    difficulty: "SEDANG",
    question: "Jika anggaran promosi Rp100 juta dan realisasi aktual Rp125 juta, maka terjadi...",
    options: [
      "Favorable variance Rp25 juta",
      "Unfavorable variance Rp25 juta",
      "Surplus anggaran Rp25 juta",
      "Tidak ada selisih anggaran"
    ],
    correctIndex: 1,
    explanation: "Pengeluaran lebih besar dari budget disebut unfavorable (kurang menguntungkan) kecuali disertai ROI ekstra."
  },
  {
    id: "keu-10",
    category: "KEUANGAN",
    difficulty: "MUDAH",
    question: "Dana tunai kecil yang disimpan di kantor untuk pengeluaran darurat bernilai kecil disebut...",
    options: ["Petty Cash (Kas Kecil)", "Bond Reserve", "Sinking Fund", "Treasury Stock"],
    correctIndex: 0,
    explanation: "Cocok buat beli air galon, materai, atau parkir darurat \u2014 tetap wajib ada nota ya!"
  },
  {
    id: "keu-11",
    category: "KEUANGAN",
    difficulty: "MENANTANG",
    question: "Jika sebuah proyek punya Net Present Value (NPV) positif (+Rp150 juta), artinya proyek tersebut...",
    options: [
      "Diproyeksikan memberi nilai tambah di atas biaya modalnya",
      "Pasti rugi pada tahun pertama saja",
      "Wajib langsung dibatalkan",
      "Tidak memerlukan modal awal"
    ],
    correctIndex: 0,
    explanation: "NPV > 0 berarti arus kas masa depan (setelah didiskonto) lebih besar dari biaya investasinya."
  },
  {
    id: "keu-12",
    category: "KEUANGAN",
    difficulty: "SEDANG",
    question: "Dalam laporan arus kas, pembayaran dividen kepada pemegang saham masuk ke aktivitas...",
    options: ["Operasi", "Investasi", "Pendanaan (Financing)", "Rekonsiliasi"],
    correctIndex: 2,
    explanation: "Transaksi dengan pemilik modal atau pemberi pinjaman (utang bank/obligasi) dicatat di arus kas pendanaan."
  },
  {
    id: "keu-13",
    category: "KEUANGAN",
    difficulty: "MUDAH",
    question: "ROI (Return on Investment) sebesar 25% dari investasi Rp40 juta berarti keuntungan bersihnya...",
    options: ["Rp5 juta", "Rp10 juta", "Rp15 juta", "Rp25 juta"],
    correctIndex: 1,
    explanation: "25% \xD7 Rp40 juta = Rp10 juta keuntungan di atas modal awal."
  },
  {
    id: "keu-14",
    category: "KEUANGAN",
    difficulty: "MENANTANG",
    question: "Quick Ratio lebih ketat dibanding Current Ratio karena mengecualikan akun...",
    options: ["Kas dan Setara Kas", "Piutang Lancar", "Persediaan (Inventory)", "Deposito 1 bulan"],
    correctIndex: 2,
    explanation: "Persediaan butuh waktu untuk terjual dan menjadi uang tunai, sehingga dikeluarkan dari uji likuiditas cepat."
  },
  {
    id: "keu-15",
    category: "KEUANGAN",
    difficulty: "SEDANG",
    question: "Perusahaan dengan kas Rp600 juta dan burn rate bersih Rp100 juta/bulan memiliki runway...",
    options: ["3 bulan", "6 bulan", "10 bulan", "12 bulan"],
    correctIndex: 1,
    explanation: "Runway = Kas Tersedia / Burn Rate Bulanan = 600 / 100 = 6 bulan."
  },
  {
    id: "keu-16",
    category: "KEUANGAN",
    difficulty: "SEDANG",
    question: "Tujuan utama hedging (lindung nilai) dalam manajemen keuangan adalah...",
    options: [
      "Menghindari pajak impor",
      "Mengurangi risiko fluktuasi harga, kurs mata uang, atau suku bunga",
      "Menambah jumlah vendor baru",
      "Menggandakan utang jangka pendek"
    ],
    correctIndex: 1,
    explanation: "Hedging seperti sabuk pengaman finansial agar margin tidak hancur gara-gara kurs naik mendadak."
  },
  // ===================== PROCUREMENT (16) =====================
  {
    id: "pr-1",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: "Dalam proses Three-Way Matching sebelum pembayaran vendor, 3 dokumen yang wajib cocok adalah...",
    options: [
      "KTP, NPWP, dan Kartu Nama Vendor",
      "Purchase Order (PO), Goods Receipt (GR), dan Invoice",
      "Email Penawaran, Memo Rapat, dan Brosur",
      "RFI, NDA, dan Absensi Kurir"
    ],
    correctIndex: 1,
    explanation: "Jumlah & harga di PO harus klop dengan barang diterima (GR) dan tagihan (Invoice). Anti bayar hantu!"
  },
  {
    id: "pr-2",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: "Dokumen yang dikirim tim Procurement untuk meminta penawaran harga dari beberapa vendor adalah...",
    options: ["RFQ (Request for Quotation)", "SPK Lembur", "BAST Akhir", "Payroll Slip"],
    correctIndex: 0,
    explanation: "RFQ fokus pada harga dan spesifikasi jelas; sedangkan RFP dipakai untuk solusi yang lebih kompleks."
  },
  {
    id: "pr-3",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: "Apa beda utama RFI (Request for Information) dengan RFP (Request for Proposal)?",
    options: [
      "RFI untuk menggali informasi awal pasar; RFP untuk meminta proposal solusi detail",
      "RFI hanya untuk beli makanan ringan",
      "RFP tidak membutuhkan evaluasi sama sekali",
      "Keduanya sama persis dengan invoice"
    ],
    correctIndex: 0,
    explanation: "Urutan klasiknya: RFI (kenalan) \u2192 RFP/RFQ (bandingkan solusi & harga) \u2192 PO (deal!)."
  },
  {
    id: "pr-4",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: "Konsep TCO (Total Cost of Ownership) dalam memilih vendor berarti...",
    options: [
      "Selalu memilih harga beli paling murah di atas kertas",
      "Menghitung biaya beli + kirim + perawatan + risiko downtime + garansi",
      "Hanya melihat diskon akhir tahun",
      "Menghitung gaji tim marketing vendor"
    ],
    correctIndex: 1,
    explanation: "Barang murah tapi gampang rusak sering bikin biaya total jauh lebih mahal daripada kualitas baik."
  },
  {
    id: "pr-5",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: 'Termin pembayaran "Net 30" (TOP 30 hari) pada PO berarti...',
    options: [
      "Wajib bayar 30% di muka",
      "Pembayaran jatuh tempo 30 hari setelah invoice diterima/sesuai syarat kontrak",
      "Vendor wajib kirim barang 30 kali",
      "Diskon otomatis 30%"
    ],
    correctIndex: 1,
    explanation: "Negosiasi TOP yang sehat sangat membantu menjaga arus kas (cashflow) perusahaan."
  },
  {
    id: "pr-6",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: 'Apa risiko terbesar jika perusahaan menerapkan "Single Sourcing" untuk bahan baku kritis?',
    options: [
      "Terlalu banyak meeting evaluasi vendor",
      "Ketergantungan tinggi jika vendor mengalami gangguan stok atau menaikkan harga",
      "Kualitas barang otomatis jadi terlalu bagus",
      "Gudang jadi tidak muat menampung invoice"
    ],
    correctIndex: 1,
    explanation: "Untuk item kritis, dual sourcing atau vendor cadangan sangat dianjurkan agar suplai aman."
  },
  {
    id: "pr-7",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: "Dokumen internal yang dibuat departemen user untuk meminta dibelikan barang ke Procurement adalah...",
    options: ["Purchase Requisition (PR)", "Faktur Pajak", "Kwitansi", "Surat Jalan"],
    correctIndex: 0,
    explanation: "PR = permintaan internal; PO = pesanan resmi yang diterbitkan ke vendor eksternal."
  },
  {
    id: "pr-8",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: 'Istilah "Lead Time" dalam rantai pasok dan pengadaan merujuk pada...',
    options: [
      "Waktu total dari pemesanan dibuat sampai barang siap diterima",
      "Jumlah jam istirahat tim gudang",
      "Lamanya masa berlaku NPWP vendor",
      "Waktu yang dibutuhkan untuk tandatangan CFO"
    ],
    correctIndex: 0,
    explanation: 'Lead time yang akurat mencegah drama "stok habis pas musim ramai".'
  },
  {
    id: "pr-9",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: "Perjanjian tingkat layanan yang mengatur standar kualitas, waktu respons, dan denda keterlambatan vendor disebut...",
    options: ["SLA (Service Level Agreement)", "SKU", "FIFO", "KPI Pribadi"],
    correctIndex: 0,
    explanation: "SLA jadi pegangan objektif saat evaluasi performa vendor secara berkala."
  },
  {
    id: "pr-10",
    category: "PROCUREMENT",
    difficulty: "MENANTANG",
    question: 'Istilah "Maverick Spending" (pembelian liar) di perusahaan artinya...',
    options: [
      "Pembelian di luar kontrak/kebijakan Procurement tanpa persetujuan resmi",
      "Bonus akhir tahun untuk tim pembeli terbaik",
      "Diskon khusus saat beli grosir",
      "Pengiriman barang pakai pesawat kargo"
    ],
    correctIndex: 0,
    explanation: "Maverick spend menghilangkan daya tawar harga dan meningkatkan risiko kebocoran budget serta fraud."
  },
  {
    id: "pr-11",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: "Mengapa pemisahan tugas (Segregation of Duties) penting dalam pengadaan?",
    options: [
      "Agar email tidak menumpuk di satu orang",
      "Mencegah kecurangan: yang memesan, menerima barang, dan membayar tidak boleh satu orang",
      "Supaya proses wajib berlangsung minimal 2 bulan",
      "Agar semua divisi punya ruang sendiri"
    ],
    correctIndex: 1,
    explanation: "Kontrol internal klasik agar tidak ada vendor fiktif atau mark-up yang lolos diam-diam."
  },
  {
    id: "pr-12",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: "Stok pengaman tambahan di gudang untuk mengantisipasi lonjakan permintaan atau telat kirim disebut...",
    options: ["Safety Stock", "Dead Stock", "Retur Pembelian", "Pre-Order"],
    correctIndex: 0,
    explanation: "Safety stock adalah bantalan penolong saat supplier kena macet atau permintaan naik mendadak."
  },
  {
    id: "pr-13",
    category: "PROCUREMENT",
    difficulty: "MENANTANG",
    question: 'Dalam istilah perdagangan (Incoterms), "FOB" (Free On Board) umumnya berarti...',
    options: [
      "Penjual menanggung biaya sampai barang dimuat di kapal pelabuhan asal",
      "Semua barang dikirim gratis tanpa biaya asuransi seumur hidup",
      "Pembeli tidak perlu bayar bea cukai impor",
      "Barang wajib dikirim melalui kurir motor"
    ],
    correctIndex: 0,
    explanation: "Risiko berpindah ke pembeli begitu barang berada di atas kapal di pelabuhan pengapalan."
  },
  {
    id: "pr-14",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: 'Saat mengevaluasi "Price Variance" vs "Volume Variance", penghematan sejati (cost saving) terjadi bila...',
    options: [
      "Harga satuan turun berkat negosiasi dengan kualitas tetap sesuai spesifikasi",
      "Jumlah barang dikurangi separuh agar total tagihan terlihat kecil",
      "Pembayaran ditunda sampai vendor lupa menagih",
      "Kualitas barang diturunkan tanpa memberi tahu user"
    ],
    correctIndex: 0,
    explanation: "Cost saving harus apel-ke-apel: kualitas dan spesifikasi tetap terjaga!"
  },
  {
    id: "pr-15",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: "Penerapan E-Procurement dan Reverse Auction paling efektif digunakan untuk...",
    options: [
      "Meningkatkan transparansi tender dan memicu kompetisi harga sehat",
      "Menggantikan semua rapat tim menjadi game",
      "Menghapus kebutuhan tanda tangan kontrak",
      "Membuat vendor tidak tahu spesifikasi barang"
    ],
    correctIndex: 0,
    explanation: "Jejak digital jelas, audit senang, dan harga lebih kompetitif."
  },
  {
    id: "pr-16",
    category: "PROCUREMENT",
    difficulty: "MENANTANG",
    question: 'Apa arti diskon pembayaran "2/10, Net 30" dari vendor?',
    options: [
      "Diskon 2% jika dibayar dalam 10 hari, atau bayar penuh dalam 30 hari",
      "Diskon 10% jika dibayar 2 kali cicilan",
      "Denda 2% per hari setelah 10 hari",
      "Gratis ongkir untuk pembelian minimal 30 unit"
    ],
    correctIndex: 0,
    explanation: "Lumayan banget! Jika kas perusahaan longgar, mengambil diskon 2% untuk bayar 20 hari lebih cepat sangat menguntungkan."
  },
  // ===================== PENGETAHUAN UMUM — LOKAL & MANCANEGARA (16) =====================
  {
    id: "um-1",
    category: "UMUM",
    difficulty: "MUDAH",
    question: "Gunung tertinggi di Pulau Jawa yang menjadi salah satu ikon pendakian Indonesia adalah...",
    options: ["Gunung Bromo", "Gunung Semeru", "Gunung Merapi", "Gunung Rinjani"],
    correctIndex: 1,
    explanation: "Puncak Mahameru di Gunung Semeru mencapai ketinggian 3.676 mdpl. Kalau Rinjani adanya di Lombok, NTB."
  },
  {
    id: "um-2",
    category: "UMUM",
    difficulty: "MUDAH",
    question: 'Negara manakah yang dikenal dengan julukan "Negeri Matahari Terbit"?',
    options: ["Korea Selatan", "Jepang", "Selandia Baru", "Filipina"],
    correctIndex: 1,
    explanation: 'Dalam bahasa Jepang, Nippon/Nihon secara harfiah berarti "asal matahari".'
  },
  {
    id: "um-3",
    category: "UMUM",
    difficulty: "MUDAH",
    question: "Planet di tata surya kita yang terkenal dengan sistem cincin paling besar dan terang adalah...",
    options: ["Mars", "Jupiter", "Saturnus", "Venus"],
    correctIndex: 2,
    explanation: "Cincin Saturnus sebagian besar tersusun dari miliaran bongkahan es dan batu."
  },
  {
    id: "um-4",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Danau vulkanik terbesar di dunia yang terletak di Provinsi Sumatera Utara adalah...",
    options: ["Danau Singkarak", "Danau Sentani", "Danau Toba", "Danau Poso"],
    correctIndex: 2,
    explanation: "Danau Toba terbentuk dari letusan supervolcano purba sekitar 74.000 tahun lalu dan memiliki Pulau Samosir di tengahnya."
  },
  {
    id: "um-5",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Kota mana yang menjadi ibu kota negara Australia?",
    options: ["Sydney", "Melbourne", "Canberra", "Perth"],
    correctIndex: 2,
    explanation: "Banyak yang tertukar dengan Sydney! Canberra dipilih sebagai kompromi antara Sydney dan Melbourne."
  },
  {
    id: "um-6",
    category: "UMUM",
    difficulty: "MUDAH",
    question: "Gas apakah yang paling banyak menyusun atmosfer Bumi (sekitar 78%)?",
    options: ["Oksigen", "Karbon Dioksida", "Nitrogen", "Argon"],
    correctIndex: 2,
    explanation: "Oksigen hanya sekitar 21%, sementara nitrogen mendominasi 78% udara yang kita hirup!"
  },
  {
    id: "um-7",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Pulau terluas ketiga di dunia yang sebagian wilayahnya berada di Indonesia adalah...",
    options: ["Sulawesi", "Sumatera", "Kalimantan (Borneo)", "Bali"],
    correctIndex: 2,
    explanation: "Kalimantan/Borneo hanya kalah luas dari Greenland dan Papua (New Guinea)!"
  },
  {
    id: "um-8",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Sungai terpanjang di dunia yang melintasi benua Afrika (bersaing ketat dengan Amazon) adalah...",
    options: ["Sungai Yangtze", "Sungai Nil", "Sungai Mekong", "Sungai Danube"],
    correctIndex: 1,
    explanation: "Sungai Nil membentang sekitar 6.650 km melewati 11 negara di Afrika hingga bermuara di Mesir."
  },
  {
    id: "um-9",
    category: "UMUM",
    difficulty: "MUDAH",
    question: "Tiga zona waktu resmi yang berlaku di Indonesia adalah...",
    options: [
      "WIB, WITA, dan WIT",
      "WIB, WIT, dan WIS",
      "GMT+5, GMT+6, dan GMT+7",
      "WIB, WIM, dan WITA"
    ],
    correctIndex: 0,
    explanation: "WIB (UTC+7), WITA (UTC+8), dan WIT (UTC+9) \u2014 membentang dari Sabang sampai Merauke."
  },
  {
    id: "um-10",
    category: "UMUM",
    difficulty: "MENANTANG",
    question: "Selat mana yang memisahkan Benua Asia dan Benua Amerika di dekat Rusia dan Alaska?",
    options: ["Selat Malaka", "Selat Gibraltar", "Selat Bering", "Selat Hormuz"],
    correctIndex: 2,
    explanation: "Di titik tersempitnya, jarak Rusia dan Alaska di Selat Bering cuma sekitar 82 km!"
  },
  {
    id: "um-11",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Hewan endemik Indonesia yang hanya hidup alami di Pulau Komodo, Rinca, dan sekitarnya di NTT adalah...",
    options: ["Anoa", "Cenderawasih", "Komodo", "Bekantan"],
    correctIndex: 2,
    explanation: "Komodo adalah kadal terbesar di dunia yang masih hidup hingga sekarang."
  },
  {
    id: "um-12",
    category: "UMUM",
    difficulty: "MENANTANG",
    question: "Siapakah penemu yang pertama kali mempopulerkan vaksin rabies dan metode pasteurisasi susu?",
    options: ["Isaac Newton", "Louis Pasteur", "Alexander Fleming", "Nikola Tesla"],
    correctIndex: 1,
    explanation: 'Metode pemanasan ringan untuk membunuh bakteri ini dinamai "pasteurisasi" dari nama beliau.'
  },
  {
    id: "um-13",
    category: "UMUM",
    difficulty: "MUDAH",
    question: "Samudra terluas di planet Bumi adalah...",
    options: ["Samudra Hindia", "Samudra Atlantik", "Samudra Pasifik", "Samudra Arktik"],
    correctIndex: 2,
    explanation: "Luas Samudra Pasifik bahkan lebih besar dari seluruh luas daratan di Bumi digabung!"
  },
  {
    id: "um-14",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Bandara internasional utama di Pulau Bali bernama...",
    options: ["Juanda", "I Gusti Ngurah Rai", "Sultan Hasanuddin", "Kualanamu"],
    correctIndex: 1,
    explanation: "Dinamai untuk menghormati pahlawan nasional asal Bali, Brigjen TNI (Anumerta) I Gusti Ngurah Rai."
  },
  {
    id: "um-15",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Negara di Eropa yang memiliki wilayah terluas sekaligus dua benua (Eropa & Asia) adalah...",
    options: ["Prancis", "Jerman", "Rusia", "Italia"],
    correctIndex: 2,
    explanation: "Rusia memiliki 11 zona waktu dan mencakup sekitar seperdelapan daratan yang dihuni di Bumi."
  },
  {
    id: "um-16",
    category: "UMUM",
    difficulty: "MENANTANG",
    question: "Garis imajiner yang melintasi Kota Pontianak, Kalimantan Barat, adalah...",
    options: ["Garis Bujur 0\xB0 (Greenwich)", "Garis Khatulistiwa (Ekuator)", "Garis Tanggal Internasional", "Garis Wallace"],
    correctIndex: 1,
    explanation: "Di Pontianak berdiri Tugu Khatulistiwa yang menjadi lokasi fenomena titik kulminasi matahari tanpa bayangan."
  },
  // ===================== PENGETAHUAN SOSIAL — LOKAL & MANCANEGARA (16) =====================
  {
    id: "sos-1",
    category: "SOSIAL",
    difficulty: "MUDAH",
    question: 'Semboyan "Bhinneka Tunggal Ika" berasal dari kitab kuno Nusantara yang berjudul...',
    options: ["Nagarakretagama", "Sutasoma", "Pararaton", "Ramayana"],
    correctIndex: 1,
    explanation: "Ditulis oleh Mpu Tantular pada era Kerajaan Majapahit, artinya berbeda-beda tetapi tetap satu."
  },
  {
    id: "sos-2",
    category: "SOSIAL",
    difficulty: "MUDAH",
    question: "Tradisi gotong royong dan tolong-menolong di masyarakat desa merupakan contoh dari nilai sosial...",
    options: ["Individualisme", "Solidaritas sosial", "Konsumerisme", "Etnosentrisme"],
    correctIndex: 1,
    explanation: "Solidaritas membuat komunitas lebih kuat menghadapi krisis \u2014 persis seperti tim yang kompak!"
  },
  {
    id: "sos-3",
    category: "SOSIAL",
    difficulty: "MUDAH",
    question: "Candi Buddha terbesar di dunia yang berada di Magelang, Jawa Tengah, adalah...",
    options: ["Candi Prambanan", "Candi Borobudur", "Candi Mendut", "Candi Muaro Jambi"],
    correctIndex: 1,
    explanation: "Borobudur dibangun pada abad ke-8\u20139 oleh Dinasti Syailendra dan masuk daftar Warisan Dunia UNESCO."
  },
  {
    id: "sos-4",
    category: "SOSIAL",
    difficulty: "SEDANG",
    question: 'Konsep hidup "Ikigai" dari Jepang yang populer di dunia kerja modern berarti...',
    options: [
      "Lembur sepanjang malam setiap hari",
      "Alasan atau tujuan bermakna yang membuat seseorang semangat bangun pagi",
      "Tradisi bertukar hadiah akhir tahun",
      "Teknik mengatur ruang kantor tanpa meja"
    ],
    correctIndex: 1,
    explanation: "Ikigai berada di persimpangan apa yang kamu suka, kuasai, dibutuhkan dunia, dan menghasilkan nilai."
  },
  {
    id: "sos-5",
    category: "SOSIAL",
    difficulty: "SEDANG",
    question: "Dalam sosiologi, kemampuan memahami perasaan dan sudut pandang orang lain tanpa menghakimi disebut...",
    options: ["Empati", "Arogansi", "Stereotip", "Asimilasi"],
    correctIndex: 0,
    explanation: "Empati adalah kunci komunikasi hangat di tim maupun pertemanan lintas latar belakang."
  },
  {
    id: "sos-6",
    category: "SOSIAL",
    difficulty: "MUDAH",
    question: "Organisasi kerja sama regional negara-negara Asia Tenggara (ASEAN) resmi didirikan di kota...",
    options: ["Jakarta", "Bangkok", "Singapura", "Kuala Lumpur"],
    correctIndex: 1,
    explanation: "Didirikan lewat Deklarasi Bangkok pada 8 Agustus 1967 oleh 5 negara pendiri termasuk Indonesia."
  },
  {
    id: "sos-7",
    category: "SOSIAL",
    difficulty: "SEDANG",
    question: 'Tradisi "Fika" yang sangat dicintai di Swedia saat jam kerja adalah...',
    options: [
      "Rapat berdiri selama 2 jam tanpa jeda",
      "Istirahat ngopi hangat ditemani kue kecil untuk mengobrol santai bareng rekan",
      "Olahraga lari maraton sebelum absen",
      "Tukar tempat duduk setiap Senin pagi"
    ],
    correctIndex: 1,
    explanation: "Orang Swedia percaya obrolan santai saat Fika justru memperkuat ide dan kedekatan tim!"
  },
  {
    id: "sos-8",
    category: "SOSIAL",
    difficulty: "SEDANG",
    question: "Rumah adat Tongkonan dengan atap melengkung menyerupai perahu berasal dari suku...",
    options: ["Minangkabau", "Toraja", "Batak Toba", "Dayak"],
    correctIndex: 1,
    explanation: "Tongkonan berada di Sulawesi Selatan dan menjadi pusat kehidupan sosial serta kekerabatan suku Toraja."
  },
  {
    id: "sos-9",
    category: "SOSIAL",
    difficulty: "MENANTANG",
    question: 'Istilah "Culture Shock" (gegar budaya) terjadi ketika seseorang...',
    options: [
      "Mengalami kecanggungan atau kebingungan saat beradaptasi dengan lingkungan budaya baru",
      "Berhasil menghafal 5 bahasa asing sekaligus",
      "Menang undian wisata gratis ke luar negeri",
      "Selalu sepakat dengan semua pendapat orang lain"
    ],
    correctIndex: 0,
    explanation: "Wajar banget! Cara mengatasinya adalah tetap ingin tahu, terbuka, dan tidak ragu bertanya dengan sopan."
  },
  {
    id: "sos-10",
    category: "SOSIAL",
    difficulty: "MUDAH",
    question: "Hari Sumpah Pemuda yang menjadi tonggak persatuan bangsa Indonesia diperingati setiap tanggal...",
    options: ["17 Agustus", "20 Mei", "28 Oktober", "10 November"],
    correctIndex: 2,
    explanation: "28 Oktober 1928 melahirkan ikrar satu tanah air, satu bangsa, dan bahasa persatuan Bahasa Indonesia."
  },
  {
    id: "sos-11",
    category: "SOSIAL",
    difficulty: "SEDANG",
    question: "Dalam etiket internasional di Jepang, bagaimana cara terbaik menerima kartu nama rekan bisnis?",
    options: [
      "Langsung dimasukkan ke saku celana belakang",
      "Diterima dengan dua tangan, dibaca sebentar dengan hormat, lalu diletakkan rapi",
      "Dipakai menulis catatan nomor telepon",
      "Dilipat dua agar mudah disimpan"
    ],
    correctIndex: 1,
    explanation: "Meishi (kartu nama) dianggap cerminan martabat pemiliknya di budaya bisnis Jepang."
  },
  {
    id: "sos-12",
    category: "SOSIAL",
    difficulty: "MENANTANG",
    question: 'Dalam psikologi sosial, "Bystander Effect" menggambarkan fenomena ketika...',
    options: [
      "Semakin banyak orang menyaksikan kejadian darurat, semakin kecil dorongan individu untuk bertindak duluan",
      "Seseorang bekerja lebih cepat saat sendirian di kafe",
      "Semua orang langsung kompak membantu tanpa diminta",
      "Karyawan lebih suka rapat online dibanding tatap muka"
    ],
    correctIndex: 0,
    explanation: "Makanya saat butuh bantuan, lebih efektif menunjuk/menyapa satu orang spesifik daripada berteriak umum."
  },
  {
    id: "sos-13",
    category: "SOSIAL",
    difficulty: "MUDAH",
    question: "Alat musik tradisional bambu dari Jawa Barat yang diakui UNESCO sebagai warisan budaya dunia adalah...",
    options: ["Sasando", "Angklung", "Tifa", "Gamelan Bali"],
    correctIndex: 1,
    explanation: "Asyiknya lagi, angklung hanya bisa menghasilkan harmoni merdu jika dimainkan bersama-sama!"
  },
  {
    id: "sos-14",
    category: "SOSIAL",
    difficulty: "SEDANG",
    question: 'Konsep "Hygge" asal Denmark menekankan pentingnya menciptakan...',
    options: [
      "Persaingan ketat antar tetangga",
      "Suasana hangat, nyaman, sederhana, dan kebersamaan dengan orang terdekat",
      "Jadwal harian padat dari subuh sampai malam",
      "Dekorasi serba mewah dan berharga tinggi"
    ],
    correctIndex: 1,
    explanation: "Tidak heran Denmark kerap masuk daftar negara paling bahagia di dunia!"
  },
  {
    id: "sos-15",
    category: "SOSIAL",
    difficulty: "MENANTANG",
    question: 'Peristiwa bersejarah "Konferensi Asia-Afrika" tahun 1955 yang memperkuat solidaritas antarnegara berlangsung di kota...',
    options: ["Yogyakarta", "Bandung", "Surabaya", "Medan"],
    correctIndex: 1,
    explanation: "Digelar di Gedung Merdeka, Bandung, dan melahirkan Dasasila Bandung yang mendunia."
  },
  {
    id: "sos-16",
    category: "SOSIAL",
    difficulty: "SEDANG",
    question: 'Dalam komunikasi sehat di tim, "Active Listening" (mendengarkan aktif) paling terlihat dari sikap...',
    options: [
      "Memotong kalimat teman agar rapat cepat selesai",
      "Fokus penuh, memberi perhatian, dan merangkum/bertanya balik untuk memastikan paham",
      "Sambil mengetik chat lain saat lawan bicara bercerita",
      "Langsung memberi penilaian sebelum cerita selesai"
    ],
    correctIndex: 1,
    explanation: "Didengar dengan tulus membuat rekan merasa dihargai dan tim jauh lebih kompak!"
  }
];
var TENDER_SCENARIOS = [
  {
    id: "td-1",
    title: "Tender 30 Unit Laptop Kerja",
    context: "Tim baru mulai masuk 10 hari lagi. Utamakan keseimbangan harga, ketepatan waktu, dan garansi.",
    budgetJt: 360,
    vendors: [
      {
        id: "v-a",
        name: "CV Kilat Murah",
        priceJt: 315,
        leadTimeDays: 18,
        slaPercent: 84,
        paymentTerm: "DP 50% + COD",
        note: "Harga miring tapi stok impor belum pasti",
        isBest: false,
        outcomeText: "Telat 9 hari, karyawan baru nganggur sambil lihat dinding.",
        pointsReward: 0
      },
      {
        id: "v-b",
        name: "PT Mitra Digital Jaya",
        priceJt: 342,
        leadTimeDays: 6,
        slaPercent: 98,
        paymentTerm: "Net 30",
        note: "Unit ready stock, garansi swap 24 jam",
        isBest: true,
        outcomeText: "Tepat waktu, di bawah budget, dan cashflow tetap lega!",
        pointsReward: 350
      },
      {
        id: "v-c",
        name: "PT Sultan Teknologi",
        priceJt: 398,
        leadTimeDays: 4,
        slaPercent: 99,
        paymentTerm: "Net 14",
        note: "Bonus tas kulit eksklusif",
        isBest: false,
        outcomeText: "Mantap sih, tapi lewat budget Rp38 juta \u2014 siap ditegur Finance!",
        pointsReward: 100
      }
    ]
  },
  {
    id: "td-2",
    title: "Pengadaan Seragam & Merch Tim",
    context: "Event gathering digelar 14 hari lagi. Kualitas sablon harus tahan cuci.",
    budgetJt: 80,
    vendors: [
      {
        id: "v-a",
        name: "Konveksi Santai",
        priceJt: 74,
        leadTimeDays: 8,
        slaPercent: 96,
        paymentTerm: "Net 30",
        note: "Sampel kain katun premium sudah disetujui",
        isBest: true,
        outcomeText: "Hasil rapi, pas budget, tim tampil kompak!",
        pointsReward: 350
      },
      {
        id: "v-b",
        name: "UD Tipis Terus",
        priceJt: 58,
        leadTimeDays: 13,
        slaPercent: 72,
        paymentTerm: "Cash 100% Di Muka",
        note: "Tanpa sampel fisik, tanpa garansi retur",
        isBest: false,
        outcomeText: "Pas dicuci pertama kali, logo langsung menghilang dari peradaban.",
        pointsReward: -40
      },
      {
        id: "v-c",
        name: "Studio Jahit Mewah",
        priceJt: 98,
        leadTimeDays: 5,
        slaPercent: 99,
        paymentTerm: "Net 7",
        note: "Packaging kotak pita emas",
        isBest: false,
        outcomeText: "Over budget! Kotaknya lebih mahal dari kaosnya.",
        pointsReward: 80
      }
    ]
  },
  {
    id: "td-3",
    title: "Jasa Sewa Gudang Regional",
    context: "Butuh ruang simpan aman untuk 6 bulan ke depan tanpa risiko banjir.",
    budgetJt: 240,
    vendors: [
      {
        id: "v-a",
        name: "Gudang Cepat Penuh",
        priceJt: 205,
        leadTimeDays: 7,
        slaPercent: 80,
        paymentTerm: "Lunas 6 Bulan di Muka",
        note: "Lokasi agak rawan genangan saat hujan deras",
        isBest: false,
        outcomeText: "Hujan semalam, stok langsung belajar berenang.",
        pointsReward: -50
      },
      {
        id: "v-b",
        name: "Sentra Logistik Prima",
        priceJt: 230,
        leadTimeDays: 5,
        slaPercent: 97,
        paymentTerm: "Net 30 Bulanan",
        note: "CCTV 24 jam + asuransi kebanjiran",
        isBest: true,
        outcomeText: "Aman terkendali, termin ringan, stok terjaga!",
        pointsReward: 350
      },
      {
        id: "v-c",
        name: "Mega Depot Eksklusif",
        priceJt: 285,
        leadTimeDays: 3,
        slaPercent: 99,
        paymentTerm: "Net 15",
        note: "Kapasitas 2x lebih besar dari kebutuhan",
        isBest: false,
        outcomeText: "Setengah gudang kosong jadi lapangan badminton.",
        pointsReward: 90
      }
    ]
  },
  {
    id: "td-4",
    title: "Kontrak Vendor Catering Kantor",
    context: "100 pax makan siang tiap hari kerja. Butuh higienis & variatif.",
    budgetJt: 150,
    vendors: [
      {
        id: "v-a",
        name: "Dapur Nusantara",
        priceJt: 142,
        leadTimeDays: 3,
        slaPercent: 97,
        paymentTerm: "Net 30",
        note: "Sertifikasi laik sehat, menu rotasi 20 varian",
        isBest: true,
        outcomeText: "Tim bahagia, produktivitas naik, tagihan rapi!",
        pointsReward: 350
      },
      {
        id: "v-b",
        name: "Warung Misterius",
        priceJt: 108,
        leadTimeDays: 2,
        slaPercent: 78,
        paymentTerm: "Mingguan Tunai",
        note: "Tidak punya faktur pajak / nota resmi",
        isBest: false,
        outcomeText: "Auditor bingung karena buktinya cuma kertas tulisan tangan.",
        pointsReward: -40
      },
      {
        id: "v-c",
        name: "Banquet Hotel Bintang",
        priceJt: 215,
        leadTimeDays: 5,
        slaPercent: 99,
        paymentTerm: "DP 40%",
        note: "Include live musik tiap Jumat",
        isBest: false,
        outcomeText: "Kenyang banget, tapi saldo kas ikut kelaparan.",
        pointsReward: 70
      }
    ]
  },
  {
    id: "td-5",
    title: "Lisensi Software Cloud & Keamanan",
    context: "Harus aktif sebelum audit ISO bulan depan.",
    budgetJt: 180,
    vendors: [
      {
        id: "v-a",
        name: "Reseller Diskon Gila",
        priceJt: 120,
        leadTimeDays: 4,
        slaPercent: 68,
        paymentTerm: "Transfer Pribadi",
        note: "Tidak ada SLA support resmi & kontrak atas nama pribadi",
        isBest: false,
        outcomeText: "Red flag audit! Lisensi dibekukan di hari inspeksi.",
        pointsReward: -50
      },
      {
        id: "v-b",
        name: "CloudGuard Indonesia",
        priceJt: 170,
        leadTimeDays: 2,
        slaPercent: 99.5,
        paymentTerm: "Net 30",
        note: "Partner resmi, support 24/7, dokumen compliance lengkap",
        isBest: true,
        outcomeText: "Lulus audit mulus tanpa catatan mayor!",
        pointsReward: 350
      },
      {
        id: "v-c",
        name: "Global Suite Enterprise",
        priceJt: 240,
        leadTimeDays: 10,
        slaPercent: 99.9,
        paymentTerm: "Tahunan di Muka",
        note: "Banyak fitur canggih yang belum dibutuhkan tim",
        isBest: false,
        outcomeText: "Bayar mahal untuk 80% fitur yang tidak pernah diklik.",
        pointsReward: 90
      }
    ]
  },
  {
    id: "td-6",
    title: "Armada Ekspedisi Kirim Barang",
    context: "Volume 500 paket/bulan ke luar kota dengan target retur < 2%.",
    budgetJt: 110,
    vendors: [
      {
        id: "v-a",
        name: "Express Antar Kota",
        priceJt: 104,
        leadTimeDays: 2,
        slaPercent: 96,
        paymentTerm: "Net 30",
        note: "Live tracking + asuransi kehilangan otomatis",
        isBest: true,
        outcomeText: "Paket tiba utuh tepat waktu, komplain pelanggan turun!",
        pointsReward: 350
      },
      {
        id: "v-b",
        name: "Kurir Hemat Banget",
        priceJt: 82,
        leadTimeDays: 7,
        slaPercent: 75,
        paymentTerm: "COD",
        note: "Tidak ada jaminan ganti rugi barang pecah",
        isBest: false,
        outcomeText: "Hemat Rp22 juta tapi biaya ganti rugi paket rusak Rp45 juta!",
        pointsReward: -40
      },
      {
        id: "v-c",
        name: "Jet Kargo Kilat",
        priceJt: 165,
        leadTimeDays: 1,
        slaPercent: 99,
        paymentTerm: "Net 14",
        note: "Pengiriman udara semua rute termasuk barang ringan",
        isBest: false,
        outcomeText: "Kardus tisu pun dikirim naik pesawat kelas bisnis.",
        pointsReward: 70
      }
    ]
  }
];
var REIMBURSE_CARDS = [
  {
    id: "rm-1",
    title: "Klaim Lembur Disetujui",
    description: "Langsung tambah +200 poin kas ke skor kamu.",
    effect: "CASH_200"
  },
  {
    id: "rm-2",
    title: "Bonus Efisiensi Vendor",
    description: "Negosiasi jitu! Dapat +300 poin kas instan.",
    effect: "CASH_300"
  },
  {
    id: "rm-3",
    title: "Transfer Beban ke Juara 1",
    description: "Ambil 150 poin dari pemain peringkat tertinggi!",
    effect: "STEAL_150"
  },
  {
    id: "rm-4",
    title: "Tameng Audit",
    description: "Simpan kartu: otomatis bebas denda saat kena Audit Mendadak.",
    effect: "POWER_TAMENG"
  },
  {
    id: "rm-5",
    title: "Dadu Turbo x2",
    description: "Simpan kartu: lemparan dadu giliran berikutnya dikali dua!",
    effect: "POWER_DADU_X2"
  },
  {
    id: "rm-6",
    title: "Voucher Kuis 2x",
    description: "Simpan kartu: kuis berikutnya bernilai double poin!",
    effect: "POWER_BONUS_KUIS"
  },
  {
    id: "rm-7",
    title: "Jalur Cepat PO",
    description: "Maju +3 petak langsung (tetap dapat bonus jika lewat Gajian).",
    effect: "ADVANCE_3"
  },
  {
    id: "rm-8",
    title: "Tukar Kursi Rapat",
    description: "Tukar posisi papan dengan pemain peringkat 1 (kalau bukan kamu).",
    effect: "SWAP_LEADER"
  }
];
var AUDIT_PROMPTS = [
  "Ada selisih Rp150.000 di petty cash gara-gara nota kopi hilang!",
  "Vendor kirim barang 20 unit tapi di invoice tertulis 22 unit!",
  'Auditor nemu pembelian kursi pijat masuk kategori "ATK Kantor"!',
  "Nomor PO dobel di sistem gara-gara copas template bulan lalu!",
  "Nota makan siang bareng vendor belum ada keterangan keperluan bisnis!"
];
function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var IS_PROD = process.env.NODE_ENV === "production";
var rooms = /* @__PURE__ */ new Map();
function makeId(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
function makeRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeRoomCode() : code;
}
function addLog(room, text, tone = "neutral") {
  room.state.eventLog.unshift({
    id: makeId("log"),
    text,
    tone,
    timestamp: Date.now()
  });
  if (room.state.eventLog.length > 25) {
    room.state.eventLog = room.state.eventLog.slice(0, 25);
  }
}
function broadcast(room) {
  room.state.serverTimeMs = Date.now();
  const payload = JSON.stringify({ type: "room:state", state: room.state });
  for (const wsSet of room.sockets.values()) {
    for (const ws of wsSet) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }
}
function sendJson(ws, msg) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}
function schedule(room, fn, delayMs) {
  const t = setTimeout(() => {
    room.timers.delete(t);
    if (!rooms.has(room.state.code)) return;
    fn();
  }, delayMs);
  room.timers.add(t);
  return t;
}
function clearAllTimers(room) {
  for (const t of room.timers) {
    clearTimeout(t);
  }
  room.timers.clear();
}
function getActivePlayer(room) {
  return room.state.players[room.state.activePlayerIndex];
}
function pickQuestion(room, category) {
  const pool = category ? QUIZ_BANK.filter((q) => q.category === category) : QUIZ_BANK;
  let unused = pool.filter((q) => !room.usedQuestionIds.has(q.id));
  if (unused.length === 0) {
    for (const q of pool) room.usedQuestionIds.delete(q.id);
    unused = pool;
  }
  const picked = unused[Math.floor(Math.random() * unused.length)];
  room.usedQuestionIds.add(picked.id);
  return picked;
}
function pickTender(room) {
  let unused = TENDER_SCENARIOS.filter((t) => !room.usedTenderIds.has(t.id));
  if (unused.length === 0) {
    room.usedTenderIds.clear();
    unused = TENDER_SCENARIOS;
  }
  const picked = unused[Math.floor(Math.random() * unused.length)];
  room.usedTenderIds.add(picked.id);
  return picked;
}
function createPlayer(name, index, options = {}) {
  return {
    id: options.id || makeId("p"),
    name: name.trim().slice(0, 18) || `Pemain ${index + 1}`,
    color: PLAYER_COLORS[index % PLAYER_COLORS.length],
    tokenShape: TOKEN_SHAPES[index % TOKEN_SHAPES.length],
    teamId: options.teamId || TEAMS[index % TEAMS.length].id,
    isHost: Boolean(options.isHost),
    isBot: Boolean(options.isBot),
    connected: true,
    position: 0,
    score: 500,
    // Modal awal kas!
    streak: 0,
    redemptionActive: false,
    powerUps: [],
    stats: {
      correctAnswers: 0,
      totalQuestions: 0,
      tendersWon: 0,
      auditsDodged: 0,
      challengesCompleted: 0,
      cashEarned: 500,
      maxStreak: 0
    },
    lastDelta: 0
  };
}
function createRoom(hostName, playStyle, mode) {
  const code = makeRoomCode();
  const host = createPlayer(hostName || "Kapten Tim", 0, { isHost: true, teamId: TEAMS[0].id });
  const settings = {
    mode,
    playStyle,
    totalRounds: 6,
    rewards: [...DEFAULT_REWARDS],
    challenges: [...DEFAULT_CHALLENGES],
    quizTimerSec: 18
  };
  const state = {
    code,
    createdAt: Date.now(),
    phase: "LOBBY",
    round: 1,
    activePlayerIndex: 0,
    settings,
    players: [host],
    lastDice: null,
    usedPowerUpThisTurn: null,
    activeQuiz: null,
    activeTender: null,
    activeReimburse: null,
    activeAudit: null,
    activeChallenge: null,
    resultSummary: null,
    wheel: null,
    eventLog: [],
    serverTimeMs: Date.now()
  };
  const room = {
    state,
    sockets: /* @__PURE__ */ new Map(),
    usedQuestionIds: /* @__PURE__ */ new Set(),
    usedTenderIds: /* @__PURE__ */ new Set(),
    timers: /* @__PURE__ */ new Set(),
    botTurnToken: 0
  };
  addLog(room, `${host.name} membuka meja GASKEUN KPI (${code}).`, "good");
  rooms.set(code, room);
  return { room, host };
}
function getRankedPlayers(players) {
  return [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.stats.correctAnswers - a.stats.correctAnswers;
  });
}
function assignFinalTitles(room) {
  const ranked = getRankedPlayers(room.state.players);
  if (ranked.length === 0) return;
  const usedTitles = /* @__PURE__ */ new Set();
  const topScorer = ranked[0];
  topScorer.earnedTitle = "CEO Vibes";
  usedTitles.add(topScorer.id);
  const tenderKing = [...room.state.players].sort((a, b) => b.stats.tendersWon - a.stats.tendersWon)[0];
  if (tenderKing && tenderKing.stats.tendersWon > 0 && !usedTitles.has(tenderKing.id)) {
    tenderKing.earnedTitle = "Sultan Tender";
    usedTitles.add(tenderKing.id);
  }
  const auditHero = [...room.state.players].sort((a, b) => b.stats.auditsDodged - a.stats.auditsDodged)[0];
  if (auditHero && auditHero.stats.auditsDodged > 0 && !usedTitles.has(auditHero.id)) {
    auditHero.earnedTitle = "Anti Audit Club";
    usedTitles.add(auditHero.id);
  }
  const quizWhiz = [...room.state.players].sort((a, b) => b.stats.correctAnswers - a.stats.correctAnswers)[0];
  if (quizWhiz && quizWhiz.stats.correctAnswers > 0 && !usedTitles.has(quizWhiz.id)) {
    quizWhiz.earnedTitle = "Main Character";
    usedTitles.add(quizWhiz.id);
  }
  const bottom = ranked[ranked.length - 1];
  if (bottom && !usedTitles.has(bottom.id)) {
    bottom.earnedTitle = "Kandidat Comeback";
    usedTitles.add(bottom.id);
  }
  for (const p of room.state.players) {
    if (!p.earnedTitle) p.earnedTitle = "Bestie Tim";
  }
}
function addScore(player, delta) {
  player.score = Math.max(0, player.score + delta);
  player.lastDelta = delta;
  if (delta > 0) {
    player.stats.cashEarned += delta;
  }
}
function determineNextAfterTile(room) {
  const isLastPlayerInRound = room.state.activePlayerIndex >= room.state.players.length - 1;
  if (!isLastPlayerInRound) return "NEXT_TURN";
  if (room.state.round >= room.state.settings.totalRounds) return "FINISH_GAME";
  return "START_BLITZ";
}
function maybeScheduleBotTurn(room) {
  const token = ++room.botTurnToken;
  const active = getActivePlayer(room);
  if (room.state.phase === "TURN_WAIT" && active?.isBot) {
    schedule(
      room,
      () => {
        if (token !== room.botTurnToken || room.state.phase !== "TURN_WAIT") return;
        if (active.powerUps.includes("DADU_X2")) {
          usePowerUp(room, active.id, "DADU_X2");
        }
        handleRollDice(room, active.id);
      },
      1150
    );
  } else if (room.state.phase === "TILE_QUIZ" && room.state.activeQuiz) {
    const q = room.state.activeQuiz;
    const target = room.state.players.find((p) => p.id === q.targetPlayerId);
    if (target?.isBot && !q.answers[target.id]) {
      schedule(
        room,
        () => {
          if (token !== room.botTurnToken || room.state.phase !== "TILE_QUIZ" || !room.state.activeQuiz) return;
          const isSmart = Math.random() < 0.68;
          const choice = isSmart ? q.question.correctIndex : [0, 1, 2, 3].filter((i) => i !== q.question.correctIndex)[Math.floor(Math.random() * 3)];
          handleQuizAnswer(room, target.id, choice);
        },
        1400 + Math.floor(Math.random() * 1400)
      );
    }
  } else if (room.state.phase === "TILE_TENDER" && room.state.activeTender) {
    for (const p of room.state.players) {
      if (p.isBot && !room.state.activeTender.picks[p.id]) {
        schedule(
          room,
          () => {
            if (room.state.phase !== "TILE_TENDER" || !room.state.activeTender) return;
            const vendors = room.state.activeTender.scenario.vendors;
            const pickBest = Math.random() < 0.55;
            const vendor = pickBest ? vendors.find((v) => v.isBest) || vendors[0] : vendors[Math.floor(Math.random() * vendors.length)];
            handleTenderPick(room, p.id, vendor.id);
          },
          1200 + Math.floor(Math.random() * 2200)
        );
      }
    }
  } else if (room.state.phase === "TILE_REIMBURSE" && room.state.activeReimburse) {
    const p = room.state.players.find((x) => x.id === room.state.activeReimburse?.playerId);
    if (p?.isBot) {
      schedule(
        room,
        () => {
          if (token !== room.botTurnToken || room.state.phase !== "TILE_REIMBURSE" || !room.state.activeReimburse) return;
          const choices = room.state.activeReimburse.choices;
          const pick = choices[Math.floor(Math.random() * choices.length)];
          handleReimbursePick(room, p.id, pick.id);
        },
        1300
      );
    }
  } else if (room.state.phase === "TILE_AUDIT" && room.state.activeAudit) {
    const p = room.state.players.find((x) => x.id === room.state.activeAudit?.playerId);
    if (p?.isBot) {
      schedule(
        room,
        () => {
          if (token !== room.botTurnToken || room.state.phase !== "TILE_AUDIT" || !room.state.activeAudit) return;
          const smart = Math.random() < 0.65;
          const ans = smart ? room.state.activeAudit.verificationQuestion.correctIndex : (room.state.activeAudit.verificationQuestion.correctIndex + 1) % 4;
          handleAuditAnswer(room, p.id, ans);
        },
        1500
      );
    }
  } else if (room.state.phase === "TILE_CHALLENGE" && room.state.activeChallenge) {
    const p = room.state.players.find((x) => x.id === room.state.activeChallenge?.playerId);
    if (p?.isBot) {
      schedule(
        room,
        () => {
          if (token !== room.botTurnToken || room.state.phase !== "TILE_CHALLENGE") return;
          handleChallengeResolve(room, p.id, true);
        },
        1800
      );
    }
  } else if (room.state.phase === "BLITZ_QUIZ" && room.state.activeQuiz) {
    for (const p of room.state.players) {
      if (p.isBot && !room.state.activeQuiz.answers[p.id]) {
        schedule(
          room,
          () => {
            if (room.state.phase !== "BLITZ_QUIZ" || !room.state.activeQuiz) return;
            const smart = Math.random() < 0.65;
            const choice = smart ? room.state.activeQuiz.question.correctIndex : [0, 1, 2, 3].filter((i) => i !== room.state.activeQuiz.question.correctIndex)[Math.floor(Math.random() * 3)];
            handleQuizAnswer(room, p.id, choice);
          },
          1300 + Math.floor(Math.random() * 3400)
        );
      }
    }
  } else if (room.state.phase === "TILE_RESULT" && active?.isBot) {
    const allBots = room.state.players.every((p) => p.isBot);
    if (allBots) {
      schedule(
        room,
        () => {
          if (room.state.phase === "TILE_RESULT") handleContinue(room);
        },
        2400
      );
    }
  }
}
function usePowerUp(room, playerId, powerUp) {
  const active = getActivePlayer(room);
  if (!active || active.id !== playerId || room.state.phase !== "TURN_WAIT") return;
  const idx = active.powerUps.indexOf(powerUp);
  if (idx === -1) return;
  if (powerUp === "TAMENG_AUDIT") return;
  if (room.state.usedPowerUpThisTurn) return;
  active.powerUps.splice(idx, 1);
  room.state.usedPowerUpThisTurn = powerUp;
  if (powerUp === "BONUS_KUIS") {
    active.redemptionActive = true;
    addLog(room, `${active.name} mengaktifkan Voucher Kuis 2x!`, "good");
  } else if (powerUp === "DADU_X2") {
    addLog(room, `${active.name} mengaktifkan Dadu Turbo x2!`, "good");
  }
  broadcast(room);
}
function resolveTileLanding(room, player, passedStart) {
  const tile = BOARD_TILES[player.position];
  const passNote = passedStart ? " (+250 bonus lewat Gajian!)" : "";
  if (tile.type === "START") {
    addScore(player, 200);
    addLog(room, `${player.name} mendarat tepat di Gajian (+200)!`, "good");
    room.state.resultSummary = {
      title: "Tepat di Petak Gajian!",
      subtitle: `${player.name} mendapat bonus kas ekstra.`,
      categoryLabel: "Gajian",
      deltas: [{ playerId: player.id, playerName: player.name, delta: 200 + (passedStart ? 250 : 0), note: passedStart ? "Termasuk lewat Start" : void 0 }],
      nextAction: determineNextAfterTile(room)
    };
    room.state.phase = "TILE_RESULT";
    broadcast(room);
    return;
  }
  if (tile.type === "BONUS") {
    const bonus = [150, 200, 250, 300][Math.floor(Math.random() * 4)];
    addScore(player, bonus);
    addLog(room, `${player.name} dapat ${tile.label} (+${bonus})${passNote}!`, "good");
    room.state.resultSummary = {
      title: tile.label,
      subtitle: "Penagihan piutang lancar, arus kas mengalir deras!",
      categoryLabel: "Kas Masuk",
      deltas: [{ playerId: player.id, playerName: player.name, delta: bonus }],
      nextAction: determineNextAfterTile(room)
    };
    room.state.phase = "TILE_RESULT";
    broadcast(room);
    return;
  }
  if (tile.type === "KUIS_AKUNTANSI" || tile.type === "KUIS_KEUANGAN" || tile.type === "KUIS_PROCUREMENT" || tile.type === "KUIS_UMUM" || tile.type === "KUIS_SOSIAL") {
    const cat = tile.type === "KUIS_AKUNTANSI" ? "AKUNTANSI" : tile.type === "KUIS_KEUANGAN" ? "KEUANGAN" : tile.type === "KUIS_PROCUREMENT" ? "PROCUREMENT" : tile.type === "KUIS_UMUM" ? "UMUM" : "SOSIAL";
    const question = pickQuestion(room, cat);
    const now = Date.now();
    room.state.activeQuiz = {
      question,
      targetPlayerId: player.id,
      startedAtMs: now,
      deadlineMs: now + room.state.settings.quizTimerSec * 1e3,
      answers: {},
      revealed: false
    };
    room.state.phase = "TILE_QUIZ";
    addLog(room, `${player.name} menghadapi ${tile.label}.`, "neutral");
    broadcast(room);
    maybeScheduleBotTurn(room);
    schedule(
      room,
      () => {
        if (room.state.phase === "TILE_QUIZ" && room.state.activeQuiz?.question.id === question.id && !room.state.activeQuiz.revealed) {
          finalizeSingleQuiz(room);
        }
      },
      room.state.settings.quizTimerSec * 1e3 + 400
    );
    return;
  }
  if (tile.type === "TENDER") {
    const scenario = pickTender(room);
    room.state.activeTender = {
      scenario,
      deadlineMs: Date.now() + 18e3,
      picks: {},
      revealed: false
    };
    room.state.phase = "TILE_TENDER";
    addLog(room, `Lelang Tender Kilat dimulai: ${scenario.title}!`, "warn");
    broadcast(room);
    maybeScheduleBotTurn(room);
    schedule(
      room,
      () => {
        if (room.state.phase === "TILE_TENDER" && room.state.activeTender?.scenario.id === scenario.id && !room.state.activeTender.revealed) {
          finalizeTender(room);
        }
      },
      18400
    );
    return;
  }
  if (tile.type === "AUDIT") {
    const shieldIdx = player.powerUps.indexOf("TAMENG_AUDIT");
    if (shieldIdx !== -1) {
      player.powerUps.splice(shieldIdx, 1);
      player.stats.auditsDodged += 1;
      addLog(room, `${player.name} memakai Tameng Audit dan lolos tanpa denda!`, "good");
      room.state.resultSummary = {
        title: "Tameng Audit Aktif!",
        subtitle: `${player.name} langsung lolos pemeriksaan tanpa potongan kas.`,
        categoryLabel: "Audit Mendadak",
        deltas: [{ playerId: player.id, playerName: player.name, delta: 0, note: "Lolos pakai tameng" }],
        nextAction: determineNextAfterTile(room)
      };
      room.state.phase = "TILE_RESULT";
      broadcast(room);
      return;
    }
    const promptText = AUDIT_PROMPTS[Math.floor(Math.random() * AUDIT_PROMPTS.length)];
    room.state.activeAudit = {
      playerId: player.id,
      promptText,
      penalty: 120,
      verificationQuestion: pickQuestion(room),
      answered: false,
      dodged: false
    };
    room.state.phase = "TILE_AUDIT";
    addLog(room, `Audit Mendadak menghampiri ${player.name}!`, "bad");
    broadcast(room);
    maybeScheduleBotTurn(room);
    return;
  }
  if (tile.type === "REIMBURSE") {
    const choices = shuffle(REIMBURSE_CARDS).slice(0, 3);
    room.state.activeReimburse = {
      playerId: player.id,
      choices,
      pickedCardId: null
    };
    room.state.phase = "TILE_REIMBURSE";
    addLog(room, `${player.name} membuka Kartu Klaim & Taktik!`, "neutral");
    broadcast(room);
    maybeScheduleBotTurn(room);
    return;
  }
  if (tile.type === "CHALLENGE") {
    const challengePool = room.state.settings.challenges.length > 0 ? room.state.settings.challenges : DEFAULT_CHALLENGES;
    const text = challengePool[Math.floor(Math.random() * challengePool.length)];
    room.state.activeChallenge = {
      playerId: player.id,
      challengeText: text,
      timerSec: 45,
      deadlineMs: Date.now() + 45e3,
      status: "PENDING"
    };
    room.state.phase = "TILE_CHALLENGE";
    addLog(room, `Misi Kedekatan Tim untuk ${player.name}!`, "warn");
    broadcast(room);
    maybeScheduleBotTurn(room);
  }
}
function handleRollDice(room, playerId) {
  const active = getActivePlayer(room);
  if (!active || room.state.phase !== "TURN_WAIT") return;
  if (room.state.settings.playStyle === "ONLINE" && active.id !== playerId) {
    const caller = room.state.players.find((p) => p.id === playerId);
    if (!caller?.isHost || !active.isBot) return;
  }
  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const doubled = room.state.usedPowerUpThisTurn === "DADU_X2";
  const rawSteps = d1 + Math.max(0, Math.min(2, d2 % 3)) - 1;
  const dieVal = d1;
  const totalSteps = doubled ? dieVal * 2 : dieVal;
  room.state.lastDice = [dieVal, doubled ? 2 : 0];
  room.state.usedPowerUpThisTurn = null;
  room.state.phase = "ROLLING";
  addLog(room, `${active.name} melempar dadu: ${dieVal}${doubled ? " \xD72 = " + totalSteps : ""}!`, "neutral");
  broadcast(room);
  let stepsLeft = totalSteps;
  let passedStart = false;
  const stepInterval = setInterval(() => {
    if (!rooms.has(room.state.code)) {
      clearInterval(stepInterval);
      return;
    }
    if (stepsLeft > 0) {
      active.position = (active.position + 1) % BOARD_SIZE;
      if (active.position === 0 && stepsLeft > 1) {
        passedStart = true;
        addScore(active, 250);
      }
      stepsLeft -= 1;
      broadcast(room);
    } else {
      clearInterval(stepInterval);
      resolveTileLanding(room, active, passedStart);
    }
  }, 210);
  void rawSteps;
}
function finalizeSingleQuiz(room) {
  const q = room.state.activeQuiz;
  if (!q || q.revealed) return;
  q.revealed = true;
  const target = room.state.players.find((p) => p.id === q.targetPlayerId);
  if (!target) return;
  const ans = q.answers[target.id];
  let delta = 0;
  let title = "Waktu Habis!";
  let note = "Tidak sempat menjawab";
  target.stats.totalQuestions += 1;
  if (ans) {
    if (ans.isCorrect) {
      target.streak += 1;
      target.stats.correctAnswers += 1;
      if (target.streak > target.stats.maxStreak) target.stats.maxStreak = target.streak;
      const base = q.question.difficulty === "MENANTANG" ? 300 : q.question.difficulty === "SEDANG" ? 240 : 200;
      const streakMult = target.streak >= 3 ? 1.5 : 1;
      const redemptionMult = target.redemptionActive ? 2 : 1;
      delta = Math.round(base * streakMult * redemptionMult);
      ans.pointsAwarded = delta;
      addScore(target, delta);
      title = "Jawaban Tepat!";
      const notes = [];
      if (streakMult > 1) notes.push(`Streak ${target.streak}x`);
      if (redemptionMult > 1) notes.push("Bonus 2x");
      note = notes.length > 0 ? notes.join(" \xB7 ") : "Mantap!";
      target.redemptionActive = false;
      addLog(room, `${target.name} benar di kuis ${q.question.category} (+${delta})!`, "good");
    } else {
      target.streak = 0;
      target.redemptionActive = false;
      delta = -40;
      ans.pointsAwarded = delta;
      addScore(target, delta);
      title = "Belum Tepat";
      note = "Koreksi -40 poin";
      addLog(room, `${target.name} kurang tepat di kuis ${q.question.category} (-40).`, "bad");
    }
  } else {
    target.streak = 0;
    delta = -50;
    addScore(target, delta);
    addLog(room, `${target.name} kehabisan waktu di kuis (-50).`, "warn");
  }
  broadcast(room);
  schedule(
    room,
    () => {
      if (room.state.phase !== "TILE_QUIZ") return;
      room.state.activeQuiz = null;
      room.state.resultSummary = {
        title,
        subtitle: `${target.name} \u2014 Jawaban benar: ${String.fromCharCode(65 + q.question.correctIndex)}. ${q.question.options[q.question.correctIndex]}`,
        categoryLabel: `Kuis ${q.question.category}`,
        explanation: q.question.explanation,
        deltas: [{ playerId: target.id, playerName: target.name, delta, note }],
        nextAction: determineNextAfterTile(room)
      };
      room.state.phase = "TILE_RESULT";
      broadcast(room);
      maybeScheduleBotTurn(room);
    },
    1800
  );
}
function finalizeBlitzQuiz(room) {
  const q = room.state.activeQuiz;
  if (!q || q.revealed) return;
  q.revealed = true;
  const deltas = [];
  const correctList = room.state.players.map((p) => ({ p, ans: q.answers[p.id] })).filter((x) => x.ans?.isCorrect).sort((a, b) => (a.ans?.answeredAtMs || 0) - (b.ans?.answeredAtMs || 0));
  for (const p of room.state.players) {
    p.stats.totalQuestions += 1;
    const ans = q.answers[p.id];
    if (ans?.isCorrect) {
      p.streak += 1;
      p.stats.correctAnswers += 1;
      if (p.streak > p.stats.maxStreak) p.stats.maxStreak = p.streak;
      const rankIdx = correctList.findIndex((x) => x.p.id === p.id);
      const speedBonus = rankIdx === 0 ? 150 : rankIdx === 1 ? 80 : 30;
      const base = 200;
      const mult = p.redemptionActive ? 2 : 1;
      const delta = (base + speedBonus) * mult;
      ans.pointsAwarded = delta;
      addScore(p, delta);
      p.redemptionActive = false;
      deltas.push({
        playerId: p.id,
        playerName: p.name,
        delta,
        note: rankIdx === 0 ? "Tercepat!" : mult > 1 ? "Redemption 2x" : "Benar"
      });
    } else {
      p.streak = 0;
      const delta = ans ? -30 : 0;
      if (delta !== 0) addScore(p, delta);
      deltas.push({
        playerId: p.id,
        playerName: p.name,
        delta,
        note: ans ? "Salah" : "Tidak jawab"
      });
    }
  }
  const ranked = getRankedPlayers(room.state.players);
  const bottom = ranked[ranked.length - 1];
  if (bottom && room.state.players.length > 1) {
    bottom.redemptionActive = true;
    addLog(room, `${bottom.name} di posisi terbawah mendapat Bonus Comeback 2x!`, "warn");
  }
  broadcast(room);
  schedule(
    room,
    () => {
      if (room.state.phase !== "BLITZ_QUIZ") return;
      room.state.activeQuiz = null;
      room.state.resultSummary = {
        title: `Hasil Kuis Rebutan Ronde ${room.state.round}`,
        subtitle: `Jawaban benar: ${String.fromCharCode(65 + q.question.correctIndex)}. ${q.question.options[q.question.correctIndex]}`,
        categoryLabel: `Kuis Serentak \xB7 ${q.question.category}`,
        explanation: q.question.explanation,
        deltas: deltas.sort((a, b) => b.delta - a.delta),
        nextAction: "NEXT_ROUND"
      };
      room.state.phase = "BLITZ_RESULT";
      broadcast(room);
    },
    2e3
  );
}
function handleQuizAnswer(room, playerId, choiceIndex) {
  const q = room.state.activeQuiz;
  if (!q || q.revealed) return;
  if (choiceIndex < 0 || choiceIndex > 3) return;
  if (room.state.phase === "TILE_QUIZ") {
    if (playerId !== q.targetPlayerId) {
      const caller = room.state.players.find((p) => p.id === playerId);
      if (!(room.state.settings.playStyle === "LOCAL" && caller?.isHost)) return;
    }
    const targetId = q.targetPlayerId;
    if (q.answers[targetId]) return;
    const isCorrect = choiceIndex === q.question.correctIndex;
    q.answers[targetId] = { choiceIndex, answeredAtMs: Date.now(), isCorrect, pointsAwarded: 0 };
    finalizeSingleQuiz(room);
  } else if (room.state.phase === "BLITZ_QUIZ") {
    if (q.answers[playerId]) return;
    const isCorrect = choiceIndex === q.question.correctIndex;
    q.answers[playerId] = { choiceIndex, answeredAtMs: Date.now(), isCorrect, pointsAwarded: 0 };
    broadcast(room);
    if (room.state.players.every((p) => Boolean(q.answers[p.id]))) {
      finalizeBlitzQuiz(room);
    }
  }
}
function finalizeTender(room) {
  const t = room.state.activeTender;
  if (!t || t.revealed) return;
  t.revealed = true;
  const deltas = [];
  for (const p of room.state.players) {
    const pick = t.picks[p.id];
    if (!pick) {
      deltas.push({ playerId: p.id, playerName: p.name, delta: 0, note: "Tidak ikut bid" });
      continue;
    }
    const vendor = t.scenario.vendors.find((v) => v.id === pick.vendorId);
    if (!vendor) continue;
    pick.pointsAwarded = vendor.pointsReward;
    addScore(p, vendor.pointsReward);
    if (vendor.isBest) p.stats.tendersWon += 1;
    deltas.push({
      playerId: p.id,
      playerName: p.name,
      delta: vendor.pointsReward,
      note: vendor.name
    });
  }
  const bestVendor = t.scenario.vendors.find((v) => v.isBest);
  addLog(room, `Tender selesai! Vendor terbaik: ${bestVendor.name}.`, "good");
  broadcast(room);
  schedule(
    room,
    () => {
      if (room.state.phase !== "TILE_TENDER") return;
      room.state.activeTender = null;
      room.state.resultSummary = {
        title: `Pemenang Tender: ${bestVendor.name}`,
        subtitle: bestVendor.outcomeText,
        categoryLabel: "Evaluasi Tender",
        explanation: `Budget ${t.scenario.budgetJt} jt \xB7 Penawaran terbaik Rp${bestVendor.priceJt} jt, Lead Time ${bestVendor.leadTimeDays} hari, SLA ${bestVendor.slaPercent}%, ${bestVendor.paymentTerm}.`,
        deltas: deltas.sort((a, b) => b.delta - a.delta),
        nextAction: determineNextAfterTile(room)
      };
      room.state.phase = "TILE_RESULT";
      broadcast(room);
      maybeScheduleBotTurn(room);
    },
    2200
  );
}
function handleTenderPick(room, playerId, vendorId) {
  const t = room.state.activeTender;
  if (!t || t.revealed || room.state.phase !== "TILE_TENDER") return;
  if (t.picks[playerId]) return;
  if (!t.scenario.vendors.some((v) => v.id === vendorId)) return;
  t.picks[playerId] = { vendorId, pointsAwarded: 0 };
  broadcast(room);
  if (room.state.players.every((p) => Boolean(t.picks[p.id]))) {
    finalizeTender(room);
  }
}
function handleAuditAnswer(room, playerId, choiceIndex) {
  const audit = room.state.activeAudit;
  if (!audit || audit.answered || room.state.phase !== "TILE_AUDIT") return;
  const target = room.state.players.find((p) => p.id === audit.playerId);
  if (!target) return;
  const caller = room.state.players.find((p) => p.id === playerId);
  if (playerId !== target.id && !(room.state.settings.playStyle === "LOCAL" && caller?.isHost)) return;
  audit.answered = true;
  target.stats.totalQuestions += 1;
  if (choiceIndex === audit.verificationQuestion.correctIndex) {
    audit.dodged = true;
    target.stats.auditsDodged += 1;
    addScore(target, 100);
    addLog(room, `${target.name} berhasil jawab verifikasi Audit (+100)!`, "good");
  } else {
    audit.dodged = false;
    addScore(target, -audit.penalty);
    addLog(room, `${target.name} gagal verifikasi Audit (-${audit.penalty}).`, "bad");
  }
  broadcast(room);
  schedule(
    room,
    () => {
      if (room.state.phase !== "TILE_AUDIT") return;
      const q = audit.verificationQuestion;
      room.state.activeAudit = null;
      room.state.resultSummary = {
        title: audit.dodged ? "Lolos Audit dengan Mulus!" : "Kena Koreksi Audit!",
        subtitle: audit.dodged ? `${target.name} berhasil klarifikasi bukti dan dapat bonus apresiasi +100.` : `${target.name} dikenakan penyesuaian kas -${audit.penalty} poin.`,
        categoryLabel: "Audit Mendadak",
        explanation: q.explanation,
        deltas: [
          {
            playerId: target.id,
            playerName: target.name,
            delta: audit.dodged ? 100 : -audit.penalty,
            note: audit.dodged ? "Terverifikasi" : "Penyesuaian kas"
          }
        ],
        nextAction: determineNextAfterTile(room)
      };
      room.state.phase = "TILE_RESULT";
      broadcast(room);
      maybeScheduleBotTurn(room);
    },
    1400
  );
}
function handleReimbursePick(room, playerId, cardId) {
  const rb = room.state.activeReimburse;
  if (!rb || rb.pickedCardId || room.state.phase !== "TILE_REIMBURSE") return;
  const target = room.state.players.find((p) => p.id === rb.playerId);
  if (!target) return;
  const caller = room.state.players.find((p) => p.id === playerId);
  if (playerId !== target.id && !(room.state.settings.playStyle === "LOCAL" && caller?.isHost)) return;
  const card = rb.choices.find((c) => c.id === cardId);
  if (!card) return;
  rb.pickedCardId = card.id;
  const deltas = [];
  let subtitle = card.description;
  const ranked = getRankedPlayers(room.state.players);
  const leader = ranked.find((p) => p.id !== target.id);
  switch (card.effect) {
    case "CASH_200":
      addScore(target, 200);
      deltas.push({ playerId: target.id, playerName: target.name, delta: 200 });
      break;
    case "CASH_300":
      addScore(target, 300);
      deltas.push({ playerId: target.id, playerName: target.name, delta: 300 });
      break;
    case "STEAL_150":
      if (leader && leader.score > 0) {
        const stolen = Math.min(150, leader.score);
        addScore(leader, -stolen);
        addScore(target, stolen);
        subtitle = `${target.name} mengambil ${stolen} poin dari ${leader.name}!`;
        deltas.push({ playerId: target.id, playerName: target.name, delta: stolen, note: "Ambil alih" });
        deltas.push({ playerId: leader.id, playerName: leader.name, delta: -stolen, note: "Kena transfer" });
      } else {
        addScore(target, 150);
        deltas.push({ playerId: target.id, playerName: target.name, delta: 150, note: "Bonus kas" });
      }
      break;
    case "POWER_DADU_X2":
      target.powerUps.push("DADU_X2");
      deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: "Dapat Dadu x2" });
      break;
    case "POWER_TAMENG":
      target.powerUps.push("TAMENG_AUDIT");
      deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: "Dapat Tameng Audit" });
      break;
    case "POWER_BONUS_KUIS":
      target.powerUps.push("BONUS_KUIS");
      deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: "Dapat Voucher 2x" });
      break;
    case "ADVANCE_3": {
      const oldPos = target.position;
      target.position = (target.position + 3) % BOARD_SIZE;
      let bonus = 0;
      if (target.position < oldPos) {
        bonus = 250;
        addScore(target, 250);
      }
      subtitle = `${target.name} melesat ke petak ${BOARD_TILES[target.position].label}${bonus ? " (+250 lewat Gajian)" : ""}!`;
      deltas.push({ playerId: target.id, playerName: target.name, delta: bonus, note: "Maju +3" });
      break;
    }
    case "SWAP_LEADER":
      if (leader && leader.position !== target.position) {
        const tmp = target.position;
        target.position = leader.position;
        leader.position = tmp;
        subtitle = `${target.name} bertukar posisi papan dengan ${leader.name}!`;
        deltas.push({ playerId: target.id, playerName: target.name, delta: 0, note: `Tukar dgn ${leader.name}` });
      } else {
        addScore(target, 180);
        subtitle = `${target.name} sudah terdepan, jadi dapat bonus +180 poin!`;
        deltas.push({ playerId: target.id, playerName: target.name, delta: 180 });
      }
      break;
  }
  addLog(room, `${target.name} memilih kartu: ${card.title}.`, "good");
  room.state.activeReimburse = null;
  room.state.resultSummary = {
    title: card.title,
    subtitle,
    categoryLabel: "Kartu Klaim",
    deltas,
    nextAction: determineNextAfterTile(room)
  };
  room.state.phase = "TILE_RESULT";
  broadcast(room);
  maybeScheduleBotTurn(room);
}
function handleChallengeResolve(room, playerId, done) {
  const ch = room.state.activeChallenge;
  if (!ch || ch.status !== "PENDING" || room.state.phase !== "TILE_CHALLENGE") return;
  const target = room.state.players.find((p) => p.id === ch.playerId);
  if (!target) return;
  void playerId;
  ch.status = done ? "DONE" : "SKIPPED";
  const delta = done ? 180 : -80;
  if (done) target.stats.challengesCompleted += 1;
  addScore(target, delta);
  addLog(room, done ? `${target.name} menuntaskan tantangan mini (+180)!` : `${target.name} melewatkan tantangan (-80).`, done ? "good" : "warn");
  room.state.activeChallenge = null;
  room.state.resultSummary = {
    title: done ? "Tantangan Selesai!" : "Tantangan Dilewati",
    subtitle: done ? `Mantap ${target.name}! Tim terhibur, bonus kas cair.` : `Tidak apa-apa, lanjut ke giliran berikutnya.`,
    categoryLabel: "Tantangan Mini",
    deltas: [{ playerId: target.id, playerName: target.name, delta }],
    nextAction: determineNextAfterTile(room)
  };
  room.state.phase = "TILE_RESULT";
  broadcast(room);
  maybeScheduleBotTurn(room);
}
function startBlitzQuiz(room) {
  const question = pickQuestion(room);
  const now = Date.now();
  room.state.activeQuiz = {
    question,
    targetPlayerId: null,
    startedAtMs: now,
    deadlineMs: now + room.state.settings.quizTimerSec * 1e3,
    answers: {},
    revealed: false
  };
  room.state.resultSummary = null;
  room.state.phase = "BLITZ_QUIZ";
  addLog(room, `BABAK KUIS REBUTAN Ronde ${room.state.round}! Semua pemain ikut jawab!`, "warn");
  broadcast(room);
  maybeScheduleBotTurn(room);
  schedule(
    room,
    () => {
      if (room.state.phase === "BLITZ_QUIZ" && room.state.activeQuiz?.question.id === question.id && !room.state.activeQuiz.revealed) {
        finalizeBlitzQuiz(room);
      }
    },
    room.state.settings.quizTimerSec * 1e3 + 500
  );
}
function handleContinue(room) {
  if (room.state.phase !== "TILE_RESULT" && room.state.phase !== "BLITZ_RESULT") return;
  const action = room.state.resultSummary?.nextAction;
  room.state.resultSummary = null;
  room.state.usedPowerUpThisTurn = null;
  if (action === "START_BLITZ") {
    startBlitzQuiz(room);
    return;
  }
  if (action === "NEXT_ROUND") {
    room.state.round += 1;
    room.state.activePlayerIndex = 0;
    room.state.phase = "TURN_WAIT";
    addLog(room, `Ronde ${room.state.round} dimulai!`, "neutral");
    broadcast(room);
    maybeScheduleBotTurn(room);
    return;
  }
  if (action === "FINISH_GAME") {
    assignFinalTitles(room);
    const ranked = getRankedPlayers(room.state.players);
    const bottom = ranked[ranked.length - 1];
    room.state.wheel = {
      targetPlayerId: bottom.id,
      options: room.state.settings.challenges.length > 0 ? [...room.state.settings.challenges] : [...DEFAULT_CHALLENGES],
      spinning: false,
      spinNonce: 0,
      selectedIndex: null,
      timerStartedAtMs: null,
      timerDurationSec: 30,
      completed: false
    };
    room.state.phase = "FINAL_PODIUM";
    addLog(room, `Permainan selesai! Juara 1: ${ranked[0].name}!`, "good");
    broadcast(room);
    return;
  }
  room.state.activePlayerIndex = (room.state.activePlayerIndex + 1) % room.state.players.length;
  room.state.phase = "TURN_WAIT";
  broadcast(room);
  maybeScheduleBotTurn(room);
}
function handleWheelSpin(room) {
  const wheel = room.state.wheel;
  if (!wheel) return;
  const idx = Math.floor(Math.random() * wheel.options.length);
  wheel.spinning = true;
  wheel.spinNonce += 1;
  wheel.selectedIndex = idx;
  wheel.timerStartedAtMs = null;
  wheel.completed = false;
  room.state.phase = "FINAL_WHEEL";
  broadcast(room);
  schedule(
    room,
    () => {
      if (!room.state.wheel || room.state.wheel.spinNonce !== wheel.spinNonce) return;
      room.state.wheel.spinning = false;
      room.state.wheel.timerStartedAtMs = Date.now();
      broadcast(room);
    },
    4200
  );
}
function handleResetRoom(room) {
  clearAllTimers(room);
  room.botTurnToken += 1;
  room.state.phase = "LOBBY";
  room.state.round = 1;
  room.state.activePlayerIndex = 0;
  room.state.lastDice = null;
  room.state.usedPowerUpThisTurn = null;
  room.state.activeQuiz = null;
  room.state.activeTender = null;
  room.state.activeReimburse = null;
  room.state.activeAudit = null;
  room.state.activeChallenge = null;
  room.state.resultSummary = null;
  room.state.wheel = null;
  for (const p of room.state.players) {
    p.position = 0;
    p.score = 500;
    p.streak = 0;
    p.redemptionActive = false;
    p.powerUps = [];
    p.lastDelta = 0;
    p.earnedTitle = void 0;
    p.stats = {
      correctAnswers: 0,
      totalQuestions: 0,
      tendersWon: 0,
      auditsDodged: 0,
      challengesCompleted: 0,
      cashEarned: 500,
      maxStreak: 0
    };
  }
  addLog(room, "Meja di-reset. Siap main ronde baru!", "good");
  broadcast(room);
}
async function startServer() {
  const app = express();
  app.use(express.json());
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });
  app.get("/api/rooms/:code", (req, res) => {
    const code = req.params.code.toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: "Room tidak ditemukan." });
      return;
    }
    res.json({
      code: room.state.code,
      phase: room.state.phase,
      playerCount: room.state.players.length,
      mode: room.state.settings.mode
    });
  });
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", (ws) => {
    let currentRoom = null;
    let currentPlayerId = null;
    const detach = () => {
      if (currentRoom && currentPlayerId) {
        const set = currentRoom.sockets.get(currentPlayerId);
        if (set) {
          set.delete(ws);
          if (set.size === 0) {
            currentRoom.sockets.delete(currentPlayerId);
            const p = currentRoom.state.players.find((x) => x.id === currentPlayerId);
            if (p && !p.isBot) {
              p.connected = false;
              broadcast(currentRoom);
            }
          }
        }
      }
    };
    const attach = (room, playerId) => {
      detach();
      currentRoom = room;
      currentPlayerId = playerId;
      let set = room.sockets.get(playerId);
      if (!set) {
        set = /* @__PURE__ */ new Set();
        room.sockets.set(playerId, set);
      }
      set.add(ws);
      const p = room.state.players.find((x) => x.id === playerId);
      if (p) p.connected = true;
    };
    ws.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type || "");
      if (type === "room:create") {
        const name = String(msg.name || "Kapten Tim");
        const playStyle = msg.playStyle === "LOCAL" ? "LOCAL" : "ONLINE";
        const mode = msg.mode === "TEAM" ? "TEAM" : "INDIVIDUAL";
        const { room: room2, host } = createRoom(name, playStyle, mode);
        if (playStyle === "LOCAL") {
          room2.state.players.push(createPlayer("Teman 2", 1, { teamId: TEAMS[1].id }));
          room2.state.players.push(createPlayer(BOT_NAMES[0], 2, { isBot: true, teamId: TEAMS[2].id }));
          room2.state.players.push(createPlayer(BOT_NAMES[1], 3, { isBot: true, teamId: TEAMS[3].id }));
        }
        attach(room2, host.id);
        sendJson(ws, { type: "room:joined", roomCode: room2.state.code, playerId: host.id, state: room2.state });
        broadcast(room2);
        return;
      }
      if (type === "room:join") {
        const code = String(msg.code || "").toUpperCase().trim();
        const room2 = rooms.get(code);
        if (!room2) {
          sendJson(ws, { type: "room:error", message: `Kode room "${code}" tidak ditemukan.` });
          return;
        }
        const reconnectId = msg.playerId ? String(msg.playerId) : null;
        if (reconnectId) {
          const existing = room2.state.players.find((p) => p.id === reconnectId);
          if (existing) {
            attach(room2, existing.id);
            sendJson(ws, { type: "room:joined", roomCode: code, playerId: existing.id, state: room2.state });
            broadcast(room2);
            return;
          }
        }
        if (room2.state.players.length >= 8) {
          sendJson(ws, { type: "room:error", message: "Room sudah penuh (maksimal 8 pemain)." });
          return;
        }
        const name = String(msg.name || `Pemain ${room2.state.players.length + 1}`);
        const newPlayer = createPlayer(name, room2.state.players.length, {
          teamId: TEAMS[room2.state.players.length % TEAMS.length].id
        });
        room2.state.players.push(newPlayer);
        addLog(room2, `${newPlayer.name} bergabung ke meja!`, "good");
        attach(room2, newPlayer.id);
        sendJson(ws, { type: "room:joined", roomCode: code, playerId: newPlayer.id, state: room2.state });
        broadcast(room2);
        return;
      }
      if (!currentRoom || !currentPlayerId) return;
      const room = currentRoom;
      const playerId = currentPlayerId;
      switch (type) {
        case "lobby:addPlayer": {
          if (room.state.phase !== "LOBBY" || room.state.players.length >= 8) return;
          const isBot = Boolean(msg.isBot);
          const rawName = String(msg.name || "").trim();
          const defaultBot = BOT_NAMES.find((b) => !room.state.players.some((p2) => p2.name === b)) || `Bot ${room.state.players.length + 1}`;
          const p = createPlayer(rawName || (isBot ? defaultBot : `Pemain ${room.state.players.length + 1}`), room.state.players.length, {
            isBot,
            teamId: TEAMS[room.state.players.length % TEAMS.length].id
          });
          room.state.players.push(p);
          addLog(room, `${p.name}${isBot ? " (Bot)" : ""} ditambahkan.`, "neutral");
          broadcast(room);
          break;
        }
        case "lobby:removePlayer": {
          if (room.state.phase !== "LOBBY") return;
          const targetId = String(msg.playerId || "");
          const idx = room.state.players.findIndex((p) => p.id === targetId && !p.isHost);
          if (idx !== -1) {
            const removed = room.state.players.splice(idx, 1)[0];
            addLog(room, `${removed.name} keluar dari lobi.`, "neutral");
            broadcast(room);
          }
          break;
        }
        case "lobby:setTeam": {
          if (room.state.phase !== "LOBBY") return;
          const targetId = String(msg.playerId || playerId);
          const teamId = String(msg.teamId || TEAMS[0].id);
          const target = room.state.players.find((p) => p.id === targetId);
          if (target && TEAMS.some((t) => t.id === teamId)) {
            target.teamId = teamId;
            broadcast(room);
          }
          break;
        }
        case "lobby:updateSettings": {
          if (room.state.phase !== "LOBBY") return;
          const patch = msg.settings || {};
          if (patch.mode === "INDIVIDUAL" || patch.mode === "TEAM") room.state.settings.mode = patch.mode;
          if (patch.playStyle === "ONLINE" || patch.playStyle === "LOCAL") room.state.settings.playStyle = patch.playStyle;
          if (typeof patch.totalRounds === "number" && [4, 6, 10, 14].includes(patch.totalRounds)) {
            room.state.settings.totalRounds = patch.totalRounds;
          }
          if (typeof patch.quizTimerSec === "number" && patch.quizTimerSec >= 10 && patch.quizTimerSec <= 40) {
            room.state.settings.quizTimerSec = patch.quizTimerSec;
          }
          if (Array.isArray(patch.rewards) && patch.rewards.length === 3) {
            room.state.settings.rewards = patch.rewards.map((r) => String(r).slice(0, 80));
          }
          if (Array.isArray(patch.challenges)) {
            const cleaned = patch.challenges.map((c) => String(c).trim().slice(0, 140)).filter(Boolean);
            if (cleaned.length >= 2) room.state.settings.challenges = cleaned.slice(0, 20);
          }
          broadcast(room);
          break;
        }
        case "game:start": {
          if (room.state.phase !== "LOBBY") return;
          if (room.state.players.length < 2) {
            room.state.players.push(createPlayer(BOT_NAMES[0], room.state.players.length, { isBot: true }));
          }
          room.state.phase = "TURN_WAIT";
          room.state.round = 1;
          room.state.activePlayerIndex = 0;
          addLog(room, "Game dimulai! Work smart, slay KPI, jangan lupa ngopi.", "good");
          broadcast(room);
          maybeScheduleBotTurn(room);
          break;
        }
        case "game:roll": {
          handleRollDice(room, playerId);
          break;
        }
        case "game:powerUp": {
          const pType = msg.powerUp;
          usePowerUp(room, getActivePlayer(room)?.id || playerId, pType);
          break;
        }
        case "quiz:answer": {
          const caller = room.state.players.find((p) => p.id === playerId);
          const actorId = room.state.settings.playStyle === "LOCAL" && caller?.isHost && msg.actorId ? String(msg.actorId) : playerId;
          handleQuizAnswer(room, actorId, Number(msg.choiceIndex));
          break;
        }
        case "quiz:forceReveal": {
          if (room.state.phase === "TILE_QUIZ") finalizeSingleQuiz(room);
          if (room.state.phase === "BLITZ_QUIZ") finalizeBlitzQuiz(room);
          break;
        }
        case "tender:pick": {
          handleTenderPick(room, String(msg.actorId || playerId), String(msg.vendorId || ""));
          break;
        }
        case "audit:answer": {
          handleAuditAnswer(room, playerId, Number(msg.choiceIndex));
          break;
        }
        case "reimburse:pick": {
          handleReimbursePick(room, playerId, String(msg.cardId || ""));
          break;
        }
        case "challenge:resolve": {
          handleChallengeResolve(room, playerId, Boolean(msg.done));
          break;
        }
        case "game:continue": {
          handleContinue(room);
          break;
        }
        case "wheel:open": {
          if (room.state.phase === "FINAL_PODIUM") {
            room.state.phase = "FINAL_WHEEL";
            broadcast(room);
          }
          break;
        }
        case "wheel:spin": {
          handleWheelSpin(room);
          break;
        }
        case "wheel:complete": {
          if (room.state.wheel) {
            room.state.wheel.completed = true;
            const target = room.state.players.find((p) => p.id === room.state.wheel?.targetPlayerId);
            if (target) {
              target.stats.challengesCompleted += 1;
              addLog(room, `${target.name} menyelesaikan tantangan juru kunci dengan sportif!`, "good");
            }
            broadcast(room);
          }
          break;
        }
        case "game:reset": {
          handleResetRoom(room);
          break;
        }
      }
    });
    ws.on("close", detach);
  });
  setInterval(() => {
    const cutoff = Date.now() - 6 * 60 * 60 * 1e3;
    for (const [code, room] of rooms.entries()) {
      if (room.state.createdAt < cutoff && room.sockets.size === 0) {
        clearAllTimers(room);
        rooms.delete(code);
      }
    }
  }, 30 * 60 * 1e3);
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`GASKEUN KPI server running at http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
