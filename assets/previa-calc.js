/* Previa de Ganancias — motor de cálculo (persona humana y persona jurídica: c.tipo === "pj"). Puro: recibe el cliente y los parámetros, devuelve todo calculado.
   Se puede probar en Node: require("./previa-calc.js") con globalThis.PARAM cargado. */
(function (root) {
  "use strict";
  const r2 = n => Math.round(((+n || 0) + Number.EPSILON) * 100) / 100;
  const n = v => (v == null || v === "" || isNaN(+v)) ? 0 : +v;
  const sum = (arr, f) => (arr || []).reduce((a, x) => a + n(f ? f(x) : x), 0);
  const ymKey = (y, m) => y + "-" + String(m).padStart(2, "0");

  /* IPC con estimación: los meses sin dato se completan con el promedio geométrico de los últimos 12 meses publicados */
  function serieIPC(P) {
    const s = Object.assign({}, P.ipc);
    const keys = Object.keys(s).sort();
    const ult = keys[keys.length - 1], [uy, um] = ult.split("-").map(Number);
    const hace12 = ymKey(um === 12 ? uy : uy - 1, um === 12 ? 12 : um) ;
    const k12 = ymKey(uy - 1, um);
    const prom = s[k12] ? Math.pow(s[ult] / s[k12], 1 / 12) - 1 : 0.02;
    const est = {};
    let y = uy, m = um, v = s[ult];
    for (let i = 0; i < 24; i++) { m++; if (m > 12) { m = 1; y++; } v = v * (1 + prom); s[ymKey(y, m)] = v; est[ymKey(y, m)] = true; }
    return { s, est, prom, ultimo: ult };
  }

  function escala(P, base) {
    if (base <= 0) return { imp: 0, tramo: null };
    const t = P.escala.find(f => base > f[0] && base <= f[1]) || P.escala[P.escala.length - 1];
    return { imp: t[2] + (base - t[4]) * t[3] / 100, tramo: t };
  }

  /* Escala art. 73 (personas jurídicas): se elige por el año de inicio del ejercicio; alícuotas propias del cliente si las cargó */
  function escalaPJ(P, inicio, propias) {
    const E = P.escalasPJ || {}, anios = Object.keys(E).map(Number).sort((a, b) => a - b);
    const ai = +String(inicio).slice(0, 4);
    const anio = anios.filter(a => a <= ai).pop() || anios[0];
    const e = E[anio], t1 = e.tramos[0], t2 = e.tramos[1];
    const al = [0, 1, 2].map(i => { const v = propias && propias[i] != null && propias[i] !== "" && isFinite(+propias[i]) ? +propias[i] : e.alic[i]; return v; });
    const f2 = t1 * al[0] / 100, f3 = f2 + (t2 - t1) * al[1] / 100;
    return { anio, alic: al, propias: al.some((v, i) => v !== e.alic[i]), alicLey: e.alic.slice(), fuera: ai > anios[anios.length - 1] || ai < anios[0],
      escala: [[0, t1, 0, al[0], 0], [t1, t2, f2, al[1], t1], [t2, Infinity, f3, al[2], t2]] };
  }

  function calcular(c, P) {
    const R = { avisos: [], controles: [] };
    const pj = c.tipo === "pj";
    const anio = +c.periodo || P.periodo;
    const IPC = serieIPC(P);
    const ipc = k => IPC.s[k];
    // Cierre del ejercicio: personas humanas siempre diciembre; personas jurídicas, el mes que se cargue
    const mc = pj ? Math.min(12, Math.max(1, Math.round(n(c.cierreMes)) || 12)) : 12;
    const cierre = ymKey(anio, mc), cierreAnt = ymKey(anio - 1, mc);
    const inicio = mc === 12 ? ymKey(anio, 1) : ymKey(anio - 1, mc + 1);
    const mesesEj = []; { let y = +inicio.slice(0, 4), m = +inicio.slice(5); for (let i = 0; i < 12; i++) { mesesEj.push(ymKey(y, m)); m++; if (m > 12) { m = 1; y++; } } }
    R.ejercicio = { pj, mesCierre: mc, cierre, cierreAnt, inicio };
    R.ipc = { prom: IPC.prom, ultimo: IPC.ultimo, coefAnual: ipc(cierre) / ipc(cierreAnt), estimados: Object.keys(IPC.est).filter(k => k <= cierre) };
    if (!ipc(cierreAnt)) R.controles.push("Falta el IPC de " + cierreAnt + " en los parámetros: los coeficientes no son confiables.");
    const coefDesde = k => ipc(k) ? ipc(cierre) / ipc(k) : 1;
    // En personas jurídicas todo es tercera categoría
    const perfil = pj ? Object.assign({}, c.perfil || {}, { explotacion: true, alquileres: false, cuarta: false, trabajaPersonalmente: false }) : (c.perfil || {});

    /* ---------- Holistor ---------- */
    const h = c.hol || { renglones: [] };
    const meses = n(h.meses) || 12;
    const anDato = Math.round(n(c.anualDato)) > 0 ? Math.round(n(c.anualDato)) : 10;
    const anExtra = [1, 2, 3].includes(Math.round(n(c.anualExtra))) ? Math.round(n(c.anualExtra)) : 2;
    const factor = (anDato + anExtra) / anDato;
    const ren = (h.renglones || []).map(x => {
      const base = x.imp != null && x.imp !== "" ? n(x.imp) : n(x.orig);
      const anual = x.sec === "egr" && x.anual;
      const valor = x.incl === false ? 0 : (anual ? base * factor : base);
      return Object.assign({}, x, { base, valor: r2(valor), anualizado: anual });
    });
    R.hol = { renglones: ren, factor, meses, anDato, anExtra };
    const ing = ren.filter(x => x.sec === "ing");
    const egr = ren.filter(x => x.sec === "egr");
    R.ingresosHol = r2(sum(ing, x => x.valor));
    R.otrosIngresos = r2(sum(c.otrosIngresos, x => x.imp));
    R.ventas = r2(R.ingresosHol + R.otrosIngresos);
    const porRubro = {};
    egr.forEach(x => { if (x.incl === false) return; porRubro[x.rubro || "costo"] = (porRubro[x.rubro || "costo"] || 0) + x.valor; });
    R.porRubro = porRubro;
    R.egresosHol = r2(sum(egr, x => (x.rubro === "nodeduc" ? 0 : x.valor)));
    R.noDeducible = r2(porRubro.nodeduc || 0);
    R.gastosDic = r2(sum(c.gastosDic, x => x.imp));
    R.otrosGastos = r2(sum(c.otrosGastos, x => x.imp));
    const cbu = ren.filter(x => x.flag === "cbu");
    const vbu = ren.filter(x => x.flag === "vbu");
    const altasImp = sum((c.bu || {}).altas, x => x.imp), ventasImp = sum((c.bu || {}).ventas, x => x.precio);
    if (cbu.some(x => x.base) && altasImp < sum(cbu, x => x.base) - 1) R.avisos.push("Holistor informa compras de bienes de uso (" + cbu.map(x => x.cod).join(", ") + ") por $ " + fmtN(sum(cbu, x => x.base)) + ": no se toman como gasto; cargalas en Bienes de uso → Altas.");
    if (vbu.some(x => x.base) && ventasImp < sum(vbu, x => x.base) - 1) R.avisos.push("Holistor informa ventas de bienes de uso (" + vbu.map(x => x.cod).join(", ") + ") por $ " + fmtN(sum(vbu, x => x.base)) + ": no van a ingresos; cargalas en Bienes de uso → Ventas.");
    if (h.totIng != null && Math.abs(sum(ing, x => x.orig) - n(h.totIng)) > 1) R.controles.push("La suma de ingresos importados no coincide con el total del archivo de Holistor.");
    if (h.totEgr != null && Math.abs(sum(egr, x => x.orig) - n(h.totEgr)) > 1) R.controles.push("La suma de egresos importados no coincide con el total del archivo de Holistor.");
    const sinRubro = egr.filter(x => x.incl !== false && x.flag !== "cbu" && !x.rubro);
    if (sinRubro.length) R.controles.push("Hay renglones sin rubro: " + sinRubro.map(x => x.cod).join(", ") + ".");

    /* ---------- Existencias ---------- */
    const E = c.exist || {};
    const piz = Object.assign({}, P.pizarra, E.pizarra || {});
    const pct = k => n((E.pctNeto || {})[k] != null ? E.pctNeto[k] : (P.granos[k] || {}).pctNeto);
    const rel = k => n((E.relSem || {})[k] != null ? E.relSem[k] : (P.sementeras[k] || {}).rel);
    const toma = x => (x.toma == null || x.toma === "" ? 100 : n(x.toma)) / 100;
    // Control de unidades: los precios se cargan en $/tn; uno 10 veces más chico que la planilla parece estar en $/qq
    const pareceQQ = (v, ref) => n(v) > 0 && n(ref) > 0 && n(v) < n(ref) * 0.3;
    Object.keys(E.pizarra || {}).forEach(k => { if (pareceQQ(E.pizarra[k], P.pizarra[k])) R.controles.push("Pizarra de " + ((P.granos[k] || {}).nombre || k) + ": $ " + fmtN(E.pizarra[k]) + " parece un precio por quintal. Los precios se cargan en $ por tonelada (1 tn = 10 qq)."); });
    const fijo = x => x.imp != null && x.imp !== "";   // importe único cargado a mano: reemplaza al cálculo
    const ex = { granos: { ei: [], ef: [] }, sementeras: { ei: [], ef: [] }, hacienda: { ei: [], ef: [] } };
    const G = E.granos || {}, S = E.sementeras || {}, HA = E.hacienda || {};
    ex.granos.ei = (G.ei || []).map(x => ({ imp: r2(n(x.imp)) }));
    ex.granos.ef = (G.ef || []).map(x => { const pqq = n(piz[x.grano]) / 10 * pct(x.grano) / 100; return { pqq: r2(pqq), calc: r2(n(x.qq) * pqq), imp: r2((fijo(x) ? n(x.imp) : n(x.qq) * pqq) * toma(x)) }; });
    ex.sementeras.ei = (S.ei || []).map(x => ({ imp: r2(n(x.imp)) }));
    ex.sementeras.ef = (S.ef || []).map(x => { const pha = n(piz.soja) * rel(x.cultivo); return { pha: r2(pha), calc: r2(n(x.ha) * pha), imp: r2((fijo(x) ? n(x.imp) : n(x.ha) * pha) * toma(x)) }; });
    const vb = n(HA.valorBase != null ? HA.valorBase : P.hacienda.valorBase);
    const indBase = n((P.hacienda.cats[P.hacienda.catBase] || {}).ind) || 90;
    ex.hacienda.ei = (HA.ei || []).map(x => ({ imp: r2(n(x.imp)) }));
    ex.hacienda.ef = (HA.ef || []).map(x => {
      const ind = x.ind != null && x.ind !== "" ? n(x.ind) : n((P.hacienda.cats[x.cat] || {}).ind);
      const vc = x.valorCab != null && x.valorCab !== "" ? n(x.valorCab) : vb * ind / indBase;
      return { vc: r2(vc), calc: r2(n(x.cab) * vc), imp: r2((fijo(x) ? n(x.imp) : n(x.cab) * vc) * toma(x)) };
    });
    const M = E.mercaderias || {};
    const tot = (a) => r2(sum(a, x => x.imp));
    ex.tot = {
      granosEI: tot(ex.granos.ei), granosEF: tot(ex.granos.ef), semEI: tot(ex.sementeras.ei), semEF: tot(ex.sementeras.ef),
      hacEI: tot(ex.hacienda.ei), hacEF: tot(ex.hacienda.ef), merEI: r2(n(M.ei)), merEF: r2(n(M.ef))
    };
    ex.tot.EI = r2(ex.tot.granosEI + ex.tot.semEI + ex.tot.hacEI + ex.tot.merEI);
    ex.tot.EF = r2(ex.tot.granosEF + ex.tot.semEF + ex.tot.hacEF + ex.tot.merEF);
    ex.tot.variacion = r2(ex.tot.EF - ex.tot.EI);
    // Comparación de cantidades (qq, ha, cabezas) contra el inicio
    const cmp = (ei, ef, k, q) => { const o = {}; (ei || []).forEach(x => { o[x[k]] = o[x[k]] || [0, 0]; o[x[k]][0] += n(x[q]); }); (ef || []).forEach(x => { o[x[k]] = o[x[k]] || [0, 0]; o[x[k]][1] += n(x[q]); }); return o; };
    ex.cantidades = { granos: cmp(G.ei, G.ef, "grano", "qq"), sementeras: cmp(S.ei, S.ef, "cultivo", "ha"), hacienda: cmp(HA.ei, HA.ef, "cat", "cab") };
    ex.pizarra = piz;
    R.exist = ex;

    /* ---------- Arrendamientos (qq de soja a pizarra llena) ---------- */
    const A = c.arr || {};
    const sojaHoy = (P.pizarraHoy || {}).soja;
    const pS = n(A.precio != null && A.precio !== "" ? A.precio : (sojaHoy || piz.soja)) / 10; // $ por qq (pizarra soja al último cierre)
    if (pareceQQ(A.precio, P.pizarra.soja)) R.controles.push("Arrendamientos: el precio de la soja ($ " + fmtN(A.precio) + ") parece por quintal. Se carga en $ por tonelada (1 tn = 10 qq).");
    (A.contratos || []).forEach(x => { if (pareceQQ(x.precioAnt, P.pizarra.soja)) R.controles.push("Arrendamientos" + (x.arrendador ? " (" + x.arrendador + ")" : "") + ": la soja al cierre anterior ($ " + fmtN(x.precioAnt) + ") parece por quintal. Se carga en $ por tonelada."); });
    const contratos = (A.contratos || []).map(x => {
      const pAnt = n(x.precioAnt) / 10;
      const menosAnt = n(x.factAnt);
      const devNoFact = n(x.qqDevNoFact) * pS;
      const difPagados = n(x.factAnt) - n(x.qqFactAnt) * pAnt;
      const difImpagos = n(x.qqImpagosAnt) * (pS - pAnt);
      const ajuste = -menosAnt + devNoFact + difPagados + difImpagos;
      const gasto = n(x.facturado) + ajuste;
      return { menosAnt: r2(menosAnt), devNoFact: r2(devNoFact), difCot: r2(difPagados + difImpagos), ajuste: r2(ajuste), gasto: r2(gasto), qqEquiv: pS ? r2(gasto / pS) : 0 };
    });
    const arrHol = sum(egr.filter(x => /^ARR/i.test(x.cod) && x.incl !== false), x => x.valor);
    R.arr = {
      precioQQ: r2(pS), contratos,
      menosAnt: r2(sum(contratos, x => x.menosAnt)), devNoFact: r2(sum(contratos, x => x.devNoFact)), difCot: r2(sum(contratos, x => x.difCot)),
      ajuste: r2(sum(contratos, x => x.ajuste)), holistor: r2(arrHol)
    };
    R.arr.modo = A.modo || ((A.contratos || []).length ? "detalle" : "simple");
    // Sin qq devengados cargados no se ajusta nada: queda lo facturado en Holistor
    if (R.arr.modo === "simple" && (n(A.sQqDev) || n(A.sQqAdeud))) {
      // Totales: qq devengados del año a precio de cierre + diferencia de cotización de lo adeudado del año anterior − lo facturado (Holistor ARR)
      const pAnt = n(A.sPrecioAnt) / 10;
      if (pareceQQ(A.sPrecioAnt, P.pizarra.soja)) R.controles.push("Arrendamientos: la soja al cierre anterior ($ " + fmtN(A.sPrecioAnt) + ") parece por quintal. Se carga en $ por tonelada (1 tn = 10 qq).");
      const devengado = n(A.sQqDev) * pS, difCot = n(A.sQqAdeud) * (pS - pAnt);
      if (n(A.sQqAdeud) && !n(A.sPrecioAnt)) R.controles.push("Arrendamientos: hay qq adeudados del año anterior pero falta la soja al cierre anterior para calcular la diferencia de cotización.");
      const gasto = devengado + difCot;
      Object.assign(R.arr, { contratos: [], devengadoSimple: r2(devengado), difCot: r2(difCot), menosAnt: 0, devNoFact: 0, ajuste: r2(gasto - arrHol), qqDev: n(A.sQqDev), qqAdeud: n(A.sQqAdeud), precioAntQQ: r2(pAnt) });
    }
    R.arr.gastoTotal = r2(arrHol + R.arr.ajuste);
    R.arr.qqTotal = pS ? r2(R.arr.gastoTotal / pS) : 0;
    R.arr.qqContratos = R.arr.modo === "simple" ? 0 : r2(sum(A.contratos, x => x.qqAnuales));
    if (R.arr.qqContratos && Math.abs(R.arr.qqTotal - R.arr.qqContratos) / R.arr.qqContratos > 0.15)
      R.controles.push("Arrendamientos: el gasto total equivale a " + fmtN(R.arr.qqTotal, 0) + " qq de soja contra " + fmtN(R.arr.qqContratos, 0) + " qq de los contratos. Revisá la carga.");

    /* ---------- Bienes de uso ---------- */
    const B = c.bu || {};
    const coefAnt = ipc(cierre) / ipc(cierreAnt);
    const anteriores = (B.anteriores || []).map(x => ({ amort: x.baja ? 0 : r2(n(x.amort) * coefAnt) }));
    // Forma por total: amortizaciones del año anterior − las que ya no corresponden (fin de vida útil, venta, etc.), actualizado de punta a punta
    const modoAnt = B.modoAnt || ((B.anteriores || []).length && B.totalAnt == null ? "detalle" : "total");
    const bajasAnt = (B.bajasAnt || []).map(x => r2(n(x.imp)));
    const totAnt = { total: r2(n(B.totalAnt)), bajas: r2(sum(bajasAnt)) };
    totAnt.base = r2(totAnt.total - totAnt.bajas);
    totAnt.amort = r2(Math.max(0, totAnt.base) * coefAnt);
    if (modoAnt === "total" && totAnt.bajas > totAnt.total + 0.005) R.controles.push("Bienes de uso: las bajas ($ " + fmtN(totAnt.bajas) + ") superan el total de amortizaciones del año anterior ($ " + fmtN(totAnt.total) + ").");
    const altas = (B.altas || []).map(x => {
      const k = /^\d{4}-\d{2}$/.test(x.mes || "") ? x.mes : cierre;
      const coef = coefDesde(k);
      const cuota = n(x.vida) > 0 ? n(x.imp) / n(x.vida) : 0;
      return { coef: Math.round(coef * 10000) / 10000, amort: r2(cuota * coef) };
    });
    const ventas = (B.ventas || []).map(x => {
      const k = /^\d{4}-\d{2}$/.test(x.mes || "") ? x.mes : cierre;
      const coef = ipc(k) / ipc(cierreAnt);
      const residual = r2(n(x.residual) * coef);
      const res = r2(n(x.precio) - residual);
      return { coef: Math.round(coef * 10000) / 10000, residual, resultado: res, computa: x.reemplazo ? 0 : res };
    });
    R.bu = {
      coefAnt: Math.round(coefAnt * 10000) / 10000, anteriores, altas, ventas,
      modoAnt, totAnt, amortAnt: modoAnt === "total" ? totAnt.amort : r2(sum(anteriores, x => x.amort)), amortAltas: r2(sum(altas, x => x.amort)),
      resultadoVentas: r2(sum(ventas, x => x.computa)), comprasAnio: r2(sum(B.altas, x => x.imp))
    };
    R.bu.amortTotal = r2(R.bu.amortAnt + R.bu.amortAltas);
    if ((B.ventas || []).some(x => x.reemplazo)) R.avisos.push("Hay ventas de bienes de uso con opción de reemplazo: el resultado no se computa en este ejercicio y se imputa al costo del bien nuevo.");

    /* ---------- Ajuste por inflación ---------- */
    const X = c.axi || {};
    R.axi = { estatico: 0, dinamicoBU: 0, dinamicoRetiros: 0, total: 0, aplica: !!X.aplicar };
    if (X.aplicar) {
      const pnComp = (n(X.activo) - n(X.activoNC)) - (n(X.pasivo) - n(X.pasivoNC));
      R.axi.pn = r2(pnComp);
      R.axi.estatico = r2(-pnComp * (coefAnt - 1));
      R.axi.dinamicoBU = r2(sum(B.altas, x => n(x.imp) * (coefDesde(/^\d{4}-\d{2}$/.test(x.mes || "") ? x.mes : cierre) - 1)));
      let f = 0; mesesEj.forEach(k => { f += coefDesde(k) - 1; }); f /= 12;
      R.axi.factorRetiros = Math.round(f * 10000) / 10000;
      R.axi.dinamicoRetiros = r2(n(X.retiros) * f);
      R.axi.total = r2(R.axi.estatico + R.axi.dinamicoBU + R.axi.dinamicoRetiros);
    }

    /* ---------- Tercera categoría ---------- */
    /* Costo de lo vendido: EI + compras y gastos de producción (incluye el ajuste de arrendamientos) − EF */
    R.cmv = { ei: ex.tot.EI, compras: r2(porRubro.costo || 0), arr: r2(R.arr.ajuste), ef: ex.tot.EF };
    R.cmv.total = r2(R.cmv.ei + R.cmv.compras + R.cmv.arr - R.cmv.ef);
    R.cmv.bruto = r2(R.ventas - R.cmv.total);
    R.tercera = r2(R.ventas - R.egresosHol - R.gastosDic - R.otrosGastos + ex.tot.variacion - R.arr.ajuste - R.bu.amortTotal + R.bu.resultadoVentas + R.axi.total);
    R.hayTercera = !!perfil.explotacion;
    if (!R.hayTercera) R.tercera = 0;

    /* ---------- Primera y cuarta categoría ---------- */
    R.primeraDet = (c.primera || []).map(x => { const g = x.presunto ? n(x.imp) * 0.05 : n(x.gastos); return { gastos: r2(g), neto: r2(n(x.imp) - g) }; });
    R.primera = perfil.alquileres ? r2(sum(R.primeraDet, x => x.neto)) : 0;
    R.cuartaDet = (c.cuarta || []).map(x => ({ neto: r2(n(x.imp) - n(x.aportes)) }));
    const cu = perfil.cuarta ? (c.cuarta || []) : [];
    R.cuarta = perfil.cuarta ? r2(sum(R.cuartaDet, x => x.neto)) : 0;
    R.cuartaSueldo = r2(sum(cu.map((x, i) => x.tipo === "sueldo" ? R.cuartaDet[i].neto : 0)));
    R.cuartaJub = r2(sum(cu.map((x, i) => x.tipo === "jubilacion" ? R.cuartaDet[i].neto : 0)));
    R.ingresosTotales = r2((R.hayTercera ? R.ventas : 0) + (perfil.alquileres ? sum(c.primera, x => x.imp) : 0) + (perfil.cuarta ? sum(cu, x => x.imp) : 0));

    /* ---------- Ganancia neta, quebrantos y deducciones ---------- */
    R.gananciaNeta = r2(R.tercera + R.primera + R.cuarta);
    R.quebrantos = r2(Math.min(n(c.quebrantos), Math.max(0, R.gananciaNeta)));
    R.gnDespuesQuebrantos = r2(R.gananciaNeta - R.quebrantos);
    const D = c.dedGen || {};
    const dg = [];
    if (pj) {
      // Personas jurídicas: sin deducciones personales; donaciones con tope del 5 % de la ganancia neta
      const base5pj = Math.max(0, R.gnDespuesQuebrantos);
      R.base5 = r2(base5pj);
      dg.push({ k: "donaciones", nombre: "Donaciones", pagado: r2(n(D.donaciones)), comp: r2(Math.max(0, Math.min(n(D.donaciones), base5pj * 0.05))), nota: "Tope 5 % de la ganancia neta" });
      R.dedGen = dg; R.dedGenTotal = r2(sum(dg, x => x.comp));
      R.dedPers = []; R.dedPersTotal = 0;
    } else {
    const add = (k, nombre, pagado, comp, nota) => dg.push({ k, nombre, pagado: r2(pagado), comp: r2(Math.max(0, comp)), nota });
    add("autonomos", "Aportes jubilatorios (autónomos / obra social obligatoria)", n(D.autonomos), n(D.autonomos), "Sin tope");
    add("seguroVida", "Primas de seguro de vida", n(D.seguroVida), Math.min(n(D.seguroVida), P.topeSeguroVida), "Tope $ " + fmtN(P.topeSeguroVida));
    add("seguroRetiro", "Planes de seguro de retiro", n(D.seguroRetiro), Math.min(n(D.seguroRetiro), P.topeSeguroRetiro), "Tope $ " + fmtN(P.topeSeguroRetiro));
    add("hipotecarios", "Intereses de créditos hipotecarios", n(D.hipotecarios), Math.min(n(D.hipotecarios), P.topeHipotecarios), "Tope $ " + fmtN(P.topeHipotecarios));
    add("alquiler", "Alquiler de casa habitación", n(D.alquiler), Math.min(n(D.alquiler) * 0.4, P.gni), "40 %, tope GNI");
    add("domestico", "Servicio doméstico", n(D.domestico), Math.min(n(D.domestico), P.gni), "Tope GNI");
    add("educacion", "Gastos de educación", n(D.educacion), Math.min(n(D.educacion), P.topeEducacion), "Tope 40 % GNI");
    add("sepelio", "Gastos de sepelio", n(D.sepelio), Math.min(n(D.sepelio), P.topeSepelio), "Tope $ " + fmtN(P.topeSepelio));
    add("otras", "Otras deducciones", n(D.otras), n(D.otras), "Sin tope");
    const fijas = sum(dg, x => x.comp);
    const base5 = Math.max(0, R.gnDespuesQuebrantos - fijas);
    R.base5 = r2(base5);
    add("prepaga", "Cuotas de medicina prepaga", n(D.prepaga), Math.min(n(D.prepaga), base5 * 0.05), "Tope 5 % de la ganancia neta");
    add("medicos", "Honorarios médicos y paramédicos", n(D.medicos), Math.min(n(D.medicos) * 0.4, base5 * 0.05), "40 %, tope 5 % de la ganancia neta");
    add("donaciones", "Donaciones", n(D.donaciones), Math.min(n(D.donaciones), base5 * 0.05), "Tope 5 % de la ganancia neta");
    R.dedGen = dg;
    R.dedGenTotal = r2(sum(dg, x => x.comp));

    const pe = c.pers || {};
    const dp = [];
    const soloJub = perfil.cuarta && R.cuartaJub > 0 && n(pe.jubEspecifica) > 0;
    const otrasRentas = R.tercera + R.primera + R.cuartaSueldo;
    if (soloJub) {
      dp.push({ nombre: "Deducción específica jubilados (8 haberes mínimos)", imp: r2(Math.min(n(pe.jubEspecifica), R.cuartaJub)) });
      if (otrasRentas > P.gni) R.avisos.push("La deducción específica de jubilados exige no tener otros ingresos mayores a la GNI: este contribuyente tiene otras rentas por $ " + fmtN(otrasRentas) + ".");
    } else dp.push({ nombre: "Ganancia no imponible", imp: P.gni });
    if (pe.conyuge) dp.push({ nombre: "Cónyuge / unión convivencial", imp: P.conyuge * (n(pe.mesesConyuge) || 12) / 12 });
    if (n(pe.hijos)) dp.push({ nombre: "Hijos (" + n(pe.hijos) + (n(pe.pctHijos) && n(pe.pctHijos) !== 100 ? " al " + n(pe.pctHijos) + " %" : "") + ")", imp: P.hijo * n(pe.hijos) * (n(pe.pctHijos) || 100) / 100 });
    if (n(pe.hijosInc)) dp.push({ nombre: "Hijos incapacitados (" + n(pe.hijosInc) + ")", imp: P.hijoInc * n(pe.hijosInc) * (n(pe.pctHijos) || 100) / 100 });
    if (!soloJub) {
      const autonoma = (perfil.explotacion && perfil.trabajaPersonalmente !== false ? Math.max(0, R.tercera) : 0);
      if (autonoma > 0) dp.push({ nombre: "Deducción especial (art. 30 c, ap. 1)", imp: Math.min(P.dedEspAutonomo, autonoma) });
      if (R.cuartaSueldo > 0) dp.push({ nombre: "Deducción especial incrementada (art. 30 c, ap. 2)", imp: Math.min(P.dedEspDependencia, R.cuartaSueldo) });
    }
    if (dp.some(x => /ap\. 1/.test(x.nombre)) && dp.some(x => /ap\. 2/.test(x.nombre))) R.avisos.push("Se computan las dos deducciones especiales (explotación y relación de dependencia): revisá que corresponda.");
    dp.forEach(x => { x.imp = r2(x.imp); });
    R.dedPers = dp;
    R.dedPersTotal = r2(sum(dp, x => x.imp));
    }

    R.gsi = r2(Math.max(0, R.gnDespuesQuebrantos - R.dedGenTotal - R.dedPersTotal));
    let e;
    if (pj) {
      const EP = escalaPJ(P, inicio, c.alicPJ);
      R.escalaPJ = EP;
      e = escala({ escala: EP.escala }, R.gsi);
      if (EP.fuera) R.avisos.push("No hay escala del art. 73 cargada para ejercicios iniciados en " + inicio.slice(0, 4) + ": se usa la de " + EP.anio + ".");
      if (EP.propias) R.avisos.push("Se usan alícuotas propias para este cliente: " + EP.alic.map(pc).join(" % / ") + " % (las vigentes son " + EP.alicLey.map(pc).join(" / ") + " %).");
    } else e = escala(P, R.gsi);
    R.impuesto = r2(e.imp);
    R.tramo = e.tramo;
    R.alicMarginal = e.tramo ? e.tramo[3] : 0;
    R.alicEfectiva = R.gsi > 0 ? R.impuesto / R.gsi : 0;
    R.alicSobreGN = R.gananciaNeta > 0 ? R.impuesto / R.gananciaNeta : 0;

    /* ---------- Pagos a cuenta y saldo ---------- */
    const pg = c.pagos || {};
    R.pagos = { anticipos: n(pg.anticipos), retenciones: n(pg.retenciones), percepciones: n(pg.percepciones), combustibles: n(pg.combustibles), idcb: n(pg.idcb), otros: n(pg.otros) };
    R.pagosTotal = r2(sum(Object.values(R.pagos)));
    R.saldo = r2(R.impuesto - R.pagosTotal);
    if (R.saldo < 0 && (R.pagos.idcb || R.pagos.combustibles)) R.avisos.push("Da saldo a favor y hay pagos a cuenta de impuesto al cheque o combustibles: esos pagos no generan saldo de libre disponibilidad; revisá cuánto es computable.");

    /* ---------- Anticipos del período siguiente ---------- */
    if (pj) {
      const AP = P.anticiposPJ || { cantidad: 9, pct: 11.11 };
      const b = Math.max(0, R.impuesto - R.pagos.retenciones - R.pagos.percepciones - R.pagos.combustibles - R.pagos.idcb - R.pagos.otros);
      R.anticipos = { pj: true, kIPC: 1, actualizar: false, baseSinAct: r2(b), base: r2(b), cantidad: AP.cantidad, pct: AP.pct, cuota: b > 0 ? r2(b * AP.pct / 100) : 0 };
      R.anticipos.total = r2(R.anticipos.cuota * R.anticipos.cantidad);
    } else {
    const kAnt = ipc(cierre) / ipc(ymKey(anio, 6));
    const baseSinAct = Math.max(0, R.impuesto - R.pagos.retenciones - R.pagos.percepciones - R.pagos.combustibles - R.pagos.idcb - R.pagos.otros);
    const actualizar = c.anticiposIPC !== false;
    const base = actualizar ? baseSinAct * kAnt : baseSinAct;
    R.anticipos = { kIPC: Math.round(kAnt * 10000) / 10000, actualizar, baseSinAct: r2(baseSinAct), base: r2(base), cantidad: P.anticipos.cantidad, pct: P.anticipos.pct, cuota: base > P.anticipos.minimo ? r2(base * P.anticipos.pct / 100) : 0 };
    R.anticipos.total = r2(R.anticipos.cuota * R.anticipos.cantidad);
    }

    /* ---------- Comparativo ---------- */
    const ca = c.comp || {};
    const fila = (nombre, act, ant) => ({ nombre, act: r2(act), ant: n(ant), dif: r2(act - n(ant)), pct: n(ant) ? (act - n(ant)) / Math.abs(n(ant)) : null });
    // Existencias: la final del año anterior es la inicial de este ejercicio (no hace falta cargarla)
    const t = ex.tot, filasEx = [];
    if (t.EI || t.EF) {
      [["Granos", t.granosEF, t.granosEI], ["Sementeras", t.semEF, t.semEI], ["Hacienda", t.hacEF, t.hacEI], ["Mercaderías", t.merEF, t.merEI]]
        .filter(x => x[1] || x[2]).forEach(x => filasEx.push(Object.assign(fila("   " + x[0], x[1], x[2]), { sub: true })));
      filasEx.unshift(fila("Existencia final", t.EF, t.EI));
      if (filasEx.length === 2) filasEx.pop(); // un solo rubro: alcanza con el total
    }
    R.comparativo = [
      fila("Ingresos", R.ingresosTotales, ca.ingresos), ...filasEx,
      fila("Utilidad antes de deducciones", R.gananciaNeta, ca.utilidad),
      fila("Ganancia sujeta a impuesto", R.gsi, ca.gsi),
      fila("Impuesto determinado", R.impuesto, ca.impuesto)
    ];
    R.alicEfectivaAnt = n(ca.gsi) ? n(ca.impuesto) / n(ca.gsi) : null;
    return R;
  }

  /* Cuadro de determinación (lo usan la pantalla, el PDF y el Excel): [texto, importe, estilo] */
  function cuadro(c, R, P) {
    const pj = c.tipo === "pj";
    const p = pj ? {} : (c.perfil || {}), pr = R.porRubro, rows = [], neg = v => -(v || 0);
    if (R.hayTercera) {
      rows.push([pj ? "Estado de resultados impositivo" : "Tercera categoría", null, "sub"]);
      rows.push(["Ingresos", R.ventas]);
      // Costo de lo vendido: el detalle va con estilo "det" (informativo, no suma) y el total resta
      const m = R.cmv;
      rows.push(["Existencia inicial", m.ei, "det"]);
      rows.push(["(+) " + P.rubros.costo, m.compras, "det"]);
      if (m.arr) rows.push(["(±) Ajuste de arrendamientos (devengado)", m.arr, "det"]);
      rows.push(["(−) Existencia final", neg(m.ef), "det"]);
      rows.push(["(−) Costo de lo vendido", neg(m.total)]);
      rows.push(["Resultado bruto", m.bruto, "sub"]);
      ["comerc", "admin", "financ"].forEach(k => { if (pr[k]) rows.push(["(−) " + P.rubros[k], neg(pr[k])]); });
      if (R.gastosDic) rows.push(["(−) Gastos de " + MESES[(R.ejercicio.mesCierre || 12) - 1] + " no registrados", neg(R.gastosDic)]);
      if (R.otrosGastos) rows.push(["(−) Otros gastos no registrados", neg(R.otrosGastos)]);
      if (R.bu.amortTotal) rows.push(["(−) Amortizaciones", neg(R.bu.amortTotal)]);
      if (R.bu.resultadoVentas) rows.push(["(±) Resultado venta de bienes de uso", R.bu.resultadoVentas]);
      if (R.axi.aplica) rows.push(["(±) Ajuste por inflación", R.axi.total]);
      rows.push([pj ? "Resultado del ejercicio" : "Resultado de tercera categoría", R.tercera, "sub"]);
    }
    if (p.alquileres) rows.push(["Primera categoría (neta)", R.primera]);
    if (p.cuarta) rows.push(["Cuarta categoría (neta de aportes)", R.cuarta]);
    rows.push(["Ganancia neta", R.gananciaNeta, "tot"]);
    if (R.quebrantos) rows.push(["(−) Quebrantos anteriores", neg(R.quebrantos)]);
    if (pj) { if (R.dedGenTotal) rows.push(["(−) Donaciones (tope 5 %)", neg(R.dedGenTotal)]); }
    else {
      rows.push(["(−) Deducciones generales", neg(R.dedGenTotal)]);
      rows.push(["(−) Deducciones personales", neg(R.dedPersTotal)]);
    }
    rows.push(["Ganancia sujeta a impuesto", R.gsi, "tot"]);
    rows.push(["Impuesto determinado", R.impuesto, "tot"]);
    return rows;
  }

  const pc = v => String(v).replace(".", ",");
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function fmtN(v, d) { return Number(v || 0).toLocaleString("es-AR", { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }); }

  root.PREVIA = { calcular, cuadro, escala, escalaPJ, serieIPC, r2, MESES };
  if (typeof module !== "undefined") module.exports = root.PREVIA;
})(typeof window !== "undefined" ? window : globalThis);
