const APP_SITE = location.hostname.toLowerCase().includes('benishop') ? 'market' : 'formation';
const IS_MARKET_SITE = APP_SITE === 'market';
const SITE_BRAND = IS_MARKET_SITE ? 'BeniShop' : 'FormaKect';
const BENISHOP_URL = 'https://benishop-nobimeaime-5086.vercel.app';
const FORMAKECT_URL = 'https://formakect.vercel.app';
document.documentElement.dataset.site = APP_SITE;
document.title = IS_MARKET_SITE ? 'BeniShop — Boutiques et produits' : 'FormaKect — Formations en présentiel';
if(IS_MARKET_SITE){
 document.querySelector('meta[property="og:site_name"]')?.setAttribute('content','BeniShop');
 document.querySelector('meta[property="og:title"]')?.setAttribute('content','BeniShop — Boutiques et produits');
 document.querySelector('meta[name="description"]')?.setAttribute('content','Découvrez les produits des boutiques indépendantes et commandez directement auprès des vendeurs.');
}
const sb = window.supabase.createClient("https://gdhhjphajerrqpscuitl.supabase.co", "sb_publishable_ok37McAieop-ePCNGlkIeA_5QFl8lab");
let current = null;
let profile = null;
let pageTransitionId = 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => Number(n||0).toLocaleString('fr-FR')+' FCFA';
function cleanPublicationDescription(value,...names){const blocked=names.map(x=>String(x||'').trim()).filter(x=>x.length>2);return String(value||'').split(/\r?\n/).map(line=>line.split(/(?<=[.!?])\s+/).filter(sentence=>!/\bFormaKect\b/i.test(sentence)&&!blocked.some(name=>sentence.toLocaleLowerCase().includes(name.toLocaleLowerCase()))).join(' ')).filter(Boolean).join('\n').replace(/\s+([,.;:!?])/g,'$1').replace(/[ \t]{2,}/g,' ').trim();}
async function fetchAllRows(query,pageSize=500){
 const rows=[];
 for(let offset=0;;offset+=pageSize){
  const {data,error}=await query.range(offset,offset+pageSize-1);
  if(error)throw error;
  const batch=data||[];rows.push(...batch);
  if(batch.length<pageSize)break;
 }
 return rows;
}
function applySiteBranding(){
 document.querySelectorAll('.brand,.fkWordmark').forEach(el=>{el.textContent=SITE_BRAND;});
 document.querySelectorAll('.footer p').forEach(el=>{el.textContent=IS_MARKET_SITE?'Découvrez les boutiques et commandez auprès des vendeurs.':'Apprendre, transmettre, évoluer.';});
 if(!IS_MARKET_SITE)document.querySelector('.fkMarketCard')?.remove();
 if(IS_MARKET_SITE)document.querySelector('.header')?.remove();
}
applySiteBranding();
function syncNav(){
 const login=document.getElementById('loginNav'),register=document.getElementById('registerNav'),account=document.getElementById('logoutNav');
 if(login)login.classList.toggle('hidden',!!current);
 if(register)register.classList.toggle('hidden',!!current);
 if(account){account.classList.toggle('hidden',!current);account.textContent=(profile?.full_name?profile.full_name.split(' ')[0]:'Mon compte')+' ▾';account.setAttribute('aria-expanded','false');}
 toggleAccountMenu(false);
}
function toggleAccountMenu(force){
 const panel=document.getElementById('accountMenuPanel'),button=document.getElementById('logoutNav');
 if(!panel)return;
 const open=typeof force==='boolean'?force:panel.classList.contains('hidden');
 panel.classList.toggle('hidden',!open);
 if(button)button.setAttribute('aria-expanded',String(open));
}
function pageLoading(label){
 return '<div class="pageLoading" role="status" aria-live="polite"><span class="pageSpinner"></span><strong>'+esc(label||'Chargement de votre espace…')+'</strong><small>Veuillez patienter quelques instants.</small></div>';
}
function showPageError(root,message,retryLabel='Réessayer'){
 if(!root)return;
 root.innerHTML='<div class="pageErrorNotice"><strong>Cette page ne peut pas être affichée pour le moment.</strong><p>'+esc(message||'Une erreur temporaire est survenue.')+'</p><button class="btn green small" onclick="location.reload()">'+esc(retryLabel)+'</button></div>';
}
function notice(msg,ok=false,copyUrl=null){const root=document.getElementById('modalRoot');const action=copyUrl?'<button class="btn green" onclick="copyNoticeUrl(\''+String(copyUrl).replace(/'/g,"\'")+'\')">Copier le lien</button>':'<button class="btn green" onclick="closeModal()">Fermer</button>';root.innerHTML='<div class="modal" onclick="if(event.target===this)closeModal()"><div class="modalBox"><button class="close" onclick="closeModal()">×</button><div class="notice '+(ok?'success':'')+'">'+esc(msg)+'</div><p>'+action+'</p></div></div>';}
async function copyNoticeUrl(url){try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(url);else{const f=document.createElement('textarea');f.value=url;f.style.position='fixed';f.style.opacity='0';document.body.appendChild(f);f.select();const ok=document.execCommand('copy');f.remove();if(!ok)throw new Error('copy');}closeModal();notice('Lien copié. Vous pouvez le partager.',true);}catch(e){closeModal();notice('Copie impossible. Voici le lien : '+url,true);}}
function closeModal(){document.getElementById('modalRoot').innerHTML='';}
async function loadProfile(){
 // Une visite publique ou une page de connexion ne possède pas encore de session.
 // Ne pas appeler getUser() dans ce cas : Supabase renvoie AuthSessionMissingError.
 const {data:{session},error:sessionError}=await sb.auth.getSession();
 if(sessionError)throw sessionError;
 if(!session?.user){
  current=null;profile=null;syncNav();
  return null;
 }
 const user=session.user;
 current=user;profile=null;
 if(current){
  const {data,error}=await sb.from('profiles').select('*').eq('id',current.id).maybeSingle();
  if(error)throw error;
  if(!data){const repaired=await sb.rpc('repair_my_profile');if(repaired.error)throw new Error('Votre compte existe mais son profil est incomplet : '+repaired.error.message);if(!repaired.data)throw new Error('Profil introuvable. Réessayez la création du compte.');profile=Array.isArray(repaired.data)?repaired.data[0]:repaired.data;}
  else profile=data;
  if(profile.role==='Apprenant'&&!IS_MARKET_SITE){
   const claim=await sb.from('enrollments').update({learner_id:current.id}).is('learner_id',null).ilike('guest_email',current.email);
   if(claim.error)console.warn('Rattachement des inscriptions :',claim.error.message);
  }
 }
 syncNav();
}
async function showPage(page,role){
 const transition=++pageTransitionId;
 if(IS_MARKET_SITE && page==='home') page='market';
 if(!IS_MARKET_SITE && (page==='market'||page==='marketAdmin')){location.href=BENISHOP_URL+(page==='marketAdmin'?'/?account=1':'');return;}
 if(IS_MARKET_SITE && page==='marketAdmin') page='dashboard';
 ['homePage','appPage','authPage','marketPage','marketAdminPage'].forEach(x=>document.getElementById(x)?.classList.add('hidden'));
 window.activeSpace=page;
 if(page==='home'){document.getElementById('homePage').classList.remove('hidden');showPublicHome();return;}
 if(page==='login'||page==='register'||page==='recover'){document.getElementById('authPage').classList.remove('hidden');renderAuth(page,role);window.scrollTo({top:0,behavior:'instant'});return;}
 if(page==='market'){document.getElementById('marketPage').classList.remove('hidden');await renderMarket();return;}
 if(page==='marketAdmin'){
  if(!current||!['Formateur','Vendeur'].includes(profile?.role)){await showPage('login');return;}
  document.getElementById('marketAdminPage').classList.remove('hidden');
  const root=document.getElementById('marketAdminContent');
  if(root)root.innerHTML=pageLoading('Ouverture de votre espace BeniShop…');
  try{await renderMarketAdmin();}catch(error){if(transition===pageTransitionId)showPageError(root,error.message);}
  return;
 }
 if(page==='dashboard'){
  if(!current){await showPage('login');return;}
  if(IS_MARKET_SITE && profile?.role==='Apprenant'){document.getElementById('authPage').classList.remove('hidden');document.getElementById('authContent').innerHTML='<h2>Compte non disponible sur BeniShop</h2><p>Votre compte apprenant reste accessible depuis FormaKect.</p><a class="btn green" href="'+FORMAKECT_URL+'">Ouvrir FormaKect</a>';return;}
  if(!IS_MARKET_SITE && profile?.role==='Vendeur'){location.href=BENISHOP_URL+'/?account=1';return;}
  document.getElementById('appPage').classList.remove('hidden');
  const root=document.getElementById('dashboardContent');
  if(root)root.innerHTML=pageLoading(profile?.role==='Apprenant'?'Ouverture de votre espace apprenant…':'Chargement de votre espace professionnel…');
  try{await renderDashboard();}catch(error){console.error(SITE_BRAND+': chargement du tableau de bord',error);if(transition===pageTransitionId)showPageError(root,error.message);}
  return;
 }
}
// Expose navigation globally and bind the primary actions explicitly.
window.showPage = showPage;
function openAuthScreen(mode, role){
 const auth=document.getElementById('authPage');
 const home=document.getElementById('homePage');
 const app=document.getElementById('appPage');
 if(home)home.classList.add('hidden');
 if(app)app.classList.add('hidden');
 if(auth)auth.classList.remove('hidden');
 const root=document.getElementById('authContent');
 if(!root){console.error('FormaKect: authContent introuvable');return;}
 try{renderAuth(mode,role);}catch(err){
  console.error('FormaKect: affichage du formulaire impossible',err);
  root.innerHTML='<div class="notice dangerNote">Le formulaire ne peut pas être affiché. Rechargez la page.</div>';
 }
 window.scrollTo({top:0,behavior:'instant'});
}
function bindAuthNavigation(){
 const login=document.getElementById('loginNav');
 const register=document.getElementById('registerNav');
 if(login)login.addEventListener('click',event=>{event.preventDefault();openAuthScreen('login');});
 if(register)register.addEventListener('click',event=>{event.preventDefault();openAuthScreen('register');});
 document.querySelectorAll('[data-open-auth]').forEach(el=>el.addEventListener('click',event=>{
  event.preventDefault();openAuthScreen(el.dataset.openAuth,el.dataset.role||undefined);
 }));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindAuthNavigation,{once:true});
else bindAuthNavigation();
async function renderMarket(){
 const el=document.getElementById('publicMarket');if(!el)return;
 el.innerHTML='<div class="marketLoading">Ouverture de la boutique…</div>';
 let result;
 try{result=await sb.from('offerings').select('id,title,kind,description,price,old_price,slug,image_url,image_urls,stock,teacher_id').eq('kind','Article').eq('status','Publié').order('created_at',{ascending:false}).limit(60);}
 catch(error){el.innerHTML='<div class="marketLoading">Impossible de charger la boutique. '+esc(error.message)+'</div>';return;}
 if(result.error){el.innerHTML='<div class="marketLoading">Impossible de charger la boutique. '+esc(result.error.message)+'</div>';return;}
 window.marketCatalog=Array.isArray(result.data)?result.data:[];
 el.innerHTML='<div class="shopifyStorefront"><header class="storefrontHeader"><div class="storefrontSearch"><span>⌕</span><input id="marketSearch" type="search" placeholder="Rechercher un produit…" oninput="filterMarketCatalog()"></div><div class="storefrontHeaderActions"><span class="storefrontSecure">Boutiques indépendantes · Commande directe</span><button class="storefrontAccount" onclick="showPage(\'login\')">Connexion</button><button class="storefrontAccount" onclick="showPage(\'register\')">Créer un compte</button><button class="storefrontAccount" onclick="showPage(\'dashboard\')">Mon espace</button></div></header><nav class="storefrontCategories"><button class="active" data-market-filter="all" onclick="setMarketFilter(\'all\')">Tout découvrir</button><button data-market-filter="Article" onclick="setMarketFilter(\'Article\')">Produits</button></nav><section class="storefrontHero"><div class="storefrontHeroCopy"><span>LA SÉLECTION '+(IS_MARKET_SITE?'BENISHOP':'FORMAKECT')+'</span><h1>De belles découvertes.<br><em>Des vendeurs passionnés.</em></h1><p>Découvrez des produits proposés par des professionnels et commandez directement auprès de leurs boutiques.</p><a href="#marketCollections" class="storefrontHeroButton">Explorer la boutique <b>→</b></a></div><div class="storefrontHeroArt"><div class="storefrontHeroDisc">'+(IS_MARKET_SITE?'B':'F')+'</div><div class="storefrontHeroTag">LOCAL · CRÉATIF · AUTHENTIQUE</div></div></section><section class="storefrontBenefits"><div><b>✦</b><span><strong>Des offres sélectionnées</strong><small>Produits de vendeurs</small></span></div><div><b>◇</b><span><strong>Commande directe</strong><small>Sur la fiche de chaque article</small></span></div><div><b>↗</b><span><strong>Des boutiques à découvrir</strong><small>Des professionnels indépendants</small></span></div></section><section class="storefrontCollection" id="marketCollections"><div class="storefrontSectionHeading"><div><span>À DÉCOUVRIR</span><h2>Les produits du moment</h2><p>Une sélection des dernières publications.</p></div><small id="marketProductCount"></small></div><div id="marketProductGrid" class="storefrontGrid"></div></section><footer class="storefrontFooter"><b>'+SITE_BRAND+'</b><span>Découvrez les boutiques. Contactez les vendeurs. Commandez en toute simplicité.</span></footer></div>';
 filterMarketCatalog();
}
function setMarketFilter(kind){
 window.marketFilter=kind;
 document.querySelectorAll('[data-market-filter]').forEach(b=>b.classList.toggle('active',b.dataset.marketFilter===kind));
 filterMarketCatalog();
}
function filterMarketCatalog(){
 const root=document.getElementById('marketProductGrid');if(!root)return;
 const q=(document.getElementById('marketSearch')?.value||'').trim().toLocaleLowerCase();
 const kind=window.marketFilter||'all';
 const matches=(window.marketCatalog||[]).filter(x=>(kind==='all'||x.kind===kind)&&(!q||(x.title+' '+(x.description||'')).toLocaleLowerCase().includes(q)));
 const products=matches.filter(x=>x.kind==='Article');
 const card=x=>{
  const images=Array.isArray(x.image_urls)&&x.image_urls.length?x.image_urls:(x.image_url?[x.image_url]:[]);
  const img=images[0]||'';
  return '<article class="storefrontProduct"><a class="storefrontProductImage" href="/produit/'+encodeURIComponent(x.slug)+'" onclick="return openPublicDetail(\'produit\',\''+encodeURIComponent(x.slug)+'\')">'+(img?'<img loading="lazy" src="'+esc(img)+'" alt="'+esc(x.title)+'">':'<span>'+SITE_BRAND.toUpperCase()+'</span>')+(images.length>1?'<i>+'+(images.length-1)+'</i>':'')+'</a><div class="storefrontProductBody"><span class="storefrontType">PRODUIT</span><a class="storefrontProductTitle" href="/produit/'+encodeURIComponent(x.slug)+'" onclick="return openPublicDetail(\'produit\',\''+encodeURIComponent(x.slug)+'\')">'+esc(x.title)+'</a><p>'+esc((x.description||'').slice(0,90))+'</p><div class="storefrontPrice"><strong>'+money(x.price)+'</strong>'+(x.old_price?'<del>'+money(x.old_price)+'</del>':'')+'</div><a class="storefrontProductCta" href="/produit/'+encodeURIComponent(x.slug)+'" onclick="return openPublicDetail(\'produit\',\''+encodeURIComponent(x.slug)+'\')">Découvrir <span>→</span></a></div></article>';
 };
 root.innerHTML=products.length?products.map(card).join(''):'<div class="storefrontEmpty">Aucun produit ne correspond à votre recherche pour le moment.</div>';

 const count=document.getElementById('marketProductCount');if(count)count.textContent=products.length+' produit(s)';
}
function showPublicHome(){
 if(IS_MARKET_SITE){showPage('market');return;}
 const chooser=document.getElementById('publicChooser'),formation=document.getElementById('publicFormationSpace');
 chooser?.classList.add('hidden');formation?.classList.remove('hidden');
 document.getElementById('publicDetailRoot')?.classList.add('hidden');
 document.getElementById('enrollmentSuccess')?.classList.add('hidden');
 renderCourses();
 window.scrollTo({top:0,behavior:'smooth'});
}
function switchPublicSpace(space){
 if(space==='market'){location.href=BENISHOP_URL;return;}
 if(IS_MARKET_SITE){location.href=FORMAKECT_URL;return;}
 const chooser=document.getElementById('publicChooser'),formation=document.getElementById('publicFormationSpace');
 if(!chooser||!formation)return;
 chooser.classList.add('hidden');formation.classList.remove('hidden');renderCourses();
 window.scrollTo({top:0,behavior:'smooth'});
}
window.showPublicHome=showPublicHome;
async function renderCourses(){
 const el=document.getElementById('publicCourses');el.innerHTML='<div class="empty">Chargement des formations…</div>';
 let result;
 try{result=await sb.from('courses').select('id,title,category,description,price,fee,teacher_id,slug,poster_url,start_date,end_date,enrollment_deadline').eq('status','Publié').order('created_at',{ascending:false}).limit(60);}
 catch(error){el.innerHTML='<div class="empty">Impossible de charger les formations : '+esc(error.message)+'</div>';return;}
 if(result.error){el.innerHTML='<div class="empty">Impossible de charger les formations : '+esc(result.error.message)+'</div>';return;}
 const data=Array.isArray(result.data)?result.data:[];
 el.innerHTML=data.length?data.map(c=>'<article class="card">'+(c.poster_url?'<a class="cardImageLink" href="/formation/'+encodeURIComponent(c.slug)+'" aria-label="Ouvrir la fiche formation '+esc(c.title)+'"><img src="'+esc(c.poster_url)+'" alt="Affiche de '+esc(c.title)+'" style="width:100%;height:180px;object-fit:cover;border-radius:10px;display:block"></a>':'')+'<span class="tag">Formation</span><h3>'+esc(c.title)+'</h3><div class="courseListingPrice"><div><strong>'+money(c.price)+'</strong><span>Frais de formation</span></div><div><strong>'+money(c.fee)+'</strong><span>Frais d’inscription</span></div></div><p class="muted">'+esc(c.description||'')+'</p><p class="smalltext">Du '+esc(c.start_date||'à préciser')+' au '+esc(c.end_date||'à préciser')+'</p><a class="btn green" href="/formation/'+encodeURIComponent(c.slug)+'">Voir la formation</a></article>').join(''):'<div class="empty" style="grid-column:1/-1">Aucune formation publiée pour le moment.</div>';
}
function renderAuth(mode,role){
 const root=document.getElementById('authContent');
 const accountOptions=IS_MARKET_SITE
  ? '<option value="Vendeur" '+(role==='Vendeur'?'selected':'')+'>Vendeur</option><option value="Formateur" '+(role==='Formateur'?'selected':'')+'>Formateur-vendeur</option>'
  : '<option value="Formateur" selected>Formateur-vendeur</option>';
 if(mode==='recover'){
  root.innerHTML='<div class="eyebrow" style="color:var(--g)">Sécurité du compte</div><h2>Créer un nouveau mot de passe</h2><form onsubmit="completePasswordRecovery(event)"><div class="field"><label>Nouveau mot de passe (6 caractères minimum)</label><input id="newPassword" type="password" minlength="6" required autocomplete="new-password"></div><div class="field"><label>Confirmer le mot de passe</label><input id="confirmPassword" type="password" minlength="6" required autocomplete="new-password"></div><p><button class="btn green">Enregistrer le nouveau mot de passe</button></p></form>';
  return;
 }
 if(mode==='login'){
 root.innerHTML='<div class="eyebrow" style="color:var(--g)">'+SITE_BRAND+'</div><h2>Connexion</h2><form onsubmit="login(event)"><div class="formGrid"><div class="field full"><label>Adresse e-mail</label><input type="email" id="loginEmail" required></div><div class="field full"><label>Mot de passe</label><input type="password" id="loginPass" required minlength="6"></div></div><p><button class="btn green">Se connecter</button></p></form><p class="smalltext muted"><a href="#" onclick="resetPassword();return false">Mot de passe oublié ?</a></p><p class="smalltext muted">Pas encore de compte ? <a href="#" onclick="showPage(\'register\');return false">Créer un compte</a></p>';
 return;
 }
 root.innerHTML='<div class="eyebrow" style="color:var(--g)">Rejoindre '+SITE_BRAND+'</div><h2>Créer un espace professionnel</h2><p class="muted">'+(IS_MARKET_SITE?'Choisissez votre profil professionnel. Les produits et commandes seront gérés dans BeniShop.':'Créez votre espace formateur-vendeur. Les comptes apprenants sont créés depuis une inscription à une formation.')+'</p><form onsubmit="register(event)"><div class="formGrid"><div class="field"><label>Nom et prénom</label><input id="regName" required maxlength="100" autocomplete="name"></div><div class="field"><label>Type de compte</label><select id="regRole">'+accountOptions+'</select></div><div class="field"><label>Adresse e-mail</label><input id="regEmail" type="email" required autocomplete="email"></div><div class="field"><label>Téléphone</label><input id="regPhone" type="tel" required autocomplete="tel"></div><div class="field full"><label>Mot de passe (6 caractères minimum)</label><input id="regPass" type="password" minlength="6" required autocomplete="new-password"></div></div><p><button class="btn green" id="registerSubmit">Créer mon espace</button></p></form><p class="smalltext muted">Déjà inscrit ? <a href="#" onclick="showPage(\'login\');return false">Se connecter</a></p>';
}
async function register(e){
 e.preventDefault();const btn=document.getElementById('registerSubmit');if(btn)btn.disabled=true;
 try{const name=document.getElementById('regName').value.trim(),role=document.getElementById('regRole').value,email=document.getElementById('regEmail').value.trim().toLowerCase(),phone=document.getElementById('regPhone').value.trim(),password=document.getElementById('regPass').value;
 if(password.length<6)throw new Error('Le mot de passe doit contenir au moins 6 caractères.');
 const {data,error}=await sb.auth.signUp({email,password,options:{data:{full_name:name,role,phone},emailRedirectTo:location.origin+'/?auth_callback=1'}});
 if(error)throw error;if(!data.user)throw new Error('Supabase n’a retourné aucun compte utilisateur.');
 let session=data.session;
 if(!session){
  const retry=await sb.auth.signInWithPassword({email,password});
  if(retry.error||!retry.data.session){
   const msg=retry.error?.message?.toLowerCase().includes('email not confirmed')?'Ce compte a été créé avant la désactivation de la confirmation e-mail. La désactivation ne confirme pas rétroactivement les anciens comptes : confirmez-le une fois dans Supabase > Authentication > Users, ou créez un nouveau compte avec une autre adresse.':'Aucune session créée. Cette adresse possède peut-être déjà un compte : utilisez Connexion ou Mot de passe oublié.';
   throw new Error(msg);
  }
  session=retry.data.session;
 }
 await loadProfile();if(!profile)throw new Error('Votre compte est connecté, mais son profil FormaKect est introuvable.');
 notice('Votre espace professionnel est prêt.',true);await showPage('dashboard');
 }catch(err){const message=err.message||'Erreur inconnue';if(/already registered|user already exists|already been registered/i.test(message))notice('Cette adresse e-mail possède déjà un compte. Connectez-vous ou utilisez « Mot de passe oublié » au lieu de créer un nouveau compte.');else notice('Inscription impossible : '+message);}finally{if(btn)btn.disabled=false;}
}
async function login(e){
 e.preventDefault();const btn=e.submitter;if(btn)btn.disabled=true;
 try{
  const email=document.getElementById('loginEmail').value.trim().toLowerCase(),password=document.getElementById('loginPass').value;
  const {data,error}=await sb.auth.signInWithPassword({email,password});
  if(error){if(error.message?.toLowerCase().includes('email not confirmed'))throw new Error('Ce compte a été créé lorsque la confirmation e-mail était active. La désactivation ne confirme pas les anciens comptes. Il faut confirmer ce compte une seule fois dans Supabase > Authentication > Users, ou utiliser une nouvelle adresse pour créer un compte après désactivation.');if(error.message?.toLowerCase().includes('invalid login credentials'))throw new Error('Adresse e-mail ou mot de passe incorrect. Si ce compte a déjà été créé, ne recommencez pas l’inscription : utilisez « Mot de passe oublié » ou vérifiez vos identifiants.');throw error;}
  if(!data.session)throw new Error('Aucune session reçue. Réessayez.');
  current=data.user;await loadProfile();syncNav();await showPage('dashboard');
 }catch(err){notice('Connexion impossible : '+(err.message||'Vérifiez vos identifiants.'));}finally{if(btn)btn.disabled=false;}
}
async function resendConfirmation(){
 const email=document.getElementById('loginEmail')?.value.trim().toLowerCase();
 if(!email){notice('Saisissez d’abord votre adresse e-mail dans le champ ci-dessus.');return;}
 const {error}=await sb.auth.resend({type:'signup',email,options:{emailRedirectTo:location.origin+'/?auth_callback=1'}});
 if(error){notice('Impossible de renvoyer le message : '+error.message);return;}
 notice('Un nouveau lien de confirmation vient d’être envoyé. Ouvrez le message le plus récent dans votre boîte e-mail, puis cliquez sur Confirmer.',true);
}
async function handleEmailConfirmation(){
 const params=new URLSearchParams(location.search);
 const hashParams=new URLSearchParams((location.hash||'').replace(/^#/,''));
 const tokenHash=params.get('token_hash')||hashParams.get('token_hash');
 const type=params.get('type')||hashParams.get('type');
 const code=params.get('code')||hashParams.get('code');
 if(tokenHash&&type){
  const {data,error}=await sb.auth.verifyOtp({token_hash:tokenHash,type});
  if(error)throw error;
  current=data.user||data.session?.user||null;
  history.replaceState({},document.title,location.pathname);
  notice('Adresse e-mail confirmée avec succès. Vous pouvez maintenant vous connecter.',true);
  return true;
 }
 if(code){
  const {data,error}=await sb.auth.exchangeCodeForSession(code);
  if(error)throw error;
  current=data.user||data.session?.user||null;
  history.replaceState({},document.title,location.pathname);
  notice('Adresse e-mail confirmée avec succès. Vous pouvez maintenant vous connecter.',true);
  return true;
 }
 // Supabase peut renvoyer la session directement dans le fragment URL.
 if(hashParams.has('access_token')&&hashParams.has('type')){
  const {data,error}=await sb.auth.getSession();
  if(error)throw error;
  if(data.session?.user){
   current=data.session.user;
   history.replaceState({},document.title,location.pathname);
   notice('Votre adresse e-mail est confirmée. Vous pouvez maintenant accéder à votre compte.',true);
   return true;
  }
 }
 if(params.has('error')||params.has('error_description')||hashParams.has('error')||hashParams.has('error_description')){
  const msg=params.get('error_description')||params.get('error')||hashParams.get('error_description')||hashParams.get('error')||'Lien de confirmation invalide ou expiré.';
  history.replaceState({},document.title,location.pathname);
  notice('Confirmation impossible : '+msg+'. Vérifiez le lien ou demandez-en un nouveau.');
  return true;
 }
 return false;
}
async function resetPassword(){
 const email=document.getElementById('loginEmail')?.value.trim().toLowerCase()||prompt('Saisissez votre adresse e-mail de compte :');
 if(!email)return;
 const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/'});
 if(error){notice('Envoi impossible : '+error.message);return;}
 notice('Si cette adresse possède un compte, un lien de réinitialisation vient d’être envoyé. Vérifiez aussi les courriers indésirables.',true);
}
async function completePasswordRecovery(e){
 e.preventDefault();const password=document.getElementById('newPassword').value,confirmPassword=document.getElementById('confirmPassword').value;
 if(password.length<6){notice('Le mot de passe doit contenir au moins 6 caractères.');return;}
 if(password!==confirmPassword){notice('Les deux mots de passe ne correspondent pas.');return;}
 const {error}=await sb.auth.updateUser({password});if(error){notice('Modification impossible : '+error.message);return;}
 notice('Mot de passe modifié. Vous pouvez maintenant vous connecter.',true);await sb.auth.signOut();current=null;profile=null;syncNav();showPage('login');
}
async function logout(){toggleAccountMenu(false);await sb.auth.signOut();current=null;profile=null;syncNav();await showPage('home');}
async function renderMarketDashboard(root){
 if(!['Formateur','Vendeur'].includes(profile?.role)){root.innerHTML='<div class="notice">Cet espace est réservé aux comptes professionnels BeniShop.</div>';return;}
 const offerResult=await sb.from('offerings').select('*').eq('teacher_id',current.id).eq('kind','Article').order('created_at',{ascending:false}).limit(200);
 if(offerResult.error)throw offerResult.error;
 const offers=offerResult.data||[],ids=offers.map(x=>x.id);
 let orders=[];
 if(ids.length){const orderResult=await sb.from('orders').select('*').in('offering_id',ids).order('created_at',{ascending:false}).limit(500);if(orderResult.error)throw orderResult.error;orders=orderResult.data||[];}
 window.teacherData={courses:[],offers,enrs:[],orders};
 renderSellerWorkspace(root);
}
async function renderDashboard(){
 document.getElementById('welcomeTitle').textContent=profile.role==='Apprenant'?'Mon espace':'Bonjour '+profile.full_name;
 document.getElementById('welcomeSub').textContent=profile.role==='Apprenant'?'':(current.email||'');
 const root=document.getElementById('dashboardContent');
 if(IS_MARKET_SITE){await renderMarketDashboard(root);return;}
 if(profile.role==='Vendeur'){root.innerHTML='<div class="notice">Ce compte vendeur utilise BeniShop. <a href="'+BENISHOP_URL+'">Ouvrir BeniShop</a>.</div>';return;}
 if(profile.role!=='Apprenant'){await renderTeacher(root);return;}await renderLearner(root);
}
async function renderTeacher(root){
 let courses=[],offers=[],enrs=[],orders=[];
 try{
  const courseResult=await sb.from('courses').select('*').eq('teacher_id',current.id).order('created_at',{ascending:false}).limit(100);
  if(courseResult.error)throw courseResult.error;
  courses=Array.isArray(courseResult.data)?courseResult.data:[];
 }catch(error){root.innerHTML='<div class="notice dangerNote">Impossible de charger votre espace formation. '+esc(error.message)+'</div>';return;}
 const ids=courses.map(c=>c.id);
 if(ids.length){const r=await sb.from('enrollments').select('*,profiles(full_name,phone)').in('course_id',ids).order('created_at',{ascending:false}).limit(200);if(r.error){root.innerHTML='<div class="notice dangerNote">Erreur de chargement des inscriptions.</div>';return;}enrs=r.data||[];}
 root.innerHTML='<div class="proWorkspace"><header class="proWelcome"><div><span class="proEyebrow">ESPACE FORMATION</span><h1>Bonjour '+esc(profile.full_name||'')+'</h1><p>Gérez vos formations, vos apprenants et vos attestations.</p></div><div class="actions"><button class="btn light" onclick="showTeacherTab(\'portfolio\')">Voir ma vitrine ↗</button></div></header><nav class="proNav" aria-label="Navigation espace formateur"><button class="proNavItem active" data-tab="overview" onclick="showTeacherTab(\'overview\')"><span class="proNavIcon">⌂</span><span class="proNavText">Accueil</span></button><button class="proNavItem" data-tab="formations" onclick="showTeacherTab(\'formations\')"><span class="proNavIcon">▤</span><span class="proNavText">Formations</span></button><button class="proNavItem" data-tab="apprenants" onclick="showTeacherTab(\'apprenants\')"><span class="proNavIcon">♙</span><span class="proNavText">Apprenants</span></button><button class="proNavItem" data-tab="deliberations" onclick="showTeacherTab(\'deliberations\')"><span class="proNavIcon">▣</span><span class="proNavText">Attestations</span></button><button class="proNavItem" data-tab="portfolio" onclick="showTeacherTab(\'portfolio\')"><span class="proNavIcon">◎</span><span class="proNavText">Profil</span></button></nav><main class="proContent"><div id="teacherTabContent"></div></main></div>';
 window.teacherData={courses,offers:[],enrs,orders:[]};
 showTeacherTab('overview');
}
function renderSellerWorkspace(root){
 const d=window.teacherData||{offers:[],orders:[]};
 const products=d.offers.filter(x=>x.kind==='Article');
 root.innerHTML='<div class="shopifyAdmin"><aside class="shopifySidebar"><a class="shopifyAdminBrand" href="#" onclick="event.preventDefault();showPage(\'dashboard\')"><span class="shopifyBrandMark">'+(IS_MARKET_SITE?'B':'F')+'</span><span>'+SITE_BRAND+'<small>ESPACE VENDEUR</small></span></a><div class="shopifyStoreIdentity"><span class="shopifyStoreAvatar">'+esc((profile.full_name||'V').slice(0,1).toUpperCase())+'</span><span><b>'+esc(profile.full_name||'Ma boutique')+'</b><small>Ma boutique</small></span></div><nav class="shopifySideNav"><button class="active" data-tab="overview" onclick="showTeacherTab(\'overview\')"><span>⌂</span> Vue d’ensemble</button><button data-tab="articles" onclick="showTeacherTab(\'articles\')"><span>▣</span> Produits <i>'+d.offers.filter(x=>x.kind==='Article').length+'</i></button><button data-tab="commandes" onclick="showTeacherTab(\'commandes\')"><span>▤</span> Commandes <i>'+d.orders.length+'</i></button><button data-tab="portfolio" onclick="showTeacherTab(\'portfolio\')"><span>◎</span> Boutique et profil</button></nav><div class="shopifySidebarBottom"><button onclick="showPage(\'market\')">↗ Voir la boutique</button><button onclick="logout()">Déconnexion</button></div></aside><section class="shopifyAdminMain"><header class="shopifyAdminTop"><div><span class="shopifyAdminKicker">ESPACE COMMERCIAL</span><h1>Bonjour '+esc(profile.full_name||'')+'</h1></div><button class="btn green" onclick="showTeacherTab(\'articles\')">＋ Ajouter une publication</button></header><div class="shopifyAdminContent"><div id="teacherTabContent"></div></div></section></div>';
 showTeacherTab('overview');
}
async function renderMarketAdmin(){
 if(profile?.role!=='Formateur'){notice('Cet espace est réservé aux formateurs.');return;}
 window.activeSpace='marketAdmin';
 let offers=[],orders=[];
 try{
  const offerResult=await sb.from('offerings').select('*').eq('teacher_id',current.id).order('created_at',{ascending:false}).limit(100);
  if(offerResult.error)throw offerResult.error;
  offers=offerResult.data||[];
  const ownedIds=offers.map(x=>x.id);
  if(ownedIds.length){
   const orderResult=await sb.from('orders').select('*').in('offering_id',ownedIds).order('created_at',{ascending:false}).limit(200);
   if(orderResult.error)throw orderResult.error;
   orders=orderResult.data||[];
  }
 }catch(error){document.getElementById('marketAdminContent').innerHTML='<div class="notice dangerNote">Impossible de charger votre Espace Market : '+esc(error.message)+'</div>';return;}
 window.teacherData={...(window.teacherData||{}),offers,orders};
 document.getElementById('marketAdminContent').innerHTML='<div class="proWorkspace"><header class="proWelcome"><div><span class="proEyebrow">ESPACE COMMERCIAL</span><h1>Mon Espace Market</h1><p>Gérez vos produits et vos commandes sans mélanger cet espace avec vos formations.</p></div><div class="actions"><button class="btn light" onclick="showPage(\'market\')">Voir le Market public ↗</button><button class="btn light" onclick="showPage(\'dashboard\')">Retour à Espace Formation</button></div></header><nav class="proNav"><button class="proNavItem active" data-tab="articles" onclick="showTeacherTab(\'articles\')">Publications</button><button class="proNavItem" data-tab="commandes" onclick="showTeacherTab(\'commandes\')">Commandes</button></nav><main class="proContent"><div id="teacherTabContent"></div></main></div>';
 showTeacherTab('articles');
}
async function showTeacherTab(tab){
 document.querySelectorAll('.proNavItem').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));
 document.querySelectorAll('.shopifySideNav button').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));
 const root=document.getElementById('teacherTabContent');if(!root)return;
 const d=window.teacherData||{courses:[],offers:[],enrs:[]};
 if(tab==='overview'){
  if(profile.role==='Formateur'&&!IS_MARKET_SITE){
   const pending=d.enrs.filter(x=>x.status==='À vérifier').length;
   root.innerHTML='<div class="proSectionHead"><div><span class="proEyebrow">ESPACE FORMATION</span><h2>Votre activité pédagogique</h2><p class="muted">Suivez vos formations, les inscriptions et les attestations de vos apprenants.</p></div></div><div class="proMetricGrid"><article class="proMetric"><span>Formations publiées</span><strong>'+d.courses.length+'</strong><button onclick="showTeacherTab(\'formations\')">Gérer les formations →</button></article><article class="proMetric proMetricAccent"><span>Inscriptions à traiter</span><strong>'+pending+'</strong><button onclick="showTeacherTab(\'apprenants\')">Voir les apprenants →</button></article></div><div class="proQuickActions"><div><span class="proEyebrow">ACTIONS RAPIDES</span><h3>Votre espace pédagogique</h3></div><button class="btn green" onclick="showTeacherTab(\'formations\')">＋ Nouvelle formation</button><button class="btn light" onclick="showTeacherTab(\'deliberations\')">Attestations</button><button class="btn light" onclick="showPage(\'marketAdmin\')">Ouvrir Espace Market</button></div>';
  }else{
   root.innerHTML='<div class="proSectionHead"><div><span class="proEyebrow">ESPACE COMMERCIAL</span><h2>Votre boutique</h2><p class="muted">Gérez toutes vos publications Market et les commandes reçues.</p></div></div><div class="proMetricGrid"><article class="proMetric"><span>Produits publiés</span><strong>'+d.offers.filter(x=>x.kind==='Article').length+'</strong><button onclick="showTeacherTab(\'articles\')">Gérer les publications →</button></article><article class="proMetric"><span>Commandes reçues</span><strong>'+d.orders.length+'</strong><button onclick="showTeacherTab(\'commandes\')">Voir les commandes →</button></article></div><div class="proQuickActions"><div><span class="proEyebrow">ACTIONS RAPIDES</span><h3>Développez votre boutique</h3></div><button class="btn green" onclick="showTeacherTab(\'articles\')">＋ Nouvelle publication</button><button class="btn light" onclick="showTeacherTab(\'portfolio\')">Modifier mon profil</button></div>';
  }
  return;
 }

 if(tab==='portfolio'){
 const {data:p,error:profileError}=await sb.from('teacher_public_profiles').select('*').eq('teacher_id',current.id).maybeSingle();
 if(profileError){root.innerHTML='<div class="notice dangerNote">Impossible de charger votre profil public : '+esc(profileError.message)+'</div>';return;}
 const slug=p?.public_slug||makeSlug(profile.full_name)+'-'+current.id.slice(0,6);
 const publicKind=IS_MARKET_SITE?'boutique':'formateur';
 const publicUrl=publicLink(publicKind,slug);
 const listedCourses=IS_MARKET_SITE?[]:(d.courses||[]).filter(x=>x.status==='Publié');
 const listedProducts=IS_MARKET_SITE?(d.offers||[]).filter(x=>x.kind==='Article'&&x.status==='Publié'):[];
 const avatar=p?.avatar_url?'<img class="profilePreviewAvatar" src="'+esc(p.avatar_url)+'" alt="Photo de profil">':'<div class="profilePreviewAvatar profilePreviewInitial">'+esc((p?.display_name||profile.full_name||'F').slice(0,1).toUpperCase())+'</div>';
 const profileForm='<form id="teacherProfileEditor" class="profileEditorForm" onsubmit="saveTeacherPortfolio(event)" hidden><div class="formGrid"><div class="field full"><label>Nom affiché</label><input id="tpName" value="'+esc(p?.display_name||profile.full_name)+'" required></div><div class="field"><label>Votre métier / spécialité</label><input id="tpProfession" value="'+esc(p?.profession||'')+'" placeholder="Ex. Graphiste, formateur en informatique"></div><div class="field"><label>Ville</label><input id="tpCity" value="'+esc(p?.city||'')+'" placeholder="Ex. Cotonou"></div><div class="field full"><label>Présentation / biographie</label><textarea id="tpBio" placeholder="Présentez votre expérience, vos compétences et vos réalisations">'+esc(p?.bio||'')+'</textarea></div><div class="field full"><label>Nom du centre ou de l’établissement (facultatif)</label><input id="tpOrganization" value="'+esc(p?.organization_name||'')+'" placeholder="Ex. Centre de formation professionnelle ..."></div><div class="field"><label>Qualité du signataire</label><select id="tpSignerTitle"><option '+((p?.signer_title||'Formateur')==='Formateur'?'selected':'')+'>Formateur</option><option '+(p?.signer_title==='Directeur'?'selected':'')+'>Directeur</option><option '+(p?.signer_title==='Directrice'?'selected':'')+'>Directrice</option><option '+(p?.signer_title==='Président'?'selected':'')+'>Président</option><option '+(p?.signer_title==='Présidente'?'selected':'')+'>Présidente</option><option '+(p?.signer_title==='Responsable pédagogique'?'selected':'')+'>Responsable pédagogique</option><option '+(p?.signer_title==='Coordonnateur'?'selected':'')+'>Coordonnateur</option><option '+(p?.signer_title==='Fondatrice'?'selected':'')+'>Fondatrice</option></select></div><div class="field full"><label>Signature numérique (PNG/JPG)</label><input id="tpSignatureFile" type="file" accept="image/png,image/jpeg"><input type="hidden" id="tpSignatureUrl" value="'+esc(p?.signature_url||'')+'"><p><button type="button" class="btn light small" onclick="generateTeacherSignature()">Générer une signature manuscrite avec mon nom</button></p><img id="tpSignaturePreview" src="'+esc(p?.signature_url||'')+'" style="max-width:240px;max-height:90px;object-fit:contain;'+(p?.signature_url?'':'display:none;')+'"></div><div class="field full"><label>Photo de profil (facultatif)</label><input id="tpAvatar" type="file" accept="image/png,image/jpeg,image/webp"></div><div class="field full"><label>Adresse personnalisée</label><input value="'+esc(slug)+'" disabled><small class="muted">Elle sera utilisée dans votre lien public.</small></div></div><div class="profileEditorActions"><button type="submit" class="btn green">Enregistrer les modifications</button><button type="button" class="btn light" onclick="toggleTeacherProfileEditor(false)">Annuler</button></div></form>';
 const previewItems=IS_MARKET_SITE?listedProducts:listedCourses;
 const previewTitle=IS_MARKET_SITE?'Produits de la boutique':'Formations proposées';
 const previewEmpty=IS_MARKET_SITE?'Aucun produit publié pour le moment.':'Aucune formation publiée pour le moment.';
 const previewStats=IS_MARKET_SITE?'<span><b>'+listedProducts.length+'</b> produit(s)</span>':'<span><b>'+listedCourses.length+'</b> formation(s)</span>';
 const preview='<section class="teacherPublicPreview"><div class="teacherPreviewTop"><div class="teacherPreviewIdentity">'+avatar+'<div><span class="proEyebrow">'+(IS_MARKET_SITE?'BOUTIQUE PUBLIQUE':'PROFIL PUBLIC')+'</span><h2>'+esc(p?.display_name||profile.full_name||'Votre nom')+'</h2><p>'+esc([p?.profession,p?.organization_name].filter(Boolean).join(' · ')||'Votre activité professionnelle')+'</p><small>'+esc(p?.city||'Ville non renseignée')+'</small></div></div><button type="button" class="profileEditIcon" onclick="toggleTeacherProfileEditor(true)" aria-label="Modifier mon profil" title="Modifier mon profil">✎</button></div><p class="teacherPreviewBio">'+esc(p?.bio||'Ajoutez une présentation pour permettre aux visiteurs de découvrir votre activité.')+'</p><div class="teacherPreviewStats">'+previewStats+'</div><div class="teacherPreviewSections"><h3>'+previewTitle+'</h3>'+(previewItems.length?previewItems.slice(0,3).map(x=>'<div class="teacherPreviewItem">'+esc(x.title)+'</div>').join(''):'<p class="muted">'+previewEmpty+'</p>')+'</div><div class="teacherPreviewActions"><a class="btn green" href="'+esc(publicUrl)+'" target="_blank" rel="noopener">'+(IS_MARKET_SITE?'Voir ma boutique publique ↗':'Voir mon profil public ↗')+'</a><button type="button" class="btn light" onclick="copyPublicLink(\''+publicKind+'\',\''+esc(slug)+'\')">Copier le lien public</button></div></section>';
 root.innerHTML='<div class="dashHead"><div><h2>'+(IS_MARKET_SITE?'Ma boutique publique':'Mon profil public')+'</h2><p class="muted">'+(IS_MARKET_SITE?'Voici la présentation publique de votre boutique.':'Voici comment votre profil de formateur est présenté aux visiteurs.')+'</p></div></div><div class="teacherProfileArea">'+preview+profileForm+'</div>';
 return;
 }
 if(tab==='articles'){
 const list=d.offers.filter(x=>x.kind==='Article');
 root.innerHTML='<div class="panel"><h3>Mes publications Market</h3><p class="muted">Ajoutez vos produits dans Espace Market.</p><form id="createOfferingForm" onsubmit="saveOffering(event)"><div class="formGrid"><div class="field"><label>Nom / titre</label><input id="oTitle" placeholder="Ex. Sac artisanal, accessoire, article…" required maxlength="140"></div><div class="field full"><label>Mots-clés (facultatif)</label><input id="oKeywords" placeholder="Ex. fait main, coton, livraison à Cotonou, logo personnalisé"></div><div class="field full"><label>Description</label><textarea id="oDesc" required></textarea><button type="button" class="btn light small" onclick="assistDescription(\'oDesc\',\'offering\')">✨ M’aider à rédiger avec l’IA</button><small class="muted">L’IA peut s’appuyer sur le titre, les mots-clés et la première photo.</small></div><div class="field full"><label>Photos (plusieurs possibles)</label><input id="oImage" type="file" accept="image/png,image/jpeg,image/webp" multiple></div><div class="field"><label>Prix actuel (FCFA)</label><input id="oPrice" type="number" min="0" required></div><div class="field"><label>Ancien prix barré (facultatif)</label><input id="oOldPrice" type="number" min="0"></div><div class="field"><label>Stock disponible (facultatif, pour un produit)</label><input id="oStock" type="number" min="0"></div></div><p><button class="btn green">Publier</button></p></form></div><div class="panel"><h3>Mes publications ('+list.length+')</h3>'+(list.length?list.map(x=>'<div class="card" style="margin:10px 0">'+(x.image_url?'<img src="'+esc(x.image_url)+'" style="width:100%;max-height:180px;object-fit:cover;border-radius:10px">':'')+'<span class="pill">Produit</span><b>'+esc(x.title)+'</b><p class="muted smalltext">'+money(x.price)+(x.old_price?' · Ancien prix : '+money(x.old_price):'')+'</p><p>'+esc(x.description)+'</p><span class="pill">'+esc(x.status)+'</span><div class="publicationCardActions"><button class="btn light small" onclick="copyPublicLink(\'produit\',\''+esc(x.slug)+'\')">Copier le lien</button><details class="itemActionsMenu"><summary aria-label="Autres actions" title="Autres actions">⋮</summary><div class="itemActionsDropdown"><button type="button" onclick="this.closest(\'details\').open=false;editOffering(\''+x.id+'\')">Modifier</button><button type="button" class="itemDeleteAction" onclick="this.closest(\'details\').open=false;deleteOffering(\''+x.id+'\')">Supprimer</button></div></details></div></div>').join(''):'<div class="empty">Aucune publication pour le moment.</div>')+'</div>';
 const addForm=root.querySelector('form');if(addForm){addForm.closest('.panel').id='createOfferingPanel';addForm.closest('.panel').hidden=true;root.insertAdjacentHTML('afterbegin','<div class="dashHead"><div><h2>Mes publications Market</h2><p class="muted">Tous vos produits réunis dans un seul espace commercial.</p></div><button type="button" class="btn green dashAdd" onclick="document.getElementById(\'createOfferingPanel\').hidden=false;document.getElementById(\'createOfferingPanel\').scrollIntoView({behavior:\'smooth\',block:\'start\'})">＋ Ajouter une publication</button></div>');}
 return;
 }
 if(tab==='formations'){
 if(profile.role!=='Formateur'){root.innerHTML='<div class="notice">La gestion des formations est réservée aux comptes Formateur-vendeur.</div>';return;}
 const courses=d.courses;
 root.innerHTML='<div class="panel"><h3>Publier une formation</h3><form onsubmit="createCourse(event)"><div class="formGrid"><div class="field full"><label>Titre de la formation</label><input id="cTitle" placeholder="Ex. Formation en graphisme à Zogbodomey" required></div><div class="field full"><label>Mots-clés (facultatif)</label><input id="cKeywords" placeholder="Ex. Photoshop, débutant, pratique, 3 mois, attestation"></div><div class="field full"><label>Description détaillée</label><textarea id="cDesc" required></textarea><button type="button" class="btn light small" onclick="assistDescription(\'cDesc\',\'course\')">✨ M’aider à rédiger avec l’IA</button><small class="muted">L’IA peut analyser l’affiche, le titre et vos mots-clés.</small></div><div class="field full"><label>Affiche publicitaire de la formation</label><input id="cPoster" type="file" accept="image/png,image/jpeg,image/webp" required></div><div class="field full sponsorField"><label>Logos des partenaires et sponsors (facultatif)</label><input id="cSponsorLogos" type="file" accept="image/png,image/jpeg" multiple><small class="muted">Ajoutez les logos des organismes qui financent ou soutiennent cette formation. Ils apparaîtront sur l’attestation.</small><input id="cSponsorNames" type="text" placeholder="Noms des partenaires, séparés par des virgules"><div id="cSponsorPreview" class="sponsorPreview"></div></div><div class="field"><label>Date de début</label><input id="cStart" type="date" required></div><div class="field"><label>Date de fin</label><input id="cEnd" type="date" required></div><div class="field"><label>Date limite des inscriptions</label><input id="cDeadline" type="date" required></div><div class="field"><label>Frais de formation (FCFA)</label><input id="cPrice" type="number" min="0" required><small class="muted">Montant demandé pour suivre la formation.</small></div><div class="field"><label>Frais d’inscription (FCFA)</label><input id="cFee" type="number" min="0" required><small class="muted">Frais administratifs d’inscription, distincts des frais de formation.</small></div><div class="field"><label>Opérateur</label><select id="cOperator"><option>MTN MoMo</option><option>Moov Money</option><option>Celtiis Cash</option><option>Autre opérateur</option></select></div><div class="field"><label>Numéro de paiement</label><input id="cPayPhone" type="tel" required></div><div class="field full"><label>Nom du bénéficiaire</label><input id="cPayName" required></div></div><div class="notice" style="margin-top:12px">Le paiement est effectué directement auprès du formateur. FormaKect ne collecte pas l’argent.</div><p><button class="btn green">Enregistrer et publier</button></p></form></div><div class="panel"><h3>Mes formations ('+courses.length+')</h3>'+(courses.length?courses.map(c=>'<div class="card" style="margin:10px 0">'+(c.poster_url?'<img src="'+esc(c.poster_url)+'" style="width:100%;max-height:180px;object-fit:cover;border-radius:10px">':'')+'<b>'+esc(c.title)+'</b><p class="muted smalltext">'+money(c.price)+' · '+esc(c.start_date||'')+' au '+esc(c.end_date||'')+' · Inscriptions jusqu’au '+esc(c.enrollment_deadline||'')+'</p><span class="pill">'+esc(c.status)+'</span><div class="publicationCardActions"><button class="btn light small" onclick="copyPublicLink(\'formation\',\''+esc(c.slug)+'\')">Copier le lien</button><details class="itemActionsMenu"><summary aria-label="Autres actions" title="Autres actions">⋮</summary><div class="itemActionsDropdown"><button type="button" onclick="this.closest(\'details\').open=false;editCourse(\''+c.id+'\')">Modifier</button><button type="button" class="itemDeleteAction" onclick="this.closest(\'details\').open=false;deleteCourse(\''+c.id+'\')">Supprimer</button></div></details></div></div>').join(''):'<div class="empty">Vous n’avez pas encore publié de formation.</div>')+'</div>';
 const createForm=root.querySelector('form');if(createForm){createForm.id='createCourseForm';createForm.closest('.panel').id='createCoursePanel';createForm.closest('.panel').hidden=true;root.insertAdjacentHTML('afterbegin','<div class="dashHead"><div><h2>Mes formations</h2><p class="muted">Publiez vos sessions et partagez leur fiche d’inscription.</p></div><button type="button" class="btn green dashAdd" onclick="document.getElementById(\'createCoursePanel\').hidden=false;document.getElementById(\'createCoursePanel\').scrollIntoView({behavior:\'smooth\',block:\'start\'})"><span class="plus">＋</span> Ajouter une formation</button></div>');}
 return;
 }
 if(tab==='commandes'){
 const orders=d.orders||[],offers=d.offers;
 const statusClass=s=>s==='Nouvelle'?'pending':s==='Confirmée'?'ok':s==='Livrée'?'ok':'no';
 root.innerHTML='<section class="panel orderPanel"><div class="proSectionHead"><div><span class="proEyebrow">SUIVI COMMERCIAL</span><h2>Commandes reçues</h2><p class="muted">Consultez les coordonnées, vérifiez les demandes et faites évoluer leur statut.</p></div><span class="orderCount">'+orders.length+' commande(s)</span></div><div class="orderStats"><div><span>À traiter</span><b>'+orders.filter(o=>o.status==='Nouvelle').length+'</b></div><div><span>Confirmées</span><b>'+orders.filter(o=>o.status==='Confirmée').length+'</b></div><div><span>Livrées</span><b>'+orders.filter(o=>o.status==='Livrée').length+'</b></div><div><span>Refusées</span><b>'+orders.filter(o=>o.status==='Refusée').length+'</b></div></div>'+(orders.length?'<div class="tableWrap orderTableWrap"><table class="premiumTable"><thead><tr><th>Client</th><th>Commande</th><th>Livraison</th><th>Montant</th><th>Statut</th><th>Actions</th></tr></thead><tbody>'+orders.map(o=>{const item=offers.find(x=>x.id===o.offering_id);const total=Number(item?.price||0)*Number(o.quantity||1);return '<tr><td><b>'+esc(o.buyer_name||'Client')+'</b><small>'+esc(o.buyer_phone||'')+'</small></td><td><b>'+esc(item?.title||'Publication')+'</b><small>Quantité : '+Number(o.quantity||1)+'</small></td><td>'+esc(o.delivery_address||'À préciser')+'</td><td><b>'+money(total)+'</b><small>Paiement à la livraison</small></td><td><span class="pill '+statusClass(o.status)+'">'+esc(o.status||'Nouvelle')+'</span></td><td><div class="orderActions"><button class="btn light small" onclick="showOrderDetails(\''+o.id+'\')">Détails</button>'+(o.status==='Nouvelle'?'<button class="btn green small" onclick="updateOrder(\''+o.id+'\',\'Confirmée\')">Valider</button><button class="btn danger small" onclick="updateOrder(\''+o.id+'\',\'Refusée\')">Refuser</button>':o.status==='Confirmée'?'<button class="btn green small" onclick="updateOrder(\''+o.id+'\',\'Livrée\')">Marquer livrée</button>':'')+'</div></td></tr>';}).join('')+'</tbody></table></div>':'<div class="empty">Aucune commande reçue pour le moment.</div>')+'</section>';
 return;
 }
 if(tab==='deliberations'){
 if(profile.role!=='Formateur'){root.innerHTML='<div class="notice">Cette rubrique est réservée aux formateurs.</div>';return;}
 if(!d.courses.length){root.innerHTML='<div class="panel"><h2>Attestations</h2><div class="empty">Publiez d’abord une formation pour gérer les attestations.</div></div>';return;}
 const courseId=document.getElementById('delibCourse')?.value||d.courses[0]?.id;
 const [er,tr,cr]=await Promise.all([
  sb.from('enrollments').select('*,profiles(full_name,phone)').in('course_id',d.courses.map(x=>x.id)).order('created_at',{ascending:false}),
  sb.from('certificate_templates').select('*').eq('teacher_id',current.id),
  sb.from('certificates').select('*')
 ]);
 if(er.error||tr.error||cr.error){root.innerHTML='<div class="notice dangerNote">Impossible de charger les attestations : '+esc(er.error?.message||tr.error?.message||cr.error?.message)+'</div>';return;}
 const allEnrollments=er.data||[],templates=tr.data||[],certificates=cr.data||[];
 const course=d.courses.find(x=>x.id===courseId)||d.courses[0],enrs=allEnrollments.filter(x=>x.course_id===course.id),template=templates.find(x=>x.course_id===course.id)||templates.find(x=>!x.course_id);
 root.innerHTML='<div class="panel"><div class="proSectionHead"><div><span class="proEyebrow">ESPACE FORMATEUR</span><h2>Attestations de formation</h2><p class="muted">Générez automatiquement une attestation pour chaque apprenant ayant une inscription validée. Aucune note ni moyenne n’est demandée.</p></div></div><div class="field"><label>Formation concernée</label><select id="delibCourse" onchange="showTeacherTab(\'deliberations\')">'+d.courses.map(x=>'<option value="'+x.id+'" '+(x.id===course.id?'selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></div><div class="statrow"><div class="stat">Inscriptions <b>'+enrs.length+'</b></div><div class="stat">Validées <b>'+enrs.filter(x=>x.status==='Validée').length+'</b></div><div class="stat">Attestations générées <b>'+certificates.filter(x=>enrs.some(e=>e.id===x.enrollment_id)).length+'</b></div></div></div><div class="panel"><h3>Modèle d’attestation</h3><p class="muted">Vous pouvez importer un ancien modèle comme fond visuel. Les noms et informations des apprenants seront ajoutés automatiquement.</p><form onsubmit="saveCertificateTemplate(event)"><input type="hidden" id="templateCourseId" value="'+course.id+'"><div class="field"><label>Nom du modèle</label><input id="templateTitle" value="'+esc(template?.title||'Attestation de formation')+'" required></div><div class="field"><label>Style professionnel</label><select id="certificateDesign"><option value="classic">Classique institutionnel · vert et or</option><option value="minimal">Élégant minimaliste</option><option value="navy">Prestige · bleu nuit et or</option></select></div><div class="field"><label>Exemple ou fond d’attestation (PDF ou image)</label><input id="templateImage" type="file" accept="image/png,image/jpeg,image/webp"></div>'+(template?.sample_url?'<p><a href="'+esc(template.sample_url)+'" target="_blank" rel="noopener">Voir le modèle actuel</a></p>':'')+'<p><button class="btn green">Enregistrer le modèle</button></p></form></div><div class="panel"><h3>Apprenants et attestations</h3>'+(enrs.length?enrs.map(e=>{const cert=certificates.find(x=>x.enrollment_id===e.id);const name=esc(e.profiles?.full_name||e.guest_name||'Apprenant');return '<div class="card" style="margin:10px 0"><b>'+name+'</b><p class="smalltext muted">'+esc(course.title)+' · '+esc(e.guest_phone||e.profiles?.phone||'')+'</p><span class="pill '+(e.status==='Validée'?'ok':e.status==='Refusée'?'no':'pending')+'">'+esc(e.status)+'</span>'+(e.status==='Validée'?(cert?.file_url?'<p><span class="pill ok">Attestation PDF disponible</span></p><button class="btn light small" onclick="downloadCertificatePdf(\''+cert.id+'\')">Télécharger le PDF</button> <button class="btn green small" onclick="generateLearnerCertificate(\''+e.id+'\')">Régénérer l’attestation</button>':'<p><button class="btn green small" onclick="generateLearnerCertificate(\''+e.id+'\')">'+(cert?'Finaliser le PDF':'Générer l’attestation')+'</button></p>'):'<p class="smalltext muted">L’attestation sera disponible après validation de l’inscription.</p>')+'</div>';}).join(''):'<div class="empty">Aucune inscription pour cette formation.</div>')+'</div>';
 return;
 }
 if(tab==='apprenants'){
 const enrs=d.enrs;
 root.innerHTML='<section class="panel orderPanel"><div class="proSectionHead"><div><span class="proEyebrow">ESPACE FORMATEUR</span><h2>Inscriptions reçues</h2><p class="muted">Vérifiez les informations et confirmez les inscriptions de vos apprenants.</p></div><span class="orderCount">'+enrs.length+' demande(s)</span></div>'+(enrs.some(e=>e.status==='À vérifier')?'<div class="pendingReviewBox"><b>Action requise : '+enrs.filter(e=>e.status==='À vérifier').length+' inscription(s) en attente</b><p>Confirmez ou refusez les demandes directement ici.</p>'+enrs.filter(e=>e.status==='À vérifier').map(e=>{const c=d.courses.find(x=>x.id===e.course_id);return '<div class="pendingReviewItem"><div><strong>'+esc(e.profiles?.full_name||e.guest_name||'Apprenant')+'</strong><small>'+esc(c?.title||'Formation')+'</small></div><div class="orderActions"><button class="btn green small" onclick="reviewEnroll(\''+e.id+'\',\'Validée\')">Valider</button><button class="btn danger small" onclick="reviewEnroll(\''+e.id+'\',\'Refusée\')">Refuser</button></div></div>';}).join('')+'</div>':'')+'<div class="orderStats"><div><span>À vérifier</span><b>'+enrs.filter(e=>e.status==='À vérifier').length+'</b></div><div><span>Validées</span><b>'+enrs.filter(e=>e.status==='Validée').length+'</b></div><div><span>Refusées</span><b>'+enrs.filter(e=>e.status==='Refusée').length+'</b></div><div><span>Total</span><b>'+enrs.length+'</b></div></div>'+(enrs.length?'<div class="tableWrap orderTableWrap"><table class="premiumTable"><thead><tr><th>Apprenant</th><th>Formation</th><th>Informations de paiement</th><th>Statut</th><th>Actions</th></tr></thead><tbody>'+enrs.map(e=>{const c=d.courses.find(x=>x.id===e.course_id);return '<tr><td><b>'+esc(e.profiles?.full_name||e.guest_name||'Apprenant')+'</b><small>'+esc(e.profiles?.phone||e.guest_phone||'')+'</small><small>'+esc(e.guest_email||'')+'</small></td><td>'+esc(c?.title||'')+'</td><td><b>'+esc(e.payment_method||'')+'</b><small>Référence : '+esc(e.reference||'Non renseignée')+'</small><small>'+esc(e.note||'')+'</small></td><td><span class="pill '+(e.status==='Validée'?'ok':e.status==='Refusée'?'no':'pending')+'">'+esc(e.status)+'</span></td><td><div class="orderActions">'+(e.status==='À vérifier'?'<button class="btn green small" onclick="reviewEnroll(\''+e.id+'\',\'Validée\')">Valider</button><button class="btn danger small" onclick="reviewEnroll(\''+e.id+'\',\'Refusée\')">Refuser</button>':'<span class="muted smalltext">Traitée</span>')+'</div></td></tr>';}).join('')+'</tbody></table></div>':'<div class="empty">Aucune inscription pour le moment.</div>')+'</section>';
 }}

async function generateLearnerCertificate(enrollment_id){
 try{
  const {data:e,error}=await sb.from('enrollments').select('status,course_id').eq('id',enrollment_id).single();if(error)throw error;
  if(e.status!=='Validée')throw new Error('Validez d’abord cette inscription avant de générer une attestation.');
  const id=await issueLearnerCertificate(enrollment_id,true);
  notice('Attestation régénérée avec les dernières informations.',true);
  await renderDashboard();await showTeacherTab('deliberations');
 }catch(error){notice('Génération impossible : '+(error.message||'Erreur inconnue'));}
}
async function saveCertificateTemplate(e){
 e.preventDefault();const course_id=document.getElementById('templateCourseId').value,title=document.getElementById('templateTitle').value.trim(),file=document.getElementById('templateImage').files[0],design=document.getElementById('certificateDesign').value;
 const existing=await sb.from('certificate_templates').select('*').eq('teacher_id',current.id).eq('course_id',course_id).maybeSingle();if(existing.error){notice(existing.error.message);return;}
 let sample_url=existing.data?.sample_url||null;
 if(file){if(file.size>12*1024*1024){notice('Le modèle doit faire 12 Mo maximum.');return;}if(file.type!=='application/pdf'&&!['image/jpeg','image/png','image/webp'].includes(file.type)){notice('Formats acceptés : PDF, JPG, PNG ou WEBP.');return;}
 const ext=file.type==='application/pdf'?'pdf':file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';const path=current.id+'/certificats/modeles/'+crypto.randomUUID()+'.'+ext;
 const up=await sb.storage.from('formalink-media').upload(path,file,{upsert:false,contentType:file.type});if(up.error){notice('Envoi du modèle impossible : '+up.error.message);return;}sample_url=sb.storage.from('formalink-media').getPublicUrl(path).data.publicUrl;}
 const payload={teacher_id:current.id,course_id,title,sample_url,background_url:sample_url,text_layout:{design}};
 const result=existing.data?await sb.from('certificate_templates').update(payload).eq('id',existing.data.id):await sb.from('certificate_templates').insert(payload);
 if(result.error){notice('Modèle non enregistré : '+result.error.message);return;}notice('Modèle enregistré.',true);await showTeacherTab('deliberations');
}
async function issueLearnerCertificate(enrollment_id,forceRegenerate=false){
 const {data:e,error}=await sb.from('enrollments').select('id,course_id,guest_name,learner_id,profiles(full_name)').eq('id',enrollment_id).single();if(error)throw error;
 const {data:course,error:ce}=await sb.from('courses').select('title,teacher_id,sponsor_logos').eq('id',e.course_id).single();if(ce)throw ce;
 const learner=e.profiles?.full_name||e.guest_name||'Apprenant';
 let {data:cert,error:xe}=await sb.from('certificates').select('id,file_url,certificate_number,learner_name,course_title').eq('enrollment_id',enrollment_id).maybeSingle();if(xe)throw xe;
 if(!cert){
  const number='FK-'+new Date().getFullYear()+'-'+crypto.randomUUID().slice(0,8).toUpperCase();
  const {data:created,error:ie}=await sb.from('certificates').insert({enrollment_id,certificate_number:number,learner_name:learner,course_title:course.title,file_url:null,status:'Délivrée'}).select('id,file_url,certificate_number,learner_name,course_title').single();
  if(ie){
   if(ie.code!=='23505')throw ie;
   const retry=await sb.from('certificates').select('id,file_url,certificate_number,learner_name,course_title').eq('enrollment_id',enrollment_id).single();
   if(retry.error)throw retry.error;cert=retry.data;
  }else cert=created;
 }
 if(!forceRegenerate&&cert.file_url&&/\.pdf(?:$|[?#])/i.test(cert.file_url))return cert.id;
 const {data:template,error:te}=await sb.from('certificate_templates').select('background_url,text_layout').eq('teacher_id',course.teacher_id).eq('course_id',e.course_id).maybeSingle();if(te)throw te;
 const {data:signer}=await sb.from('teacher_public_profiles').select('display_name,organization_name,signer_title,signature_url').eq('teacher_id',course.teacher_id).maybeSingle();
 const fileUrl=await createCertificatePdf({id:cert.id,name:learner,course:course.title,number:cert.certificate_number,background:template?.background_url,design:template?.text_layout?.design||'classic',teacherName:signer?.display_name||profile?.full_name||'Formateur',organization:signer?.organization_name||'',signerTitle:signer?.signer_title||'Formateur',signatureUrl:signer?.signature_url||null,sponsorLogos:course.sponsor_logos||[]});
 const {data:saved,error:ue}=await sb.from('certificates').update({file_url:fileUrl,learner_name:learner,course_title:course.title,status:'Délivrée'}).eq('id',cert.id).select('id,file_url').single();if(ue)throw ue;if(!saved?.file_url)throw new Error("Le PDF a été créé mais son adresse n’a pas été enregistrée dans Supabase. Vérifiez les droits de modification de la table certificates.");return cert.id;
}
async function createCertificatePdf({id,name,course,number,background,design,teacherName,organization,signerTitle,signatureUrl,sponsorLogos=[]}){
 const {PDFDocument,StandardFonts,rgb}=await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
 let pdf,page,w=841.89,h=595.28;
 if(background){
  const response=await fetch(background);if(!response.ok)throw new Error('Téléchargement du modèle impossible.');
  const bytes=await response.arrayBuffer();
  if(/\.pdf(?:$|\?)/i.test(background)){pdf=await PDFDocument.load(bytes);page=pdf.getPages()[0];if(!page)throw new Error('Le PDF modèle est vide.');({width:w,height:h}=page.getSize());}
  else{pdf=await PDFDocument.create();page=pdf.addPage([w,h]);const type=response.headers.get('content-type')||'';const img=(type.includes('png')||/\.png(?:$|\?)/i.test(background))?await pdf.embedPng(bytes):await pdf.embedJpg(bytes);page.drawImage(img,{x:0,y:0,width:w,height:h});}
 }else{pdf=await PDFDocument.create();page=pdf.addPage([w,h]);}
 const normal=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const main=design==='navy'?rgb(.08,.16,.29):design==='minimal'?rgb(.16,.25,.23):rgb(.08,.31,.23);
 const accent=design==='minimal'?rgb(.27,.48,.4):rgb(.83,.62,.22);
 const center=(txt,y,size,font,color)=>page.drawText(txt,{x:(w-font.widthOfTextAtSize(txt,size))/2,y,size,font,color});
 if(!background){
  page.drawRectangle({x:22,y:22,width:w-44,height:h-44,borderColor:main,borderWidth:3});
  page.drawRectangle({x:30,y:30,width:w-60,height:h-60,borderColor:accent,borderWidth:1});
 }
 const left=background?48:52,right=w-left;
 if(organization)center(organization,h-62,background?13:15,bold,main);
 center('ATTESTATION DE FORMATION',h-126,background?23:27,bold,main);
 page.drawLine({start:{x:left,y:h-145},end:{x:right,y:h-145},thickness:2,color:accent});
 center('Nous certifions par la présente que',h-205,14,normal,main);
 center(name,h-265,background?25:30,bold,accent);
 center('a suivi avec succès la formation',h-310,14,normal,main);
 center(course,h-355,background?18:22,bold,main);
 page.drawLine({start:{x:left+65,y:h-385},end:{x:right-65,y:h-385},thickness:0.8,color:accent});
 page.drawText('Délivrée le '+new Date().toLocaleDateString('fr-FR'),{x:left,y:100,size:11,font:normal,color:main});
 page.drawText(teacherName||'Formateur',{x:w-275,y:112,size:12,font:bold,color:main});
 page.drawText(signerTitle||'Formateur',{x:w-275,y:94,size:10,font:normal,color:main});
 if(organization)page.drawText(organization,{x:w-275,y:76,size:9,font:normal,color:main});
 if(Array.isArray(sponsorLogos)&&sponsorLogos.length){let sx=55;for(const partner of sponsorLogos.slice(0,6)){try{const response=await fetch(partner.url);if(!response.ok)continue;const imageBytes=await response.arrayBuffer(),mime=response.headers.get('content-type')||'';const logo=mime.includes('png')||/\.png(?:$|\?)/i.test(partner.url)?await pdf.embedPng(imageBytes):await pdf.embedJpg(imageBytes);const fit=logo.scaleToFit(64,32);page.drawImage(logo,{x:sx,y:52,width:fit.width,height:fit.height});sx+=76;}catch(err){console.warn('Logo partenaire non intégré :',err);}}}
 page.drawText('N° '+number,{x:55,y:38,size:10,font:normal,color:main});
 if(signatureUrl){
  const sr=await fetch(signatureUrl,{cache:'no-store'});if(!sr.ok)throw new Error('La signature enregistrée est inaccessible. Vérifiez le fichier dans Mon profil.');
  const sbuf=await sr.arrayBuffer(),st=(sr.headers.get('content-type')||'').toLowerCase();
  let sig;try{sig=st.includes('png')||/\.png(?:$|[?#])/i.test(signatureUrl)?await pdf.embedPng(sbuf):await pdf.embedJpg(sbuf);}catch(err){throw new Error('La signature est illisible ou son format n’est pas PNG/JPG. Importez-la à nouveau.');}
  const fit=sig.scaleToFit(150,48);page.drawImage(sig,{x:w-270,y:125,width:fit.width,height:fit.height});
 }
 const bytes=await pdf.save();
 // Chaque génération utilise un nouvel objet : aucune ancienne version ne peut être servie depuis le cache.
 const generation=Date.now().toString(36)+'-'+crypto.randomUUID().slice(0,8);
 const path=current.id+'/certificats/'+id+'-'+generation+'.pdf';
 const upload=await sb.storage.from('formalink-media').upload(path,bytes,{upsert:false,contentType:'application/pdf',cacheControl:'0'});
 if(upload.error)throw upload.error;
 return sb.storage.from('formalink-media').getPublicUrl(path).data.publicUrl;
}
async function downloadCertificatePdf(id){
 const {data:cert,error}=await sb.from('certificates').select('file_url,certificate_number').eq('id',id).single();
 if(error){notice('Lecture de l’attestation impossible : '+error.message);return;}if(!cert?.file_url||!cert.file_url.toLowerCase().includes('.pdf')){notice('Le PDF est absent. Demandez au formateur de relancer la génération de cette attestation.');return;}
 const response=await fetch(cert.file_url);if(!response.ok){notice('Téléchargement du PDF impossible.');return;}const blob=await response.blob(),url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Attestation-'+(cert.certificate_number||id)+'.pdf';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
async function printLearnerCertificate(id){return downloadCertificatePdf(id);}

function makeSlug(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'publication';}
async function uploadMedia(file){
 if(!file||file.size>5*1024*1024){notice('Choisis une image de 5 Mo maximum.');return null;}
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)){notice('Format accepté : JPG, PNG ou WEBP.');return null;}
 const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg',path=current.id+'/'+crypto.randomUUID()+'.'+ext;
 const {error}=await sb.storage.from('formalink-media').upload(path,file,{upsert:false,contentType:file.type});
 if(error){notice('Envoi de la photo impossible : '+error.message);return null;}
 return sb.storage.from('formalink-media').getPublicUrl(path).data.publicUrl;
}
function publicLink(kind,slug){return window.location.origin+'/'+(kind==='produit'?'produit/':kind==='boutique'?'boutique/':kind==='formateur'?'formateur/':'formation/')+encodeURIComponent(slug);}
async function copyPublicLink(kind,slug){
 const url=publicLink(kind,slug);
 try{
  if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(url);}
  else{const field=document.createElement('textarea');field.value=url;field.setAttribute('readonly','');field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const ok=document.execCommand('copy');field.remove();if(!ok)throw new Error('copy failed');}
  notice('Lien copié : '+url,true);
 }catch(e){
  const safe=url.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  notice('Copie automatique indisponible. Appuie longuement sur le lien pour le copier : <a href="'+safe+'" target="_blank" rel="noopener">'+safe+'</a>',true);
 }
}
function openPublicDetail(kind,slug){
 if((IS_MARKET_SITE&&(kind==='formation'||kind==='formateur'))||(!IS_MARKET_SITE&&(kind==='produit'||kind==='boutique'))){
  location.href=((kind==='produit'||kind==='boutique')?BENISHOP_URL:FORMAKECT_URL)+'/'+kind+'/'+encodeURIComponent(decodeURIComponent(slug));return false;
 }
 const safeSlug=decodeURIComponent(slug);
 history.pushState({},'', '/'+kind+'/'+encodeURIComponent(safeSlug));
 renderPublicDetail().catch(error=>{console.error(SITE_BRAND+': fiche publique',error);showPageError(document.getElementById('publicDetailRoot'),error.message);});
 return false;
}
window.addEventListener('popstate',()=>{renderPublicDetail().catch(error=>console.error('FormaKect: navigation publique',error));});
async function renderPublicDetail(){
 const params=new URLSearchParams(location.search);
 const path=location.pathname.split('/').filter(Boolean);
 const pathKind=path.length===2?path[0]:null;
 const pathSlug=path.length===2?decodeURIComponent(path[1]):null;
 const productSlug=params.get('produit')||(pathKind==='produit'?pathSlug:null);
 const courseSlug=params.get('formation')||(pathKind==='formation'?pathSlug:null);
 const teacherSlug=params.get('formateur')||(pathKind==='formateur'?pathSlug:null);
 const boutiqueSlug=params.get('boutique')||(pathKind==='boutique'?pathSlug:null);
 if(!productSlug&&!courseSlug&&!teacherSlug&&!boutiqueSlug)return false;
 const kind=teacherSlug?'formateur':boutiqueSlug?'boutique':productSlug?'produit':'formation',slug=teacherSlug||boutiqueSlug||productSlug||courseSlug,home=document.getElementById('homePage');
 if((IS_MARKET_SITE&&!['produit','boutique'].includes(kind))||(!IS_MARKET_SITE&&!['formation','formateur'].includes(kind))){
  location.replace(((kind==='produit'||kind==='boutique')?BENISHOP_URL:FORMAKECT_URL)+'/'+kind+'/'+encodeURIComponent(slug));return true;
 }
 document.getElementById('marketPage')?.classList.add('hidden');
 home?.classList.remove('hidden');
 document.getElementById('publicChooser')?.classList.add('hidden');
 document.getElementById('publicFormationSpace')?.classList.add('hidden');
 let root=document.getElementById('publicDetailRoot');
 if(!root){root=document.createElement('div');root.id='publicDetailRoot';home.appendChild(root);}
 root.classList.remove('hidden');
 root.innerHTML='<section class="section wrap"><div class="empty">Chargement de la fiche…</div></section>';
 if(kind==='formateur'||kind==='boutique'){
  const isBoutique=kind==='boutique';
  const {data:p,error}=await sb.from('teacher_public_profiles').select('*').eq('public_slug',slug).single();
  if(error||!p){root.innerHTML='<section class="section wrap"><div class="empty">'+(isBoutique?'Cette boutique':'Ce profil formateur')+' est introuvable.</div><a href="/">Retour à '+(isBoutique?'BeniShop':'FormaKect')+'</a></section>';return true;}
  let portfolioOffers=[],portfolioCourses=[];
  try{
   if(isBoutique){
    const r=await sb.from('offerings').select('*').eq('teacher_id',p.teacher_id).eq('kind','Article').eq('status','Publié').order('created_at',{ascending:false}).limit(100);
    if(r.error)throw r.error;
    portfolioOffers=Array.isArray(r.data)?r.data:[];
   }else{
    const r=await sb.from('courses').select('*').eq('teacher_id',p.teacher_id).eq('status','Publié').order('created_at',{ascending:false}).limit(100);
    if(r.error)throw r.error;
    portfolioCourses=Array.isArray(r.data)?r.data:[];
   }
  }catch(error){root.innerHTML='<section class="section wrap"><div class="empty">Impossible de charger cette page : '+esc(error.message)+'</div></section>';return true;}
  const cards=portfolioOffers.map(x=>'<article class="card">'+(x.image_url?'<a class="cardImageLink" href="/produit/'+encodeURIComponent(x.slug)+'" aria-label="Ouvrir la fiche '+esc(x.title)+'"><img src="'+esc(x.image_url)+'" alt="'+esc(x.title)+'" style="width:100%;height:190px;object-fit:cover;border-radius:12px;display:block"></a>':'')+'<span class="tag">Produit</span><h3>'+esc(x.title)+'</h3><p>'+esc(x.description||'')+'</p><div class="price">'+money(x.price)+'</div><a class="btn green" href="/produit/'+encodeURIComponent(x.slug)+'">Voir et commander</a></article>').join('');
  const courses=portfolioCourses.map(x=>'<article class="card">'+(x.poster_url?'<a class="cardImageLink" href="/formation/'+encodeURIComponent(x.slug)+'" aria-label="Ouvrir la fiche formation '+esc(x.title)+'"><img src="'+esc(x.poster_url)+'" alt="Affiche de '+esc(x.title)+'" style="width:100%;height:190px;object-fit:cover;border-radius:12px;display:block"></a>':'')+'<span class="tag">Formation</span><h3>'+esc(x.title)+'</h3><p>'+esc(x.description||'')+'</p><div class="price">'+money(x.price)+'</div><a class="btn green" href="/formation/'+encodeURIComponent(x.slug)+'">Voir et s’inscrire</a></article>').join('');
  const catalogTitle=isBoutique?'Produits de la boutique':'Formations proposées';
  const catalogItems=isBoutique?cards:courses;
  const emptyText=isBoutique?'Aucun produit publié pour le moment.':'Aucune formation publiée pour le moment.';
  const pageTitle=isBoutique?(p.display_name||'Boutique'):p.display_name;
  const shareLabel=isBoutique?'Partager cette boutique':'Partager ce profil';
  root.innerHTML='<section class="section wrap"><div class="panel" style="text-align:center;padding:30px">'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" style="width:120px;height:120px;object-fit:cover;border-radius:50%;margin:auto">':'')+'<h1>'+esc(pageTitle)+'</h1><p class="tag">'+esc(p.profession||(isBoutique?'Boutique indépendante':'Formateur'))+(p.city?' · '+esc(p.city):'')+'</p><p style="max-width:720px;margin:12px auto">'+esc(p.bio||(isBoutique?'Découvrez les produits de cette boutique.':'Découvrez les formations proposées.'))+'</p><button class="btn light" onclick="copyPublicLink(\''+kind+'\',\''+esc(p.public_slug)+'\')">'+shareLabel+'</button></div><h2 style="margin-top:28px">'+catalogTitle+'</h2><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(230px,1fr))">'+(catalogItems||'<div class="empty">'+emptyText+'</div>')+'</div><p style="text-align:center;margin-top:28px"><a href="/">'+(isBoutique?'Découvrir BeniShop':'Découvrir FormaKect')+'</a></p></section>';
  return true;
 }
 if(kind==='produit'){
  const {data:p,error}=await sb.from('offerings').select('*').eq('slug',slug).eq('status','Publié').single();
  if(error||!p){root.innerHTML='<section class="section wrap"><div class="empty">Cette fiche n’est plus disponible.</div><a href="/">Retour à FormaKect</a></section>';return true;}
  if(p.kind!=='Article'){root.innerHTML='<section class="section wrap"><div class="empty">Cette publication n’est plus disponible.</div><a href="/">Retour à FormaKect</a></section>';return true;}
  const productDescription=cleanPublicationDescription(p.description);
  const gallery=(p.image_urls&&p.image_urls.length?p.image_urls:[p.image_url]).filter(Boolean);
  let maxQty=p.stock==null?9999:Math.max(0,Number(p.stock)||0);
  if(p.stock!=null){const {data:soldOrders}=await sb.from('orders').select('quantity,status').eq('offering_id',p.id).in('status',['Confirmée','Livrée']);const sold=(soldOrders||[]).reduce((sum,o)=>sum+Math.max(1,Number(o.quantity)||1),0);maxQty=Math.max(0,Number(p.stock)-sold);}
  const stockLine=p.stock==null?'':maxQty>0?maxQty+' article(s) restant(s)':'Rupture de stock';
  const thumbs=gallery.length>1?'<div class="fkProductThumbs">'+gallery.map((url,i)=>'<button type="button" class="fkProductThumb '+(i===0?'active':'')+'" onclick="selectProductImage('+i+')" aria-label="Voir la photo '+(i+1)+'"><img src="'+esc(url)+'" alt=""></button>').join('')+'</div>':'';
  root.innerHTML='<section class="section wrap fkProductPage"><div class="fkProductTopline"><a href="/">← Retour à FormaKect Market</a><span>ACHAT DIRECT · PAIEMENT À LA LIVRAISON</span></div><div class="fkProductLayout"><div class="fkProductVisual"><div class="fkProductMainImage">'+(gallery.length?'<img id="fkProductMainImage" src="'+esc(gallery[0])+'" alt="'+esc(p.title)+'">':'<div class="fkProductNoImage">PHOTO DU PRODUIT</div>')+'</div>'+thumbs+'</div><div class="fkProductInfo"><span class="fkProductKicker">'+'PRODUIT'+'</span><h1>'+esc(p.title)+'</h1><div class="fkProductPriceLine"><strong>'+money(p.price)+'</strong>'+(p.old_price?'<del>'+money(p.old_price)+'</del>':'')+'</div>'+(stockLine?'<p class="fkProductAvailability"><i></i>'+esc(stockLine)+'</p>':'')+'<div class="fkProductOrderCard"><div class="fkProductOrderTitle"><div><small>COMMANDE DIRECTE</small><h2>Commander maintenant</h2></div></div>'+(maxQty===0?'<div class="fkProductSoldOut">Ce produit est actuellement indisponible.</div>':'<form class="fkProductForm" onsubmit="placeOrder(event,\''+p.id+'\')"><div class="field"><label>Nom et prénom</label><input id="buyerName" autocomplete="name" required placeholder="Votre nom complet"></div><div class="field"><label>Numéro de téléphone</label><input id="buyerPhone" type="tel" autocomplete="tel" required placeholder="Ex. 01 90 00 00 00"></div><div class="field"><label>Adresse de livraison</label><input id="buyerAddress" required placeholder="Ville, quartier, repère"></div><div class="field"><label>Quantité souhaitée</label><div class="fkQtyControl"><button type="button" onclick="changeOrderQty(-1,'+maxQty+')" aria-label="Diminuer la quantité">−</button><input id="buyerQty" type="number" min="1" max="'+maxQty+'" value="1" required oninput="updateOrderTotal('+Number(p.price||0)+','+maxQty+')"><button type="button" onclick="changeOrderQty(1,'+maxQty+')" aria-label="Augmenter la quantité">+</button></div></div><div class="fkOrderTotal"><span>Total de la commande</span><strong id="buyerOrderTotal">'+money(p.price)+'</strong></div><button class="fkProductSubmit" type="submit">Confirmer ma commande <span>→</span></button></form>')+'</div><p class="fkProductTrust">Aucun paiement en ligne. Le vendeur vous contacte pour confirmer votre commande et les modalités de livraison.</p></div></div><section class="fkProductDescription"><span class="fkProductKicker">EN SAVOIR PLUS</span><h2>À propos de ce '+'produit'+'</h2><p>'+esc(productDescription||'Contactez le vendeur pour obtenir plus d’informations.')+'</p></section></section>';
  window.fkProductGallery=gallery;
 }else{
  const {data:c,error}=await sb.from('courses').select('*').eq('slug',slug).eq('status','Publié').single();
  if(error||!c){root.innerHTML='<section class="section wrap"><div class="empty">Cette formation n’est plus disponible.</div><a href="/">Retour à FormaKect</a></section>';return true;}
  const courseDescription=cleanPublicationDescription(c.description);
  const {data:courseOwner,error:ownerError}=await sb.from('teacher_public_profiles').select('display_name,organization_name').eq('teacher_id',c.teacher_id).maybeSingle();
  if(ownerError)console.warn('FormaKect: nom du formateur indisponible',ownerError);
  const courseOwnerName=courseOwner?.organization_name||courseOwner?.display_name||'Formateur FormaKect';
  const closed=c.enrollment_deadline&&new Date(c.enrollment_deadline+'T23:59:59')<new Date();
  const fmtDate=value=>{if(!value)return 'À préciser';const d=new Date(value+'T12:00:00');return Number.isNaN(d.getTime())?value:new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric'}).format(d);};
  const poster=c.poster_url?'<img class="coursePoster" src="'+esc(c.poster_url)+'" alt="Affiche de '+esc(c.title)+'">':'<div class="coursePosterFallback"><div><div style="font-size:13px;letter-spacing:2px;font-weight:800">FORMATION</div><div style="font-size:25px;font-weight:850;margin-top:8px">'+esc(c.title)+'</div></div></div>';
  root.innerHTML='<section class="section wrap fkCoursePage"><div class="coursePublic"><a class="courseBack" href="/">← Retour à FormaKect</a><article class="courseHero">'+poster+'<div class="courseHeroBody"><span class="coursePill">Formation en présentiel</span><h1 class="courseTitle">'+esc(c.title)+'</h1><div class="fkCourseFees" aria-label="Frais de la formation"><div class="fkCourseFeeCard"><span>FRAIS DE FORMATION</span><strong>'+money(c.price)+'</strong></div><div class="fkCourseFeeCard fkCourseFeeCardAccent"><span>FRAIS D’INSCRIPTION</span><strong>'+money(c.fee)+'</strong></div></div><section class="courseEnroll courseEnrollTop fkCourseEnroll"><h2>INSCRIVEZ-VOUS À CETTE FORMATION</h2><p>Remplissez ce formulaire directement sur cette page.</p>'+(closed?'<div class="courseClosed">Les inscriptions pour cette session sont clôturées.</div>':'<form onsubmit="submitEnroll(event,\''+c.id+'\')"><div class="field"><label>Nom complet</label><input id="eName" autocomplete="name" required placeholder="Votre nom et prénom"></div><div class="field"><label>Téléphone</label><input id="ePhone" type="tel" autocomplete="tel" required placeholder="Votre numéro"></div><div class="field"><label>Email</label><input id="eEmail" type="email" autocomplete="email" required placeholder="Votre adresse email"></div>'+(!current||profile?.role!=='Apprenant'?'<div class="field"><label>Créer un mot de passe (6 caractères minimum)</label><input id="ePassword" type="password" minlength="6" required autocomplete="new-password"></div>':'')+'<div class="field full"><label>Référence de transaction (facultatif)</label><input id="eRef" placeholder="Si vous avez déjà effectué le paiement"></div><div class="field full"><label>Message (facultatif)</label><textarea id="eNote" rows="3" placeholder="Une précision à communiquer au formateur"></textarea></div><button class="btn green">Envoyer mon inscription</button></form>')+'</section><div class="courseDetails fkCourseDetails"><p class="courseDescription fkCourseDescription">'+esc(courseDescription||'Les informations détaillées de cette formation seront communiquées par le formateur.')+'</p><div class="courseMeta"><div class="courseMetaItem"><small>Début de la formation</small><strong>'+fmtDate(c.start_date)+'</strong></div><div class="courseMetaItem"><small>Fin de la formation</small><strong>'+fmtDate(c.end_date)+'</strong></div><div class="courseMetaItem"><small>Clôture des inscriptions</small><strong>'+fmtDate(c.enrollment_deadline)+'</strong></div></div></div></div></article><div class="courseFoot">Formation proposée par '+esc(courseOwnerName)+' · Inscription directe auprès du formateur</div></div></section>';
 }
 return true;
}
function updateOrderTotal(unitPrice,maxQty){const input=document.getElementById('buyerQty');if(!input)return;let qty=Math.max(1,Math.floor(Number(input.value)||1));if(Number.isFinite(maxQty))qty=Math.min(qty,maxQty);input.value=qty;const total=document.getElementById('buyerOrderTotal');if(total)total.textContent=money(unitPrice*qty);}
function changeOrderQty(delta,maxQty){const input=document.getElementById('buyerQty');if(!input)return;input.value=Math.max(1,Math.min(maxQty,Math.floor(Number(input.value)||1)+delta));input.dispatchEvent(new Event('input',{bubbles:true}));}
function selectProductImage(index){const gallery=window.fkProductGallery||[],image=gallery[index],main=document.getElementById('fkProductMainImage');if(!image||!main)return;main.src=image;document.querySelectorAll('.fkProductThumb').forEach((el,i)=>el.classList.toggle('active',i===index));}
async function placeOrder(e,id){
 e.preventDefault();const submit=e.submitter;if(submit)submit.disabled=true;
 try{
  const qtyInput=document.getElementById('buyerQty'),quantity=Math.max(1,Math.floor(Number(qtyInput?.value)||1));
  if(qtyInput&&quantity>Number(qtyInput.max))throw new Error('La quantité demandée dépasse le stock disponible.');
  const buyerName=document.getElementById('buyerName').value.trim(),buyerPhone=document.getElementById('buyerPhone').value.trim(),address=document.getElementById('buyerAddress').value.trim();
  const {data:item}=await sb.from('offerings').select('title,price,kind,teacher_id').eq('id',id).maybeSingle();
  const {error}=await sb.from('orders').insert({offering_id:id,buyer_name:buyerName,buyer_phone:buyerPhone,delivery_address:address,quantity,payment_method:'Paiement à la livraison',message:''});
  if(error)throw error;
  const total=Number(item?.price||0)*quantity;
  const {data:owner}=item?.teacher_id?await sb.from('teacher_public_profiles').select('display_name,organization_name').eq('teacher_id',item.teacher_id).maybeSingle():{data:null};
  const seller=owner?.organization_name||owner?.display_name||'le vendeur';
  document.getElementById('homePage').innerHTML='<section class="section wrap fkConfirmationPage"><div class="fkConfirmationCard"><div class="fkConfirmationIcon">✓</div><span class="fkConfirmationEyebrow">COMMANDE ENREGISTRÉE</span><h1>Merci '+esc(buyerName.split(' ')[0]||'')+' !</h1><p class="fkConfirmationLead">Votre demande a bien été transmise à <b>'+esc(seller)+'</b>. Le vendeur vous contactera au <b>'+esc(buyerPhone)+'</b> pour organiser la livraison.</p><div class="fkConfirmationSummary"><div><span>Article</span><b>'+esc(item?.title||'Votre commande')+'</b></div><div><span>Quantité</span><b>'+quantity+'</b></div><div><span>Total estimé</span><b>'+money(total)+'</b></div><div><span>Mode de paiement</span><b>À la livraison</b></div><div class="fkConfirmationAddress"><span>Adresse de livraison</span><b>'+esc(address)+'</b></div></div><div class="fkConfirmationNext"><b>Et maintenant ?</b><p>Gardez votre téléphone disponible. Le vendeur vous appellera pour confirmer la disponibilité, les frais éventuels et le moment de livraison. Vous paierez à la réception.</p></div><a class="btn green" href="/">Continuer mes achats</a></div></section>';
  window.scrollTo({top:0,behavior:'smooth'});
 }catch(error){notice('Commande non envoyée : '+(error.message||'Une erreur est survenue.'));if(submit)submit.disabled=false;}
}

async function generateTeacherSignature(){
 const name=document.getElementById('tpName')?.value?.trim()||profile?.full_name||'Signature';
 const canvas=document.createElement('canvas');canvas.width=900;canvas.height=260;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,900,260);ctx.fillStyle='#183f35';ctx.font='italic 92px "Brush Script MT", "Segoe Script", cursive';ctx.textBaseline='middle';ctx.fillText(name,35,125,820);ctx.strokeStyle='#b58a35';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(40,205);ctx.quadraticCurveTo(400,245,850,190);ctx.stroke();
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob){notice('Création de la signature impossible.');return;}const file=new File([blob],'signature-numerique.png',{type:'image/png'});const url=await uploadMedia(file);if(!url)return;document.getElementById('tpSignatureUrl').value=url;const preview=document.getElementById('tpSignaturePreview');preview.src=url;preview.style.display='block';notice('Signature générée. Enregistrez votre profil pour la réutiliser sur vos attestations.',true);
}
function toggleTeacherProfileEditor(open){
 const form=document.getElementById('teacherProfileEditor');if(!form)return;
 form.hidden=!open;
 if(open)form.scrollIntoView({behavior:'smooth',block:'start'});
}
async function saveTeacherPortfolio(e){
 e.preventDefault();
 const name=document.getElementById('tpName').value.trim(),slug=makeSlug(name)+'-'+current.id.slice(0,6);
 let avatar_url=null;const file=document.getElementById('tpAvatar').files[0];
 if(file){avatar_url=await uploadMedia(file);if(!avatar_url)return;}
 const old=await sb.from('teacher_public_profiles').select('avatar_url,signature_url').eq('teacher_id',current.id).maybeSingle();
 let signature_url=document.getElementById('tpSignatureUrl')?.value||old.data?.signature_url||null;const signatureFile=document.getElementById('tpSignatureFile')?.files?.[0];if(signatureFile){if(!['image/png','image/jpeg'].includes(signatureFile.type)){notice('La signature doit être une image PNG, JPG ou WEBP.');return;}signature_url=await uploadMedia(signatureFile);if(!signature_url)return;}
 const payload={teacher_id:current.id,public_slug:slug,display_name:name,profession:document.getElementById('tpProfession').value.trim(),city:document.getElementById('tpCity').value.trim(),bio:document.getElementById('tpBio').value.trim(),organization_name:document.getElementById('tpOrganization').value.trim(),signer_title:document.getElementById('tpSignerTitle').value,signature_url,avatar_url:avatar_url||old.data?.avatar_url||null,updated_at:new Date().toISOString()};
 const {error}=await sb.from('teacher_public_profiles').upsert(payload,{onConflict:'teacher_id'});
 if(error){notice('Enregistrement impossible : '+error.message);return;}
 notice('Votre profil public a été mis à jour.',true);await renderDashboard();showTeacherTab('portfolio');
}

function showOrderDetails(id){const o=(window.teacherData?.orders||[]).find(x=>x.id===id);if(!o)return;const item=(window.teacherData?.offers||[]).find(x=>x.id===o.offering_id);const total=Number(item?.price||0)*Number(o.quantity||1);document.getElementById('modalRoot').innerHTML='<div class="modal" onclick="if(event.target===this)closeModal()"><div class="modalBox orderDetailModal"><button class="close" onclick="closeModal()">×</button><span class="proEyebrow">DÉTAIL DE LA COMMANDE</span><h2>'+esc(item?.title||'Commande')+'</h2><div class="orderDetailGrid"><div><small>Client</small><b>'+esc(o.buyer_name||'')+'</b></div><div><small>Téléphone</small><b>'+esc(o.buyer_phone||'')+'</b></div><div><small>Quantité</small><b>'+Number(o.quantity||1)+'</b></div><div><small>Total estimé</small><b>'+money(total)+'</b></div><div class="full"><small>Adresse de livraison</small><b>'+esc(o.delivery_address||'Non renseignée')+'</b></div><div class="full"><small>Message</small><b>'+esc(o.message||'Aucun message')+'</b></div><div class="full"><small>Paiement</small><b>Paiement à la livraison</b></div></div><p><span class="pill">'+esc(o.status||'Nouvelle')+'</span></p></div></div>';}
async function updateOrder(id,status){if(status==='Refusée'&&!confirm('Confirmer le refus de cette commande ?'))return;const {error}=await sb.from('orders').update({status}).eq('id',id);if(error){notice('Mise à jour impossible : '+error.message);return;}if(window.activeSpace==='marketAdmin')await renderMarketAdmin();else await renderDashboard();}
async function editOffering(id){
 const item=(window.teacherData?.offers||[]).find(x=>x.id===id);if(!item)return;
 window.editingOfferingId=id;showTeacherTab('articles');
 setTimeout(()=>{const panel=document.getElementById('createOfferingPanel');if(panel)panel.hidden=false;document.getElementById('oTitle').value=item.title||'';document.getElementById('oDesc').value=item.description||'';document.getElementById('oPrice').value=item.price??'';document.getElementById('oOldPrice').value=item.old_price??'';document.getElementById('oStock').value=item.stock??'';document.getElementById('oImage').required=false;const btn=document.querySelector('#createOfferingForm button[type="submit"],#createOfferingForm button:not([type])');if(btn)btn.textContent='Enregistrer les modifications';document.getElementById('createOfferingPanel')?.scrollIntoView({behavior:'smooth',block:'start'});},0);
}
async function assistDescription(fieldId,kind){
 const field=document.getElementById(fieldId),isCourse=kind==='course',title=(document.getElementById(isCourse?'cTitle':'oTitle')?.value||'').trim();
 if(!field||!title){notice('Renseignez d’abord le titre de votre publication.');return;}
 const old=field.value.trim(),button=field.parentElement.querySelector('button[onclick*="assistDescription"]');
 const keywords=(document.getElementById(isCourse?'cKeywords':'oKeywords')?.value||'').trim();
 const imageInput=document.getElementById(isCourse?'cPoster':'oImage'),imageFile=imageInput?.files?.[0]||null;
 if(button){button.disabled=true;button.textContent='Préparation de votre description…';}
 try{
  const {data:{session}}=await sb.auth.getSession();
  if(!session?.access_token)throw new Error('Connectez-vous pour utiliser l’assistance IA.');
  let image=null;
  if(imageFile){
   if(!/^image\/(png|jpeg|webp)$/i.test(imageFile.type))throw new Error('Choisissez une image PNG, JPG ou WEBP.');
   image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('Impossible de lire l’image.'));reader.onload=()=>{const img=new Image();img.onerror=()=>reject(new Error('Image illisible.'));img.onload=()=>{const scale=Math.min(1,1400/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',0.78));};img.src=reader.result;};reader.readAsDataURL(imageFile);});
   if(image.length>3500000)throw new Error('Cette image est trop volumineuse. Choisissez une image plus légère.');
  }
  const response=await fetch('/api/generate-description',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify({kind,title,description:old,keywords,image,price:document.getElementById(isCourse?'cPrice':'oPrice')?.value||'',oldPrice:!isCourse?(document.getElementById('oOldPrice')?.value||''):'',stock:!isCourse?(document.getElementById('oStock')?.value||''):'',action:old?'improve':'generate'})});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Le service IA est temporairement indisponible.');
  if(!data.description)throw new Error('L’IA n’a pas retourné de description.');
  field.value=data.description;field.dispatchEvent(new Event('input',{bubbles:true}));notice((data.message||'Description préparée par FormaKect')+(image?' à partir des informations et de l’image':'')+'. Relisez-la et modifiez-la avant de publier.',true);
 }catch(error){notice('Assistance IA : '+(error.message||'Erreur inconnue'));}
 finally{if(button){button.disabled=false;button.textContent='✨ M’aider à rédiger';}}
}
async function saveOffering(e,kind){
 e.preventDefault();
 kind='Article';
 const title=document.getElementById('oTitle').value.trim(),files=Array.from(document.getElementById('oImage').files||[]),editingId=window.editingOfferingId||null,existing=editingId?(window.teacherData?.offers||[]).find(x=>x.id===editingId):null;
 if(!files.length&&!existing){notice('Ajoute au moins une photo.');return;}if(files.length>8){notice('Maximum 8 photos par produit.');return;}
 let image_urls=existing?.image_urls?.length?existing.image_urls:(existing?.image_url?[existing.image_url]:[]);
 if(files.length){image_urls=[];for(const file of files){const url=await uploadMedia(file);if(!url)return;image_urls.push(url);}}
 const slug=existing?.slug||makeSlug(title)+'-'+crypto.randomUUID().slice(0,8);
 const payload={teacher_id:current.id,kind,title,slug,image_url:image_urls[0]||null,image_urls,old_price:document.getElementById('oOldPrice').value===''?null:Number(document.getElementById('oOldPrice').value),stock:document.getElementById('oStock').value===''?null:Number(document.getElementById('oStock').value),description:document.getElementById('oDesc').value.trim(),price:Number(document.getElementById('oPrice').value),status:existing?.status||'Publié'};
 const result=editingId?await sb.from('offerings').update(payload).eq('id',editingId):await sb.from('offerings').insert(payload);
 if(result.error){notice('Enregistrement impossible : '+result.error.message);return;}
 window.editingOfferingId=null;if(window.activeSpace==='marketAdmin')await renderMarketAdmin();else await renderDashboard();notice(editingId?'Votre publication a été mise à jour.':'Votre publication est en ligne. Copiez son lien pour la partager.',true,publicLink('produit',slug));
}
async function deleteOffering(id){
 if(!confirm('Supprimer définitivement cette publication ?'))return;
 const {error}=await sb.from('offerings').delete().eq('id',id);if(error){notice(error.message);return;}if(window.activeSpace==='marketAdmin')await renderMarketAdmin();else await renderDashboard();
}
async function deleteCourse(id){
 if(!confirm('Supprimer cette formation et ses demandes d’inscription ?'))return;
 const {error}=await sb.from('courses').delete().eq('id',id);if(error){notice(error.message);return;}await renderDashboard();
}
async function editCourse(id){
 const item=(window.teacherData?.courses||[]).find(x=>x.id===id);if(!item)return;
 window.editingCourseId=id;showTeacherTab('formations');
 setTimeout(()=>{const panel=document.getElementById('createCoursePanel');if(panel)panel.hidden=false;document.getElementById('cTitle').value=item.title||'';document.getElementById('cDesc').value=item.description||'';document.getElementById('cStart').value=item.start_date||'';document.getElementById('cEnd').value=item.end_date||'';document.getElementById('cDeadline').value=item.enrollment_deadline||'';document.getElementById('cPrice').value=item.price??'';document.getElementById('cFee').value=item.fee??'';document.getElementById('cOperator').value=item.operator||'MTN MoMo';document.getElementById('cPayPhone').value=item.pay_phone||'';document.getElementById('cPayName').value=item.pay_name||'';document.getElementById('cSponsorNames').value=(item.sponsor_logos||[]).map(x=>x.name).join(', ');document.getElementById('cSponsorPreview').innerHTML=(item.sponsor_logos||[]).map(x=>'<img src="'+esc(x.url)+'" alt="'+esc(x.name)+'" title="'+esc(x.name)+'">').join('');document.getElementById('cPoster').required=false;const btn=document.querySelector('#createCourseForm button[type="submit"],#createCourseForm button:not([type])');if(btn)btn.textContent='Enregistrer les modifications';document.getElementById('createCoursePanel')?.scrollIntoView({behavior:'smooth',block:'start'});},0);
}
async function createCourse(e){
 e.preventDefault();
 const editingId=window.editingCourseId||null,existing=editingId?(window.teacherData?.courses||[]).find(x=>x.id===editingId):null;
 const title=document.getElementById('cTitle').value.trim();
 const startDate=document.getElementById('cStart').value.trim(),endDate=document.getElementById('cEnd').value.trim(),deadline=document.getElementById('cDeadline').value.trim();
 if(!title){notice('Ajoute le titre de la formation.');return;}
 if(!startDate||!endDate||!deadline){notice('Renseigne les trois dates : début, fin et clôture des inscriptions.');return;}
 if(endDate<startDate||deadline>startDate){notice('Vérifie les dates : la fin doit suivre le début et les inscriptions doivent se terminer au plus tard au début de la formation.');return;}
 const file=document.getElementById('cPoster').files[0];if(!file&&!existing){notice('Ajoute l’affiche de la formation.');return;}
 const poster_url=file?await uploadMedia(file):existing.poster_url;if(!poster_url)return;
 const sponsorFiles=[...(document.getElementById('cSponsorLogos')?.files||[])];const sponsorNames=(document.getElementById('cSponsorNames')?.value||'').split(',').map(x=>x.trim()).filter(Boolean);const sponsorLogos=[...(existing?.sponsor_logos||[])];for(let i=0;i<sponsorFiles.length;i++){const url=await uploadMedia(sponsorFiles[i]);if(!url)return;sponsorLogos.push({name:sponsorNames[i]||'Partenaire '+(sponsorLogos.length+1),url});}
 const c={teacher_id:current.id,title,slug:existing?.slug||makeSlug(title)+'-'+crypto.randomUUID().slice(0,8),poster_url,category:existing?.category||'Générale',start_date:startDate,end_date:endDate,enrollment_deadline:deadline,description:document.getElementById('cDesc').value.trim(),price:Number(document.getElementById('cPrice').value),fee:Number(document.getElementById('cFee').value),operator:document.getElementById('cOperator').value,pay_phone:document.getElementById('cPayPhone').value.trim(),pay_name:document.getElementById('cPayName').value.trim(),sponsor_logos:sponsorLogos,status:existing?.status||'Publié'};
 
 const result=editingId?await sb.from('courses').update(c).eq('id',editingId):await sb.from('courses').insert(c);if(result.error){notice('Enregistrement impossible : '+result.error.message);return;}
 window.editingCourseId=null;await renderDashboard();notice(editingId?'Votre formation a été mise à jour.':'Votre formation est publiée. Copiez son lien pour la partager.',true,publicLink('formation',c.slug));
}
function learnerPaymentDetails(course){
 if(!course)return '';
 const operator=course.operator||'',phone=course.pay_phone||'',holder=course.pay_name||'';
 if(!operator&&!phone&&!holder)return '<div class="notice">Les coordonnées de paiement ne sont pas encore renseignées par le formateur. Consultez cette page ultérieurement ou contactez-le.</div>';
 return '<div class="panel" style="margin-top:12px"><h4>Coordonnées de paiement du formateur</h4><p><b>Opérateur :</b> '+esc(operator||'Non précisé')+'</p><p><b>Numéro :</b> '+esc(phone||'Non renseigné')+'</p><p><b>Nom du titulaire :</b> '+esc(holder||'Non renseigné')+'</p><p class="muted smalltext">Effectuez le paiement uniquement sur ces coordonnées, puis transmettez la référence de transaction au formateur si elle vous est demandée.</p></div>';
}
async function renderLearner(root){
 const {data:myData,error}=await sb.from('enrollments').select('*,courses(title,fee,operator,pay_phone,pay_name)').eq('learner_id',current.id).order('created_at',{ascending:false}).limit(100);
 if(error){root.innerHTML='<div class="notice dangerNote">Impossible de charger vos inscriptions.</div>';return;}
 const my=Array.isArray(myData)?myData:[];
 const certResult=my.length?await sb.from('certificates').select('*').in('enrollment_id',my.map(x=>x.id)): {data:[],error:null};
 if(certResult.error){root.innerHTML='<div class="notice dangerNote">Impossible de charger vos attestations.</div>';return;}
 const learnerCertificates=certResult.data||[],valid=my.filter(e=>e.status==='Validée').length,pending=my.filter(e=>e.status==='À vérifier').length;
 root.innerHTML='<div class="personalHub"><div class="personalHubHero"><div><span>VOTRE ESPACE</span><h2>Bienvenue '+esc((profile.full_name||'').split(' ')[0]||'')+' !</h2><p>Retrouvez ici vos formations, le suivi de vos demandes et vos attestations.</p></div><div class="personalHubMark">'+esc((profile.full_name||'F').trim().slice(0,1).toUpperCase())+'</div></div><div class="personalStats"><article><span>Mes formations</span><strong>'+my.length+'</strong><small>Demandes enregistrées</small></article><article><span>Confirmées</span><strong>'+valid+'</strong><small>Inscriptions validées</small></article><article><span>En cours</span><strong>'+pending+'</strong><small>Demandes à vérifier</small></article></div><section class="personalEnrollments"><div class="personalSectionHead"><div><span>MON PARCOURS</span><h3>Mes inscriptions</h3></div><button class="btn light" onclick="showPage(\'home\')">Découvrir les formations ↗</button></div>'+(my.length?my.map(e=>{const cert=learnerCertificates.find(x=>x.enrollment_id===e.id);return '<article class="personalEnrollment"><div class="personalEnrollmentTop"><div><span class="personalCourseLabel">FORMATION</span><h4>'+esc(e.courses?.title||'Formation')+'</h4></div><span class="pill '+(e.status==='Validée'?'ok':e.status==='Refusée'?'no':'pending')+'">'+esc(e.status)+'</span></div><div class="personalEnrollmentMeta"><span>Frais : <b>'+money(e.courses?.fee)+'</b></span><span>Référence : <b>'+esc(e.reference||'Non renseignée')+'</b></span></div>'+(e.status==='À vérifier'?'<div class="personalPaymentNote">'+learnerPaymentDetails(e.courses)+'</div>':'')+(cert?'<button class="btn green small" onclick="printLearnerCertificate(\''+cert.id+'\')">Télécharger mon attestation PDF</button>':'')+'</article>';}).join(''):'<div class="personalEmpty"><div class="personalEmptyIcon">✦</div><h4>Votre parcours commence ici</h4><p>Lorsque vous vous inscrirez à une formation, elle apparaîtra dans cet espace avec son statut et les informations utiles.</p><button class="btn green" onclick="showPage(\'home\')">Voir les formations disponibles</button></div>')+'</section></div>';
}
async function enroll(courseId){
 const {data:c,error}=await sb.from('courses').select('*').eq('id',courseId).eq('status','Publié').single();
 if(error||!c){notice('Formation introuvable.');return;}
 if(c.enrollment_deadline&&new Date(c.enrollment_deadline+'T23:59:59')<new Date()){notice('La date limite des inscriptions est dépassée.');return;}
 const root=document.getElementById('homePage');
 const form=document.getElementById('courseEnrollInline');
 if(form){form.scrollIntoView({behavior:'smooth',block:'center'});return;}
 const panel=document.createElement('section');panel.id='courseEnrollInline';panel.className='panel';panel.style.margin='22px auto';panel.style.maxWidth='760px';
 panel.innerHTML='<h2>Inscription à '+esc(c.title)+'</h2><p>Frais : <b>'+money(c.fee)+'</b>. Choisissez votre mode de paiement et envoyez votre demande ici.</p><form onsubmit="submitEnroll(event,\''+c.id+'\')"><div class="field"><label>Nom complet</label><input id="eName" required></div><div class="field"><label>Téléphone</label><input id="ePhone" type="tel" required></div><div class="field"><label>Adresse e-mail</label><input id="eEmail" type="email" autocomplete="email" required></div><div class="field"><label>Mot de passe pour votre espace apprenant</label><input id="ePassword" type="password" minlength="6" autocomplete="new-password" required></div><div class="field full"><p class="notice">Après votre inscription, vous pourrez vous connecter à votre espace personnel. Le paiement se fait directement auprès du formateur, selon les coordonnées affichées après votre demande.</p></div><div class="field"><label>Référence de transaction (si déjà payé)</label><input id="eRef"></div><div class="field"><label>Message (facultatif)</label><textarea id="eNote"></textarea></div><button class="btn green">Envoyer mon inscription</button></form>';
 root.querySelector('.section')?.appendChild(panel);panel.scrollIntoView({behavior:'smooth',block:'center'});
}
async function submitEnroll(e,cid){
 e.preventDefault();const submit=e.submitter;if(submit)submit.disabled=true;
 try{
  const name=document.getElementById('eName').value.trim(),phone=document.getElementById('ePhone').value.trim(),email=document.getElementById('eEmail').value.trim().toLowerCase(),password=document.getElementById('ePassword')?.value;
  let learnerId=current&&profile?.role==='Apprenant'?current.id:null;
  if(!learnerId){
   if(!password||password.length<6)throw new Error('Choisissez un mot de passe de 6 caractères minimum.');
   const signup=await sb.auth.signUp({email,password,options:{data:{full_name:name,role:'Apprenant',phone},emailRedirectTo:'https://formakect.vercel.app/'}});
   if(signup.error){const message=signup.error.message||'';if(/already registered|user already exists|already been registered/i.test(message))throw new Error('Cette adresse e-mail possède déjà un compte. Fermez ce message, puis utilisez « Se connecter » pour accéder à votre espace personnel.');throw signup.error;}if(!signup.data.user)throw new Error('Création du compte apprenant impossible.');
   let learnerSession=signup.data.session;
   if(!learnerSession){
    const retry=await sb.auth.signInWithPassword({email,password});
    if(retry.error||!retry.data.session){
     const msg=retry.error?.message?.toLowerCase().includes('email not confirmed')?'Ce compte apprenant a été créé avant la désactivation de la confirmation e-mail. La désactivation ne confirme pas rétroactivement les anciens comptes : confirmez-le une fois dans Supabase > Authentication > Users, ou utilisez une nouvelle adresse.':'Aucune session apprenant créée. Cette adresse possède peut-être déjà un compte : connectez-vous d’abord, puis inscrivez-vous à la formation.';
     throw new Error(msg);
    }
    learnerSession=retry.data.session;
   }
   learnerId=learnerSession.user.id;await loadProfile();
   if(profile?.role!=='Apprenant')throw new Error('Cette adresse est déjà associée à un compte professionnel. Utilisez un compte apprenant.');
  }
  const payload={course_id:cid,learner_id:learnerId,guest_name:name,guest_phone:phone,guest_email:email,reference:document.getElementById('eRef').value.trim()||null,note:document.getElementById('eNote').value.trim(),payment_method:'Paiement manuel auprès du formateur',status:'À vérifier'};
  const {data:existingEnrollment,error:lookupError}=await sb.from('enrollments').select('id,status').eq('course_id',cid).eq('learner_id',learnerId).maybeSingle();
  if(lookupError)throw lookupError;
  if(existingEnrollment){await showPage('dashboard');return;}
  const {error}=await sb.from('enrollments').insert(payload);
  if(error){if(error.code==='23505'||/duplicate key|unique constraint/i.test(error.message||''))throw new Error('Vous êtes déjà inscrit à cette formation. Votre demande existe déjà : aucun doublon n’a été créé. Connectez-vous à votre espace personnel pour la retrouver.');throw error;}
  await showPage('dashboard');
 }catch(err){const message=err.message||'Erreur inconnue';if(/duplicate key|unique constraint|enrollments_course_id_learner_id_key/i.test(message)){if(current&&profile?.role==='Apprenant')await showPage('dashboard');else notice('Cette inscription existe déjà. Connectez-vous à votre espace apprenant pour la retrouver.');}else notice('Inscription non envoyée : '+message);}
 finally{if(submit)submit.disabled=false;}
}

async function reviewEnroll(enrollId,status){
 if(!confirm('Confirmer le statut « '+status+' » ? Vérifiez le dépôt dans votre compte Mobile Money avant de valider.'))return;
 const {error}=await sb.from('enrollments').update({status,reviewed_at:new Date().toISOString()}).eq('id',enrollId);if(error){notice(error.message);return;}await renderDashboard();
}
sb.auth.onAuthStateChange((event,session)=>{current=session?.user||null;if(!current)profile=null;syncNav();if(event==='PASSWORD_RECOVERY')showPage('recover');});
(async()=>{
 let confirmationHandled=false;
 try{confirmationHandled=await handleEmailConfirmation();}
 catch(error){console.error('FormaKect: échec du lien de confirmation',error);syncNav();showPageError(document.getElementById('homePage'),'Le lien de confirmation est invalide ou expiré. Vous pouvez vous connecter si votre compte est déjà activé.');confirmationHandled=true;}
 let profileLoadFailed=false;
 try{await loadProfile();}
 catch(error){
  // Une panne de lecture du profil ne doit pas bloquer l'accueil ni les fiches publiques.
  // Les espaces privés restent protégés : on revient à la présentation publique.
  profileLoadFailed=true;
  console.error('FormaKect: profil indisponible, affichage public maintenu',error);
  syncNav();
 }
 if(confirmationHandled){syncNav();await showPage('login');return;}
 try{
  if(await renderPublicDetail())return;
  if(current&&!profileLoadFailed)await showPage('dashboard');
  else if(IS_MARKET_SITE&&new URLSearchParams(location.search).get('account')==='1')await showPage('login');
  else await showPage('home');
 }
 catch(error){console.error('FormaKect: erreur pendant le chargement de la page',error);const home=document.getElementById('homePage');home?.classList.remove('hidden');showPageError(home,'Le chargement a rencontré une erreur temporaire. '+(error?.message||'Vérifiez votre connexion puis réessayez.'));}
})();
