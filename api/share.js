export default async function handler(req, res) {
  const kind = ["formation","formateur"].includes(req.query.kind) ? req.query.kind : "produit";
  const slug = String(req.query.slug || "").slice(0, 120);
  if (!slug) return res.status(400).send("Lien invalide");
  const base = "https://gdhhjphajerrqpscuitl.supabase.co";
  const key = "sb_publishable_ok37McAieop-ePCNGlkIeA_5QFl8lab";
  let table, filter, fields, titleField, descriptionField, imageField, destinationKey;
  if(kind==="formateur"){
    table="teacher_public_profiles";filter="public_slug";fields="display_name,profession,city,bio,avatar_url,public_slug";titleField="display_name";descriptionField="bio";imageField="avatar_url";destinationKey="formateur";
  }else if(kind==="formation"){
    table="courses";filter="slug";fields="title,description,poster_url,price,slug";titleField="title";descriptionField="description";imageField="poster_url";destinationKey="formation";
  }else{
    table="offerings";filter="slug";fields="title,description,image_url,price,slug";titleField="title";descriptionField="description";imageField="image_url";destinationKey="produit";
  }
  const response=await fetch(base+"/rest/v1/"+table+"?"+filter+"=eq."+encodeURIComponent(slug)+(kind==="formateur"?"":"&status=eq.Publi%C3%A9")+"&select="+fields,{headers:{apikey:key,Authorization:"Bearer "+key}});
  if(!response.ok)return res.status(502).send("Fiche temporairement indisponible");
  const rows=await response.json();if(!rows.length)return res.status(404).send("Fiche introuvable");
  const item=rows[0],clean=s=>String(s||"").replace(/[<>&"]/g,"");
  const title=clean(item[titleField]||"FormaLink"),description=clean(item[descriptionField]||"Découvrez FormaLink.").slice(0,250),image=item[imageField];
  const destination="/?"+destinationKey+"="+encodeURIComponent(slug),canonical="https://formalink-three.vercel.app/"+destinationKey+"/"+encodeURIComponent(slug);
  const html='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' | FormaLink</title><meta name="description" content="'+description+'"><link rel="canonical" href="'+canonical+'"><meta property="og:type" content="profile"><meta property="og:site_name" content="FormaLink"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+description+'"><meta property="og:url" content="'+canonical+'">'+(image?'<meta property="og:image" content="'+image+'">':'')+'<meta name="twitter:card" content="summary_large_image"><meta http-equiv="refresh" content="0;url='+destination+'"></head><body><h1>'+title+'</h1><p>'+description+'</p><p><a href="'+destination+'">Ouvrir sur FormaLink</a></p><script>location.replace('+JSON.stringify(destination)+')</script></body></html>';
  res.setHeader("Cache-Control","public, s-maxage=60, stale-while-revalidate=300");
  return res.status(200).setHeader("Content-Type","text/html; charset=utf-8").send(html);
}