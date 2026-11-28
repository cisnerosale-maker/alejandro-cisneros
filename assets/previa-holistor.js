/* Importa el "Resumen de Compras y Ventas - Importes netos" de Holistor (.xls/.xlsx).
   Recibe las filas de la hoja (array de arrays) y devuelve los renglones listos para clasificar. */
(function (root) {
  "use strict";
  const num = v => {
    if (typeof v === "number") return v;
    const s = String(v == null ? "" : v).trim().replace(/\s/g, "");
    if (!s) return 0;
    const t = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
    const x = parseFloat(t); return isFinite(x) ? x : 0;
  };
  const txt = v => String(v == null ? "" : v).trim();

  function parseHolistor(rows, P, rubrosCliente) {
    const out = { empresa: "", desde: "", hasta: "", meses: 12, totIng: null, totEgr: null, renglones: [] };
    let sec = null, colTot = -1, colsMes = [];
    rows.forEach((r, i) => {
      if (!r) return;
      const a = txt(r[0]);
      if (/^EMPRESA:?$/i.test(a)) { out.empresa = txt(r.slice(1).find(x => txt(x))); return; }
      if (/^PERIODO:?$/i.test(a)) {
        const p = txt(r.slice(1).find(x => txt(x)));
        const m = p.match(/(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2})\/(\d{2})\/(\d{4})/);
        if (m) {
          out.desde = m[3] + "-" + m[2] + "-" + m[1]; out.hasta = m[6] + "-" + m[5] + "-" + m[4];
          out.meses = (+m[6] - +m[3]) * 12 + (+m[5] - +m[2]) + 1;
        }
        return;
      }
      const it = r.findIndex(x => /^TOTALES$/i.test(txt(x)));
      if (it > 0 && !a) { colTot = it; colsMes = []; for (let k = 1; k < it; k++) if (txt(r[k])) colsMes.push(k); return; }
      if (/^INGRESOS/i.test(a)) { sec = "ing"; return; }
      if (/^EGRESOS/i.test(a)) { sec = "egr"; return; }
      if (/^TOTALES:?$/i.test(a)) { const t = num(r[colTot >= 0 ? colTot : r.length - 1]); if (sec === "ing") out.totIng = t; else if (sec === "egr") out.totEgr = t; return; }
      if (/^DIFERENCIA/i.test(a)) return;
      const m = a.match(/^([A-Z0-9]{1,6})\s*-\s*(.+)$/i);
      if (!m || !sec) return;
      const cod = m[1].toUpperCase(), desc = m[2].trim();
      const tot = colTot >= 0 ? num(r[colTot]) : num(r[r.length - 1]);
      const mensual = colsMes.map(k => num(r[k]));
      let flag = null, rubro = null, incl = true;
      if (sec === "egr" && (P.codBienUsoCompra.includes(cod) || /bienes? de uso/i.test(desc))) { flag = "cbu"; incl = false; }
      if (sec === "ing" && (P.codBienUsoVenta.includes(cod) || /bienes? de uso|bien de uso/i.test(desc))) { flag = "vbu"; incl = false; }
      if (sec === "egr" && !flag) rubro = (rubrosCliente && rubrosCliente[cod]) || P.codigos[cod] || "costo";
      out.renglones.push({ id: sec + "-" + cod + "-" + i, sec, cod, desc, orig: Math.round(tot * 100) / 100, mensual, rubro, flag, anual: false, incl, imp: null });
    });
    if (!out.renglones.length) throw new Error("No se encontraron renglones: ¿es el Resumen de Compras y Ventas de Holistor?");
    return out;
  }

  root.HOLISTOR = { parseHolistor };
  if (typeof module !== "undefined") module.exports = root.HOLISTOR;
})(typeof window !== "undefined" ? window : globalThis);
