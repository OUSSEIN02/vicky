// Réglages (numéro WhatsApp, Firebase) : voir config.js
const CONFIG = window.VICKLUX;

// Articles affichés tant que Firebase n’est pas configuré
let PRODUITS = [
  { nom: "Pendentifs dorés", cat: "collier", prix: 7000, img: "images/pendentifs.jpg" },
  { nom: "Médaillon argenté", cat: "collier", prix: 7000, img: "images/medaillon.jpg" },
  { nom: "Plaques noire et argent", cat: "collier", prix: 7000, img: "images/plaques.jpg" },
  { nom: "Sautoirs dorés", cat: "collier", prix: 7000, img: "images/sautoirs.jpg" },
  { nom: "Collier à plaque homme", cat: "collier", prix: 7000, img: "images/collier_homme.jpg" },
  { nom: "Collier à pendentif noir", cat: "collier", prix: 7000, img: "images/collier_femme.jpg" },
  { nom: "Jonc noir gravé", cat: "bracelet", prix: 7000, img: "images/jonc.jpg" },
  { nom: "Bagues gravées", cat: "bague", prix: 7000, img: "images/bagues.jpg" },
];
// ======================

const $ = (id) => document.getElementById(id);
const fcfa = (n) => (n == null ? "Prix sur demande" : n.toLocaleString("fr-FR") + " FCFA");
const sur = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let categorie = "all", prix = null;

const lien = (texte) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texte)}`;

function message(p) {
  const lignes = ["Bonjour Vicklux, je souhaite commander :", `• Article : ${p.nom}`,
    `• Catégorie : ${p.cat}`, `• Prix : ${fcfa(p.prix)}`];
  const photo = new URL(p.img, location.href);
  if (photo.protocol.startsWith("http")) lignes.push(`• Photo : ${photo.href}`);
  return lignes.join("\n");
}

function afficher() {
  const liste = PRODUITS.filter((p) =>
    (categorie === "all" || p.cat === categorie) && (!prix || p.prix === prix));
  $("status").textContent = liste.length ? "" : "Aucun article pour le moment.";
  $("grid").innerHTML = liste.map((p) => `
    <article class="product-card">
      <img src="${sur(p.img)}" alt="${sur(p.nom)}">
      <div class="product-body">
        <h3>${sur(p.nom)}</h3>
        <p class="price">${fcfa(p.prix)}</p>
        <a class="order" target="_blank" rel="noopener" href="${lien(message(p))}">Commander</a>
      </div>
    </article>`).join("");
}

// Filtre par prix : visible seulement s'il y a plusieurs prix
function filtresPrix() {
  const valeurs = [...new Set(PRODUITS.filter((p) => categorie === "all" || p.cat === categorie).map((p) => p.prix).filter((v) => v != null))];
  $("priceFilters").innerHTML = categorie !== "all" && valeurs.length > 1
    ? valeurs.sort((a, b) => a - b).map((v) => `<button data-prix="${v}">${fcfa(v)}</button>`).join("") : "";
}

$("filters").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  categorie = b.dataset.filter; prix = null;
  [...$("filters").children].forEach((x) => x.classList.toggle("is-active", x === b));
  filtresPrix(); afficher();
});

$("priceFilters").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  prix = prix === +b.dataset.prix ? null : +b.dataset.prix;
  [...$("priceFilters").children].forEach((x) => x.classList.toggle("is-active", +x.dataset.prix === prix));
  afficher();
});

// Sans numéro, on prévient au lieu d'ouvrir un lien cassé
document.addEventListener("click", (e) => {
  if (CONFIG.whatsapp || !e.target.closest(".order, .contact-link")) return;
  e.preventDefault();
  alert("Le numéro WhatsApp n’est pas encore renseigné (config.js).");
});

$("navToggle").addEventListener("click", () => {
  const ouvert = $("mainNav").classList.toggle("is-open");
  $("navToggle").setAttribute("aria-expanded", ouvert);
});
$("mainNav").addEventListener("click", () => $("mainNav").classList.remove("is-open"));

document.querySelectorAll(".contact-link").forEach((a) => (a.href = lien("Bonjour Vicklux !")));
$("year").textContent = new Date().getFullYear();
// Chargement : Firebase si configuré, sinon la liste ci-dessus
async function charger() {
  if (!CONFIG.firebase.apiKey) return afficher();
  PRODUITS = [];
  $("status").textContent = "Chargement des articles…";
  try {
    const base = "https://www.gstatic.com/firebasejs/12.16.0/";
    const { initializeApp } = await import(base + "firebase-app.js");
    const fs = await import(base + "firebase-firestore.js");
    const db = fs.getFirestore(initializeApp(CONFIG.firebase));
    fs.onSnapshot(fs.query(fs.collection(db, "articles"), fs.orderBy("createdAt", "desc")), (snap) => {
      PRODUITS = snap.docs.map((d) => d.data()).filter((a) => a.disponible !== false)
        .map((a) => ({ nom: a.nom, cat: a.categorie, prix: a.prix, img: a.imageUrl }));
      filtresPrix(); afficher();
    }, () => ($("status").textContent = "Impossible de charger les articles."));
  } catch {
    $("status").textContent = "Impossible de charger les articles.";
  }
}
charger();
