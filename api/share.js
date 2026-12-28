export default async function handler(req, res) {
  const host=String(req.headers.host||"").toLowerCase();
  const isMarket=host.includes("benishop");
  const siteBase=isMarket?"https://benishop-nobimeaime-5086.vercel.app":"https://formakect.vercel.app";
  const kind = ["formation","formateur","boutique"].includes(req.query.kind) ? req.query.kind : "produit";
  const slug = String(req.query.slug || "").slice(0, 120);
  if (!slug) return res.status(400).send("Lien invalide");
  if(isMarket&&(kind==="formation"||kind==="formateur"))return res.redirect(302,"https://formakect.vercel.app/"+kind+"/"+encodeURIComponent(slug));
  if(!isMarket&&(kind==="produit"||kind==="boutique"))return res.redirect(302,"https://benishop-nobimeaime-5086.vercel.app/"+kind+"/"+encodeURIComponent(slug));
  const base = "https://gdhhjphajerrqpscuitl.supabase.co";
  const key = "sb_publishable_ok37McAieop-ePCNGlkIeA_5QFl8lab";
  let table, filter, fields, titleField, descriptionField, imageField, destinationKey;
  if(kind==="formateur"||kind==="boutique"){
    table="teacher_public_profiles";filter="public_slug";fields="display_name,profession,city,bio,avatar_url,public_slug";titleField="display_name";descriptionField="bio";imageField="avatar_url";destinationKey=kind;
  }else if(kind==="formation"){
    table="courses";filter="slug";fields="title,description,poster_url,price,slug";titleField="title";descriptionField="description";imageField="poster_url";destinationKey="formation";
  }else{
    table="offerings";filter="slug";fields="title,description,image_url,price,slug";titleField="title";descriptionField="description";imageField="image_url";destinationKey="produit";
  }
  const response=await fetch(base+"/rest/v1/"+table+"?"+filter+"=eq."+encodeURIComponent(slug)+(["formateur","boutique"].includes(kind)?"":"&status=eq.Publi%C3%A9")+"&select="+fields,{headers:{apikey:key,Authorization:"Bearer "+key}});
  if(!response.ok)return res.status(502).send("Fiche temporairement indisponible");
  const rows=await response.json();if(!rows.length)return res.status(404).send("Fiche introuvable");
  const item=rows[0],clean=s=>String(s||"").replace(/[<>&"]/g,"");
  const title=clean(item[titleField]||"FormaKect"),description=clean(item[descriptionField]||"Découvrez FormaKect.").slice(0,250),image=item[imageField];
  const destination="/?"+destinationKey+"="+encodeURIComponent(slug),canonical=siteBase+"/"+destinationKey+"/"+encodeURIComponent(slug);
  // Les navigateurs doivent rejoindre directement l'application.
  // Seuls les robots d'aperçu social reçoivent le HTML contenant les métadonnées OG.
  const userAgent=String(req.headers["user-agent"]||"");
  const isPreviewBot=/facebookexternalhit|facebot|whatsapp|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|pinterest|googlebot|bingbot|embedly|quora link preview/i.test(userAgent);
  res.setHeader("Vary","User-Agent");
  if(!isPreviewBot){
    res.setHeader("Cache-Control","no-store");
    return res.redirect(302,destination);
  }
  const brand=isMarket?"BeniShop":"FormaKect";
  const html='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' | '+brand+'</title><meta name="description" content="'+description+'"><link rel="canonical" href="'+canonical+'"><meta property="og:type" content="profile"><meta property="og:site_name" content="'+brand+'"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+description+'"><meta property="og:url" content="'+canonical+'">'+(image?'<meta property="og:image" content="'+image+'">':'')+'<meta name="twitter:card" content="summary_large_image"></head><body></body></html>';
  res.setHeader("Cache-Control","public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).setHeader("Content-Type","text/html; charset=utf-8").send(html);
}