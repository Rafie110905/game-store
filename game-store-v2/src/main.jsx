import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Navigation, Pagination } from 'swiper/modules';
import 'swiper/css'; import 'swiper/css/navigation'; import 'swiper/css/pagination';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './style.css';

const Store = createContext();
const net = g => g.sale;
const API = 'https://www.cheapshark.com/api/1.0/deals?storeID=1&pageSize=60';
const FILTERS = { All: () => true, 'Diskon 75%+': g => g.discount >= 75, 'Di bawah $5': g => g.sale < 5, 'Rating tinggi': g => g.rating === 5 };
const toGame = d => ({ id: d.gameID, steamAppID: d.steamAppID, title: d.title, price: +d.normalPrice, sale: +d.salePrice, discount: Math.round(+d.savings),
  priceIsEstimate: true,
  rating: Math.round(+d.steamRatingPercent / 20), deal: `https://www.cheapshark.com/redirect?dealID=${d.dealID}`,
  buy: d.steamAppID ? `https://store.steampowered.com/app/${d.steamAppID}/` : `https://www.cheapshark.com/redirect?dealID=${d.dealID}`,
  image: d.steamAppID ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${d.steamAppID}/header.jpg` : d.thumb,
  banner: d.steamAppID ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${d.steamAppID}/library_hero.jpg` : d.thumb, thumb: d.thumb });
const KURS = 18460; // kurs per 29 Des 2026, dibulatkan
const rp = n => 'Rp ' + Math.round(n * KURS).toLocaleString('id-ID');
const toggle = (list, id) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];

function GameArtwork({ g, type = 'cover', loading = 'lazy' }) {
  const sources = [...new Set((type === 'banner' ? [g.banner, g.image, g.thumb] : [g.image, g.thumb]).filter(Boolean))];
  const [sourceIndex, setSourceIndex] = useState(0);
  useEffect(() => setSourceIndex(0), [g.id, type]);
  if (sourceIndex >= sources.length) return <div className={`game-art-placeholder ${type === 'cover' ? 'cover' : 'promo-cover'}`} role="img" aria-label={g.title} />;
  return <img className={type === 'cover' ? 'cover' : 'promo-cover'} src={sources[sourceIndex]} alt={g.title} loading={loading}
    onError={() => setSourceIndex(index => index + 1)} />;
}

function GameCard({ g }) {
  const { library, setLibrary, bag, setBag, ensurePrice } = useContext(Store);
  const cardRef = useRef(null);
  const liked = library.includes(g.id), added = bag.includes(g.id);
  useEffect(() => {
    if (!g.priceIsEstimate || !g.steamAppID) return;
    if (typeof IntersectionObserver === 'undefined') {
      ensurePrice(g);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        ensurePrice(g);
        observer.disconnect();
      }
    }, { rootMargin: '120px' });
    if (cardRef.current) observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [ensurePrice, g.id, g.priceIsEstimate, g.steamAppID]);
  return <article ref={cardRef} className="card">
    <div className="cover-wrap"><GameArtwork g={g} />{g.discount > 0 && <span className="discount-tag">-{g.discount}%</span>}</div>
    <div className="card-content"><h3>{g.title}</h3><small>{g.priceIsEstimate ? 'Estimasi dari CheapShark' : 'Harga Steam Indonesia'}</small>
    <div className="stars" aria-label={`Rating ${g.rating} dari 5`}>{'★'.repeat(g.rating) + '☆'.repeat(5 - g.rating)}</div>
    <p>{g.discount > 0 && <s>{rp(g.price)}</s>} <b>{rp(net(g))}</b></p>
    <div className="card-actions">
      <button className="icon-button" aria-label="Suka" aria-pressed={liked} onClick={() => setLibrary(toggle(library, g.id))}><i className={`bi bi-heart${liked ? '-fill' : ''}`} /></button>
      <button className="add-button" onClick={() => setBag(toggle(bag, g.id))}><i className={`bi ${added ? 'bi-check2' : 'bi-bag-plus'}`} /> {added ? 'Ditambahkan' : 'Tambah ke bag'}</button>
      <a className="buy-button" href={g.buy} target="_blank" rel="noreferrer"><i className="bi bi-steam" /> Buy</a>
    </div></div>
  </article>;
}

function FeatureBanner({ g, loading }) {
  return <div className="promo-banner"><div className="promo-art">
    <GameArtwork g={g} type="banner" loading={loading} />
  </div>
    <div className="promo-shade" />
    {g.discount > 0 && <span className="discount-tag promo-discount">-{g.discount}%</span>}
    <div className="promo-content"><span className="promo-kicker"><i className="bi bi-lightning-charge-fill" /> DEAL PILIHAN GAMEBOY</span>
      <h1>{g.title}</h1>
      <div className="promo-pricing">{g.discount > 0 && <s>{rp(g.price)}</s>}<b>{rp(g.sale)}</b></div>
      <small className="price-source">{g.priceIsEstimate ? 'Estimasi dari CheapShark' : 'Harga Steam Indonesia'}</small>
      <a className="promo-button" href={g.buy} target="_blank" rel="noreferrer">Buy di Steam <i className="bi bi-arrow-up-right" /></a>
    </div>
  </div>;
}

function App() {
  const [games, setGames] = useState([]), [error, setError] = useState(''), [priceError, setPriceError] = useState('');
  const [library, setLibrary] = useState([]), [bag, setBag] = useState([]);
  const [genre, setGenre] = useState('All'), [query, setQuery] = useState('');
  const priceQueue = useRef([]), requestedPrices = useRef(new Set()), processingPrices = useRef(false);
  const refs = { Home: useRef(), Categories: useRef(), 'My Library': useRef(), 'My Bag': useRef() };
  const processPriceQueue = useCallback(async () => {
    if (processingPrices.current) return;
    processingPrices.current = true;
    while (priceQueue.current.length) {
      const appID = priceQueue.current.shift();
      try {
        const response = await fetch(`/api/prices?appids=${appID}`);
        if (!response.ok) throw new Error(`Steam prices request failed (${response.status})`);
        const { prices } = await response.json();
        const price = prices[appID];
        if (price && price.currency === 'IDR') {
          setGames(current => current.map(g => g.steamAppID !== appID ? g : {
            ...g, price: price.initial, sale: price.final,
            discount: price.initial > 0 ? Math.max(0, Math.round((price.initial - price.final) / price.initial * 100)) : 0,
            priceIsEstimate: false
          }));
        }
      } catch {
        setPriceError('Steam sedang membatasi permintaan harga; sebagian harga tetap estimasi CheapShark.');
      }
      await new Promise(resolve => setTimeout(resolve, 1200));
    }
    processingPrices.current = false;
  }, []);
  const ensurePrice = useCallback(game => {
    if (!game.steamAppID || !game.priceIsEstimate || requestedPrices.current.has(game.steamAppID)) return;
    requestedPrices.current.add(game.steamAppID);
    priceQueue.current.push(game.steamAppID);
    processPriceQueue();
  }, [processPriceQueue]);
  useEffect(() => {
    fetch(API).then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => {
        const loadedGames = [...new Map(data.map(d => [d.gameID, toGame(d)])).values()];
        setGames(loadedGames);
        if (loadedGames.length) ensurePrice(loadedGames[0]);
      })
      .catch(() => setError('Data game gagal dimuat. Muat ulang halaman.'));
  }, [ensurePrice]);
  const go = name => refs[name].current.scrollIntoView({ behavior: 'smooth' });
  const pick = ids => games.filter(g => ids.includes(g.id));
  const shown = games.filter(g => FILTERS[genre](g) && g.title.toLowerCase().includes(query.toLowerCase()));
  const items = pick(bag);
  const featuredGames = games.slice(0, 16);
  const deepestDiscounts = [...games].sort((a, b) => b.discount - a.discount).slice(0, 8);
  const grid = list => <div className="grid">{list.map(g => <GameCard key={g.id} g={g} />)}</div>;
  return <Store.Provider value={{ library, setLibrary, bag, setBag, ensurePrice }}>
    <div className="announcement"><span><i className="bi bi-stars" /> Harga game favoritmu, sekarang dalam Rupiah.</span><span className="announcement-note">Promo game pilihan, tiap hari</span></div>
    <header className="topbar"><div className="brand-group">
      <strong className="brand"><span className="brand-mark"><img src="/gameboy-face.png" alt="" /></span> Game<span className="brand-accent">boy</span></strong>
    </div><nav className="top-nav" aria-label="Navigasi utama">{Object.keys(refs).map((n, i) => <button className={i === 0 ? 'nav-current' : ''} key={n} onClick={() => go(n)}>
      {n === 'Home' ? 'Store' : n === 'Categories' ? 'Jelajahi' : n === 'My Library' ? 'Favorit' : 'Keranjang'}
    </button>)}</nav><label className="search-box header-search"><i className="bi bi-search" /><input aria-label="Cari game" placeholder="Cari game..." value={query} onChange={e => setQuery(e.target.value)} /></label><div className="header-actions">
      <button className="header-action" onClick={() => go('My Library')}><i className="bi bi-heart" /><span>Favorit</span><b>{library.length}</b></button>
      <button className="header-action bag-link" onClick={() => go('My Bag')}><i className="bi bi-bag" /><span>Bag</span><b>{bag.length}</b></button>
    </div></header>
    <main>
      <section className="hero-section" ref={refs.Home}>{error && <p className="error-message">{error}</p>}
        {featuredGames.length > 0 && <Swiper className="hero-slider" modules={[Autoplay, Navigation, Pagination]}
          autoplay={{ delay: 5000, disableOnInteraction: false, pauseOnMouseEnter: true }} loop={featuredGames.length > 1} speed={600}
          navigation pagination={{ clickable: true, dynamicBullets: true, dynamicMainBullets: 5 }} grabCursor slidesPerView={1}
          onSlideChange={swiper => ensurePrice(featuredGames[swiper.realIndex])}>
          {featuredGames.map((g, index) => <SwiperSlide key={g.id}><FeatureBanner g={g} loading={index === 0 ? 'eager' : 'lazy'} /></SwiperSlide>)}</Swiper>}
        {priceError && <p className="price-error">{priceError}</p>}
      </section>
      <section className="sales-section"><div className="section-heading"><div><span className="eyebrow">DEALS HARI INI</span><h2>Diskon terbesar</h2></div><button className="section-link" onClick={() => go('Categories')}>Semua deal <i className="bi bi-arrow-right" /></button></div>
        {deepestDiscounts.length ? grid(deepestDiscounts) : <p className="empty-message">Deal game akan muncul di sini.</p>}
      </section>
      <section className="catalog-section" ref={refs.Categories}><div className="section-heading"><div><span className="eyebrow">KATALOG</span><h2>Jelajahi game</h2></div>
        <label className="search-box catalog-search"><i className="bi bi-search" /><input aria-label="Cari game" placeholder="Cari judul game" value={query} onChange={e => setQuery(e.target.value)} /></label></div>
        <div className="filter-row">{Object.keys(FILTERS).map(x => <button key={x} aria-pressed={genre === x} onClick={() => setGenre(x)}>{x}</button>)}</div>
        {shown.length ? grid(shown) : <p className="empty-message">Tidak ada game yang cocok. Coba kata lain.</p>}
      </section>
      <section className="saved-section" ref={refs['My Library']}><div className="section-heading"><div><span className="eyebrow">KOLEKSI KAMU</span><h2>Favorit</h2></div></div>{library.length ? grid(pick(library)) : <p className="empty-message">Tekan ikon hati pada game untuk menyimpannya di sini.</p>}</section>
      <section className="bag-section" ref={refs['My Bag']}><div className="section-heading"><div><span className="eyebrow">SIAP DIMAINKAN?</span><h2>Keranjang</h2></div></div>
        {items.length ? <div className="scroll"><table><thead><tr><th>Game</th><th>Harga</th><th>Aksi</th></tr></thead><tbody>
          {items.map(g => <tr key={g.id}><td><div className="bag-game"><GameArtwork g={g} /><span>{g.title}</span></div></td><td>{rp(net(g))}<small className="table-price-source">{g.priceIsEstimate ? 'Estimasi' : 'Steam ID'}</small></td><td><div className="bag-actions">
            <a className="bag-buy-button" href={g.buy} target="_blank" rel="noreferrer"><i className="bi bi-steam" /> Beli di Steam</a>
            <button onClick={() => setBag(toggle(bag, g.id))}>Hapus</button>
          </div></td></tr>)}
        </tbody></table></div> : <p className="empty-message">Keranjangmu masih kosong. Tambahkan game dari katalog untuk mulai belanja.</p>}
        <p className="checkout-note">Pembayaran diselesaikan di Steam. Tombol “Beli di Steam” membuka halaman game terkait.</p>
        <p><b>{items.length} item, total {rp(items.reduce((t, g) => t + net(g), 0))}</b></p>
      </section>
      <footer><span className="brand"><span className="brand-mark"><img src="/gameboy-face.png" alt="" /></span> Game<span className="brand-accent">boy</span></span><span>Harga game terbaik, satu tempat.</span><span>Data harga: <a href="https://www.cheapshark.com" target="_blank" rel="noreferrer">CheapShark</a></span></footer>
    </main>
  </Store.Provider>;
}
createRoot(document.getElementById('root')).render(<App />);
