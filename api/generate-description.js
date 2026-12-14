const SUPABASE_URL = "https://gdhhjphajerrqpscuitl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_ok37McAieop-ePCNGlkIeA_5QFl8lab";

function clean(value, max=4000) {
  return String(value || "").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0,max);
}
function uniqueWords(text) {
  const stop = new Set(["avec","pour","dans","des","les","une","sur","par","aux","est","sont","plus","vous","votre","vos","notre","cette","cela","tout","tous","faire","fait","être","avoir","qui","que","and","the"]);
  return [...new Set(clean(text,1000).split(/[\s,;|/]+/).map(x=>x.trim()).filter(x=>x.length>2&&!stop.has(x.toLowerCase())))].slice(0,18);
}
function localDescription({kind,title,description,keywords,price,authorName,organizationName}) {
  const words=uniqueWords(keywords);
  const identity=organizationName || authorName || "";
  const identityLine=identity ? (kind==="course" ? " Formation proposée par "+identity+"." : " Offre proposée par "+identity+".") : "";
  const facts=words.length ? words.join(", ") : "";
  const previous=clean(description,4000);
  const priceText=price ? " Le prix communiqué est de "+clean(price,40)+" FCFA." : "";
  if(kind==="course") {
    const opening="Découvrez « "+title+" », une formation pensée pour développer des compétences et progresser à votre rythme."+identityLine;
    const details=facts ? " Elle aborde notamment : "+facts+"." : " Le contenu et les modalités sont à consulter dans les informations de cette formation.";
    const closing=" Consultez le programme, les dates, les conditions d’inscription et les informations pratiques avant de vous inscrire.";
    if(previous) return opening+"\n\n"+previous+(facts?"\n\nPoints à mettre en valeur : "+facts+".":"") + priceText+"\n\n"+closing;
    return opening+details+priceText+closing;
  }
  const opening="Découvrez « "+title+" »." + identityLine;
  const details=facts ? " Informations communiquées : "+facts+"." : " Retrouvez les caractéristiques, les conditions de disponibilité et les modalités auprès du vendeur.";
  const closing=" Consultez les détails de cette fiche et contactez le vendeur pour toute précision avant de commander.";
  if(previous) return opening+"\n\n"+previous+(facts?"\n\nInformations à valoriser : "+facts+".":"")+priceText+"\n\n"+closing;
  return opening+details+priceText+closing;
}
function makePrompt({kind,title,description,keywords,price,authorName,organizationName}) {
  return [
    "Tu es l’assistant de rédaction de FormaKect, plateforme béninoise de formations, produits et services.",
    "Écris en français naturel, clair, professionnel et utile. N'invente aucun fait.",
    "Identité du professionnel qui publie : "+(authorName||"non renseignée"),
    "Nom du centre ou de l’établissement : "+(organizationName||"non renseigné"),
    "Règle impérative : présente la formation ou l’offre comme publiée par le formateur, le vendeur ou son centre en utilisant le nom fourni. Ne dis jamais que la formation ou le produit est proposé, organisé ou vendu par FormaKect. FormaKect est uniquement la plateforme de publication. Si aucun nom n’est fourni, ne fabrique aucun nom.",
    "Type : "+(kind==="course"?"formation professionnelle":"produit ou prestation"),
    "Titre : "+title,
    keywords?"Mots-clés et informations fournis : "+keywords:"",
    price?"Prix communiqué : "+price+" FCFA. Ne le modifie pas.":"",
    description?"Texte existant à améliorer : "+description:"Aucun texte existant : crée une description à partir des seules informations données.",
    "Retourne uniquement la description finale. N'invente ni durée, ni diplôme, ni garantie, ni stock, ni livraison, ni lieu, ni résultat. Si des informations manquent, reste général. Environ 80 à 140 mots."
  ].filter(Boolean).join("\n\n");
}
async function generateWithGemini(data) {
  const key=process.env.GEMINI_API_KEY;
  if(!key) return null;
  const model=process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const parts=[{text:makePrompt(data)}];
  if(data.image) {
    const match=data.image.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/i);
    if(match) parts.push({inlineData:{mimeType:"image/"+match[1].toLowerCase(),data:match[2]}});
  }
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent",{
    method:"POST",
    headers:{"Content-Type":"application/json","x-goog-api-key":key},
    body:JSON.stringify({contents:[{role:"user",parts}],generationConfig:{temperature:0.65,maxOutputTokens:500}})
  });
  if(!response.ok) {
    const error=await response.json().catch(()=>({}));
    const detail=error?.error?.message || "Gemini indisponible";
    console.warn("Gemini generation unavailable:",response.status,detail.slice(0,300));
    return null;
  }
  const result=await response.json();
  const text=result?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("\n").trim();
  return text || null;
}

export default async function handler(req,res) {
  if(req.method!=="POST") { res.setHeader("Allow","POST"); return res.status(405).json({error:"Méthode non autorisée."}); }
  const token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
  if(!token) return res.status(401).json({error:"Connexion requise."});
  try {
    const auth=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token}});
    if(!auth.ok) return res.status(401).json({error:"Session expirée. Reconnectez-vous."});
    const user=await auth.json();
    const profile=await fetch(SUPABASE_URL+"/rest/v1/profiles?id=eq."+encodeURIComponent(user.id)+"&select=role,full_name",{headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token}});
    if(!profile.ok) return res.status(403).json({error:"Profil non autorisé."});
    const profiles=await profile.json();
    const ownProfile=profiles?.[0]||{};
    const role=ownProfile.role;
    let publicProfile={};
    try {
      const publicResponse=await fetch(SUPABASE_URL+"/rest/v1/teacher_public_profiles?teacher_id=eq."+encodeURIComponent(user.id)+"&select=display_name,organization_name",{headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token}});
      if(publicResponse.ok) publicProfile=(await publicResponse.json())?.[0]||{};
    } catch(error) {
      console.warn("Public professional identity unavailable:",error?.message||error);
    }
    const authorName=clean(publicProfile.display_name||ownProfile.full_name||user.user_metadata?.full_name,160);
    const organizationName=clean(publicProfile.organization_name,180);
    if(!["Formateur","Vendeur"].includes(role)) return res.status(403).json({error:"Cette assistance est réservée aux comptes professionnels."});

    const body=req.body||{};
    const data={
      kind:["course","offering"].includes(body.kind)?body.kind:null,
      title:clean(body.title,160),
      description:clean(body.description,4000),
      keywords:clean(body.keywords,1000),
      price:clean(body.price,40),
      authorName,
      organizationName,
      image:typeof body.image==="string" && /^data:image\/(jpeg|png|webp);base64,/i.test(body.image) && body.image.length<=3600000 ? body.image : ""
    };
    if(!data.kind||!data.title) return res.status(400).json({error:"Type et titre obligatoires."});
    if(data.kind==="course"&&role!=="Formateur") return res.status(403).json({error:"La rédaction des formations est réservée aux formateurs."});
    if(body.image&&!data.image) return res.status(400).json({error:"Image non prise en charge ou trop volumineuse."});

    let description="",provider="integrated";
    try {
      description=await generateWithGemini(data) || "";
      if(description) provider="gemini";
    } catch(error) {
      console.warn("Gemini fallback:",error?.message||error);
    }
    if(!description) description=localDescription(data);
    res.setHeader("Cache-Control","no-store");
    return res.status(200).json({
      description,
      provider,
      message:provider==="gemini"?"Description proposée avec Gemini.":"Description préparée par l’assistant intégré FormaKect."
    });
  } catch(error) {
    console.error("FormaKect writing assistant:",error);
    return res.status(500).json({error:"Une erreur est survenue pendant la rédaction. Réessayez."});
  }
}
