const SUPABASE_URL = "https://gdhhjphajerrqpscuitl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_ok37McAieop-ePCNGlkIeA_5QFl8lab";

function friendlyOpenAIError(message,status=0){
  const value=String(message||"").toLowerCase();
  if(status===429||/usage.{0,30}billing|billing.{0,30}limit|insufficient_quota|exceeded your current quota|organization.{0,50}usage|rate_limit_exceeded/.test(value)){
    return "La limite d’utilisation ou de facturation de l’organisation OpenAI est atteinte. FormaKect AI est temporairement indisponible. Le responsable doit vérifier le budget, la facturation et les limites d’utilisation dans les paramètres de la plateforme OpenAI.";
  }
  if(/invalid api key|incorrect api key|authentication_error/.test(value)){
    return "La clé d’accès à l’assistant IA n’est pas acceptée. Le responsable doit vérifier la clé API OpenAI configurée sur Vercel.";
  }
  return "L’assistant IA est momentanément indisponible. Réessayez plus tard.";
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Méthode non autorisée." });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const agentId = process.env.OPENAI_AGENT_ID || "agent_6b1dbb3415ec819191f1165e1730e706";
  if (!apiKey) {
    return res.status(503).json({
      error: "L’assistant IA est prêt, mais la clé API OpenAI doit encore être ajoutée dans les variables d’environnement Vercel (OPENAI_API_KEY)."
    });
  }

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Connexion requise." });

  try {
    const authResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + token }
    });
    if (!authResponse.ok) return res.status(401).json({ error: "Session expirée. Reconnectez-vous." });
    const user = await authResponse.json();

    const profileResponse = await fetch(
      SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(user.id) + "&select=role",
      { headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + token } }
    );
    if (!profileResponse.ok) return res.status(403).json({ error: "Profil non autorisé." });
    const profiles = await profileResponse.json();
    const role = profiles?.[0]?.role;
    if (!["Formateur", "Vendeur"].includes(role)) {
      return res.status(403).json({ error: "Cette assistance est réservée aux comptes professionnels." });
    }

    const body = req.body || {};
    const kind = ["course", "offering"].includes(body.kind) ? body.kind : null;
    const title = String(body.title || "").trim().slice(0, 160);
    const description = String(body.description || "").trim().slice(0, 4000);
    const price = String(body.price || "").trim().slice(0, 40);
    const keywords = String(body.keywords || "").trim().slice(0, 1000);
    const image = typeof body.image === "string" && /^data:image\/(jpeg|png|webp);base64,/i.test(body.image) && body.image.length <= 3600000 ? body.image : "";
    if (body.image && !image) return res.status(400).json({ error: "Image non prise en charge ou trop volumineuse. Choisissez une image JPG, PNG ou WEBP plus légère." });
    const action = description ? "améliorer" : "rédiger";
    if (!kind || !title) return res.status(400).json({ error: "Type et titre obligatoires." });
    if (kind === "course" && role !== "Formateur") {
      return res.status(403).json({ error: "La rédaction des formations est réservée aux formateurs." });
    }

    const subject = kind === "course" ? "une formation professionnelle" : "une publication de l’Espace Market (produit ou prestation)";
    const prompt = [
      "Tu es l’assistant éditorial de FormaKect, une plateforme béninoise de formations et de vente.",
      "Rédige en français naturel, clair, professionnel et convaincant, adapté au public du Bénin.",
      "Tâche : " + action + " la description de " + subject + ".",
      "Titre : " + title,
      price ? "Prix indiqué : " + price + " FCFA. Ne modifie pas ce prix." : "",
      description ? "Texte actuel à améliorer :\n" + description : "Aucune description n’a encore été saisie. Crée une première proposition à partir du titre uniquement.",
      keywords ? "Mots-clés et informations fournis : " + keywords : "",
      "Règles : n’invente pas de caractéristiques, de durée, de diplôme, de garantie, de résultats, de lieu, de modalités ou d’avantages qui ne sont pas fournis. Si une information manque, reste général et prudent. Évite les promesses irréalistes et les emojis excessifs.",
      "Retourne uniquement la description finale, sans titre de réponse, sans commentaire, sans guillemets ni liste d’explications. Longueur visée : 80 à 160 mots."
    ].filter(Boolean).join("\n\n");

    const aiResponse = await fetch("https://api.openai.com/v1/agents/sessions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiKey,
        "OpenAI-Beta": "agents=v1",
        "Content-Type": "application/json",
        Accept: "text/event-stream"
      },
      body: JSON.stringify({
        agent_id: agentId,
        environment: { type: "none" },
        input: [{ role: "user", content: image ? [{ type: "input_text", text: prompt }, { type: "input_image", image_url: image }] : [{ type: "input_text", text: prompt }] }],
        stream: true
      })
    });

    if (!aiResponse.ok) {
      const detail = await aiResponse.text();
      console.error("OpenAI Agents API error:", aiResponse.status, detail.slice(0, 1200));
      return res.status(aiResponse.status===429?429:502).json({ error: friendlyOpenAIError(detail,aiResponse.status) });
    }

    const reader = aiResponse.body?.getReader();
    if (!reader) return res.status(502).json({ error: "Flux de réponse IA indisponible." });

    const decoder = new TextDecoder();
    let buffer = "";
    let output = "";
    let completed = false;
    let failure = "";

    while (!completed) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let separator;
      while ((separator = buffer.match(/\r?\n\r?\n/)) !== null) {
        const frame = buffer.slice(0, separator.index);
        buffer = buffer.slice(separator.index + separator[0].length);
        const dataLine = frame.split("\n").find(line => line.startsWith("data:"));
        if (!dataLine) continue;
        const raw = dataLine.slice(5).trim();
        if (!raw || raw === "[DONE]") continue;
        let event;
        try { event = JSON.parse(raw); } catch { continue; }
        if (event.type === "agent.session.turn.output_text.delta") output += event.delta || "";
        if (event.type === "agent.session.turn.output_text.done") output = event.text || output;
        if (event.type === "agent.session.turn.failed") {
          failure = event.turn?.error?.message || "La génération a échoué.";
          completed = true;
          break;
        }
        if (event.type === "agent.session.turn.cancelled") {
          failure = "La génération a été annulée.";
          completed = true;
          break;
        }
        if (event.type === "error" || event.type === "agent.session.failed" || event.type === "agent.session.environment.failed") {
          failure = event.error?.message || "L’agent IA est indisponible.";
          completed = true;
          break;
        }
        if (event.type === "agent.session.turn.completed" && event.turn?.subagent_id == null) {
          completed = true;
          break;
        }
      }
    }
    try { await reader.cancel(); } catch {}
    const result = output.trim();
    if (failure) return res.status(429).json({ error: friendlyOpenAIError(failure,429) });
    if (!result) return res.status(502).json({ error: "L’assistant n’a retourné aucun texte. Réessayez." });

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ description: result });
  } catch (error) {
    console.error("Description assistant error:", error);
    return res.status(500).json({ error: "Une erreur est survenue pendant la rédaction assistée." });
  }
}
