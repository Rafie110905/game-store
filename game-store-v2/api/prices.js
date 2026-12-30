export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawIDs = new URL(req.url, 'http://localhost').searchParams.get('appids') || '';
  const appIDs = [...new Set(rawIDs.split(',').filter(Boolean))];
  if (appIDs.length !== 1 || !/^\d{1,10}$/.test(appIDs[0])) {
    return res.status(400).json({ error: 'Provide one valid Steam app ID' });
  }

  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=3600');
  try {
    const appID = appIDs[0];
    const url = `https://store.steampowered.com/api/appdetails?appids=${appID}&cc=id&l=id`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Steam returned HTTP ${response.status}`);
    const result = await response.json();
    const data = result[appID];
    const overview = data && data.success && data.data && data.data.price_overview;
    if (!overview || overview.currency !== 'IDR') return res.status(200).json({ prices: {} });
    const initial = Number(String(overview.initial_formatted || '').replace(/\D/g, ''));
    const final = Number(String(overview.final_formatted || '').replace(/\D/g, ''));
    if (!Number.isSafeInteger(initial) || !Number.isSafeInteger(final)) return res.status(200).json({ prices: {} });
    const prices = { [appID]: { currency: overview.currency, initial, final } };
    return res.status(200).json({ prices });
  } catch (error) {
    console.error('Unable to fetch Steam regional prices:', error);
    return res.status(502).json({ error: 'Steam regional prices are temporarily unavailable' });
  }
}
