const CONFIG = window.VICKLUX;
const $ = (id) => document.getElementById(id);
const info = (t) => ($("info").textContent = t);
const sur = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fcfa = (n) => (n == null ? "Sur demande" : Number(n).toLocaleString("fr-FR") + " FCFA");
let articles = [];
let api; // { ajouter, modifier, supprimer }

// ---------- Affichage ----------
function tableau(liste, actions) {
  if (!liste.length) return "<tr><td>Aucun article.</td></tr>";
  return `<tr><th>Photo</th><th>Nom</th><th>Catégorie</th><th>Prix</th><th>État</th>${actions ? "<th>Actions</th>" : ""}</tr>` +
    liste.map((a) => {
      const visible = a.disponible !== false;
      return `<tr data-id="${sur(a.id)}"><td><img src="${sur(a.imageUrl)}" alt=""></td><td>${sur(a.nom)}</td>
        <td>${sur(a.categorie)}</td><td>${fcfa(a.prix)}</td>
        <td><span class="badge ${visible ? "" : "off"}">${visible ? "Visible" : "Masqué"}</span></td>
        ${actions ? `<td><button data-act="voir">${visible ? "Masquer" : "Afficher"}</button><button data-act="edit">Modifier</button><button data-act="suppr" class="danger">Supprimer</button></td>` : ""}</tr>`;
    }).join("");
}

function afficher() {
  const visibles = articles.filter((a) => a.disponible !== false).length;
  $("stats").innerHTML = [["Articles", articles.length], ["Visibles", visibles], ["Masqués", articles.length - visibles],
    ["Catégories", new Set(articles.map((a) => a.categorie)).size]]
    .map(([t, n]) => `<div class="box"><span>${t}</span><b>${n}</b></div>`).join("");
  $("recent").innerHTML = tableau(articles.slice(0, 5), false);
  const q = $("search").value.toLowerCase(), c = $("filter").value;
  $("list").innerHTML = tableau(articles.filter((a) => a.nom.toLowerCase().includes(q) && (!c || a.categorie === c)), true);
}

function ouvrir(vue) {
  document.querySelectorAll("main section").forEach((s) => (s.hidden = s.id !== vue));
  document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === vue));
  $("title").textContent = { dashboard: "Tableau de bord", articles: "Articles", ajout: "Ajouter un article" }[vue];
  $("sidebar").classList.remove("open");
}

// ---------- Interactions ----------
document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => ouvrir(b.dataset.view)));
$("menu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
$("search").addEventListener("input", afficher);
$("filter").addEventListener("change", afficher);

$("add").elements.photos.addEventListener("change", (e) => {
  $("preview").innerHTML = [...e.target.files].map((f) => `<img src="${URL.createObjectURL(f)}" alt="">`).join("");
});

$("add").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target, f = form.elements, bouton = form.querySelector("button");
  const photos = [...f.photos.files], nom = f.nom.value.trim();
  bouton.disabled = true;
  try {
    for (const [i, photo] of photos.entries()) {
      info(`Envoi ${i + 1} sur ${photos.length}…`);
      await api.ajouter({
        nom: photos.length > 1 ? `${nom} ${i + 1}` : nom, categorie: f.categorie.value,
        prix: f.prix.value === "" ? null : Number(f.prix.value), disponible: true,
      }, photo);
    }
    form.reset(); $("preview").innerHTML = "";
    info("Publication terminée."); ouvrir("articles");
  } catch { info("Envoi interrompu. Vérifiez la liste avant de réessayer."); }
  bouton.disabled = false;
});

let enCours;
$("list").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const a = articles.find((x) => x.id === b.closest("tr").dataset.id);
  try {
    if (b.dataset.act === "voir") await api.modifier(a.id, { disponible: a.disponible === false });
    if (b.dataset.act === "suppr" && confirm(`Supprimer « ${a.nom} » ?`)) await api.supprimer(a.id);
    if (b.dataset.act === "edit") {
      enCours = a.id;
      const f = $("edit").querySelector("form").elements;
      f.nom.value = a.nom; f.categorie.value = a.categorie; f.prix.value = a.prix ?? "";
      $("edit").returnValue = ""; $("edit").showModal();
    }
  } catch { info("Action refusée."); }
});

$("edit").addEventListener("close", async () => {
  if ($("edit").returnValue !== "ok") return;
  const f = $("edit").querySelector("form").elements;
  try {
    await api.modifier(enCours, { nom: f.nom.value.trim(), categorie: f.categorie.value, prix: f.prix.value === "" ? null : Number(f.prix.value) });
    info("Modification enregistrée.");
  } catch { info("Modification refusée."); }
});

// ---------- Données ----------
// Sans configuration : démonstration, rien n'est enregistré
function demo() {
  articles = [["Médaillon argenté", "collier", "medaillon"], ["Jonc noir gravé", "bracelet", "jonc"], ["Bagues gravées", "bague", "bagues"]]
    .map(([nom, categorie, img], i) => ({ id: "d" + i, nom, categorie, prix: 7000, disponible: true, imageUrl: `../images/${img}.jpg` }));
  api = {
    ajouter: async (a, photo) => { articles.unshift({ ...a, id: "d" + Date.now() + Math.random(), imageUrl: URL.createObjectURL(photo) }); afficher(); },
    modifier: async (id, v) => { Object.assign(articles.find((a) => a.id === id), v); afficher(); },
    supprimer: async (id) => { articles = articles.filter((a) => a.id !== id); afficher(); },
  };
  $("app").hidden = false;
  $("logout").hidden = true;
  $("user").textContent = "Mode démo";
  info("Mode démo : rien n’est enregistré. Remplissez config.js pour activer l’administration.");
  afficher();
}

async function demarrer() {
  if (!CONFIG.firebase.apiKey || !CONFIG.cloudinary.cloudName) return demo();
  const base = "https://www.gstatic.com/firebasejs/12.16.0/";
  const { initializeApp } = await import(base + "firebase-app.js");
  const A = await import(base + "firebase-auth.js");
  const F = await import(base + "firebase-firestore.js");
  const app = initializeApp(CONFIG.firebase);
  const auth = A.getAuth(app), db = F.getFirestore(app);
  const col = F.collection(db, "articles");

  api = {
    async ajouter(article, photo) {
      const data = new FormData();
      data.append("file", photo);
      data.append("upload_preset", CONFIG.cloudinary.uploadPreset);
      const rep = await fetch(`https://api.cloudinary.com/v1_1/${CONFIG.cloudinary.cloudName}/image/upload`, { method: "POST", body: data });
      if (!rep.ok) throw new Error("photo");
      const photoInfo = await rep.json();
      await F.addDoc(col, { ...article, imageUrl: photoInfo.secure_url, publicId: photoInfo.public_id, createdAt: F.serverTimestamp() });
    },
    modifier: (id, v) => F.updateDoc(F.doc(db, "articles", id), v),
    async supprimer(id) {
      // 1. la photo (via le Worker), 2. la fiche seulement si la photo est supprimée
      const a = articles.find((x) => x.id === id);
      const publicId = a.publicId ||
        decodeURIComponent(a.imageUrl.split("/upload/")[1].replace(/^v\d+\//, "").replace(/\.[^./]+$/, ""));
      const rep = await fetch(CONFIG.suppression, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await auth.currentUser.getIdToken()}` },
        body: JSON.stringify({ publicId }),
      });
      if (!rep.ok) throw new Error("photo");
      await F.deleteDoc(F.doc(db, "articles", id));
    },
  };

  let stop;
  A.onAuthStateChanged(auth, (user) => {
    $("loginView").hidden = !!user;
    $("app").hidden = !user;
    stop?.();
    stop = null;
    if (!user) { articles = []; return afficher(); }
    $("user").textContent = user.email;
    stop = F.onSnapshot(F.query(col, F.orderBy("createdAt", "desc")), (snap) => {
      articles = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      afficher();
    }, () => info("Accès refusé : vérifiez les règles Firestore."));
  });

  $("login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    $("loginError").textContent = "";
    try { await A.signInWithEmailAndPassword(auth, f.email.value, f.password.value); }
    catch { $("loginError").textContent = "Email ou mot de passe incorrect."; }
  });
  $("logout").addEventListener("click", () => A.signOut(auth));
}
demarrer().catch(() => {
  $("loginView").hidden = false;
  $("loginError").textContent = "Connexion à Firebase impossible.";
});
