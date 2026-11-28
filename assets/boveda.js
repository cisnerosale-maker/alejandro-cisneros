/* Bóveda cifrada: todos los datos de la web viven cifrados con la contraseña de Alejandro.
   PBKDF2-SHA256 (310.000 iteraciones) → AES-GCM 256. Sin la contraseña los datos no se pueden leer, ni acá ni en GitHub. */
(function (root) {
  "use strict";
  const LS = "ac.boveda", KS = "ac.k", ITER = 310000;
  const OWNER = "cisnerosale-maker", REPO = "alejandro-cisneros", RUTA = "data/boveda.enc.json";
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = u => { let s = ""; const a = new Uint8Array(u); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let clave = null, sal = null;

  async function derivar(pass, salt) {
    const base = await crypto.subtle.importKey("raw", te.encode(pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, base, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  }
  async function cifrar(obj, key, salt) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(JSON.stringify(obj)));
    return { v: 1, app: "alejandro-cisneros", alg: "AES-GCM", kdf: "PBKDF2-SHA256", iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct), actualizado: new Date().toISOString() };
  }
  async function descifrar(env, key) {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(env.iv) }, key, unb64(env.ct));
    return JSON.parse(td.decode(pt));
  }
  const valido = env => env && env.v === 1 && env.salt && env.iv && env.ct;
  const leerLocal = () => { try { return JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) { return null; } };

  async function recordarClave(recordar) {
    const raw = b64(await crypto.subtle.exportKey("raw", clave));
    const v = JSON.stringify({ k: raw, s: b64(sal) });
    try { sessionStorage.setItem(KS, v); } catch (e) {}
    try { if (recordar) localStorage.setItem(KS, v); else localStorage.removeItem(KS); } catch (e) {}
  }

  const B = {
    existe: () => valido(leerLocal()),
    abierta: () => !!clave,
    // Reabre sin pedir contraseña si quedó la clave de esta sesión (o "recordar en este equipo")
    async reabrir() {
      let v = null;
      try { v = JSON.parse(sessionStorage.getItem(KS) || localStorage.getItem(KS) || "null"); } catch (e) {}
      const env = leerLocal();
      if (!v || !valido(env) || v.s !== env.salt) return null;
      try {
        const key = await crypto.subtle.importKey("raw", unb64(v.k), "AES-GCM", true, ["encrypt", "decrypt"]);
        const datos = await descifrar(env, key);
        clave = key; sal = unb64(env.salt); return datos;
      } catch (e) { return null; }
    },
    async crear(pass, datos, recordar) {
      sal = crypto.getRandomValues(new Uint8Array(16));
      clave = await derivar(pass, sal);
      await B.guardar(datos); await recordarClave(recordar);
      return datos;
    },
    async abrir(pass, recordar) {
      const env = leerLocal();
      if (!valido(env)) throw new Error("No hay datos guardados en este equipo.");
      const s = unb64(env.salt), key = await derivar(pass, s);
      let datos;
      try { datos = await descifrar(env, key); } catch (e) { throw new Error("Contraseña incorrecta."); }
      clave = key; sal = s; await recordarClave(recordar);
      return datos;
    },
    // Abre un archivo cifrado (respaldo o GitHub) con su contraseña y lo adopta como bóveda local
    async abrirArchivo(env, pass, recordar) {
      if (!valido(env)) throw new Error("El archivo no es una copia cifrada de esta web.");
      const s = unb64(env.salt), key = await derivar(pass, s);
      let datos;
      try { datos = await descifrar(env, key); } catch (e) { throw new Error("Contraseña incorrecta para ese archivo."); }
      clave = key; sal = s; await B.guardar(datos); await recordarClave(recordar);
      return datos;
    },
    // Descifra un archivo con la clave abierta; si es de otra contraseña, pide la contraseña (pass)
    async leerArchivo(env, pass) {
      if (!valido(env)) throw new Error("El archivo no es una copia cifrada de esta web.");
      if (clave && env.salt === b64(sal)) { try { return await descifrar(env, clave); } catch (e) {} }
      if (!pass) { const err = new Error("PIDE_PASS"); err.code = "PIDE_PASS"; throw err; }
      try { return await descifrar(env, await derivar(pass, unb64(env.salt))); } catch (e) { throw new Error("Contraseña incorrecta para ese archivo."); }
    },
    async guardar(datos) {
      if (!clave) throw new Error("La bóveda está cerrada.");
      const env = await cifrar(datos, clave, sal);
      localStorage.setItem(LS, JSON.stringify(env));
      return env;
    },
    async cambiarPass(nueva, datos, recordar) { return B.crear(nueva, datos, recordar); },
    cerrar() { clave = null; sal = null; try { sessionStorage.removeItem(KS); localStorage.removeItem(KS); } catch (e) {} },
    copiaCifrada: () => leerLocal(),

    /* ---------- GitHub ---------- */
    async traerGitHub() {
      const urls = ["data/boveda.enc.json?t=" + Date.now(), `https://raw.githubusercontent.com/${OWNER}/${REPO}/main/${RUTA}?t=${Date.now()}`];
      for (const u of urls) {
        try { const r = await fetch(u, { cache: "no-store" }); if (r.ok) { const j = await r.json(); if (valido(j)) return j; } } catch (e) {}
      }
      throw new Error("No hay copia en GitHub todavía (o no se pudo leer).");
    },
    async subirGitHub(token) {
      const env = leerLocal();
      if (!valido(env)) throw new Error("No hay datos para subir.");
      const api = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${RUTA}`;
      const h = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
      let sha;
      const g = await fetch(api + "?ref=main", { headers: h, cache: "no-store" });
      if (g.ok) sha = (await g.json()).sha; else if (g.status !== 404) throw new Error("GitHub respondió " + g.status + " (revisá el token).");
      const body = { message: "Datos cifrados " + new Date().toLocaleString("es-AR"), content: btoa(unescape(encodeURIComponent(JSON.stringify(env, null, 1)))), branch: "main" };
      if (sha) body.sha = sha;
      const p = await fetch(api, { method: "PUT", headers: h, body: JSON.stringify(body) });
      if (!p.ok) throw new Error("GitHub respondió " + p.status + " al subir.");
      return true;
    }
  };
  root.BOVEDA = B;
})(window);
