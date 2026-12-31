export default async function handler(req, res) {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) {
    return res.status(400).json({ error: 'Missing ?url= parameter' });
  }

  let target;
  try {
    target = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  if (target.protocol !== 'https:' && target.protocol !== 'http:') {
    return res.status(400).json({ error: 'Only http/https URLs are supported' });
  }

  // Safety allowlist: SIDEARM live stats XML feeds (or any direct .xml sports box score URL)
  const host = target.hostname.toLowerCase();
  const isSidearm =
    host === 'sidearmstats.com' ||
    host.endsWith('.sidearmstats.com') ||
    host.includes('sidearm');
  const isXmlPath = target.pathname.toLowerCase().endsWith('.xml');

  if (!isSidearm && !isXmlPath) {
    return res.status(400).json({
      error: 'URL must be a sidearmstats.com feed or a direct .xml box score URL',
    });
  }

  // Auto-convert /sidearmstats/<sport>/summary -> sidearmstats.com/<school>/<sport>/1.xml
  // when a user pastes a Sidearm summary page instead of the raw XML URL
  let fetchUrl = target.toString();
  if (/\/sidearmstats\/[^/]+\/summary\/?$/i.test(target.pathname)) {
    const parts = target.pathname.split('/').filter(Boolean); // ['sidearmstats', 'wbball', 'summary']
    const sport = parts[1] || 'wbball';
    const school = host.replace(/^www\./, '').replace(/sports\.com$|\.edu$|\.com$/i, '');
    if (school) {
      fetchUrl = `https://sidearmstats.com/${school}/${sport}/1.xml`;
    }
  }

  try {
    const upstream = await fetch(fetchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Gettysburg-WBB-Command-Hub/1.0)',
        Accept: 'application/xml, text/xml, text/plain, */*',
      },
      cache: 'no-store',
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: `Upstream returned ${upstream.status} ${upstream.statusText}`,
        fetchUrl,
      });
    }

    const xml = await upstream.text();
    if (!xml.includes('<bbgame')) {
      return res.status(422).json({
        error: 'Response did not contain a <bbgame> XML root element',
        fetchUrl,
      });
    }

    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(200).json({
      ok: true,
      fetchUrl,
      fetchedAt: new Date().toISOString(),
      xml,
    });
  } catch (err) {
    return res.status(502).json({
      error: err?.message || 'Failed to fetch live XML feed',
      fetchUrl,
    });
  }
}
