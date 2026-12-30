# Gameboy

Gameboy adalah katalog game yang menampilkan deal Steam dari CheapShark. Untuk game dengan Steam App ID, harga ditampilkan dari Steam region Indonesia dalam Rupiah. Jika harga lokal Steam tidak tersedia, situs menampilkan estimasi konversi CheapShark dan menandainya secara jelas.

## Fitur

- Jelajahi dan cari game, lalu filter berdasarkan diskon, harga, atau rating.
- Lihat harga regional Steam Indonesia, gambar, dan rating game.
- Simpan game ke Favorit atau Keranjang selama sesi halaman aktif.
- Buka halaman game di Steam melalui tombol **Buy** atau **Beli di Steam**. Jika ID Steam tidak tersedia, tautan memakai redirect CheapShark.
- Lihat estimasi total harga item di keranjang. Pembelian dan pembayaran dilakukan di Steam.

## Menjalankan secara lokal

Pastikan Node.js 18 atau lebih baru sudah terpasang, lalu jalankan dari folder proyek:

```bash
cd game-store-v2
npm install
npm run dev
```

Vite akan menampilkan alamat lokal untuk membuka aplikasi.

## Build produksi

```bash
cd game-store-v2
npm run build
```

Hasil build dibuat di folder `game-store-v2/dist`.

## Sumber data

- Daftar deal dan estimasi harga cadangan: [CheapShark API](https://www.cheapshark.com/api/1.0/deals?storeID=1&pageSize=60)
- Harga regional: Steam Store API Indonesia melalui fungsi serverless `game-store-v2/api/prices.js` (di-deploy bersama aplikasi di Vercel).
- Gambar game: Steam CDN, dengan thumbnail CheapShark sebagai fallback.
- Logo Gameboy transparan: `game-store-v2/public/gameboy-face.png`.
