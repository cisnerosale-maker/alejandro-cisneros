/* Previas de Ganancias — papel de trabajo en PDF (jsPDF) y Excel (SheetJS). */
(function (root) {
  "use strict";
  const LIBS = { jspdf: "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js", xlsx: "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js" };
  const cargadas = {};
  function cargar(nombre, listo) {
    if (listo()) return Promise.resolve();
    if (cargadas[nombre]) return cargadas[nombre];
    cargadas[nombre] = new Promise((ok, mal) => {
      const s = document.createElement("script"); s.src = LIBS[nombre];
      s.onload = () => ok(); s.onerror = () => { delete cargadas[nombre]; mal(new Error("No se pudo cargar el generador. Revisá la conexión a internet.")); };
      document.head.appendChild(s);
    });
    return cargadas[nombre];
  }
  const ESTUDIO = { nombre: "Estudio Cisneros", dom: "Tucumán 488 · Marcos Juárez · Córdoba · Argentina", tel: "Tel. 03472-455112 · Cel. 3472433275 · estudio@estcisneros.com.ar" };
  const fmt = (v, d) => (v == null || v === "" || isNaN(v)) ? "" : (Number(v) || 0).toLocaleString("es-AR", { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
  const pct = (v, d) => v == null || !isFinite(v) ? "-" : fmt(v * 100, d == null ? 2 : d) + " %";
  const dmy = s => s ? String(s).split("-").reverse().join("/") : "";
  const txt = s => String(s == null ? "" : s).replace(/[−–—]/g, "-").replace(/[“”]/g, '"').replace(/…/g, "...").replace(/→/g, "->").replace(/±/g, "+/-");
  const n = v => +v || 0;
  const MES2 = m => String(m || 12).padStart(2, "0");
  const esPJ = c => c.tipo === "pj";
  const perTxt = c => esPJ(c) ? "cierre " + MES2(c.cierreMes) + "/" + (c.periodo || "") : String(c.periodo || "");
  const mesK = k => k ? k.slice(5) + "/" + k.slice(0, 4) : "";
  const pc = v => fmt(v, v % 1 ? 1 : 0);
  const nombreArch = (c, ext) => ([(esPJ(c) ? "Previa Ganancias PJ " + (c.periodo || "") + "-" + MES2(c.cierreMes) : "Previa Ganancias " + (c.periodo || "")), c.nombre, c.cuit].filter(Boolean).join(" - ").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120)) + "." + ext;
  async function logo() {
    try { const r = await fetch("assets/logo.jpg"); if (!r.ok) return null; const b = await r.blob(); return await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(null); fr.readAsDataURL(b); }); } catch (e) { return null; }
  }
  const nomGrano = (P, k) => (P.granos[k] || {}).nombre || k;
  const nomSem = (P, k) => (P.sementeras[k] || {}).nombre || k;
  const nomCat = (P, k) => (P.hacienda.cats[k] || {}).nombre || k;
  const tieneAgro = c => (c.perfil || {}).explotacion && (c.perfil || {}).tipo === "agro";

  /* Datos comunes a PDF y Excel: cada sección es { titulo, cols, filas } (números sin formatear) */
  function secciones(c, R, P) {
    const pj = esPJ(c), S = [], p = pj ? {} : (c.perfil || {}), per = +c.periodo || P.periodo, EJ = R.ejercicio;
    const cuadro = PREVIA.cuadro(c, R, P);
    S.push({ titulo: "Determinación del impuesto " + (pj ? "· ejercicio " + mesK(EJ.inicio) + " a " + mesK(EJ.cierre) : per), cols: [["Concepto", 140], ["Importe", 42, 1]], filas: cuadro.map(([t, v, k]) => k === "det" ? { c: ["      " + t, v], g: true } : { c: [t, v], b: !!k }) });
    S.push({ titulo: "Alícuotas", cols: [["Concepto", 140], ["", 42, 1]], filas: [
      pj && R.escalaPJ ? { c: ["Escala art. 73: ejercicios iniciados desde el 01/01/" + R.escalaPJ.anio + " (alícuotas " + R.escalaPJ.alic.map(pc).join(" / ") + " %)", ""] } : null,
      { c: ["Tramo de la escala", R.tramo ? "fijo $ " + fmt(R.tramo[2]) + " + " + pc(R.tramo[3]) + " %" : "-"] },
      { c: ["Alícuota marginal", pc(R.alicMarginal) + " %"] }, { c: ["Alícuota efectiva (impuesto / ganancia sujeta)", pct(R.alicEfectiva)] }, { c: ["Impuesto / ganancia neta", pct(R.alicSobreGN)] }].filter(Boolean) });
    const pg = R.pagos;
    S.push({ titulo: "Pagos a cuenta y saldo", cols: [["Concepto", 140], ["Importe", 42, 1]], filas: [
      { c: ["Impuesto determinado", R.impuesto] }, { c: ["(-) Anticipos", -pg.anticipos] }, { c: ["(-) Retenciones", -pg.retenciones] }, { c: ["(-) Percepciones", -pg.percepciones] },
      { c: ["(-) Pago a cuenta impuesto combustibles", -pg.combustibles] }, { c: ["(-) Impuesto a los débitos y créditos", -pg.idcb] }, { c: ["(-) Otros pagos a cuenta", -pg.otros] }].filter(f => f.c[1] !== 0 || f.c[0] === "Impuesto determinado").concat([
      { c: [R.saldo >= 0 ? "Saldo a pagar" : "Saldo a favor", Math.abs(R.saldo)], b: true }]) });
    const A = R.anticipos;
    if (pj) S.push({ titulo: "Anticipos del ejercicio que cierra en " + MES2(EJ.mesCierre) + "/" + (per + 1), cols: [["Concepto", 140], ["Importe", 42, 1]], filas: [
      { c: ["Impuesto determinado - retenciones, percepciones y pagos a cuenta", A.base], b: true },
      { c: [A.cantidad + " anticipos del " + fmt(A.pct) + " % (cada uno)", A.cuota] }, { c: ["Total anticipos", A.total], b: true }] });
    else S.push({ titulo: "Anticipos " + (per + 1), cols: [["Concepto", 140], ["Importe", 42, 1]], filas: [
      { c: ["Impuesto determinado - retenciones, percepciones y pagos a cuenta", A.baseSinAct] },
      A.actualizar ? { c: ["Actualización IPC (variación julio a diciembre " + per + ")", fmt(A.kIPC, 4)] } : null,
      { c: ["Base de anticipos", A.base], b: true }, { c: [A.cantidad + " anticipos del " + A.pct + " % (cada uno)", A.cuota] }, { c: ["Total anticipos", A.total], b: true }].filter(Boolean) });
    S.push({ titulo: "Comparativo", cols: [["Concepto", 62], [pj ? MES2(EJ.mesCierre) + "/" + (per - 1) : String(per - 1), 30, 1], [(pj ? MES2(EJ.mesCierre) + "/" + per : per) + " (previa)", 32, 1], ["Diferencia", 32, 1], ["Var. %", 26, 1]], filas: R.comparativo.map(f => ({ c: [f.nombre, f.ant || null, f.act, f.ant ? f.dif : null, f.pct == null ? "-" : fmt(f.pct * 100, 1) + " %"] }))
      .concat([{ c: ["Alícuota efectiva", R.alicEfectivaAnt == null ? "-" : pct(R.alicEfectivaAnt), pct(R.alicEfectiva), "", ""] }]) });

    if (R.hayTercera) {
      const h = c.hol || {}, ren = R.hol.renglones;
      const info = h.archivo ? "Holistor: " + (h.empresa || "") + " · " + dmy(h.desde) + " al " + dmy(h.hasta) + " (" + h.meses + " meses)" : "Sin archivo de Holistor";
      const fila = r => ({ c: [r.cod, r.desc, r.orig, r.flag === "cbu" || r.flag === "vbu" ? "Bienes de uso" : r.sec === "egr" ? (P.rubros[r.rubro] || "") + (r.anualizado ? " · anualizado ÷" + R.hol.anDato + " ×" + (R.hol.anDato + R.hol.anExtra) : "") : (r.incl === false ? "No incluido" : ""), r.flag ? 0 : r.rubro === "nodeduc" ? 0 : r.valor], g: r.incl === false || !!r.flag });
      S.push({ titulo: "Ingresos de la explotación", nota: info, cols: [["Cód.", 14], ["Descripción", 62], ["Holistor", 32, 1], ["Tratamiento", 42, 1], ["Computado", 32, 1]],
        filas: ren.filter(r => r.sec === "ing").map(fila).concat((c.otrosIngresos || []).map(x => ({ c: ["", x.desc || "Otro ingreso", null, "Manual", n(x.imp)] }))).concat([{ c: ["", "Total ingresos", null, "", R.ventas], b: true }]) });
      S.push({ titulo: "Compras y gastos", cols: [["Cód.", 14], ["Descripción", 62], ["Holistor", 32, 1], ["Rubro", 42, 1], ["Computado", 32, 1]],
        filas: ren.filter(r => r.sec === "egr").map(fila)
          .concat((c.gastosDic || []).map(x => ({ c: ["MES", x.desc || "Gasto del último mes", null, "Gastos de " + PREVIA.MESES[EJ.mesCierre - 1], n(x.imp)] })))
          .concat((c.otrosGastos || []).map(x => ({ c: ["OTR", x.desc || "Otro gasto", null, "Otros gastos no registrados", n(x.imp)] })))
          .concat([{ c: ["", "Total compras y gastos", null, "", R.egresosHol + R.gastosDic + R.otrosGastos], b: true }]) });
    }
    if (R.hayTercera && (R.exist.tot.EI || R.exist.tot.EF)) {
      const E = c.exist || {}, X = R.exist, f = [];
      (E.granos && E.granos.ei || []).forEach(x => f.push({ c: ["Inicial", "Granos: " + nomGrano(P, x.grano), fmt(x.qq, 2) + " qq", "", "", n(x.imp)] }));
      (E.granos && E.granos.ef || []).forEach((x, i) => f.push({ c: ["Final", "Granos: " + nomGrano(P, x.grano), fmt(x.qq, 2) + " qq", x.imp != null ? "importe único" : "$ " + fmt(X.granos.ef[i].pqq) + "/qq", fmt(x.toma == null ? 100 : x.toma, 0) + " %", X.granos.ef[i].imp] }));
      (E.sementeras && E.sementeras.ei || []).forEach(x => f.push({ c: ["Inicial", "Sementera: " + nomSem(P, x.cultivo), fmt(x.ha) + " ha", "", "", n(x.imp)] }));
      (E.sementeras && E.sementeras.ef || []).forEach((x, i) => f.push({ c: ["Final", "Sementera: " + nomSem(P, x.cultivo), fmt(x.ha) + " ha", x.imp != null ? "importe único" : "$ " + fmt(X.sementeras.ef[i].pha) + "/ha", fmt(x.toma == null ? 100 : x.toma, 0) + " %", X.sementeras.ef[i].imp] }));
      const haEI = (E.sementeras && E.sementeras.ei || []).reduce((t, x) => t + n(x.ha), 0), haEF = (E.sementeras && E.sementeras.ef || []).reduce((t, x) => t + n(x.ha), 0);
      if (haEI) f.push({ c: ["Inicial", "Sementeras: total hectáreas", fmt(haEI) + " ha", "", "", ""], b: true });
      if (haEF) f.push({ c: ["Final", "Sementeras: total hectáreas", fmt(haEF) + " ha", "", "", ""], b: true });
      (E.hacienda && E.hacienda.ei || []).forEach(x => f.push({ c: ["Inicial", "Hacienda: " + nomCat(P, x.cat), fmt(x.cab, 0) + " cab.", "", "", n(x.imp)] }));
      (E.hacienda && E.hacienda.ef || []).forEach((x, i) => f.push({ c: ["Final", "Hacienda: " + nomCat(P, x.cat), fmt(x.cab, 0) + " cab.", x.imp != null ? "importe único" : "$ " + fmt(X.hacienda.ef[i].vc) + "/cab.", fmt(x.toma == null ? 100 : x.toma, 0) + " %", X.hacienda.ef[i].imp] }));
      if (X.tot.merEI) f.push({ c: ["Inicial", "Mercaderías", "", "", "", X.tot.merEI] });
      if (X.tot.merEF) f.push({ c: ["Final", "Mercaderías", "", "", "", X.tot.merEF] });
      f.push({ c: ["", "Existencia inicial", "", "", "", X.tot.EI], b: true }, { c: ["", "Existencia final", "", "", "", X.tot.EF], b: true }, { c: ["", "Variación", "", "", "", X.tot.variacion], b: true });
      const pz = X.pizarra;
      S.push({ titulo: "Existencias", nota: "Pizarra Rosario $/tn" + (E.pizarraFecha ? " del " + dmy(E.pizarraFecha) : " al " + dmy(P.pizarra.fecha)) + ": " + Object.keys(P.granos).map(k => nomGrano(P, k) + " " + fmt(pz[k], 0)).join(" · ") + (tieneAgro(c) && (c.perfil || {}).ganadera ? " · Vaca base $ " + fmt(E.hacienda && E.hacienda.valorBase != null ? E.hacienda.valorBase : P.hacienda.valorBase) : ""),
        cols: [["", 16], ["Concepto", 54], ["Cantidad", 26, 1], ["Precio", 34, 1], ["Toma", 16, 1], ["Importe", 36, 1]], filas: f });
    }
    if (R.hayTercera && R.arr.modo === "simple" && (R.arr.qqDev || R.arr.qqAdeud)) {
      const A = R.arr;
      S.push({ titulo: "Arrendamientos (simplificado, qq de soja a $ " + fmt(A.precioQQ) + "/qq)", cols: [["Concepto", 140], ["Importe", 42, 1]], filas: [
        { c: ["qq devengados en el año: " + fmt(A.qqDev, 2) + " qq", A.devengadoSimple] },
        A.qqAdeud ? { c: ["Diferencia de cotización de lo adeudado: " + fmt(A.qqAdeud, 2) + " qq x ($ " + fmt(A.precioQQ) + " - $ " + fmt(A.precioAntQQ) + ")", A.difCot] } : null,
        { c: ["Gasto de arrendamientos del año", A.gastoTotal], b: true },
        { c: ["(-) Facturado en el año según Holistor (ARR)", -A.holistor] },
        { c: ["Ajuste al gasto", A.ajuste], b: true }].filter(Boolean) });
    } else if (R.hayTercera && ((c.arr && (c.arr.contratos || []).length) || R.arr.holistor)) {
      const f = (c.arr && c.arr.contratos || []).map((x, i) => { const r = R.arr.contratos[i]; return { c: [x.arrendador || "", fmt(x.qqAnuales, 2), r.menosAnt ? -r.menosAnt : null, r.devNoFact, r.difCot, r.ajuste] }; });
      const nArr = (c.arr && c.arr.contratos || []).length;
      f.push({ c: ["Total (" + nArr + (nArr === 1 ? " arrendador)" : " arrendadores)"), fmt(R.arr.qqContratos, 2), -R.arr.menosAnt, R.arr.devNoFact, R.arr.difCot, R.arr.ajuste], b: true });
      f.push({ c: ["Facturado en el año (Holistor ARR)", "", "", "", "", R.arr.holistor] });
      f.push({ c: ["Gasto de arrendamientos del año", fmt(R.arr.qqTotal, 2) + " qq", "", "", "", R.arr.gastoTotal], b: true });
      S.push({ titulo: "Arrendamientos (qq de soja a $ " + fmt(R.arr.precioQQ) + "/qq)", cols: [["Arrendador", 50], ["qq contrato", 22, 1], ["Fact. años ant.", 28, 1], ["Deveng. no fact.", 28, 1], ["Dif. cotización", 26, 1], ["Ajuste", 28, 1]], filas: f });
    }
    const B = c.bu || {}, RB = R.bu;
    const porTotal = RB.modoAnt === "total";
    if (R.hayTercera && ((porTotal ? (RB.totAnt.total || (B.bajasAnt || []).length) : (B.anteriores || []).length) || (B.altas || []).length || (B.ventas || []).length)) {
      const f = [];
      if (porTotal && RB.totAnt.total) {
        f.push({ c: ["Anterior", "Total de amortizaciones del año anterior", RB.totAnt.total, "", "", ""] });
        const mot = { vida: "fin de vida útil", venta: "venta", otro: "otro" };
        (B.bajasAnt || []).forEach(x => f.push({ c: ["Baja", (x.desc || "") + " (" + (mot[x.motivo] || x.motivo || "") + ")", -n(x.imp), "", "", ""], g: true }));
        f.push({ c: ["Anterior", "Amortizaciones que siguen, actualizadas", RB.totAnt.base, fmt(RB.coefAnt, 4), "", RB.totAnt.amort] });
      }
      if (!porTotal) (B.anteriores || []).forEach((x, i) => f.push({ c: ["Anterior", (x.desc || "") + (x.baja ? " (baja)" : ""), n(x.amort), fmt(RB.coefAnt, 4), "", RB.anteriores[i].amort], g: !!x.baja }));
      (B.altas || []).forEach((x, i) => f.push({ c: ["Alta " + (x.mes ? x.mes.split("-").reverse().join("/") : ""), (x.desc || "") + " · " + (x.vida || "-") + " años", n(x.imp), fmt(RB.altas[i].coef, 4), "", RB.altas[i].amort] }));
      f.push({ c: ["", "Total amortizaciones", "", "", "", RB.amortTotal], b: true });
      (B.ventas || []).forEach((x, i) => f.push({ c: ["Venta " + (x.mes ? x.mes.split("-").reverse().join("/") : ""), (x.desc || "") + (x.reemplazo ? " (reemplazo)" : ""), n(x.precio), fmt(RB.ventas[i].coef, 4), RB.ventas[i].residual, RB.ventas[i].computa] }));
      if ((B.ventas || []).length) f.push({ c: ["", "Resultado computable de ventas", "", "", "", RB.resultadoVentas], b: true });
      S.push({ titulo: "Bienes de uso", nota: "Amortización anterior x IPC " + mesK(EJ.cierreAnt) + " a " + mesK(EJ.cierre) + "; altas desde el mes de compra." + (R.ipc.estimados.length ? " IPC de " + R.ipc.estimados.join(" y ") + " estimado al " + fmt(R.ipc.prom * 100, 2) + " % mensual (promedio 12 meses)." : ""),
        cols: [["", 22], ["Bien", 58], ["Importe base", 30, 1], ["Coef.", 16, 1], ["Residual act.", 26, 1], ["Computa", 30, 1]], filas: f });
    }
    if (R.axi.aplica) {
      const X = R.axi, a = c.axi || {};
      S.push({ titulo: "Ajuste por inflación", cols: [["Concepto", 140], ["Importe", 42, 1]], filas: [
        { c: ["Activo total - no computable", n(a.activo) - n(a.activoNC)] }, { c: ["Pasivo total - no computable", n(a.pasivo) - n(a.pasivoNC)] },
        { c: ["Patrimonio neto computable al inicio", X.pn] }, { c: ["Coeficiente del ejercicio", fmt(R.ipc.coefAnual, 4)] },
        { c: ["Ajuste estático", X.estatico] }, { c: ["Dinámico: compras de bienes de uso", X.dinamicoBU] }, { c: ["Dinámico: " + (pj ? "retiros / dividendos" : "consumo / retiros") + " (coef. medio " + fmt(X.factorRetiros, 4) + ")", X.dinamicoRetiros] },
        { c: ["Ajuste por inflación", X.total], b: true }] });
    }
    if (p.alquileres && (c.primera || []).length) S.push({ titulo: "Primera categoría", cols: [["Inmueble", 70], ["Tipo", 30], ["Cobrado", 28, 1], ["Gastos", 26, 1], ["Neto", 28, 1]],
      filas: c.primera.map((x, i) => ({ c: [x.desc || "", (x.tipo === "alquiler" ? "Alquiler" : "Arrendamiento") + (x.presunto ? " · 5 % presunto" : ""), n(x.imp), R.primeraDet[i].gastos, R.primeraDet[i].neto] })).concat([{ c: ["Total", "", "", "", R.primera], b: true }]) });
    if (p.cuarta && (c.cuarta || []).length) S.push({ titulo: "Cuarta categoría", cols: [["Empleador / caja", 70], ["Tipo", 30], ["Bruto", 28, 1], ["Aportes", 26, 1], ["Neto", 28, 1]],
      filas: c.cuarta.map((x, i) => ({ c: [x.desc || "", x.tipo === "sueldo" ? "Sueldo" : "Jubilación", n(x.imp), n(x.aportes), R.cuartaDet[i].neto] })).concat([{ c: ["Total", "", "", "", R.cuarta], b: true }]) });
    if (pj) {
      S.push({ titulo: "Quebrantos y donaciones", cols: [["Concepto", 140], ["Importe", 42, 1]], filas: [
        { c: ["Quebrantos de ejercicios anteriores computados", R.quebrantos] },
        { c: ["Donaciones pagadas", R.dedGen[0] ? R.dedGen[0].pagado : 0] }, { c: ["Donaciones computables (tope 5 % de la ganancia neta)", R.dedGenTotal] }] });
      return S;
    }
    S.push({ titulo: "Deducciones generales", cols: [["Concepto", 86], ["Pagado", 32, 1], ["Computable", 32, 1], ["Tope", 32, 1]],
      filas: R.dedGen.filter(x => x.pagado).map(x => ({ c: [x.nombre, x.pagado, x.comp, x.nota] })).concat([{ c: ["Total", "", R.dedGenTotal, ""], b: true }]) });
    S.push({ titulo: "Deducciones personales", cols: [["Concepto", 140], ["Importe", 42, 1]], filas: R.dedPers.map(x => ({ c: [x.nombre, x.imp] })).concat(R.quebrantos ? [{ c: ["Quebrantos de años anteriores computados", R.quebrantos] }] : []).concat([{ c: ["Total", R.dedPersTotal], b: true }]) });
    return S;
  }

  /* ---------------- PDF ---------------- */
  async function pdf(c, R, P) {
    await cargar("jspdf", () => root.jspdf && root.jspdf.jsPDF);
    const doc = new root.jspdf.jsPDF({ unit: "mm", format: "a4" });
    const BRAND = [41, 84, 114], SKY = [108, 173, 203], MIST = [214, 233, 241], SUN = [243, 248, 251], INK = [22, 36, 47], MUTED = [82, 104, 122], AMB = [154, 91, 8];
    const L = 14, RR = 196, W = RR - L, BOTTOM = 266, img = await logo();
    let y;
    const cab = () => {
      y = 10; if (img) doc.addImage(img, "JPEG", L, y, 45, 16);
      doc.setTextColor(...BRAND); doc.setFont("helvetica", "bold"); doc.setFontSize(12.5);
      doc.text(esPJ(c) ? "PREVIA GANANCIAS PJ · CIERRE " + MES2(c.cierreMes) + "/" + (c.periodo || "") : "PREVIA DE GANANCIAS " + (c.periodo || ""), RR, y + 5.5, { align: "right" });
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...MUTED);
      doc.text(txt((c.nombre || "") + (esPJ(c) && c.tipoSoc ? " " + c.tipoSoc : "") + (c.cuit ? " · CUIT " + c.cuit : "")), RR, y + 10.5, { align: "right" });
      doc.text("Alejandro O. Cisneros · Contador Público · " + new Date().toLocaleDateString("es-AR"), RR, y + 15, { align: "right" });
      y = 29; doc.setDrawColor(...SKY); doc.setLineWidth(0.7); doc.line(L, y, RR, y); y += 6;
    };
    const nueva = h => { if (y + h > BOTTOM) { doc.addPage(); cab(); } };
    const val = v => typeof v === "number" ? fmt(v) : txt(v);
    cab();
    // Cuadro destacado
    const caja = (x, w, k, v, fill) => { doc.setFillColor(...fill); doc.roundedRect(x, y, w, 15, 1.5, 1.5, "F"); doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(fill === BRAND ? 255 : MUTED[0], fill === BRAND ? 255 : MUTED[1], fill === BRAND ? 255 : MUTED[2]); doc.text(txt(k).toUpperCase(), x + 3, y + 5); doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(...(fill === BRAND ? [255, 255, 255] : INK)); doc.text("$ " + fmt(v, 0), x + 3, y + 12); };
    const w4 = (W - 9) / 4;
    caja(L, w4, esPJ(c) ? "Resultado del ejercicio" : "Ganancia neta", R.gananciaNeta, MIST); caja(L + w4 + 3, w4, "Ganancia sujeta", R.gsi, MIST);
    caja(L + 2 * (w4 + 3), w4, "Impuesto determinado", R.impuesto, BRAND); caja(L + 3 * (w4 + 3), w4, R.saldo >= 0 ? "Saldo a pagar" : "Saldo a favor", Math.abs(R.saldo), MIST);
    y += 22;
    const avisos = R.controles.concat(R.avisos);
    if (avisos.length) {
      doc.setFontSize(8); avisos.forEach(a => { const ls = doc.splitTextToSize(txt(a), W - 6); nueva(ls.length * 3.8 + 2); doc.setFillColor(...AMB); doc.rect(L, y - 3, 1.2, ls.length * 3.8, "F"); doc.setFont("helvetica", "normal"); doc.setTextColor(...INK); doc.text(ls, L + 3.5, y); y += ls.length * 3.8 + 1.5; });
      y += 3;
    }
    secciones(c, R, P).forEach(s => {
      const tot = s.cols.reduce((a, x) => a + x[1], 0), k = W / tot, cols = s.cols.map(x => [x[0], x[1] * k, x[2]]);
      const xs = []; let acc = L; cols.forEach(x => { xs.push(acc); acc += x[1]; });
      nueva(20);
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...BRAND); doc.text(txt(s.titulo).toUpperCase(), L, y); y += 2; doc.setDrawColor(...BRAND); doc.setLineWidth(0.35); doc.line(L, y, RR, y); y += 5;
      if (s.nota) { doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...MUTED); const ls = doc.splitTextToSize(txt(s.nota), W); doc.text(ls, L, y); y += ls.length * 3.4 + 1.5; }
      const lh = 5, head = () => { doc.setFillColor(...BRAND); doc.rect(L, y - 3.6, W, lh, "F"); doc.setFont("helvetica", "bold"); doc.setFontSize(7.8); doc.setTextColor(255, 255, 255); cols.forEach((x, i) => x[0] && doc.text(txt(x[0]), x[2] ? xs[i] + x[1] - 1.5 : xs[i] + 1.5, y, { align: x[2] ? "right" : "left" })); y += lh; };
      if (cols.some(x => x[0])) head();
      s.filas.forEach((f, j) => {
        if (y + lh > BOTTOM) { doc.addPage(); cab(); head(); }
        if (f.b) { doc.setFillColor(...MIST); doc.rect(L, y - 3.6, W, lh, "F"); } else if (j % 2) { doc.setFillColor(...SUN); doc.rect(L, y - 3.6, W, lh, "F"); }
        cols.forEach((x, i) => {
          const v = f.c[i]; if (v == null || v === "") return;
          doc.setFont("helvetica", f.b ? "bold" : "normal"); doc.setFontSize(8.2); doc.setTextColor(...(f.g ? MUTED : INK));
          let t = val(v); const maxw = x[1] - 3; while (doc.getTextWidth(t) > maxw && t.length > 4) t = t.slice(0, -2) + "…".replace("…", ".");
          doc.text(t, x[2] ? xs[i] + x[1] - 1.5 : xs[i] + 1.5, y, { align: x[2] ? "right" : "left" });
        });
        y += lh;
      });
      y += 4;
    });
    if (c.notas) { nueva(14); doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...BRAND); doc.text("NOTAS", L, y); y += 5; doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...INK); doc.splitTextToSize(txt(c.notas), W).forEach(l => { nueva(4.2); doc.text(l, L, y); y += 4.2; }); y += 3; }
    nueva(12); doc.setFont("helvetica", "normal"); doc.setFontSize(7.2); doc.setTextColor(...MUTED);
    doc.splitTextToSize(txt("Previa con datos parciales: es una estimación, no la declaración jurada. " + (esPJ(c) && R.escalaPJ ? "Escala art. 73 para ejercicios iniciados desde el 01/01/" + R.escalaPJ.anio + " (ARCA), alícuotas " + R.escalaPJ.alic.map(pc).join(" / ") + " %; anticipos RG 5685/2025;" : "Escala art. 94 y deducciones del período " + P.periodo + " (ARCA);") + " IPC INDEC hasta " + R.ipc.ultimo + (R.ipc.estimados.length ? ", meses siguientes estimados con el promedio mensual de 12 meses (" + fmt(R.ipc.prom * 100, 2) + " %)" : "") + ". Parámetros verificados el " + dmy(P.verificado) + "."), W).forEach(l => { doc.text(l, L, y); y += 3.4; });
    const pags = doc.getNumberOfPages();
    for (let i = 1; i <= pags; i++) {
      doc.setPage(i); doc.setDrawColor(...SKY); doc.setLineWidth(0.7); doc.line(L, 273, RR, 273);
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...BRAND); doc.text(ESTUDIO.nombre, L, 278);
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.8); doc.setTextColor(...MUTED); doc.text(ESTUDIO.dom, L, 282); doc.text(ESTUDIO.tel, L, 286);
      doc.text("Página " + i + " de " + pags, RR, 286, { align: "right" });
    }
    doc.save(nombreArch(c, "pdf"));
  }

  /* ---------------- Excel ---------------- */
  async function excel(c, R, P) {
    await cargar("xlsx", () => root.XLSX); const X = root.XLSX;
    const N = v => typeof v === "number" ? { v: Math.round(v * 100) / 100, t: "n", z: "#,##0.00" } : (v == null ? "" : v);
    const wb = X.utils.book_new();
    const hoja = (nombre, secs, extra) => {
      const aoa = [["Previa de Ganancias " + (esPJ(c) ? "PJ · " + perTxt(c) + " · " + (c.nombre || "") + (c.tipoSoc ? " " + c.tipoSoc : "") : (c.periodo || "") + " · " + (c.nombre || "")) + (c.cuit ? " · CUIT " + c.cuit : "")], ["Alejandro O. Cisneros · Estudio Cisneros · " + new Date().toLocaleDateString("es-AR")], []];
      (extra || []).forEach(r => aoa.push(r));
      let ancho = [];
      secs.forEach(s => {
        aoa.push([s.titulo.toUpperCase()]); if (s.nota) aoa.push([s.nota]);
        if (s.cols.some(x => x[0])) aoa.push(s.cols.map(x => x[0]));
        s.filas.forEach(f => aoa.push(f.c.map(N)));
        aoa.push([]);
        s.cols.forEach((x, i) => { ancho[i] = Math.max(ancho[i] || 10, Math.round(x[1] / 2.2)); });
      });
      const ws = X.utils.aoa_to_sheet(aoa); ws["!cols"] = ancho.map(w => ({ wch: Math.max(w, 14) })); if (ws["!cols"][0]) ws["!cols"][0].wch = Math.max(ws["!cols"][0].wch, 46);
      X.utils.book_append_sheet(wb, ws, nombre);
    };
    const S = secciones(c, R, P), por = t => S.filter(s => t.some(x => s.titulo.indexOf(x) === 0));
    const av = R.controles.concat(R.avisos).map(a => ["Aviso", a]);
    hoja("Resumen", por(["Determinación", "Alícuotas", "Pagos a cuenta", "Anticipos", "Comparativo"]), av.length ? av.concat([[]]) : null);
    const t3 = por(["Ingresos de", "Compras y gastos"]); if (t3.length) hoja("Ingresos y gastos", t3);
    const ex = por(["Existencias", "Arrendamientos"]); if (ex.length) hoja("Existencias y arrend.", ex);
    const bu = por(["Bienes de uso", "Ajuste por inflación"]); if (bu.length) hoja("Bienes de uso y AXI", bu);
    if (esPJ(c)) hoja("Quebrantos y donaciones", por(["Quebrantos"]));
    else hoja("Rentas y deducciones", por(["Primera", "Cuarta", "Deducciones"]));
    X.writeFile(wb, nombreArch(c, "xlsx"));
  }

  root.PREVIA_EXPORT = { pdf, excel, secciones };
})(window);
