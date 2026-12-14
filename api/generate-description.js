const SUPABASE_URL = "https://gdhhjphajerrqpscuitl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_ok37McAieop-ePCNGlkIeA_5QFl8lab";

function clean(value, max=4000) {
  return String(value || "").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0,max);
}
function removePlatformBranding(value, title="") {
  const escapedTitle=title.replace(/[.*+?^${}()|[\]\\]/g,"\\function removePlatformBranding(value) {
  return String(value || "").split(/\r?\n/).map(line => line.split(/(?<=[.!?])\s+/).filter(sentence => !/\bFormaKect\b/i.test(sentence)).join(" ")).filter(Boolean).join("\n").replace(/\s+([,.;:!?])/g, "$1").replace(/[ \t]{2,}/g, " ").trim();
}");
  const titlePattern=escapedTitle?new RegExp(escapedTitle,"i"):null;
  return String(value || "").split(/\r?\n/).map(line => line.split(/(?<=[.!?])\s+/).filter(sentence => !/\bFormaKect\b/i.test(sentence) && !(titlePattern&&titlePattern.test(sentence))).join(" ")).filter(Boolean).join("\n").replace(/\s+([,.;:!?])/g, "$1").replace(/[ \t]{2,}/g, " ").trim();
}
function uniqueWords(text) {
  const stop = new Set(["avec","pour","dans","des","les","une","sur","par","aux","est","sont","plus","vous","votre","vos","notre","cette","cela","tout","tous","faire","fait","être","avoir","qui","que","and","the"]);
  return [...new Set(clean(text,1000).split(/[\s,;|/]+/).map(x=>x.trim()).filter(x=>x.length>2&&!stop.has(x.toLowerCase())))].slice(0,18);
}
function localDescription({kind,title,description,keywords,price,oldPrice,stock,productKind,authorName,organizationName}) {
  const words=uniqueWords(keywords);
  const identity=organizationName || authorName || "";
  const identityLine=identity ? (kind==="course" ? " Formation proposée par "+identity+"." : " Produit proposé par "+identity+".") : "";
  const facts=words.length ? words.join(", ") : "";
  const previous=clean(description,4000);
  const priceText=price ? " Le prix communiqué est de "+clean(price,40)+" FCFA." : "";
  if(kind==="course") {
    const opening="Cette formation est conçue pour développer des compétences et progresser à votre rythme."+identityLine;
    const details=facts ? " Elle aborde notamment : "+facts+"." : " Le contenu et les modalités sont à consulter dans les informations de cette formation.";
    const closing=" Consultez le programme, les dates, les conditions d’inscription et les informations pratiques avant de vous inscrire.";
    if(previous) return opening+"\n\n"+previous+(facts?"\n\nPoints à mettre en valeur : "+facts+".":"") + priceText+"\n\n"+closing;
    return opening+details+priceText+closing;
  }
  const opening="Ce produit est présenté par le professionnel indiqué sur cette fiche."+identityLine;
  const typeText=productKind ? " Type : "+clean(productKind,80)+"." : "";
  const stockText=stock!=="" && stock!==null && stock!==undefined ? " Quantité en stock indiquée : "+clean(stock,30)+"." : "";
  const oldPriceText=oldPrice!=="" && oldPrice!==null && oldPrice!==undefined ? " Ancien prix indiqué : "+clean(oldPrice,40)+" FCFA." : "";
  const details=facts ? " Caractéristiques communiquées : "+facts+"." : " Présentez uniquement les caractéristiques connues du produit et invitez le client à demander les précisions manquantes.";
  const closing=" Consultez les détails de cette fiche et contactez le vendeur pour toute précision avant de commander.";
  const productFacts=typeText+oldPriceText+stockText;
  if(previous) return opening+"\n\n"+previous+(facts?"\n\nCaractéristiques à valoriser : "+facts+".":"")+productFacts+priceText+"\n\n"+closing;
  return opening+details+productFacts+priceText+closing;
}
function makePrompt({kind,title,description,keywords,price,oldPrice,stock,productKind,authorName,organizationName}) {
  const product=kind==="offering";
  return [
    "Tu es l’assistant de rédaction de FormaKect, plateforme béninoise de formations, produits et services.",
    "Écris en français naturel, clair, professionnel et utile. N'invente aucun fait.",
    "Identité du professionnel qui publie : "+(authorName||"non renseignée"),
    "Nom du centre ou de l’établissement : "+(organizationName||"non renseigné"),
    "Règle impérative : ne répète jamais le titre exact de la formation ou du produit dans la description : le titre est déjà affiché séparément. Commence directement par les caractéristiques, le contenu ou les bénéfices concrets. Présente uniquement l’offre du professionnel qui la publie. Si un nom de formateur, vendeur ou centre est fourni, attribue clairement la formation ou le produit à ce professionnel. Ne présente jamais FormaKect comme propriétaire, vendeur, organisateur, créateur, partenaire ou intermédiaire de l’offre. Ne mentionne pas FormaKect dans la description finale, même comme plateforme, relais, hébergeur ou lieu de publication. Si aucun nom professionnel n’est fourni, n’invente aucun nom et ne cite aucune plateforme.",
    product
      ? "MISSION PRODUIT : base toute la description sur le produit réellement visible sur la photo et sur les informations saisies. Examine la photo avant de rédiger : reconnais le type de produit seulement si cela est visible, décris les éléments observables (apparence, couleur, forme, motifs, accessoires visibles et texte lisible), puis combine-les avec le titre, la catégorie, les mots-clés et les autres détails fournis. N'invente jamais marque, modèle, matière, dimensions, compatibilité, état, origine, performance ou accessoires non visibles/non renseignés. Si la photo est absente ou ambiguë, ne prétends pas l'avoir analysée et reste fidèle aux seules informations saisies."
      : "MISSION FORMATION : base la description sur le titre, le programme, les mots-clés et les informations réellement fournies. N'invente aucun contenu pédagogique.",
    "Type : "+(product?"produit ou service":"formation professionnelle"),
    "Catégorie/type de produit : "+(productKind||"non renseigné"),
    "Titre : "+title,
    keywords?"Informations et caractéristiques fournies : "+keywords:"",
    price?"Prix actuel communiqué : "+price+" FCFA. Ne le modifie pas.":"",
    oldPrice?"Ancien prix communiqué : "+oldPrice+" FCFA. Ne le modifie pas.":"",
    stock?"Stock communiqué : "+stock+". Ne promets aucune disponibilité supplémentaire.":"",
    description?"Texte existant à améliorer : "+description:"Aucun texte existant : crée une description à partir des informations disponibles et de la photo si elle est jointe.",
    "Retourne uniquement la description finale. N'invente ni garantie, ni livraison, ni lieu, ni résultat, ni caractéristique absente. Si une information manque, ne la suppose pas. Environ 80 à 140 mots."
  ].filter(Boolean).join("\n\n");
}
async function generateWithGemini(data) {
  const key=process.env.GEMINI_API_KEY;
  if(!key) return null;
  const model=process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const parts=[];
  if(data.image) {
    const match=data.image.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/i);
    if(match) parts.push({inlineData:{mimeType:"image/"+match[1].toLowerCase(),data:match[2]}});
  }
  parts.push({text:makePrompt(data)});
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
      oldPrice:clean(body.oldPrice,40),
      stock:clean(body.stock,30),
      productKind:clean(body.productKind,80),
      authorName,
      organizationName,
      image:typeof body.image==="string" && /^data:image\/(jpeg|png|webp);base64,/i.test(body.image) && body.image.length<=3600000 ? body.image : ""
    };
    if(!data.kind||!data.title) return res.status(400).json({error:"Type et titre obligatoires."});
    if(data.kind==="course"&&role!=="Formateur") return res.status(403).json({error:"La rédaction des formations est réservée aux formateurs."});
    if(body.image&&!data.image) return res.status(400).json({error:"Image non prise en charge ou trop volumineuse."});

    let description="",provider="integrated";
    try {
      description=removePlatformBranding(await generateWithGemini(data) || "",data.title);
      if(description) provider="gemini";
    } catch(error) {
      console.warn("Gemini fallback:",error?.message||error);
    }
    if(!description) description=removePlatformBranding(localDescription(data),data.title);
    res.setHeader("Cache-Control","no-store");
    return res.status(200).json({
      description,
      provider,
      message:provider==="gemini"?"Description préparée avec Gemini"+(data.image?" après analyse de la photo.":"."):"Description préparée par l’assistant intégré FormaKect à partir des informations saisies."+(data.image?" L’analyse visuelle nécessite Gemini, qui est actuellement indisponible.":"")
    });
  } catch(error) {
    console.error("FormaKect writing assistant:",error);
    return res.status(500).json({error:"Une erreur est survenue pendant la rédaction. Réessayez."});
  }
}
