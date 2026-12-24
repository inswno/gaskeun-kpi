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
  { id: 1, type: "KUIS_KEU_PAJAK", label: "Akuntansi, Keu & Pajak", shortLabel: "Keu & Pajak", gridCol: 2, gridRow: 1 },
  { id: 2, type: "BONUS", label: "Kas Masuk", shortLabel: "Bonus", gridCol: 3, gridRow: 1 },
  { id: 3, type: "KUIS_PROCUREMENT", label: "Kuis Procurement", shortLabel: "Procure", gridCol: 4, gridRow: 1 },
  { id: 4, type: "REIMBURSE", label: "Kartu Klaim", shortLabel: "Klaim", gridCol: 5, gridRow: 1 },
  { id: 5, type: "KUIS_MATEMATIKA", label: "Kuis Matematika", shortLabel: "Math", gridCol: 6, gridRow: 1 },
  { id: 6, type: "TENDER", label: "Tender Kilat", shortLabel: "Tender", gridCol: 7, gridRow: 1 },
  // Right column (top to bottom)
  { id: 7, type: "AUDIT", label: "Audit Mendadak", shortLabel: "Audit", gridCol: 7, gridRow: 2 },
  { id: 8, type: "KUIS_UMUM", label: "Pengetahuan Umum", shortLabel: "Umum", gridCol: 7, gridRow: 3 },
  { id: 9, type: "CHALLENGE", label: "Misi Kedekatan", shortLabel: "Kompak", gridCol: 7, gridRow: 4 },
  { id: 10, type: "KUIS_ISLAM", label: "Agama Islam", shortLabel: "Islam", gridCol: 7, gridRow: 5 },
  { id: 11, type: "BONUS", label: "Dividen Mini", shortLabel: "Dividen", gridCol: 7, gridRow: 6 },
  // Bottom row (right to left)
  { id: 12, type: "TENDER", label: "Tender Kilat", shortLabel: "Tender", gridCol: 7, gridRow: 7 },
  { id: 13, type: "KUIS_KARIER", label: "Dunia Kerja & Healing", shortLabel: "Kerja GenZ", gridCol: 6, gridRow: 7 },
  { id: 14, type: "REIMBURSE", label: "Kartu Klaim", shortLabel: "Klaim", gridCol: 5, gridRow: 7 },
  { id: 15, type: "AUDIT", label: "Audit Mendadak", shortLabel: "Audit", gridCol: 4, gridRow: 7 },
  { id: 16, type: "KUIS_KEU_PAJAK", label: "Akuntansi, Keu & Pajak", shortLabel: "Keu & Pajak", gridCol: 3, gridRow: 7 },
  { id: 17, type: "KUIS_POP", label: "Pop Culture & Medsos", shortLabel: "Pop Medsos", gridCol: 2, gridRow: 7 },
  { id: 18, type: "KUIS_PROCUREMENT", label: "Kuis Procurement", shortLabel: "Procure", gridCol: 1, gridRow: 7 },
  // Left column (bottom to top)
  { id: 19, type: "CHALLENGE", label: "Misi Kedekatan", shortLabel: "Kompak", gridCol: 1, gridRow: 6 },
  { id: 20, type: "KUIS_ISLAM", label: "Agama Islam", shortLabel: "Islam", gridCol: 1, gridRow: 5 },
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
var QUIZ_CATEGORIES = [
  {
    id: "KEU_PAJAK",
    label: "Akuntansi, Keuangan & Pajak",
    shortLabel: "Keu & Pajak",
    description: "Neraca, cashflow, PPN, PPh, sampai misteri gaji numpang lewat.",
    color: "#2563EB"
  },
  {
    id: "PROCUREMENT",
    label: "Procurement",
    shortLabel: "Procure",
    description: "PO, RFQ, SLA, tiga penawaran & deteksi vendor red flag.",
    color: "#0D9488"
  },
  {
    id: "UMUM",
    label: "Pengetahuan Umum",
    shortLabel: "Umum",
    description: "Fakta lokal & dunia biar nggak kudet pas nongkrong.",
    color: "#4338CA"
  },
  {
    id: "MATEMATIKA",
    label: "Matematika",
    shortLabel: "Math",
    description: "Diskon flash sale, split bill, & logika cepat anti ngelag.",
    color: "#B87D16"
  },
  {
    id: "AGAMA_ISLAM",
    label: "Agama Islam",
    shortLabel: "Islam",
    description: "Rukun, kisah nabi, adab, & fiqih harian versi santai.",
    color: "#15803D"
  },
  {
    id: "POP_CULTURE",
    label: "Pop Culture & Medsos",
    shortLabel: "Pop Medsos",
    description: "Film, musik, tren viral & literasi internet Gen Z.",
    color: "#BE185D"
  },
  {
    id: "KARIER_GENZ",
    label: "Dunia Kerja & Healing",
    shortLabel: "Kerja GenZ",
    description: "Etika kantor, WFH, anti burnout & surviving adulthood.",
    color: "#C2410C"
  }
];
var ALL_QUIZ_CATEGORY_IDS = QUIZ_CATEGORIES.map((c) => c.id);
function getCategoryMeta(id) {
  return QUIZ_CATEGORIES.find((c) => c.id === id) || QUIZ_CATEGORIES[0];
}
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
  // ===================== AKUNTANSI, KEUANGAN & PAJAK (12) =====================
  {
    id: "kp-1",
    category: "KEU_PAJAK",
    difficulty: "MUDAH",
    question: "POV: Kamu bikin neraca biar nggak kena tegur senior. Rumus keramat yang wajib selalu balance adalah...",
    options: [
      "Aset = Liabilitas + Ekuitas",
      "Aset = Pendapatan - Beban",
      "Gaji = Checkout - Healing",
      "Laba = Aset - Utang"
    ],
    correctIndex: 0,
    explanation: "No cap, kalau Aset nggak sama dengan Liabilitas + Ekuitas, siap-siap begadang nyari selisih Rp100 di Excel."
  },
  {
    id: "kp-2",
    category: "KEU_PAJAK",
    difficulty: "MUDAH",
    question: "Kantor beli MacBook cash buat kerja (bukan buat nonton Netflix doang). Jurnal yang valid no debat adalah...",
    options: [
      "Debit Kas, Kredit Peralatan",
      "Debit Peralatan, Kredit Kas",
      "Debit Beban Kopi, Kredit Utang",
      "Debit Modal, Kredit Peralatan"
    ],
    correctIndex: 1,
    explanation: "Peralatan nambah di sisi Debit, Kas berkurang di sisi Kredit. Total aset tetap slay dan seimbang."
  },
  {
    id: "kp-3",
    category: "KEU_PAJAK",
    difficulty: "MUDAH",
    question: 'Saldo normal akun "Beban Gaji" itu nongkrongnya di sisi...',
    options: ["Kredit", "Debit", "Ekuitas", "Nggak bersaldo"],
    correctIndex: 1,
    explanation: "Mantra sakti anti lupa: Aset & Beban = Debit. Liabilitas, Ekuitas, Pendapatan = Kredit. Slay banget buat hafalan!"
  },
  {
    id: "kp-4",
    category: "KEU_PAJAK",
    difficulty: "SEDANG",
    question: "Bisnis tuh bisa keliatan cuan gede di laporan laba rugi tapi tetap kolaps gara-gara seret...",
    options: ["Followers TikTok", "Arus Kas (Cashflow)", "Estetika ruang meeting", "Jumlah mug kopi"],
    correctIndex: 1,
    explanation: "Cash is king, bestie! Laba di kertas nggak bisa buat bayar gaji kalau uangnya masih nyangkut di piutang."
  },
  {
    id: "kp-5",
    category: "KEU_PAJAK",
    difficulty: "SEDANG",
    question: "Klien udah transfer DP duluan, tapi barangnya belum dikirim. Duit itu statusnya masuk ke...",
    options: ["Pendapatan Lain-lain", "Aset Lancar", "Liabilitas (Pendapatan Diterima di Muka)", "Modal Disetor"],
    correctIndex: 2,
    explanation: "Duit udah masuk tapi kita masih punya kewajiban kirim barang. Jangan langsung dianggap cuan bebas, ya!"
  },
  {
    id: "kp-6",
    category: "KEU_PAJAK",
    difficulty: "MUDAH",
    question: 'Di Indonesia, pajak yang dikenakan atas penghasilan karyawan alias "mampir di slip gaji" namanya...',
    options: ["PPN", "PPh Pasal 21", "PBB", "Bea Meterai"],
    correctIndex: 1,
    explanation: "PPh 21 itu pajak atas penghasilan sehubungan dengan pekerjaan, jasa, atau kegiatan orang pribadi. Valid!"
  },
  {
    id: "kp-7",
    category: "KEU_PAJAK",
    difficulty: "MUDAH",
    question: "Pas kamu checkout kopi kekinian dan di struk ada tambahan pajak pertambahan nilai, itu disebut...",
    options: ["PPh 23", "PPN", "PPh Final", "Cukai Plastik"],
    correctIndex: 1,
    explanation: "PPN (Pajak Pertambahan Nilai) dibebankan ke konsumsi barang/jasa kena pajak di Indonesia."
  },
  {
    id: "kp-8",
    category: "KEU_PAJAK",
    difficulty: "SEDANG",
    question: 'Fungsi utama bikin "Dana Darurat" versi Gen Z sebelum nekat FOMO investasi kripto adalah...',
    options: [
      "Buat checkout 12.12 tanpa mikir",
      "Jaring pengaman pas kejadian tak terduga biar nggak gali lubang tutup lubang",
      "Biar keliatan sultan di mutasi bank",
      "Biar nggak perlu bayar pajak selamanya"
    ],
    correctIndex: 1,
    explanation: "Idealnya siapin 3\u20136 bulan biaya hidup dulu. Healing aman, mental tenang, nggak panik pas tanggal tua."
  },
  {
    id: "kp-9",
    category: "KEU_PAJAK",
    difficulty: "SEDANG",
    question: "Nomor identitas wajib pajak di Indonesia yang sekarang sudah diintegrasikan dengan NIK KTP disebut...",
    options: ["NIB", "NPWP", "BPJS", "SKU"],
    correctIndex: 1,
    explanation: "NPWP (Nomor Pokok Wajib Pajak) orang pribadi kini dipadankan langsung dengan NIK supaya makin sat-set."
  },
  {
    id: "kp-10",
    category: "KEU_PAJAK",
    difficulty: "MENANTANG",
    question: 'Titik impas alias kondisi usaha "nggak untung tapi nggak rugi juga" (cuma balik modal) dikenal dengan istilah...',
    options: ["ROI (Return on Investment)", "BEP (Break Even Point)", "EBITDA", "Cash Burn"],
    correctIndex: 1,
    explanation: "BEP = Total Pendapatan sama persis dengan Total Biaya. Lewat titik ini baru deh resmi masuk mode cuan!"
  },
  {
    id: "kp-11",
    category: "KEU_PAJAK",
    difficulty: "SEDANG",
    question: 'Laporan keuangan yang ibarat "foto selfie kekayaan perusahaan" pada satu tanggal tertentu adalah...',
    options: ["Laporan Laba Rugi", "Neraca (Posisi Keuangan)", "Laporan Perubahan Mood", "Bukti Potong Pajak"],
    correctIndex: 1,
    explanation: "Neraca menampilkan snapshot Aset, Liabilitas, dan Ekuitas pada tanggal spesifik."
  },
  {
    id: "kp-12",
    category: "KEU_PAJAK",
    difficulty: "MENANTANG",
    question: "SPT Tahunan Orang Pribadi buat karyawan di Indonesia batas lapor normalnya setiap tanggal...",
    options: ["31 Januari", "31 Maret", "30 April", "31 Desember"],
    correctIndex: 1,
    explanation: "Catet di kalender biar nggak panik H-1: SPT Orang Pribadi 31 Maret, SPT Badan 30 April!"
  },
  // ===================== PROCUREMENT (12) =====================
  {
    id: "pr-1",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: 'Kalau di pengadaan ada istilah "PO", kepanjangan resminya bukan "Pre-Order merch K-Pop" ya, melainkan...',
    options: ["Purchase Order", "Payment Option", "Product Offer", "Price Outline"],
    correctIndex: 0,
    explanation: "Purchase Order adalah dokumen pesanan resmi ke vendor. Tanpa PO, bisa-bisa invoice nyangkut di meja Finance!"
  },
  {
    id: "pr-2",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: 'Mantra "Three-Way Matching" sebelum bayar invoice tuh nyocokin 3 dokumen ini, KECUALI...',
    options: ["Purchase Order (PO)", "Goods Receipt / BAST", "Invoice Vendor", "Chat curhat vendor"],
    correctIndex: 3,
    explanation: "PO + GR/BAST + Invoice wajib match jumlah dan harganya. Anti salah bayar, anti drama audit!"
  },
  {
    id: "pr-3",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: "POV: Kamu disuruh minta penawaran harga doang dari beberapa vendor (spek udah jelas). Dokumen yang dikirim namanya...",
    options: ["RFQ (Request for Quotation)", "NDA", "CV", "MoU"],
    correctIndex: 0,
    explanation: "RFQ dipakai kalau spesifikasi barang/jasa udah clear dan tinggal adu harga terbaik."
  },
  {
    id: "pr-4",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: 'Termin pembayaran "Net 30" di kontrak vendor tuh maksudnya apa sih, bestie?',
    options: [
      "Dapat diskon 30% kalau nego pakai senyum",
      "Tagihan wajib dibayar dalam 30 hari setelah invoice diterima",
      "Vendor boleh ngaret kirim 30 hari",
      "DP wajib 30% di muka"
    ],
    correctIndex: 1,
    explanation: "Net 30 bikin cashflow perusahaan lebih lega daripada bayar COD atau lunas di muka."
  },
  {
    id: "pr-5",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: "Mana di bawah ini yang termasuk RED FLAG gede banget pas seleksi vendor baru?",
    options: [
      "Dokumen legal lengkap & transparan",
      "Minta transfer lunas ke rekening pribadi tanpa kontrak & nota resmi",
      "SLA pengiriman jelas di atas 95%",
      "Ada garansi dan layanan purna jual"
    ],
    correctIndex: 1,
    explanation: "Auto skip! Transfer ke rekening pribadi tanpa legalitas itu red flag audit dan rawan penipuan."
  },
  {
    id: "pr-6",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: "Dalam istilah SLA (Service Level Agreement), yang diukur itu biasanya adalah...",
    options: [
      "Tingkat kecocokan zodiak vendor",
      "Standar kualitas & ketepatan waktu layanan yang dijanjikan vendor",
      "Jumlah follower Instagram vendor",
      "Warna seragam kurir"
    ],
    correctIndex: 1,
    explanation: 'SLA jadi patokan objektif biar kalau vendor mulai "ghosting" atau telat, ada dasar evaluasinya.'
  },
  {
    id: "pr-7",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: "Prinsip TCO (Total Cost of Ownership) ngajarin kita kalau beli barang tuh jangan cuma lihat...",
    options: [
      "Harga beli awal yang keliatan paling murah doang",
      "Biaya perawatan & spare part",
      "Risiko downtime & garansi",
      "Biaya kirim & instalasi"
    ],
    correctIndex: 0,
    explanation: "Barang murahan tapi tiap minggu rusak ujung-ujungnya lebih boncos dari barang berkualitas. Valid no debat!"
  },
  {
    id: "pr-8",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: "Kenapa tim Procurement disaranin bandingin minimal 3 vendor sebelum mutusin pemenang?",
    options: [
      "Biar keliatan sibuk di grup WhatsApp",
      "Menjamin harga kompetitif, transparansi, & mengurangi risiko konflik kepentingan",
      "Karena angka 3 adalah angka keberuntungan",
      "Biar vendor bisa saling unfollow"
    ],
    correctIndex: 1,
    explanation: "Komparasi minimal 3 penawaran itu standar good governance biar keputusan tetap objektif dan anti kecurigaan."
  },
  {
    id: "pr-9",
    category: "PROCUREMENT",
    difficulty: "MENANTANG",
    question: "Beda utama antara RFP (Request for Proposal) dan RFQ terletak di...",
    options: [
      "RFP dipakai saat kita butuh solusi/metode kerja kreatif, bukan sekadar daftar harga",
      "RFQ hanya dipakai untuk proyek rahasia negara",
      "RFP wajib ditulis pakai Bahasa Jepang",
      "Tidak ada bedanya sama sekali"
    ],
    correctIndex: 0,
    explanation: "RFP menilai kualitas solusi, pengalaman tim, dan biaya sekaligus \u2014 pas buat jasa konsultan atau proyek kompleks."
  },
  {
    id: "pr-10",
    category: "PROCUREMENT",
    difficulty: "MENANTANG",
    question: 'Apa itu "Lead Time" dalam dunia pengadaan dan rantai pasok?',
    options: [
      "Waktu jeda buat ngopi sebelum meeting",
      "Total waktu dari PO diterbitkan sampai barang/jasa tiba dan siap dipakai",
      "Masa berlaku kartu kredit kantor",
      "Durasi presentasi vendor"
    ],
    correctIndex: 1,
    explanation: "Lead time yang jelas mencegah kejadian stok kosong atau acara molor pas hari H."
  },
  {
    id: "pr-11",
    category: "PROCUREMENT",
    difficulty: "MUDAH",
    question: "Kalau vendor udah kirim barang dan fisik sudah dicek aman sesuai spesifikasi, dokumen serah terimanya disebut...",
    options: ["BAST / Goods Receipt", "Surat Cinta", "Kartu Nama", "Flyer Promo"],
    correctIndex: 0,
    explanation: "BAST (Berita Acara Serah Terima) atau Goods Receipt jadi bukti sah bahwa barang/jasa benar-benar diterima."
  },
  {
    id: "pr-12",
    category: "PROCUREMENT",
    difficulty: "SEDANG",
    question: 'Istilah "Single Sourcing" berarti perusahaan memilih satu vendor tertentu karena...',
    options: [
      "Lagi mager cari pembanding lain",
      "Pertimbangan strategis terencana (mis. lisensi resmi/standarisasi) dengan persetujuan jelas",
      "Vendor itu sepupunya admin",
      "Harga paling mahal di kota"
    ],
    correctIndex: 1,
    explanation: "Single sourcing sah-sah saja kalau ada alasan teknis/bisnis valid dan tetap terdokumentasi rapi."
  },
  // ===================== PENGETAHUAN UMUM (12) =====================
  {
    id: "um-1",
    category: "UMUM",
    difficulty: "MUDAH",
    question: 'Negara yang terkenal dijuluki "Negeri Ginseng" dan jadi pusat gelombang K-Pop dunia adalah...',
    options: ["Jepang", "Korea Selatan", "Thailand", "Taiwan"],
    correctIndex: 1,
    explanation: "Annyeong! Korea Selatan identik dengan K-Pop, K-Drama, skincare glowing, dan kimchi."
  },
  {
    id: "um-2",
    category: "UMUM",
    difficulty: "MUDAH",
    question: "Candi Buddha terbesar di dunia yang ada di Jawa Tengah dan jadi kebanggaan Indonesia adalah...",
    options: ["Candi Prambanan", "Candi Borobudur", "Candi Mendut", "Candi Dieng"],
    correctIndex: 1,
    explanation: "Candi Borobudur di Magelang dibangun sekitar abad ke-8 dan masuk Situs Warisan Dunia UNESCO."
  },
  {
    id: "um-3",
    category: "UMUM",
    difficulty: "MUDAH",
    question: 'Planet di tata surya kita yang terkenal dengan julukan "Planet Merah" adalah...',
    options: ["Venus", "Mars", "Jupiter", "Merkurius"],
    correctIndex: 1,
    explanation: "Warna merah Mars berasal dari kandungan besi oksida (karat) di permukaan tanahnya."
  },
  {
    id: "um-4",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Ibu kota negara Australia yang sering salah ditebak jadi Sydney adalah...",
    options: ["Melbourne", "Canberra", "Perth", "Brisbane"],
    correctIndex: 1,
    explanation: "Plot twist klasik! Banyak yang kira Sydney atau Melbourne, padahal ibu kota resminya Canberra."
  },
  {
    id: "um-5",
    category: "UMUM",
    difficulty: "MUDAH",
    question: "Zona waktu Indonesia bagian Bali dan Makassar masuk ke kategori...",
    options: ["WIB", "WITA", "WIT", "GMT"],
    correctIndex: 1,
    explanation: "WITA (GMT+8) lebih cepat 1 jam dari WIB. Jadi kalau lagi healing di Bali, jangan sampai salah jam meeting!"
  },
  {
    id: "um-6",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Organisasi negara-negara Asia Tenggara (ASEAN) resmi berdiri pada tahun 1967 di kota...",
    options: ["Jakarta", "Bangkok", "Manila", "Singapura"],
    correctIndex: 1,
    explanation: "Deklarasi Bangkok ditandatangani 8 Agustus 1967 oleh 5 negara pendiri termasuk Indonesia."
  },
  {
    id: "um-7",
    category: "UMUM",
    difficulty: "SEDANG",
    question: "Danau vulkanik terbesar di dunia yang berlokasi di Sumatera Utara adalah...",
    options: ["Danau Sentani", "Danau Toba", "Danau Singkarak", "Danau Poso"],
    correctIndex: 1,
    explanation: "Danau Toba terbentuk dari letusan supervolcano purba dan punya Pulau Samosir di tengahnya."
  },
  {
    id: "um-8",
    category: "UMUM",
    difficulty: "MENANTANG",
    question: "Gas dengan persentase PALING besar di udara/atmosfer bumi yang kita hirup tiap hari adalah...",
    options: ["Oksigen", "Nitrogen", "Karbon Dioksida", "Hidrogen"],
    correctIndex: 1,
    explanation: "Plot twist sains! Nitrogen mendominasi ~78%, sementara oksigen sekitar ~21%."
  },
  {
    id: "um-9",
    category: "UMUM",
    difficulty: "MUDAH",
    question: "Mata uang resmi yang dipakai di sebagian besar negara Uni Eropa (seperti Prancis, Jerman, Spanyol) adalah...",
    options: ["Poundsterling", "Euro", "Dolar", "Franc"],
    correctIndex: 1,
    explanation: "Simbolnya \u20AC (Euro), bikin gampang keliling Eropa tanpa ribet tukar mata uang di tiap negara."
  },
  {
    id: "um-10",
    category: "UMUM",
    difficulty: "SEDANG",
    question: 'Bunga nasional kebanggaan Indonesia yang dikenal sebagai "Puspa Bangsa" adalah...',
    options: ["Mawar Merah", "Melati Putih", "Tulip", "Sakura"],
    correctIndex: 1,
    explanation: "Indonesia punya 3 bunga nasional: Melati Putih (Puspa Bangsa), Anggrek Bulan (Puspa Pesona), dan Padma Raksasa (Puspa Langka)."
  },
  {
    id: "um-11",
    category: "UMUM",
    difficulty: "MENANTANG",
    question: "Selat yang menghubungkan Samudra Hindia dan Laut Jawa (di antara Pulau Jawa dan Sumatera) adalah...",
    options: ["Selat Malaka", "Selat Sunda", "Selat Lombok", "Selat Makassar"],
    correctIndex: 1,
    explanation: "Di Selat Sunda inilah Gunung Krakatau yang legendaris berada."
  },
  {
    id: "um-12",
    category: "UMUM",
    difficulty: "MUDAH",
    question: "Benua terluas di dunia sekaligus tempat Indonesia berada adalah...",
    options: ["Afrika", "Asia", "Eropa", "Amerika"],
    correctIndex: 1,
    explanation: "Asia mencakup hampir 30% luas daratan Bumi dan dihuni lebih dari separuh populasi dunia!"
  },
  // ===================== MATEMATIKA (12) =====================
  {
    id: "mt-1",
    category: "MATEMATIKA",
    difficulty: "MUDAH",
    question: "Flash sale! Sepatu harga Rp200.000 diskon 25%. Berapa duit yang harus kamu bayar?",
    options: ["Rp140.000", "Rp150.000", "Rp160.000", "Rp175.000"],
    correctIndex: 1,
    explanation: "Diskon 25% dari Rp200.000 = Rp50.000. Jadi tinggal bayar Rp150.000. Gas checkout!"
  },
  {
    id: "mt-2",
    category: "MATEMATIKA",
    difficulty: "MUDAH",
    question: "Makan bareng bestie totalnya Rp360.000, split bill rata buat 4 orang. Masing-masing patungan berapa?",
    options: ["Rp80.000", "Rp85.000", "Rp90.000", "Rp95.000"],
    correctIndex: 2,
    explanation: "360.000 \xF7 4 = 90.000 per orang. Jangan lupa nagih biar nggak cuma jadi wacana!"
  },
  {
    id: "mt-3",
    category: "MATEMATIKA",
    difficulty: "MUDAH",
    question: "Cepat no kalkulator! Berapa hasil dari 10 + 5 \xD7 4?",
    options: ["60", "30", "25", "54"],
    correctIndex: 1,
    explanation: "Aturan operasi hitung (KABATAKU): perkalian dulu! 5 \xD7 4 = 20, baru + 10 = 30."
  },
  {
    id: "mt-4",
    category: "MATEMATIKA",
    difficulty: "SEDANG",
    question: "Promo jebakan: Harga tas Rp100.000 diskon 50% + 20% (bertahap). Harga akhirnya berapa?",
    options: ["Rp30.000", "Rp40.000", "Rp50.000", "Rp35.000"],
    correctIndex: 1,
    explanation: "Diskon 50% dulu jadi Rp50.000, lalu diskon 20% dari Rp50.000 (=Rp10.000), sisa Rp40.000. Bukan 70% ya!"
  },
  {
    id: "mt-5",
    category: "MATEMATIKA",
    difficulty: "MUDAH",
    question: "Lanjutin pola angka ini biar otak nggak ngelag: 2, 4, 8, 16, ...",
    options: ["24", "30", "32", "64"],
    correctIndex: 2,
    explanation: "Tiap angka dikali 2. Setelah 16 \xD7 2 hasilnya 32!"
  },
  {
    id: "mt-6",
    category: "MATEMATIKA",
    difficulty: "SEDANG",
    question: "Kamu nabung Rp50.000 per minggu. Setelah 8 minggu (2 bulan), total tabunganmu jadi...",
    options: ["Rp350.000", "Rp400.000", "Rp450.000", "Rp500.000"],
    correctIndex: 1,
    explanation: "50.000 \xD7 8 = 400.000. Dikit-dikit lama-lama bisa buat beli kopi sebulan!"
  },
  {
    id: "mt-7",
    category: "MATEMATIKA",
    difficulty: "SEDANG",
    question: "Total sudut dalam sebuah segitiga apa pun (sama sisi, siku-siku, atau sembarang) selalu berjumlah...",
    options: ["90\xB0", "180\xB0", "270\xB0", "360\xB0"],
    correctIndex: 1,
    explanation: "Segitiga selalu 180\xB0, kalau segiempat baru 360\xB0. Valid no debat!"
  },
  {
    id: "mt-8",
    category: "MATEMATIKA",
    difficulty: "SEDANG",
    question: "Nilai dari 15% dari 200 adalah...",
    options: ["20", "25", "30", "35"],
    correctIndex: 2,
    explanation: "Trik cepat: 10% dari 200 = 20, ditambah 5% (=10) jadi 30!"
  },
  {
    id: "mt-9",
    category: "MATEMATIKA",
    difficulty: "MENANTANG",
    question: "Kalau 3 printer bisa cetak 300 halaman dalam 10 menit, butuh berapa menit buat 6 printer mencetak 300 halaman?",
    options: ["20 menit", "10 menit", "5 menit", "2,5 menit"],
    correctIndex: 2,
    explanation: "Jumlah printer dilipatgandakan (2\xD7 lebih banyak), jadi waktu kerjanya kepangkas setengah: 10 \xF7 2 = 5 menit!"
  },
  {
    id: "mt-10",
    category: "MATEMATIKA",
    difficulty: "MUDAH",
    question: "Akar kuadrat dari 144 adalah...",
    options: ["11", "12", "13", "14"],
    correctIndex: 1,
    explanation: "12 \xD7 12 = 144. Angka klasik sejuta umat!"
  },
  {
    id: "mt-11",
    category: "MATEMATIKA",
    difficulty: "MENANTANG",
    question: "Sebuah koin dilempar 2 kali. Peluang muncul keduanya GAMBAR adalah...",
    options: ["1/2", "1/3", "1/4", "1/8"],
    correctIndex: 2,
    explanation: "Kemungkinannya ada 4: (A,A), (A,G), (G,A), (G,G). Jadi peluang (G,G) adalah 1/4 alias 25%."
  },
  {
    id: "mt-12",
    category: "MATEMATIKA",
    difficulty: "SEDANG",
    question: "Manakah angka di bawah ini yang termasuk bilangan PRIMA?",
    options: ["9", "15", "17", "21"],
    correctIndex: 2,
    explanation: "17 cuma bisa dibagi 1 dan 17 sendiri. Sementara 9, 15, dan 21 masih bisa dibagi 3."
  },
  // ===================== AGAMA ISLAM (12) =====================
  {
    id: "is-1",
    category: "AGAMA_ISLAM",
    difficulty: "MUDAH",
    question: "Rukun Islam yang pertama dan jadi pondasi utama seorang Muslim adalah...",
    options: ["Salat", "Mengucapkan dua kalimat syahadat", "Puasa Ramadan", "Zakat"],
    correctIndex: 1,
    explanation: "Urutan 5 Rukun Islam: Syahadat, Salat, Zakat, Puasa, dan Haji (bagi yang mampu)."
  },
  {
    id: "is-2",
    category: "AGAMA_ISLAM",
    difficulty: "MUDAH",
    question: "Jumlah rakaat salat fardu wajib dalam sehari semalam (Subuh sampai Isya) totalnya adalah...",
    options: ["15 rakaat", "16 rakaat", "17 rakaat", "20 rakaat"],
    correctIndex: 2,
    explanation: "Subuh 2 + Zuhur 4 + Asar 4 + Magrib 3 + Isya 4 = 17 rakaat setiap hari."
  },
  {
    id: "is-3",
    category: "AGAMA_ISLAM",
    difficulty: "MUDAH",
    question: "Malaikat yang bertugas menyampaikan wahyu Allah SWT kepada para nabi dan rasul adalah...",
    options: ["Malaikat Mikail", "Malaikat Jibril", "Malaikat Israfil", "Malaikat Izrail"],
    correctIndex: 1,
    explanation: "Malaikat Jibril AS bertugas menyampaikan wahyu, termasuk Al-Qur\u2019an kepada Nabi Muhammad SAW."
  },
  {
    id: "is-4",
    category: "AGAMA_ISLAM",
    difficulty: "MUDAH",
    question: "Surat yang jadi pembuka dalam Al-Qur\u2019an sekaligus wajib dibaca di tiap rakaat salat adalah...",
    options: ["Al-Ikhlas", "Al-Fatihah", "Al-Baqarah", "An-Nas"],
    correctIndex: 1,
    explanation: "Al-Fatihah juga disebut Ummul Kitab (induk Al-Qur\u2019an) dan terdiri dari 7 ayat."
  },
  {
    id: "is-5",
    category: "AGAMA_ISLAM",
    difficulty: "SEDANG",
    question: "Zakat yang wajib ditunaikan setiap Muslim menjelang Idulfitri sebagai penyuci jiwa adalah...",
    options: ["Zakat Maal", "Zakat Fitrah", "Sedekah Jariyah", "Fidyah"],
    correctIndex: 1,
    explanation: "Zakat Fitrah wajib ditunaikan sebelum salat Idulfitri, sebesar \xB12,5 kg beras atau setaranya."
  },
  {
    id: "is-6",
    category: "AGAMA_ISLAM",
    difficulty: "SEDANG",
    question: "Berapa lama total Al-Qur\u2019an diturunkan secara berangsur-angsur kepada Nabi Muhammad SAW?",
    options: ["10 tahun", "15 tahun", "Sekitar 22 tahun 2 bulan 22 hari", "40 tahun"],
    correctIndex: 2,
    explanation: "Wahyu turun bertahap selama kurang lebih 23 tahun di Makkah (Makkiyah) dan Madinah (Madaniyah)."
  },
  {
    id: "is-7",
    category: "AGAMA_ISLAM",
    difficulty: "MUDAH",
    question: "Malam istimewa di bulan Ramadan yang nilainya lebih baik dari seribu bulan disebut...",
    options: ["Nisfu Sya\u2019ban", "Lailatul Qadar", "Isra Mi\u2019raj", "Tahun Baru Hijriah"],
    correctIndex: 1,
    explanation: "Malam Lailatul Qadar biasa dicari di malam-malam ganjil pada 10 hari terakhir Ramadan."
  },
  {
    id: "is-8",
    category: "AGAMA_ISLAM",
    difficulty: "SEDANG",
    question: "Bulan pertama dalam kalender Hijriah umat Islam adalah...",
    options: ["Ramadan", "Syawal", "Muharam", "Dzulhijjah"],
    correctIndex: 2,
    explanation: "Muharam membuka tahun baru Hijriah, ditandai peristiwa hijrah Nabi Muhammad SAW dari Makkah ke Madinah."
  },
  {
    id: "is-9",
    category: "AGAMA_ISLAM",
    difficulty: "SEDANG",
    question: "Berbuat baik dan berbakti kepada kedua orang tua dalam istilah Islam disebut...",
    options: ["Tawaduk", "Birrul Walidain", "Tawakal", "Qanaah"],
    correctIndex: 1,
    explanation: "Birrul Walidain itu salah satu amalan paling dicintai Allah SWT \u2014 jangan lupa sering doain orang tua, ya!"
  },
  {
    id: "is-10",
    category: "AGAMA_ISLAM",
    difficulty: "MENANTANG",
    question: "Peristiwa turunnya perintah salat wajib lima waktu terjadi saat perjalanan...",
    options: ["Hijrah ke Madinah", "Isra Mi\u2019raj", "Fathu Makkah", "Haji Wada"],
    correctIndex: 1,
    explanation: "Dalam Isra Mi\u2019raj, Nabi Muhammad SAW menerima perintah salat 5 waktu langsung dari Allah SWT."
  },
  {
    id: "is-11",
    category: "AGAMA_ISLAM",
    difficulty: "SEDANG",
    question: 'Salah satu sifat wajib Rasul yaitu "Amanah" yang artinya...',
    options: ["Cerdas", "Dapat dipercaya", "Menyampaikan", "Jujur"],
    correctIndex: 1,
    explanation: "4 sifat wajib Rasul: Siddiq (jujur), Amanah (dapat dipercaya), Tabligh (menyampaikan), Fathanah (cerdas)."
  },
  {
    id: "is-12",
    category: "AGAMA_ISLAM",
    difficulty: "MENANTANG",
    question: 'Gelar "Ulul Azmi" diberikan kepada 5 nabi/rasul yang punya ketabahan luar biasa, yaitu Nuh, Ibrahim, Musa, Isa, dan...',
    options: ["Nabi Yusuf AS", "Nabi Muhammad SAW", "Nabi Sulaiman AS", "Nabi Daud AS"],
    correctIndex: 1,
    explanation: "Kelima rasul Ulul Azmi diingat dengan singkatan NIMIM: Nuh, Ibrahim, Musa, Isa, Muhammad."
  },
  // ===================== POP CULTURE & MEDSOS (12) =====================
  {
    id: "pc-1",
    category: "POP_CULTURE",
    difficulty: "MUDAH",
    question: 'Kalau di TikTok ada tulisan "FYP", kepanjangan resminya adalah...',
    options: ["Find Your Partner", "For You Page", "Fun Youth Post", "Follow Your People"],
    correctIndex: 1,
    explanation: "For You Page itu halaman rekomendasi utama TikTok yang sering bikin lupa waktu jam 2 pagi!"
  },
  {
    id: "pc-2",
    category: "POP_CULTURE",
    difficulty: "MUDAH",
    question: 'Istilah "POV" yang sering nongol di caption Reels/TikTok artinya...',
    options: ["Point of View", "Power of Vibes", "Proof of Video", "Post of Vacation"],
    correctIndex: 0,
    explanation: "Point of View = sudut pandang cerita, sering dipakai buat sketsa komedi yang relate abis."
  },
  {
    id: "pc-3",
    category: "POP_CULTURE",
    difficulty: "MUDAH",
    question: 'Kalau teman bilang filmnya "mid", artinya menurut dia film itu...',
    options: ["Masterpiece parah", "Biasa aja / B aja", "Serem banget", "Durasi terlalu panjang"],
    correctIndex: 1,
    explanation: "Mid = mediocre alias biasa aja, nggak jelek banget tapi nggak bikin wah juga."
  },
  {
    id: "pc-4",
    category: "POP_CULTURE",
    difficulty: "SEDANG",
    question: 'Istilah "FOMO" di kalangan anak muda menggambarkan perasaan...',
    options: [
      "Takut ketinggalan tren atau momen seru yang lagi rame",
      "Mager keluar rumah seharian",
      "Suka menabung diam-diam",
      "Nggak suka keramaian sama sekali"
    ],
    correctIndex: 0,
    explanation: "Fear of Missing Out! Lawannya sekarang lagi hits banget juga: JOMO (Joy of Missing Out)."
  },
  {
    id: "pc-5",
    category: "POP_CULTURE",
    difficulty: "MUDAH",
    question: "Karakter kucing berwarna biru dari masa depan yang suka bantuin Nobita pakai kantong ajaib adalah...",
    options: ["Hello Kitty", "Doraemon", "Garfield", "Tom"],
    correctIndex: 1,
    explanation: "Siapa yang nggak pengin punya Pintu Ke Mana Saja buat ngindarin macet berangkat kerja?"
  },
  {
    id: "pc-6",
    category: "POP_CULTURE",
    difficulty: "SEDANG",
    question: "Dalam istilah musik K-Pop, sebutan buat anggota termuda dalam satu grup adalah...",
    options: ["Leader", "Maknae", "Sunbae", "Center"],
    correctIndex: 1,
    explanation: "Maknae adalah member paling muda, biasanya jadi kesayangan fandom dan member lain."
  },
  {
    id: "pc-7",
    category: "POP_CULTURE",
    difficulty: "SEDANG",
    question: 'Maksud istilah "Doomscrolling" yang sering kejadian sebelum tidur adalah...',
    options: [
      "Nge-scroll berita/konten negatif terus-menerus padahal bikin stres",
      "Belajar coding sampai subuh",
      "Edit foto estetik buat feed",
      "Main game bareng circle"
    ],
    correctIndex: 0,
    explanation: "Waktunya pasang timer layar sebelum tidur biar mental nggak ikutan drain, bestie!"
  },
  {
    id: "pc-8",
    category: "POP_CULTURE",
    difficulty: "MUDAH",
    question: "Film animasi Indonesia viral karya Ryan Adriandhy yang rilis 2025 dengan karakter Don dan sukses besar di bioskop adalah...",
    options: ["Jumbo", "Si Juki", "Nussa", "Adit Sopo Jarwo"],
    correctIndex: 0,
    explanation: "Jumbo memecahkan rekor sebagai film animasi Indonesia terlaris dan bikin bangga banget!"
  },
  {
    id: "pc-9",
    category: "POP_CULTURE",
    difficulty: "SEDANG",
    question: "Kebiasaan baca pesan WhatsApp orang lain tapi tiba-tiba ngilang tanpa dibalas berminggu-minggu disebut...",
    options: ["Healing", "Ghosting", "Buffering", "Roasting"],
    correctIndex: 1,
    explanation: "Ghosting itu red flag kalau kejadian di kerjaan apalagi pas deadline mepet!"
  },
  {
    id: "pc-10",
    category: "POP_CULTURE",
    difficulty: "MENANTANG",
    question: 'Di keamanan digital, apa arti "2FA" (Two-Factor Authentication) yang wajib diaktifin di akun medsos/m-banking?',
    options: [
      "Verifikasi 2 langkah (password + kode OTP/aplikasi autentikator)",
      "Punya 2 akun cadangan",
      "Ganti username 2 kali sebulan",
      "Login bareng 2 teman sekaligus"
    ],
    correctIndex: 0,
    explanation: "2FA bikin akunmu jauh lebih aman dari hacker meskipun password sempat bocor."
  },
  {
    id: "pc-11",
    category: "POP_CULTURE",
    difficulty: "MUDAH",
    question: 'Kalau seseorang ngomong "no cap" di akhir kalimat, maksudnya adalah...',
    options: ["Bercanda doang", "Serius / jujur nggak bohong", "Nggak pakai topi", "Batal datang"],
    correctIndex: 1,
    explanation: "No cap = nggak bohong, beneran valid!"
  },
  {
    id: "pc-12",
    category: "POP_CULTURE",
    difficulty: "SEDANG",
    question: "Tanda centang biru atau verifikasi di akun publik media sosial biasanya berfungsi untuk...",
    options: [
      "Memastikan keaslian akun agar publik nggak tertipu akun palsu",
      "Bikin HP nggak pernah lowbat",
      "Otomatis dapat diskon belanja",
      "Menghapus semua komentar"
    ],
    correctIndex: 0,
    explanation: "Tetap waspada ya, jangan gampang percaya DM giveaway dari akun tiruan!"
  },
  // ===================== DUNIA KERJA & HEALING (12) =====================
  {
    id: "kg-1",
    category: "KARIER_GENZ",
    difficulty: "MUDAH",
    question: 'Singkatan "WFH" yang sering jadi wishlist para pekerja modern adalah...',
    options: ["Work From Home", "Work For Happiness", "Wait For Holiday", "Weekend Full Healing"],
    correctIndex: 0,
    explanation: "Work From Home = hemat ongkos, hemat macet, tapi godaan kasur juga makin brutal!"
  },
  {
    id: "kg-2",
    category: "KARIER_GENZ",
    difficulty: "MUDAH",
    question: 'Kalau di kerjaan ada jadwal "OOO", artinya rekan kerja kamu lagi...',
    options: ["Out of Office (cuti/nggak di kantor)", "Order Online Only", "Overtime On Office", "Open Opinion Only"],
    correctIndex: 0,
    explanation: "Pas rekan kerja pasang status OOO, hormati batasannya ya \u2014 jangan spam chat kerjaan kecuali super darurat."
  },
  {
    id: "kg-3",
    category: "KARIER_GENZ",
    difficulty: "SEDANG",
    question: 'Apa tanda paling jelas seseorang lagi ngalamin "Burnout" di tempat kerja?',
    options: [
      "Makin semangat lembur tiap hari",
      "Kelelahan fisik & emosional berkepanjangan, motivasi drop, gampang sinis",
      "Lagi rajin rapihin meja kerja",
      "Pengin traktir kopi satu divisi"
    ],
    correctIndex: 1,
    explanation: "Burnout bukan sekadar capek biasa. Istirahat cukup, atur boundary, dan ngobrol terbuka itu penting banget."
  },
  {
    id: "kg-4",
    category: "KARIER_GENZ",
    difficulty: "MUDAH",
    question: 'Dalam etika email kantor, fitur "BCC" (Blind Carbon Copy) dipakai kalau kita pengin...',
    options: [
      "Mengirim salinan email tanpa membuat penerima lain melihat alamat email di BCC tersebut",
      "Bikin font email otomatis tebal",
      "Menghapus email setelah 5 detik",
      "Kirim emoji lebih besar"
    ],
    correctIndex: 0,
    explanation: "Cocok banget buat kirim pengumuman ke banyak penerima eksternal biar privasi alamat email tetap aman."
  },
  {
    id: "kg-5",
    category: "KARIER_GENZ",
    difficulty: "SEDANG",
    question: 'Istilah "Green Flag" paling valid buat lingkungan kerja yang sehat adalah...',
    options: [
      "Chat kerjaan jam 11 malam wajib balas dalam 2 menit",
      "Komunikasi transparan, boundary jam kerja dihormati, & apresiasi nyata",
      "Satu orang disuruh ngerjain jobdesk 4 divisi tanpa kompensasi",
      "Tidak boleh ambil cuti sama sekali"
    ],
    correctIndex: 1,
    explanation: "Lingkungan kerja sehat bikin orang betah tumbuh bareng tanpa harus ngorbanin kewarasan!"
  },
  {
    id: "kg-6",
    category: "KARIER_GENZ",
    difficulty: "MUDAH",
    question: "Di meeting online, sikap paling sopan pas bukan giliran kita ngomong adalah...",
    options: [
      "Mute mikrofon biar suara gorengan/kucing nggak bocor",
      "Nyalain mic terus sambil ketik super kencang",
      "Putar lagu remix biar rapat rame",
      "Spill rahasia di kolom chat"
    ],
    correctIndex: 0,
    explanation: "Golden rule Zoom/Meet: mute mic pas nggak bicara. Hemat drama!"
  },
  {
    id: "kg-7",
    category: "KARIER_GENZ",
    difficulty: "SEDANG",
    question: 'Perasaan ragu sama kemampuan sendiri padahal prestasi sebenarnya oke banget (ngerasa "cuma hoki doang") disebut...',
    options: ["Imposter Syndrome", "Sunday Scaries", "Jet Lag", "Plot Armor"],
    correctIndex: 0,
    explanation: "Fun fact: banyak orang hebat juga ngerasain ini. Percaya diri sama prosesmu sendiri, bestie!"
  },
  {
    id: "kg-8",
    category: "KARIER_GENZ",
    difficulty: "SEDANG",
    question: 'Teknik manajemen waktu "Pomodoro" ngajarin kita buat fokus kerja selama...',
    options: [
      "25 menit fokus + 5 menit istirahat singkat",
      "4 jam nonstop tanpa minum",
      "5 menit kerja + 25 menit scroll TikTok",
      "1 jam meeting + 1 jam debat"
    ],
    correctIndex: 0,
    explanation: "Ritme 25/5 bikin otak nggak gampang overload tapi tugas tetap kelar satu per satu."
  },
  {
    id: "kg-9",
    category: "KARIER_GENZ",
    difficulty: "MUDAH",
    question: 'Kalau diundang chat "bisa meeting bentar? FYI doang" atau kirim info lewat email singkat, singkatan "FYI" artinya...',
    options: ["For Your Information", "Fix Your Idea", "Follow Your Instinct", "Find Your Invoice"],
    correctIndex: 0,
    explanation: "For Your Information = sekadar info tambahan tanpa harus langsung bertindak darurat."
  },
  {
    id: "kg-10",
    category: "KARIER_GENZ",
    difficulty: "MENANTANG",
    question: "Dalam komunikasi asertif, saat workload udah overload banget kamu sebaiknya...",
    options: [
      "Iya-in semua lalu menghilang pas deadline",
      "Ngomong sopan dengan data beban kerja saat ini & ajak diskusi prioritas",
      "Marah-marah di story medsos sambil sindir bos",
      "Langsung lempar kerjaan ke anak magang"
    ],
    correctIndex: 1,
    explanation: "Asertif bukan berarti nggak kooperatif \u2014 justru bikin ekspektasi tim realistis dan hasil tetap maksimal!"
  },
  {
    id: "kg-11",
    category: "KARIER_GENZ",
    difficulty: "SEDANG",
    question: 'Aktivitas "Digital Detox" pas weekend paling ampuh dilakukan dengan cara...',
    options: [
      "Mengurangi screen time, jalan santai, ngobrol langsung, atau tidur berkualitas",
      "Ganti dari HP ke laptop lalu ke tablet",
      "Balas semua grup kerjaan jam 10 malam Minggu",
      "Nonton 14 episode marathon tanpa jeda"
    ],
    correctIndex: 0,
    explanation: "Istirahat dari notifikasi sejenak bikin energi Senin pagi ke-recharge jauh lebih maksimal!"
  },
  {
    id: "kg-12",
    category: "KARIER_GENZ",
    difficulty: "MUDAH",
    question: "Saat rekan kerja lagi curhat soal kendala proyek, respon paling bikin tim kompak adalah...",
    options: [
      "Langsung nyela sambil bandingin masalah sendiri",
      "Dengerin dulu tanpa nge-judge, baru barengan cari solusi",
      'Bilang "gitu doang ribet amat"',
      "Screenshot terus kirim ke grup sebelah"
    ],
    correctIndex: 1,
    explanation: "Psychological safety bikin tim berani jujur dan jauh lebih solid pas ngadepin masalah bareng."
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
function pickQuestion(room, preferredCategory) {
  const allowed = room.state.settings.selectedCategories.length > 0 ? room.state.settings.selectedCategories : ALL_QUIZ_CATEGORY_IDS;
  const targetPool = preferredCategory && allowed.includes(preferredCategory) ? QUIZ_BANK.filter((q) => q.category === preferredCategory) : QUIZ_BANK.filter((q) => allowed.includes(q.category));
  const pool = targetPool.length > 0 ? targetPool : QUIZ_BANK;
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
    selectedCategories: [...ALL_QUIZ_CATEGORY_IDS],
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
  if (tile.type === "KUIS_KEU_PAJAK" || tile.type === "KUIS_PROCUREMENT" || tile.type === "KUIS_UMUM" || tile.type === "KUIS_MATEMATIKA" || tile.type === "KUIS_ISLAM" || tile.type === "KUIS_POP" || tile.type === "KUIS_KARIER") {
    const cat = tile.type === "KUIS_KEU_PAJAK" ? "KEU_PAJAK" : tile.type === "KUIS_PROCUREMENT" ? "PROCUREMENT" : tile.type === "KUIS_UMUM" ? "UMUM" : tile.type === "KUIS_MATEMATIKA" ? "MATEMATIKA" : tile.type === "KUIS_ISLAM" ? "AGAMA_ISLAM" : tile.type === "KUIS_POP" ? "POP_CULTURE" : "KARIER_GENZ";
    const question = pickQuestion(room, cat);
    const catName = getCategoryMeta(question.category).label;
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
    addLog(room, `${player.name} menghadapi kuis ${catName}.`, "neutral");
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
      addLog(room, `${target.name} benar di kuis ${getCategoryMeta(q.question.category).shortLabel} (+${delta})!`, "good");
    } else {
      target.streak = 0;
      target.redemptionActive = false;
      delta = -40;
      ans.pointsAwarded = delta;
      addScore(target, delta);
      title = "Belum Tepat";
      note = "Koreksi -40 poin";
      addLog(room, `${target.name} kurang tepat di kuis ${getCategoryMeta(q.question.category).shortLabel} (-40).`, "bad");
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
        categoryLabel: `Kuis ${getCategoryMeta(q.question.category).label}`,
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
        categoryLabel: `Kuis Serentak \xB7 ${getCategoryMeta(q.question.category).label}`,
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
          if (Array.isArray(patch.selectedCategories)) {
            const valid = Array.from(
              new Set(
                patch.selectedCategories.filter(
                  (c) => ALL_QUIZ_CATEGORY_IDS.includes(c)
                )
              )
            );
            if (valid.length >= 1) room.state.settings.selectedCategories = valid;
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
          room.state.players = shuffle(room.state.players);
          room.state.phase = "TURN_WAIT";
          room.state.round = 1;
          room.state.activePlayerIndex = 0;
          const orderText = room.state.players.map((p) => p.name).join(" \u2192 ");
          addLog(room, `Urutan main diacak: ${orderText}.`, "good");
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
