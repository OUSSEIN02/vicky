// À copier dans un Worker Cloudflare. Aucun secret dans ce fichier.
// Variables à créer dans le Worker :
//   ORIGIN (ex : https://moncompte.github.io), ADMIN_UID, FIREBASE_API_KEY,
//   CLOUD_NAME, CLOUD_KEY, CLOUD_SECRET (type "Secret")
export default {
  async fetch(request, env) {
    const headers = {
      "Access-Control-Allow-Origin": env.ORIGIN,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    };
    const reponse = (texte, status) => new Response(texte, { status, headers });
    if (request.method === "OPTIONS") return new Response(null, { headers });
    if (request.method !== "POST") return reponse("Méthode refusée", 405);

    // 1. Vérifier que la demande vient bien de l'administrateur
    const idToken = (request.headers.get("Authorization") || "").replace("Bearer ", "");
    const verif = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    const compte = verif.ok ? await verif.json() : null;
    if (compte?.users?.[0]?.localId !== env.ADMIN_UID) return reponse("Non autorisé", 403);

    // 2. Signer et envoyer la suppression à Cloudinary
    const { publicId } = await request.json();
    if (!publicId) return reponse("publicId manquant", 400);
    const timestamp = Math.floor(Date.now() / 1000);
    const aSigner = `invalidate=true&public_id=${publicId}&timestamp=${timestamp}${env.CLOUD_SECRET}`;
    const hash = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(aSigner));
    const signature = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");

    const data = new URLSearchParams({ public_id: publicId, timestamp, invalidate: "true", api_key: env.CLOUD_KEY, signature });
    const rep = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUD_NAME}/image/destroy`, { method: "POST", body: data });
    const resultat = await rep.json();
    return ["ok", "not found"].includes(resultat.result) ? reponse("Supprimé", 200) : reponse("Échec Cloudinary", 502);
  },
};
