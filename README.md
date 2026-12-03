# EWCPD_REAL_FINAL — Sulawesi Tenggara

Prototype lokal **Early Warning Consumer Protection Dashboard (EWCPD)** berbasis data pengaduan masyarakat.

## Struktur

```text
EWCPD_REAL_FINAL/
├── index.html
├── README.md
├── css/
│   └── style.css
├── js/
│   └── app.js
└── data/
    ├── data.js
    ├── appk_master_clean.csv
    ├── walkin_clean.csv
    ├── ews_wilayah.csv
    ├── tren_bulanan.csv
    └── sultra.svg
```

## Cara menjalankan

1. Buka folder `EWCPD_REAL_FINAL` di VS Code.
2. Jalankan `index.html` menggunakan **Live Server**.
3. Jangan membuka `index.html` dengan double-click karena browser akan memblokir `fetch()` ke CSV lokal.

## Sumber data

- APPK: 762 tiket unik, 5 Januari 2024–28 Juli 2026.
- Walk-in: 1.879 data, 2 Januari 2025–5 Agustus 2026.
- Total gabungan: 2.641 data.

## Model EWS

```text
Risk Score = 40% Volume + 30% Growth + 20% Persistence + 10% Trend
```

- **Volume (40%)**: jumlah pengaduan pada 6 bulan terakhir dibandingkan antarwilayah.
- **Growth (30%)**: total 3 bulan terbaru dibandingkan 3 bulan sebelumnya dalam window 6 bulan.
- **Persistence (20%)**: proporsi 6 bulan terakhir yang memiliki pengaduan.
- **Trend (10%)**: arah pergerakan pengaduan selama 6 bulan terakhir.

Klasifikasi prototype:
- HIGH ≥ 60
- WATCH 30–59,9
- LOW < 30

Risk Score adalah sinyal analitik, bukan keputusan pengawasan otomatis. Threshold perlu divalidasi/backtesting menggunakan data historis.

## Statistical Outlook

Outlook adalah informasi pendukung, bukan komponen Risk Score. Sistem menggunakan tren log-linear pada hingga 12 bulan terakhir jika data memadai. Wilayah sangat sparse menggunakan rata-rata 3 bulan terakhir. Jika data tidak cukup, dashboard menampilkan `Tidak cukup data`.

## Geographic Risk

Peta dasar menggunakan `data/sultra.svg` yang disediakan untuk prototype. Data geografis utama berasal dari APPK karena APPK memiliki wilayah domisili konsumen. Seluruh 17 kabupaten/kota ditampilkan sebagai daftar wilayah; wilayah tanpa data APPK diberi status `NO DATA` dan tidak dipaksakan memiliki Risk Score.

## Pemutakhiran data

Untuk memperbarui dashboard, ganti/append data pada:

- `data/appk_master_clean.csv`
- `data/walkin_clean.csv`

Jaga nama kolom tetap sama. Setelah data baru dimasukkan, buka ulang Live Server/browser agar data dibaca ulang.
