import crypto from "node:crypto";

const BASE = process.env.AIRTABLE_BASE_ID;
const TOKEN = process.env.AIRTABLE_TOKEN;
const TABLES = { users:"Utilisateurs", courses:"Formations", enrollments:"Inscriptions", payments:"Paiements" };
const json = (res, status, data) => { res.statusCode=status; res.setHeader("Content-Type","application/json"); res.setHeader("Cache-Control","no-store"); res.end(JSON.stringify(data)); };
const b64 = b => Buffer.from(b).toString("base64url");
const sign = payload => { const body=b64(JSON.stringify(payload)); return body+"."+crypto.createHmac("sha256",process.env.AUTH_SECRET).update(body).digest("base64url"); };
const verify = token => { try { const [body,sig]=token.split("."); const expected=crypto.createHmac("sha256",process.env.AUTH_SECRET).update(body).digest(); const actual=Buffer.from(sig,"base64url"); if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected)) return null; const p=JSON.parse(Buffer.from(body,"base64url")); return p.exp>Date.now()?p:null; } catch{return null;} };
const hash = (pass,salt) => crypto.scryptSync(pass,salt,64).toString("hex");
async function airtable(table, method="GET", body, query="") {
 if(!BASE||!TOKEN) throw new Error("Airtable non configuré côté serveur.");
 const url="https://api.airtable.com/v0/"+BASE+"/"+encodeURIComponent(table)+query;
 const r=await fetch(url,{method,headers:{"Authorization":"Bearer "+TOKEN,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json(); if(!r.ok) throw new Error(data.error?.message||"Erreur Airtable"); return data;
}
const records = async table => { let all=[],offset; do {const q=offset?"?pageSize=100&offset="+encodeURIComponent(offset):"?pageSize=100";const d=await airtable(table,"GET",null,q);all.push(...d.records);offset=d.offset;}while(offset);return all;};
const fields = r => r.fields||{};
const safeUser = f => ({id:f["Identifiant utilisateur"],name:f["Prénom et nom"],role:f["Rôle"],email:f.Email,phone:f.Téléphone,verification:f["Vérification formateur"]||"À vérifier"});
function bearer(req){const h=req.headers.authorization||"";return h.startsWith("Bearer ")?verify(h.slice(7)):null;}
export default async function handler(req,res){
 try{
  if(req.method==="GET"&&req.url.startsWith("/api/health")) return json(res,200,{ok:true,service:"FormaLink API",storage:"Airtable"});
  if(req.method==="GET"&&req.url.startsWith("/api/courses")){const rs=await records(TABLES.courses);return json(res,200,{courses:rs.map(r=>{const f=fields(r);return{id:f["Identifiant formation"],title:f.Titre,teacherId:f["Identifiant formateur"],category:f.Catégorie,description:f.Description,price:f["Prix FCFA"],fee:f["Frais d'inscription FCFA"],mode:f.Mode,status:f.Statut,operator:f["Opérateur Mobile Money"],payPhone:f["Numéro de paiement"],payName:f["Nom du bénéficiaire"]};}).filter(c=>c.status==="Publié")});}
  if(req.method==="POST"&&req.url.startsWith("/api/register")){
   const {name,email,password,phone,role}=req.body||{}; if(!name||!email||!password||password.length<10||!phone||!["Apprenant","Formateur"].includes(role))return json(res,400,{error:"Informations invalides. Mot de passe de 10 caractères minimum."});
   const rs=await records(TABLES.users);if(rs.some(r=>(fields(r).Email||"").toLowerCase()===email.toLowerCase()))return json(res,409,{error:"Adresse e-mail déjà utilisée."});
   const id="FLU-"+crypto.randomUUID(),salt=crypto.randomBytes(16).toString("hex"),pw=hash(password,salt);
   const f={"Identifiant utilisateur":id,"Prénom et nom":name,"Rôle":role,Email:email.toLowerCase(),Téléphone:phone,"Statut du compte":"Actif","Date de création":new Date().toISOString().slice(0,10),"Hash du mot de passe (interne)":salt+":"+pw};
   await airtable(TABLES.users,"POST",{records:[{fields:f}]});
   const user={id,name,role,email:email.toLowerCase(),phone};return json(res,201,{user,token:sign({sub:id,role,exp:Date.now()+7*86400000})});
  }
  if(req.method==="POST"&&req.url.startsWith("/api/login")){
   const {email,password}=req.body||{};const rs=await records(TABLES.users);const r=rs.find(x=>(fields(x).Email||"").toLowerCase()===(email||"").toLowerCase());if(!r)return json(res,401,{error:"Identifiants incorrects."});
   const f=fields(r),stored=f["Hash du mot de passe (interne)"]||"",[salt,pw]=stored.split(":");if(!salt||hash(password||"",salt)!==pw)return json(res,401,{error:"Identifiants incorrects."});
   const user=safeUser(f);return json(res,200,{user,token:sign({sub:user.id,role:user.role,exp:Date.now()+7*86400000})});
  }
  const auth=bearer(req);if(!auth)return json(res,401,{error:"Connexion requise."});
  if(req.method==="POST"&&req.url.startsWith("/api/courses")){
   if(auth.role!=="Formateur")return json(res,403,{error:"Réservé aux formateurs."});
   const {title,category,description,price,fee,operator,payPhone,payName}=req.body||{};if(!title||!category||!description||Number(fee)>Number(price)||!payPhone||!payName)return json(res,400,{error:"Champs de formation invalides."});
   const users=await records(TABLES.users),u=users.find(x=>fields(x)["Identifiant utilisateur"]===auth.sub);if(!u)return json(res,401,{error:"Compte introuvable."});
   const id="FLC-"+crypto.randomUUID();const f={"Identifiant formation":id,Titre:title,"Identifiant formateur":auth.sub,Catégorie:category,Description:description,"Prix FCFA":Number(price),"Frais d'inscription FCFA":Number(fee),Mode:"En ligne",Statut:"Publié","Opérateur Mobile Money":operator,"Numéro de paiement":payPhone,"Nom du bénéficiaire":payName};
   await airtable(TABLES.courses,"POST",{records:[{fields:f}]});return json(res,201,{id});
  }
  if(req.method==="POST"&&req.url.startsWith("/api/enrollments")){
   if(auth.role!=="Apprenant")return json(res,403,{error:"Réservé aux apprenants."});
   const {courseId,reference,amount,operator}=req.body||{};if(!courseId||!reference)return json(res,400,{error:"Référence de paiement requise."});
   const cs=await records(TABLES.courses),c=cs.find(x=>fields(x)["Identifiant formation"]===courseId);if(!c||fields(c).Statut!=="Publié")return json(res,404,{error:"Formation introuvable."});
   const id="FLE-"+crypto.randomUUID(),f={"Identifiant inscription":id,"Identifiant apprenant":auth.sub,"Identifiant formation":courseId,"Montant dû FCFA":Number(amount??fields(c)["Frais d'inscription FCFA"]),"Statut inscription":"À vérifier","Date de demande":new Date().toISOString().slice(0,10),"Notes administratives":"Référence déclarée: "+reference+" | Opérateur: "+(operator||"non précisé")};
   await airtable(TABLES.enrollments,"POST",{records:[{fields:f}]});return json(res,201,{id,status:"À vérifier"});
  }
  if(req.method==="GET"&&req.url.startsWith("/api/my")){
   const [cs,es,ps]=await Promise.all([records(TABLES.courses),records(TABLES.enrollments),records(TABLES.payments)]);
   const mine=auth.role==="Formateur"?cs.filter(x=>fields(x)["Identifiant formateur"]===auth.sub).map(x=>fields(x)["Identifiant formation"]):[];
   const enrollments=es.filter(x=>auth.role==="Apprenant"?fields(x)["Identifiant apprenant"]===auth.sub:mine.includes(fields(x)["Identifiant formation"])).map(x=>fields(x));
   const revenue=auth.role==="Formateur"?enrollments.filter(e=>e["Statut inscription"]==="Validée").reduce((n,e)=>n+Number(e["Montant dû FCFA"]||0),0):0;
   return json(res,200,{enrollments,revenue});
  }
  return json(res,404,{error:"Route inconnue."});
 }catch(e){console.error(e);return json(res,500,{error:e.message||"Erreur serveur."});}
}
