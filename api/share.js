export default async function handler(req, res) {
  const kind = req.query.kind === "formation" ? "formation" : "produit";
  const slug = String(req.query.slug || "").slice(0, 120);
  if (!slug) return res.status(400).send("Lien invalide");
  const base = "https://gdhhjphajerrqpscuitl.supabase.co";
  const key = "sb_publishable_ok37McAieop-ePCNGlkIeA_5QFl8lab";
  const table = kind === "formation" ? "courses" : "offerings";
  const fields = kind === "formation" ? "title,description,poster_url,price,slug" : "title,description,image_url,price,slug";
  const response = await fetch(base + "/rest/v1/" + table + "?slug=eq." + encodeURIComponent(slug) + "&status=eq.Publi%C3%A9&select=" + fields, {
    headers: { apikey: key, Authorization: "Bearer " + key }
  });
  if (!response.ok) return res.status(502).send("Fiche temporairement indisponible");
  const rows = await response.json();
  if (!rows.length) return res.status(404).send("Fiche introuvable");
  const item = rows[0];
  const title = String(item.title || "FormaLink").replace(/[<>&"]/g, "");
  const description = String(item.description || "Découvrez cette publication sur FormaLink.").replace(/[<>&"]/g, "").slice(0, 250);
  const image = kind === "formation" ? item.poster_url : item.image_url;
  const destination = "/?" + (kind === "formation" ? "formation" : "produit") + "=" + encodeURIComponent(slug);
  const canonical = "https://formalink-three.vercel.app/" + kind + "/" + encodeURIComponent(slug);
  const html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + ' | FormaLink</title><meta name="description" content="' + description + '"><link rel="canonical" href="' + canonical + '"><meta property="og:type" content="product"><meta property="og:site_name" content="FormaLink"><meta property="og:title" content="' + title + '"><meta property="og:description" content="' + description + '"><meta property="og:url" content="' + canonical + '">' + (image ? '<meta property="og:image" content="' + image + '">' : '') + '<meta name="twitter:card" content="summary_large_image"><meta http-equiv="refresh" content="0;url=' + destination + '"></head><body><h1>' + title + '</h1><p>' + description + '</p><p><a href="' + destination + '">Ouvrir sur FormaLink</a></p><script>location.replace(' + JSON.stringify(destination) + ')</script></body></html>';
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(html);
}