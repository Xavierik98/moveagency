// Avis Google Business de Move Agency, servis au site via /api/reviews.
// Source : Google Places API (New), fiche définie par GOOGLE_PLACE_ID.
// Clés à créer dans Vercel (Settings > Environment Variables) :
//   GOOGLE_PLACES_API_KEY  clé API Google Cloud (Places API (New) activée)
//   GOOGLE_PLACE_ID        identifiant de la fiche Google Business
// La réponse est mise en cache 6 h sur le réseau Vercel : les nouveaux avis
// apparaissent donc sur le site au plus tard quelques heures après Google.

const FIELDS = 'displayName,rating,userRatingCount,googleMapsUri,reviews';

module.exports = async (req, res) => {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  const placeId = process.env.GOOGLE_PLACE_ID;

  if (!key || !placeId) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ error: 'not_configured' });
  }

  try {
    const r = await fetch(
      'https://places.googleapis.com/v1/places/' + encodeURIComponent(placeId) + '?languageCode=fr',
      { headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS } }
    );
    if (!r.ok) {
      res.setHeader('Cache-Control', 'public, s-maxage=300');
      return res.status(502).json({ error: 'google_error', status: r.status });
    }
    const p = await r.json();

    const reviews = (p.reviews || [])
      .filter((v) => v.text && v.text.text)
      .map((v) => ({
        author: (v.authorAttribution && v.authorAttribution.displayName) || 'Client Google',
        photo: (v.authorAttribution && v.authorAttribution.photoUri) || '',
        authorUrl: (v.authorAttribution && v.authorAttribution.uri) || '',
        rating: v.rating,
        text: v.text.text,
        when: v.relativePublishTimeDescription || '',
      }));

    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    return res.status(200).json({
      name: p.displayName && p.displayName.text,
      rating: p.rating || null,
      count: p.userRatingCount || 0,
      url: p.googleMapsUri || '',
      writeUrl: 'https://search.google.com/local/writereview?placeid=' + encodeURIComponent(placeId),
      reviews,
    });
  } catch (e) {
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    return res.status(502).json({ error: 'fetch_failed' });
  }
};
