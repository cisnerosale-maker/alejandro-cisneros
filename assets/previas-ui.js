/* Previas de Ganancias — pantalla. Los datos viven en la bóveda cifrada (boveda.js); el cálculo está en previa-calc.js. */
(function () {
  "use strict";
  const P0 = window.PARAM;
  let D = null, C = null, R = null, HOY = null, MODO = "ph";
  const esPJ = () => !!C && C.tipo === "pj";
  const tipoDe = c => c && c.tipo === "pj" ? "pj" : "ph";
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const mm = m => String(m).padStart(2, "0");
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (v, d) => (v == null || v === "" || isNaN(v)) ? "" : (Number(v) || 0).toLocaleString("es-AR", { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
  const fmtP = (v, d) => v == null || !isFinite(v) ? "—" : fmt(v * 100, d == null ? 2 : d) + " %";
  const dmy = s => s ? s.split("-").reverse().join("/") : "";
  const mesTxt = k => { if (!k) return ""; const [y, m] = k.split("-"); return ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][+m - 1] + "-" + y.slice(2); };
  function parseNum(s) {
    s = String(s == null ? "" : s).trim().replace(/[\s$%]/g, "");
    if (!s) return "";
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const x = parseFloat(s); return isFinite(x) ? x : "";
  }
  const get = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
  function set(o, p, v) {
    const ks = p.split("."), last = ks.pop();
    const t = ks.reduce((a, k) => (a[k] == null || typeof a[k] !== "object") ? (a[k] = {}) : a[k], o);
    if (v === "" || v == null) delete t[last]; else t[last] = v;
  }
  const arr = (o, p) => { let a = get(o, p); if (!Array.isArray(a)) { a = []; set(o, p, a); } return a; };
  function toast(msg, ms) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; t.setAttribute("role", "status");
    document.body.appendChild(t); setTimeout(() => t.remove(), ms || 3200);
  }

  /* ---------------- Datos y clientes ---------------- */
  const datosVacios = () => ({ v: 1, clientes: {}, actual: null, config: {} });
  function clienteNuevo(nombre, tipo) {
    const ahora = new Date().toISOString();
    const c = {
      id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nombre: nombre || (tipo === "pj" ? "Sociedad nueva" : "Cliente nuevo"), cuit: "", periodo: P0.periodo,
      creado: ahora, actualizado: ahora, perfil: { explotacion: true, tipo: "agro", agricola: true, ganadera: false }, rubros: {}, hol: { renglones: [] }
    };
    if (tipo === "pj") Object.assign(c, { tipo: "pj", cierreMes: 12, tipoSoc: "" });
    return c;
  }
  const esNuevo = n => !n || n === "Cliente nuevo" || n === "Sociedad nueva";
  function elegir(id) {
    if (!D.clientes[id]) return;
    D.actual = id; C = D.clientes[id];
    MODO = tipoDe(C); D.ultimo = D.ultimo || {}; D.ultimo[MODO] = id;
    try { sessionStorage.setItem("ac.modo", MODO); } catch (e) {}
    pintarModo(); pintarSelector(); renderTodo();
  }
  // Primer cliente del modo (el último usado, si existe); si no hay ninguno, crea uno
  function clienteDelModo(m) {
    const u = D.ultimo && D.ultimo[m];
    if (u && D.clientes[u] && tipoDe(D.clientes[u]) === m) return u;
    const l = Object.values(D.clientes).filter(c => tipoDe(c) === m).sort((a, b) => (b.actualizado || "").localeCompare(a.actualizado || ""));
    if (l.length) return l[0].id;
    const c = clienteNuevo(null, m); D.clientes[c.id] = c; return c.id;
  }
  function cambiarModo(m) {
    if (!D || m === tipoDe(C)) return;
    const id = clienteDelModo(m), nuevo = !D.clientes[id].actualizado || D.clientes[id].creado === D.clientes[id].actualizado;
    elegir(id); tab("cli"); if (nuevo) cambio();
  }
  function pintarModo() {
    document.body.classList.toggle("modo-pj", MODO === "pj");
    $$("#navModo a").forEach(a => { if (a.dataset.modo === MODO) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    $("#btnNuevoCli").textContent = MODO === "pj" ? "+ Nueva sociedad" : "+ Nuevo cliente";
    document.title = (MODO === "pj" ? "Previas PJ" : "Previas de Ganancias") + " · Alejandro O. Cisneros";
  }
  $("#navModo").addEventListener("click", e => { const a = e.target.closest("a[data-modo]"); if (!a) return; e.preventDefault(); cambiarModo(a.dataset.modo); });
  function pintarSelector() {
    const s = $("#selCli");
    const lista = Object.values(D.clientes).filter(c => tipoDe(c) === MODO).sort((a, b) => (a.nombre || "").localeCompare(b.nombre || "", "es"));
    const per = c => c.tipo === "pj" ? " · cierre " + mm(c.cierreMes || 12) + "/" + (c.periodo || "") : (c.periodo ? " · " + c.periodo : "");
    s.innerHTML = lista.map(c => `<option value="${c.id}"${c.id === D.actual ? " selected" : ""}>${esc(c.nombre || "(sin nombre)")}${per(c)}</option>`).join("");
  }

  /* ---------------- Guardado (cifrado) ---------------- */
  let tGuardar = null;
  function estado(txt, cls) { const e = $("#estado"); e.textContent = txt; e.className = "estado" + (cls ? " " + cls : ""); }
  function programarGuardado() {
    estado("Cambios sin guardar", "pend");
    clearTimeout(tGuardar); tGuardar = setTimeout(guardarYa, 700);
  }
  async function guardarYa() {
    clearTimeout(tGuardar);
    try { await BOVEDA.guardar(D); estado("Guardado y cifrado " + new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })); }
    catch (e) { estado("No se pudo guardar: " + e.message, "err"); }
  }
  window.addEventListener("beforeunload", e => { if (tGuardar && $("#estado").classList.contains("pend")) { guardarYa(); e.preventDefault(); e.returnValue = ""; } });
  function cambio(sinRecalcular) {
    if (!C) return;
    C.actualizado = new Date().toISOString();
    if (!sinRecalcular) recalc();
    programarGuardado();
  }

  /* ---------------- Campos simples (data-f) ---------------- */
  const DEF_TRUE = new Set(["perfil.trabajaPersonalmente", "anticiposIPC"]);
  const DEF_VAL = { anualDato: 10, anualExtra: 2, cierreMes: 12 };
  $("#cTipoSoc").innerHTML = `<option value="">(sin indicar)</option>` + (P0.tiposSoc || []).map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join("");
  $("#cMesC").innerHTML = MESES.map((m, i) => `<option value="${i + 1}">${mm(i + 1)} · ${m}</option>`).join("");
  function modoBu() { const b = C.bu || {}; return b.modoAnt || ((b.anteriores || []).length && b.totalAnt == null ? "detalle" : "total"); }
  function modoArr() { const a = C.arr || {}; return a.modo || ((a.contratos || []).length ? "detalle" : "simple"); }
  function pintarCampos(raiz) {
    $$("[data-f]", raiz).forEach(el => {
      const p = el.dataset.f, g = get(C, p), v = (g == null || g === "") && p in DEF_VAL ? DEF_VAL[p] : g;
      if (el.type === "checkbox") el.checked = v == null ? DEF_TRUE.has(p) : !!v;
      else if (el.type === "radio") el.checked = (p === "arr.modo" ? modoArr() : p === "bu.modoAnt" ? modoBu() : v) === el.value;
      else if (el.tagName === "SELECT") el.value = v == null ? el.options[0].value : String(v);
      else if (el.dataset.t === "num") el.value = v == null ? "" : fmt(v);
      else el.value = v == null ? "" : v;
    });
  }
  function leerCampo(el) {
    if (el.type === "checkbox") return el.checked;
    if (el.dataset.t === "num") return parseNum(el.value);
    if (el.dataset.t === "int") { const x = parseInt(el.value, 10); return isFinite(x) ? x : ""; }
    return el.value;
  }
  document.addEventListener("input", e => {
    const el = e.target; if (!el.dataset || !el.dataset.f || !C) return;
    if (el.type === "radio" && !el.checked) return;
    set(C, el.dataset.f, leerCampo(el));
    if (el.dataset.f === "nombre" || el.dataset.f === "periodo" || el.dataset.f === "cierreMes") pintarSelector();
    if (/^perfil\.|^arr\.modo$|^bu\.modoAnt$/.test(el.dataset.f)) visibilidad();
    cambio();
  });
  document.addEventListener("change", e => {
    const el = e.target; if (!el.dataset || !el.dataset.f || !C) return;
    if (el.type === "checkbox" || el.type === "radio" || el.tagName === "SELECT") {
      if (el.type === "radio" && !el.checked) return;
      set(C, el.dataset.f, leerCampo(el)); if (/^perfil\.|^arr\.modo$|^bu\.modoAnt$/.test(el.dataset.f)) visibilidad();
      if (el.dataset.f === "cierreMes") pintarSelector();
      cambio();
    }
  });
  document.addEventListener("focusout", e => {
    const el = e.target;
    if (el.classList && el.classList.contains("amount") && el.value) { const x = parseNum(el.value); if (x !== "") el.value = fmt(x, el.dataset.d ? +el.dataset.d : 2); }
  });

  /* ---------------- Tablas editables ---------------- */
  const TABLAS = [];
  function T(sel, cfg) {
    const t = { el: $(sel), cfg };
    const rows = () => cfg.rows();
    const visibles = () => rows().map((r, i) => i).filter(i => !cfg.filtro || cfg.filtro(rows()[i]));
    function celda(c, r, i, ci) {
      if (c.calc) return `<td class="v" data-c="${ci}"></td>`;
      if (c.ro) return `<td class="${c.cls || ""}">${c.ro(r, i)}</td>`;
      if (c.edit && !c.edit(r) && c.t === "chk") return `<td class="c"></td>`;
      if (c.edit && !c.edit(r)) { const v = r[c.k]; return `<td class="${c.t === "num" ? "v" : c.cls || ""}">${c.t === "num" ? fmt(v) : esc(v)}</td>`; }
      const ph = c.ph ? ` placeholder="${esc(typeof c.ph === "function" ? c.ph(r, i) : c.ph)}"` : "";
      const v = r[c.k];
      switch (c.t) {
        case "num": return `<td><input type="text" class="amount${c.corto ? " corto" : ""}" data-k="${c.k}" data-t="num" inputmode="decimal" value="${v == null ? "" : fmt(v, c.d)}"${c.d != null ? ` data-d="${c.d}"` : ""}${ph}></td>`;
        case "int": return `<td><input type="text" class="amount corto" data-k="${c.k}" data-t="int" inputmode="numeric" value="${v == null ? "" : v}"${ph}></td>`;
        case "chk": return `<td class="c"><input type="checkbox" data-k="${c.k}"${v ? " checked" : ""} aria-label="${esc(c.lbl)}"></td>`;
        case "mes": return `<td><input type="month" data-k="${c.k}" value="${esc(v || "")}"></td>`;
        case "sel": { const o = typeof c.opts === "function" ? c.opts(r) : c.opts; return `<td><select data-k="${c.k}">${o.map(([a, b]) => `<option value="${esc(a)}"${String(v) === String(a) ? " selected" : ""}>${esc(b)}</option>`).join("")}</select></td>`; }
        default: return `<td><input type="text" data-k="${c.k}" value="${esc(v || "")}"${ph}></td>`;
      }
    }
    t.render = () => {
      const cols = cfg.cols, rs = rows(), idx = visibles();
      const hayTot = cols.some(c => c.tot);
      let h = `<table class="ed"><thead><tr>${cols.map(c => `<th class="${c.calc || c.t === "num" || c.t === "int" ? "r" : c.t === "chk" ? "c" : ""}">${c.todos ? `<label class="todos" title="Marcar o desmarcar todos">${c.lbl}<input type="checkbox" data-todos="${c.k}" aria-label="${esc(c.lbl)}: todos"></label>` : c.lbl}</th>`).join("")}${cfg.nuevo || cfg.borrar ? "<th></th>" : ""}</tr></thead><tbody>`;
      if (!idx.length) h += `<tr><td colspan="${cols.length + 1}" class="muted" style="padding:10px 5px">${cfg.vacio || "Sin renglones."}</td></tr>`;
      idx.forEach(i => {
        const r = rs[i];
        h += `<tr data-i="${i}" class="${cfg.rowCls ? cfg.rowCls(r) : ""}">${cols.map((c, ci) => celda(c, r, i, ci)).join("")}`;
        if (cfg.nuevo || cfg.borrar) h += `<td class="x">${!cfg.puedeBorrar || cfg.puedeBorrar(r) ? `<button type="button" class="del" title="Quitar renglón" aria-label="Quitar renglón">×</button>` : ""}</td>`;
        h += "</tr>";
      });
      h += "</tbody>";
      if (hayTot && idx.length) h += `<tfoot><tr class="tot">${cols.map((c, ci) => c.tot ? `<td class="v" data-tot="${ci}"></td>` : `<td>${ci === 0 ? (cfg.totLabel ? cfg.totLabel(idx.length) : "Total") : ""}</td>`).join("")}${cfg.nuevo || cfg.borrar ? "<td></td>" : ""}</tr></tfoot>`;
      h += "</table>";
      if (cfg.nuevo) h += `<button type="button" class="add" data-add>+ ${cfg.addLbl || "Agregar renglón"}</button>`;
      t.el.innerHTML = h; t.upd();
    };
    t.upd = () => {
      if (!R || !t.el.firstChild) return;
      const rs = rows();
      $$("tr[data-i]", t.el).forEach(tr => {
        const i = +tr.dataset.i;
        $$("td[data-c]", tr).forEach(td => { td.textContent = cfg.cols[+td.dataset.c].calc(rs[i], i); });
        if (cfg.rowCls) tr.className = cfg.rowCls(rs[i]);
      });
      // Tilde "todos" del encabezado: marcado si están todos, a medias si hay algunos
      $$("input[data-todos]", t.el).forEach(ch => {
        const c = cfg.cols.find(x => x.k === ch.dataset.todos), idx = visibles().filter(i => !c.todosSi || c.todosSi(rs[i]));
        const n = idx.filter(i => rs[i][c.k]).length;
        ch.checked = idx.length > 0 && n === idx.length; ch.indeterminate = n > 0 && n < idx.length; ch.disabled = !idx.length;
      });
      $$("td[data-tot]", t.el).forEach(td => { const c = cfg.cols[+td.dataset.tot]; td.textContent = fmt(c.tot(visibles(), rs), c.totD != null ? c.totD : c.d); });
    };
    t.el.addEventListener("input", e => {
      const el = e.target, k = el.dataset.k; if (!k) return;
      if (el.type === "checkbox" || el.tagName === "SELECT") return;
      const i = +el.closest("tr").dataset.i, c = cfg.cols.find(x => x.k === k);
      const v = el.dataset.t === "num" ? parseNum(el.value) : el.dataset.t === "int" ? (isFinite(parseInt(el.value, 10)) ? parseInt(el.value, 10) : "") : el.value;
      const r = rows()[i]; if (v === "" || v == null) delete r[k]; else r[k] = v;
      if (c && c.alCambiar) c.alCambiar(r, v);
      cambio();
    });
    t.el.addEventListener("change", e => {
      if (e.target.dataset.todos) {
        const c = cfg.cols.find(x => x.k === e.target.dataset.todos), v = e.target.checked, rs = rows();
        visibles().filter(i => !c.todosSi || c.todosSi(rs[i])).forEach(i => { if (v) rs[i][c.k] = true; else delete rs[i][c.k]; if (c.alCambiar) c.alCambiar(rs[i], v); });
        t.render(); cambio(); return;
      }
      const el = e.target, k = el.dataset.k; if (!k || !(el.type === "checkbox" || el.tagName === "SELECT")) return;
      const i = +el.closest("tr").dataset.i, c = cfg.cols.find(x => x.k === k), r = rows()[i];
      const v = el.type === "checkbox" ? el.checked : el.value;
      if (v === "" || v === false) delete r[k]; else r[k] = v;
      if (c && c.alCambiar) c.alCambiar(r, v);
      if (c && c.rerender) t.render();
      cambio();
    });
    t.el.addEventListener("click", e => {
      if (e.target.closest("[data-add]")) {
        rows().push(cfg.nuevo()); t.render(); cambio();
        const last = $$("tr[data-i]", t.el).pop(); const f = last && $("input,select", last); if (f) f.focus();
      } else if (e.target.closest(".del")) {
        const i = +e.target.closest("tr").dataset.i; rows().splice(i, 1); t.render(); cambio();
      }
    });
    TABLAS.push(t);
    return t;
  }
  const sumIdx = f => (idx, rs) => idx.reduce((a, i) => a + (+f(rs[i], i) || 0), 0);

  /* ---------------- Definición de tablas ---------------- */
  const RUBROS = Object.entries(P0.rubros);
  const hol = () => { C.hol = C.hol || { renglones: [] }; return arr(C.hol, "renglones"); };
  const vHol = i => (R && R.hol.renglones[i]) ? R.hol.renglones[i].valor : 0;
  const tIng = T("#tIng", {
    rows: hol, filtro: r => r.sec === "ing", vacio: "Importá el archivo de Holistor o agregá renglones a mano.",
    rowCls: r => (r.incl === false ? "off" : "") + (r.flag ? " flag" : ""),
    cols: [
      { lbl: "Cód.", k: "cod", edit: r => !!r.manual, cls: "cod", ph: "COD" },
      { lbl: "Descripción", k: "desc", edit: r => !!r.manual },
      { lbl: "Holistor", k: "orig", t: "num", edit: r => !!r.manual, tot: sumIdx(r => r.orig) },
      { lbl: "A tomar", k: "imp", t: "num", ph: r => fmt(r.orig) },
      { lbl: "Incluir", k: "incl", t: "chk", alCambiar: (r, v) => { r.incl = !!v; } },
      { lbl: "Computado", calc: (r, i) => r.flag === "vbu" ? "→ Bienes de uso" : fmt(vHol(i)), tot: sumIdx((r, i) => vHol(i)) }
    ],
    nuevo: () => ({ id: "m" + Date.now(), sec: "ing", cod: "", desc: "", orig: 0, manual: true, incl: true }), puedeBorrar: r => !!r.manual, addLbl: "Agregar ingreso a mano"
  });
  const tEgr = T("#tEgr", {
    rows: hol, filtro: r => r.sec === "egr", vacio: "Importá el archivo de Holistor o agregá renglones a mano.",
    rowCls: r => (r.incl === false ? "off" : "") + (r.flag ? " flag" : ""),
    cols: [
      { lbl: "Cód.", k: "cod", edit: r => !!r.manual, cls: "cod", ph: "COD" },
      { lbl: "Descripción", k: "desc", edit: r => !!r.manual },
      { lbl: "Holistor", k: "orig", t: "num", edit: r => !!r.manual, tot: sumIdx(r => r.orig) },
      { lbl: "A tomar", k: "imp", t: "num", ph: r => fmt(r.orig) },
      { lbl: "Anualizar", k: "anual", t: "chk", todos: true, todosSi: r => r.flag !== "cbu", edit: r => r.flag !== "cbu", alCambiar: (r, v) => { r.anual = !!v; if (C.rubros && r.cod) { C.anual = C.anual || {}; C.anual[r.cod] = !!v; } } },
      { lbl: "Rubro", k: "rubro", t: "sel", opts: r => r.flag === "cbu" ? [["", "Bien de uso (no es gasto)"]] : RUBROS, alCambiar: (r, v) => { if (r.cod) { C.rubros = C.rubros || {}; C.rubros[r.cod] = v; } } },
      { lbl: "Incluir", k: "incl", t: "chk", alCambiar: (r, v) => { r.incl = !!v; } },
      { lbl: "Computado", calc: (r, i) => r.flag === "cbu" ? "→ Bienes de uso" : r.rubro === "nodeduc" ? "No deducible" : fmt(vHol(i)), tot: sumIdx((r, i) => r.rubro === "nodeduc" ? 0 : vHol(i)) }
    ],
    nuevo: () => ({ id: "m" + Date.now(), sec: "egr", cod: "", desc: "", orig: 0, manual: true, incl: true, rubro: "costo" }), puedeBorrar: r => !!r.manual, addLbl: "Agregar gasto a mano"
  });
  const listaSimple = (sel, path, addLbl, ph) => T(sel, {
    rows: () => arr(C, path), vacio: "Sin renglones.",
    cols: [{ lbl: "Descripción", k: "desc", ph }, { lbl: "Importe", k: "imp", t: "num", tot: sumIdx(r => r.imp) }],
    nuevo: () => ({}), addLbl
  });
  listaSimple("#tDic", "gastosDic", "Agregar gasto de diciembre", "Ej.: honorarios, fletes…");
  listaSimple("#tOtG", "otrosGastos", "Agregar gasto", "Ej.: Ingresos Brutos, inmobiliario…");
  listaSimple("#tOtI", "otrosIngresos", "Agregar ingreso", "Ej.: ventas estimadas nov–dic");

  /* Existencias */
  const GRANOS = Object.entries(P0.granos).map(([k, v]) => [k, v.nombre]);
  const SEMS = Object.entries(P0.sementeras).map(([k, v]) => [k, v.nombre]);
  const CATS = Object.entries(P0.hacienda.cats).map(([k, v]) => [k, v.nombre]);
  const ex = p => arr(C, "exist." + p);
  const rex = (g, lado, i) => R && R.exist[g][lado][i] ? R.exist[g][lado][i] : {};
  const colToma = { lbl: "% toma", k: "toma", t: "num", d: 0, corto: true, ph: "100" };
  T("#tGrEI", { rows: () => ex("granos.ei"), cols: [{ lbl: "Grano", k: "grano", t: "sel", opts: GRANOS }, { lbl: "Quintales", k: "qq", t: "num", d: 2 }, { lbl: "Importe DDJJ anterior", k: "imp", t: "num", tot: sumIdx(r => r.imp) }], nuevo: () => ({ grano: "soja" }) });
  T("#tGrEF", {
    rows: () => ex("granos.ef"), cols: [
      { lbl: "Grano", k: "grano", t: "sel", opts: GRANOS }, { lbl: "Quintales", k: "qq", t: "num", d: 2 },
      { lbl: "$/qq neto", calc: (r, i) => fmt(rex("granos", "ef", i).pqq) },
      { lbl: "Importe único", k: "imp", t: "num", ph: (r, i) => "calculado" }, colToma,
      { lbl: "Valuación", calc: (r, i) => fmt(rex("granos", "ef", i).imp), tot: sumIdx((r, i) => rex("granos", "ef", i).imp) }
    ], nuevo: () => ({ grano: "soja" })
  });
  T("#tSeEI", { rows: () => ex("sementeras.ei"), cols: [{ lbl: "Cultivo", k: "cultivo", t: "sel", opts: SEMS }, { lbl: "Hectáreas", k: "ha", t: "num", tot: sumIdx(r => r.ha) }, { lbl: "Importe DDJJ anterior", k: "imp", t: "num", tot: sumIdx(r => r.imp) }], nuevo: () => ({ cultivo: "maiz" }), totLabel: n => "Total hectáreas" });
  T("#tSeEF", {
    rows: () => ex("sementeras.ef"), cols: [
      { lbl: "Cultivo", k: "cultivo", t: "sel", opts: SEMS }, { lbl: "Hectáreas", k: "ha", t: "num", tot: sumIdx(r => r.ha) },
      { lbl: "$/ha", calc: (r, i) => fmt(rex("sementeras", "ef", i).pha) },
      { lbl: "Importe único", k: "imp", t: "num", ph: "calculado" }, colToma,
      { lbl: "Valuación", calc: (r, i) => fmt(rex("sementeras", "ef", i).imp), tot: sumIdx((r, i) => rex("sementeras", "ef", i).imp) }
    ], nuevo: () => ({ cultivo: "maiz" }), totLabel: n => "Total hectáreas"
  });
  T("#tHaEI", { rows: () => ex("hacienda.ei"), cols: [{ lbl: "Categoría", k: "cat", t: "sel", opts: CATS }, { lbl: "Cabezas", k: "cab", t: "num", d: 0 }, { lbl: "Importe DDJJ anterior", k: "imp", t: "num", tot: sumIdx(r => r.imp) }], nuevo: () => ({ cat: "vacas" }) });
  T("#tHaEF", {
    rows: () => ex("hacienda.ef"), cols: [
      { lbl: "Categoría", k: "cat", t: "sel", opts: CATS, rerender: true }, { lbl: "Cabezas", k: "cab", t: "num", d: 0 },
      { lbl: "Índice", k: "ind", t: "num", d: 0, corto: true, ph: r => String((P0.hacienda.cats[r.cat] || {}).ind || "") },
      { lbl: "$ por cabeza", k: "valorCab", t: "num", ph: r => { const h = P0.hacienda, vb = C.exist && C.exist.hacienda && C.exist.hacienda.valorBase != null ? C.exist.hacienda.valorBase : h.valorBase, ind = r.ind != null ? r.ind : (h.cats[r.cat] || {}).ind; return fmt(vb * ind / h.cats[h.catBase].ind); } },
      { lbl: "Importe único", k: "imp", t: "num", ph: "calculado" }, colToma,
      { lbl: "Valuación", calc: (r, i) => fmt(rex("hacienda", "ef", i).imp), tot: sumIdx((r, i) => rex("hacienda", "ef", i).imp) }
    ], nuevo: () => ({ cat: "vacas" })
  });

  /* Arrendamientos */
  const ra = i => R && R.arr.contratos[i] ? R.arr.contratos[i] : {};
  T("#tArr", {
    rows: () => arr(C, "arr.contratos"), vacio: "Agregá un renglón por arrendador.",
    cols: [
      { lbl: "Arrendador", k: "arrendador" }, { lbl: "qq anuales contrato", k: "qqAnuales", t: "num", d: 2, tot: sumIdx(r => r.qqAnuales) },
      { lbl: "Facturado en el año $", k: "facturado", t: "num", tot: sumIdx(r => r.facturado) },
      { lbl: "(−) Facturas de años anteriores $", k: "factAnt", t: "num", tot: sumIdx(r => r.factAnt) }, { lbl: "qq de esas facturas", k: "qqFactAnt", t: "num", d: 2, tot: sumIdx(r => r.qqFactAnt) },
      { lbl: "Soja cierre anterior $/tn", k: "precioAnt", t: "num" }, { lbl: "qq anteriores impagos", k: "qqImpagosAnt", t: "num", d: 2, tot: sumIdx(r => r.qqImpagosAnt) },
      { lbl: "(+) qq devengados no facturados", k: "qqDevNoFact", t: "num", d: 2, tot: sumIdx(r => r.qqDevNoFact) },
      { lbl: "Dif. cotización", calc: (r, i) => fmt(ra(i).difCot), tot: sumIdx((r, i) => ra(i).difCot) },
      { lbl: "Ajuste al gasto", calc: (r, i) => fmt(ra(i).ajuste), tot: sumIdx((r, i) => ra(i).ajuste) },
      { lbl: "Gasto del año", calc: (r, i) => fmt(ra(i).gasto), tot: sumIdx((r, i) => ra(i).gasto) },
      { lbl: "Equivale qq", calc: (r, i) => fmt(ra(i).qqEquiv, 2), tot: sumIdx((r, i) => ra(i).qqEquiv), totD: 2 }
    ], nuevo: () => ({}), addLbl: "Agregar arrendador", totLabel: n => n + (n === 1 ? " arrendador" : " arrendadores")
  });

  /* Bienes de uso */
  const rb = (k, i) => R && R.bu[k][i] ? R.bu[k][i] : {};
  T("#tBuAnt", {
    rows: () => arr(C, "bu.anteriores"), vacio: "Cargá la amortización de cada bien según la DDJJ anterior.",
    rowCls: r => r.baja ? "off" : "",
    cols: [
      { lbl: "Bien", k: "desc" }, { lbl: "Amortización año anterior", k: "amort", t: "num", tot: sumIdx(r => r.amort) },
      { lbl: "Baja (fin de vida útil o venta)", k: "baja", t: "chk" },
      { lbl: "Amortización actualizada", calc: (r, i) => fmt(rb("anteriores", i).amort), tot: sumIdx((r, i) => rb("anteriores", i).amort) }
    ], nuevo: () => ({}), addLbl: "Agregar bien"
  });
  T("#tBuBajas", {
    rows: () => arr(C, "bu.bajasAnt"), vacio: "Sin bajas.",
    cols: [
      { lbl: "Bien", k: "desc" },
      { lbl: "Motivo", k: "motivo", t: "sel", opts: [["vida", "Fin de vida útil"], ["venta", "Venta"], ["otro", "Otro"]] },
      { lbl: "Amortización del año anterior", k: "imp", t: "num", tot: sumIdx(r => r.imp) }
    ], nuevo: () => ({ motivo: "vida" }), addLbl: "Agregar baja", totLabel: n => n + (n === 1 ? " baja" : " bajas")
  });
  T("#tBuAlt", {
    rows: () => arr(C, "bu.altas"), vacio: "Sin altas.",
    cols: [
      { lbl: "Bien", k: "desc" }, { lbl: "Mes de compra", k: "mes", t: "mes" }, { lbl: "Importe", k: "imp", t: "num", tot: sumIdx(r => r.imp) },
      { lbl: "Años de vida útil", k: "vida", t: "int", ph: "10" },
      { lbl: "Coef. IPC", calc: (r, i) => fmt(rb("altas", i).coef, 4) },
      { lbl: "Amortización", calc: (r, i) => fmt(rb("altas", i).amort), tot: sumIdx((r, i) => rb("altas", i).amort) }
    ], nuevo: () => ({ vida: 10 }), addLbl: "Agregar alta"
  });
  T("#tBuVen", {
    rows: () => arr(C, "bu.ventas"), vacio: "Sin ventas.",
    cols: [
      { lbl: "Bien", k: "desc" }, { lbl: "Mes de venta", k: "mes", t: "mes" }, { lbl: "Precio de venta", k: "precio", t: "num", tot: sumIdx(r => r.precio) },
      { lbl: "Valor residual al cierre anterior", k: "residual", t: "num" },
      { lbl: "Opción de reemplazo", k: "reemplazo", t: "chk" },
      { lbl: "Residual actualizado", calc: (r, i) => fmt(rb("ventas", i).residual) },
      { lbl: "Resultado", calc: (r, i) => fmt(rb("ventas", i).resultado), tot: sumIdx((r, i) => rb("ventas", i).resultado) },
      { lbl: "Se computa", calc: (r, i) => fmt(rb("ventas", i).computa), tot: sumIdx((r, i) => rb("ventas", i).computa) }
    ], nuevo: () => ({}), addLbl: "Agregar venta"
  });

  /* Otras rentas */
  const r1 = i => R && R.primeraDet[i] ? R.primeraDet[i] : {};
  T("#t1ra", {
    rows: () => arr(C, "primera"), vacio: "Agregá cada inmueble o campo alquilado.",
    cols: [
      { lbl: "Inmueble / inquilino", k: "desc" },
      { lbl: "Tipo", k: "tipo", t: "sel", opts: [["arrendamiento", "Arrendamiento rural"], ["alquiler", "Alquiler"]] },
      { lbl: "Importe anual cobrado", k: "imp", t: "num", tot: sumIdx(r => r.imp) },
      { lbl: "5 % gastos presuntos", k: "presunto", t: "chk", rerender: true },
      { lbl: "Gastos reales", k: "gastos", t: "num", edit: r => !r.presunto },
      { lbl: "Gastos computados", calc: (r, i) => fmt(r1(i).gastos), tot: sumIdx((r, i) => r1(i).gastos) },
      { lbl: "Renta neta", calc: (r, i) => fmt(r1(i).neto), tot: sumIdx((r, i) => r1(i).neto) }
    ], nuevo: () => ({ tipo: "arrendamiento", presunto: true }), addLbl: "Agregar inmueble"
  });
  const r4 = i => R && R.cuartaDet[i] ? R.cuartaDet[i] : {};
  T("#t4ta", {
    rows: () => arr(C, "cuarta"), vacio: "Agregá cada empleador o beneficio.",
    cols: [
      { lbl: "Empleador / caja", k: "desc" },
      { lbl: "Tipo", k: "tipo", t: "sel", opts: [["sueldo", "Sueldo"], ["jubilacion", "Jubilación o pensión"]], rerender: true },
      { lbl: "Bruto anual", k: "imp", t: "num", tot: sumIdx(r => r.imp) },
      { lbl: "Aportes", k: "aportes", t: "num", tot: sumIdx(r => r.aportes) },
      { lbl: "Neto", calc: (r, i) => fmt(r4(i).neto), tot: sumIdx((r, i) => r4(i).neto) }
    ], nuevo: () => ({ tipo: "jubilacion" }), addLbl: "Agregar"
  });

  /* ---------------- Tablas fijas (con data-f) ---------------- */
  function pintarPreciosExist() {
    const h = `<table class="ed"><thead><tr><th>Grano</th><th class="r">Pizarra $/tn</th><th class="r">% neto chacra</th><th class="r">Neto $/tn</th><th class="r">Neto $/qq</th></tr></thead><tbody>${Object.entries(P0.granos).map(([k, g]) =>
      `<tr><td>${g.nombre}</td><td><input type="text" class="amount" data-f="exist.pizarra.${k}" data-t="num" inputmode="decimal" placeholder="${fmt(P0.pizarra[k])}"></td><td><input type="text" class="amount corto" data-f="exist.pctNeto.${k}" data-t="num" inputmode="decimal" placeholder="${fmt(g.pctNeto, 1)}"></td><td class="v" data-pz="${k}"></td><td class="v" data-pq="${k}"></td></tr>`).join("")}</tbody></table>
      <h3 class="sub" style="margin-top:10px">Sementeras: relación con la soja</h3>
      <table class="ed"><thead><tr><th>Cultivo</th><th class="r">Relación</th><th class="r">$/ha</th></tr></thead><tbody>${Object.entries(P0.sementeras).map(([k, s]) =>
      `<tr><td>${s.nombre}</td><td><input type="text" class="amount corto" data-f="exist.relSem.${k}" data-t="num" inputmode="decimal" placeholder="${fmt(s.rel)}"></td><td class="v" data-sh="${k}"></td></tr>`).join("")}</tbody></table>
      <p class="nota" id="pzFecha"></p>`;
    $("#tPiz").innerHTML = h;
  }
  function pintarDedGen() {
    const filas = [["autonomos", "Aportes jubilatorios propios (autónomos) y obra social obligatoria"], ["prepaga", "Cuotas de medicina prepaga"], ["medicos", "Honorarios médicos y paramédicos (facturados)"],
      ["seguroVida", "Primas de seguro de vida"], ["seguroRetiro", "Planes de seguro de retiro"], ["hipotecarios", "Intereses de crédito hipotecario (vivienda)"],
      ["alquiler", "Alquiler de la casa habitación"], ["domestico", "Servicio doméstico (sueldo y aportes)"], ["educacion", "Gastos de educación de los hijos"],
      ["donaciones", "Donaciones"], ["sepelio", "Gastos de sepelio"], ["otras", "Otras deducciones"]];
    $("#tDedG").innerHTML = `<table class="ed"><thead><tr><th>Concepto</th><th class="r">Pagado en el año</th><th class="r">Computable</th><th>Tope</th></tr></thead><tbody>${filas.map(([k, n]) =>
      `<tr><td>${n}</td><td><input type="text" class="amount" data-f="dedGen.${k}" data-t="num" inputmode="decimal"></td><td class="v" data-dg="${k}"></td><td class="muted" style="font-size:12px" data-dgn="${k}"></td></tr>`).join("")}</tbody><tfoot><tr class="tot"><td>Total computable</td><td></td><td class="v" id="dgTot"></td><td></td></tr></tfoot></table>`;
  }

  /* ---------------- Recalcular y pintar resultados ---------------- */
  const Pcur = () => Object.assign({}, P0, { pizarraHoy: HOY && HOY.precios });
  function recalc() {
    if (!C) return;
    try { R = PREVIA.calcular(C, Pcur()); } catch (e) { console.error(e); toast("Error en el cálculo: " + e.message, 6000); return; }
    TABLAS.forEach(t => t.upd());
    pintarResultados();
  }
  const det = (rows) => `<table class="det"><tbody>${rows.map(r => r === "-" ? "" : `<tr class="${r[2] || ""}"><td>${r[0]}</td><td>${r[1]}</td></tr>`).join("")}</tbody></table>`;
  const neg = v => v ? fmt(-v) : fmt(0);
  function pintarResultados() {
    // Anualización de gastos
    const H = R.hol, at = $("#anualTxt");
    if (at) at.innerHTML = `÷ ${H.anDato} × ${H.anDato + H.anExtra} = <b>× ${fmt(H.factor, 4)}</b>` + (C.hol && C.hol.archivo && C.hol.meses && C.hol.meses !== H.anDato ? ` · <span style="color:var(--warn)">el archivo de Holistor tiene ${C.hol.meses} meses</span>` : "");
    const pj = esPJ(), EJ = R.ejercicio, mesC = MESES[EJ.mesCierre - 1];
    const p = pj ? Object.assign({}, C.perfil || {}, { explotacion: true, alquileres: false, cuarta: false }) : (C.perfil || {}), pz = R.exist.pizarra;
    $("#titDic").textContent = "Gastos de " + mesC + (pj && EJ.mesCierre !== 12 ? " (mes de cierre)" : "");
    const ej = $("#cEjTxt"); if (ej) ej.textContent = "Ejercicio del " + mesTxt(EJ.inicio) + " al " + mesTxt(EJ.cierre) + ".";
    const dpj = $("#donPJ"); if (dpj && pj) { const d = R.dedGen[0]; dpj.textContent = "Computable: $ " + fmt(d ? d.comp : 0) + " (tope 5 % de la ganancia neta: $ " + fmt(R.base5 * 0.05) + ")."; }
    if (pj && R.escalaPJ) {
      const E = R.escalaPJ;
      ["alP0", "alP1", "alP2"].forEach((id, i) => { $("#" + id).placeholder = fmt(E.alicLey[i], E.alicLey[i] % 1 ? 1 : 0); });
      $("#escPJtxt").textContent = "Ejercicio iniciado en " + mesTxt(EJ.inicio) + ": se aplica la escala para ejercicios iniciados desde el 01/01/" + E.anio + (E.fuera ? " (no hay una posterior cargada)" : "") + ".";
      $("#escPJ").innerHTML = `<table class="ed"><thead><tr><th class="r">Más de $</th><th class="r">A $</th><th class="r">Pagarán $</th><th class="r">Más el %</th><th class="r">Sobre el excedente de $</th></tr></thead><tbody>${E.escala.map(t => `<tr${R.tramo && R.tramo[0] === t[0] ? ' class="flag"' : ""}><td class="v">${fmt(t[0])}</td><td class="v">${isFinite(t[1]) ? fmt(t[1]) : "en adelante"}</td><td class="v">${fmt(t[2])}</td><td class="v">${fmt(t[3], t[3] % 1 ? 1 : 0)} %</td><td class="v">${fmt(t[4])}</td></tr>`).join("")}</tbody></table>`;
    }
    // Precios de existencias
    Object.keys(P0.granos).forEach(k => {
      const pct = C.exist && C.exist.pctNeto && C.exist.pctNeto[k] != null ? C.exist.pctNeto[k] : P0.granos[k].pctNeto;
      const a = $(`[data-pz="${k}"]`), b = $(`[data-pq="${k}"]`);
      if (a) a.textContent = fmt(pz[k] * pct / 100); if (b) b.textContent = fmt(pz[k] / 10 * pct / 100);
    });
    Object.keys(P0.sementeras).forEach(k => {
      const rel = C.exist && C.exist.relSem && C.exist.relSem[k] != null ? C.exist.relSem[k] : P0.sementeras[k].rel;
      const c = $(`[data-sh="${k}"]`); if (c) c.textContent = fmt(pz.soja * rel);
    });
    const pf = $("#pzFecha"); if (pf) pf.textContent = (C.exist && C.exist.pizarraFecha) ? "Pizarra del " + dmy(C.exist.pizarraFecha) + " (cargada para este cliente)." : "Planilla del estudio al " + dmy(P0.pizarra.fecha) + ".";
    $("#hVB").placeholder = fmt(P0.hacienda.valorBase);
    $("#hVBnota").textContent = "Informe del estudio al " + dmy(P0.hacienda.fecha) + ": $ " + fmt(P0.hacienda.valorBase) + " (preliminar).";
    // Resumen existencias
    const t = R.exist.tot, ql = (o, nm, u, d) => Object.entries(o).map(([k, v]) => `${(nm[k] || {}).nombre || k}: ${fmt(v[0], d)} → ${fmt(v[1], d)} ${u}`).join(" · ");
    const filas = [];
    if (p.tipo === "agro" && p.agricola) { filas.push(["Granos", t.granosEI, t.granosEF, ql(R.exist.cantidades.granos, P0.granos, "qq", 2)]); filas.push(["Sementeras", t.semEI, t.semEF, ql(R.exist.cantidades.sementeras, P0.sementeras, "ha", 2)]); }
    if (p.tipo === "agro" && p.ganadera) filas.push(["Hacienda", t.hacEI, t.hacEF, ql(R.exist.cantidades.hacienda, P0.hacienda.cats, "cab.", 0)]);
    if (p.tipo === "comercial" || t.merEI || t.merEF) filas.push(["Mercaderías", t.merEI, t.merEF, ""]);
    $("#exRes").innerHTML = `<table class="ed"><thead><tr><th>Rubro</th><th class="r">Inicial</th><th class="r">Final</th><th class="r">Variación</th><th>Cantidades (inicio → cierre)</th></tr></thead><tbody>${filas.map(f => `<tr><td>${f[0]}</td><td class="v">${fmt(f[1])}</td><td class="v">${fmt(f[2])}</td><td class="v">${fmt(f[2] - f[1])}</td><td class="muted" style="font-size:12px">${f[3]}</td></tr>`).join("")}</tbody><tfoot><tr class="tot"><td>Total</td><td class="v">${fmt(t.EI)}</td><td class="v">${fmt(t.EF)}</td><td class="v">${fmt(t.variacion)}</td><td></td></tr></tfoot></table>` +
      `<h3 class="sub" style="margin-top:14px">Costo de lo vendido</h3>` + det([
        ["Existencia inicial", fmt(R.cmv.ei)], ["(+) " + P0.rubros.costo, fmt(R.cmv.compras)],
        R.cmv.arr ? ["(±) Ajuste de arrendamientos (devengado)", fmt(R.cmv.arr)] : "-",
        ["(−) Existencia final", neg(R.cmv.ef)], ["Costo de lo vendido", fmt(R.cmv.total), "tot"],
        ["Ingresos", fmt(R.ventas)], ["Resultado bruto", fmt(R.cmv.bruto), "sub"]]);
    // Arrendamientos
    const A = R.arr, sojaHoy = HOY && HOY.precios && HOY.precios.soja;
    $("#aPre").placeholder = fmt(sojaHoy || pz.soja);
    $("#aPreNota").textContent = sojaHoy ? "Si lo dejás vacío se usa la pizarra del " + dmy(HOY.fecha) + " ($ " + fmt(sojaHoy, 0) + "/tn)." : "Si lo dejás vacío se usa la pizarra de existencias.";
    const factCont = (C.arr && C.arr.contratos || []).reduce((a, x) => a + (+x.facturado || 0), 0);
    if (A.modo === "simple" && (A.qqDev || A.qqAdeud)) {
      $("#arrRes").innerHTML = det([
        ["qq devengados en el año (" + fmt(A.qqDev, 2) + " qq × $ " + fmt(A.precioQQ) + "/qq)", fmt(A.devengadoSimple)],
        A.qqAdeud ? ["(±) Diferencia de cotización de lo adeudado: " + fmt(A.qqAdeud, 2) + " qq × ($ " + fmt(A.precioQQ) + " − $ " + fmt(A.precioAntQQ) + ")", fmt(A.difCot)] : "-",
        ["Gasto de arrendamientos del año", fmt(A.gastoTotal), "tot"],
        ["(−) Facturado en el año según Holistor (ARR), ya incluido en los gastos", neg(A.holistor)],
        ["Ajuste al gasto (va a la liquidación)", fmt(A.ajuste), "sub"],
        ["Equivale a", fmt(A.qqTotal, 2) + " qq"]
      ]) + `<p class="nota">El simplificado valúa todo lo devengado al precio de cierre. Si querés usar el precio real de cada factura, pasá al detallado por arrendador.</p>`;
    } else
    $("#arrRes").innerHTML = det([
      ["Facturado en el año según Holistor (ARR)", fmt(A.holistor)],
      factCont && Math.abs(factCont - A.holistor) > 1 ? ["<span style='color:var(--bad)'>Lo cargado por arrendador suma $ " + fmt(factCont) + ": no coincide con Holistor</span>", ""] : "-",
      ["(−) Facturas de años anteriores", neg(A.menosAnt)], ["(+) Devengado no facturado", fmt(A.devNoFact)], ["(±) Diferencia de cotización", fmt(A.difCot)],
      ["Gasto de arrendamientos del año", fmt(A.gastoTotal), "tot"],
      ["Equivale a (qq de soja a $ " + fmt(A.precioQQ) + "/qq)", fmt(A.qqTotal, 2) + " qq"], A.qqContratos ? ["qq anuales según contratos", fmt(A.qqContratos, 2) + " qq"] : "-",
      (C.arr && C.arr.contratos || []).length ? ["Cantidad de arrendadores", String(C.arr.contratos.length)] : "-"
    ]);
    // Bienes de uso
    $("#buCoef").textContent = "Coeficiente IPC " + mesTxt(EJ.cierreAnt) + " → " + mesTxt(EJ.cierre) + ": " + fmt(R.bu.coefAnt, 4) + (R.ipc.estimados.length ? " (con " + R.ipc.estimados.map(mesTxt).join(" y ") + " estimados al " + fmt(R.ipc.prom * 100, 2) + " % mensual, promedio de 12 meses)" : "") + ".";
    const TA = R.bu.totAnt;
    $("#buTotRes").innerHTML = det([
      ["Total de amortizaciones del año anterior", fmt(TA.total)],
      ["(−) Bajas", neg(TA.bajas)],
      ["Amortizaciones que siguen", fmt(TA.base), "sub"],
      ["× Coeficiente IPC " + mesTxt(EJ.cierreAnt) + " a " + mesTxt(EJ.cierre), fmt(R.bu.coefAnt, 4)],
      ["Amortización actualizada de bienes anteriores", fmt(TA.amort), "tot"]]);
    const cbu = R.hol.renglones.filter(x => x.flag === "cbu" && x.base), vbu = R.hol.renglones.filter(x => x.flag === "vbu" && x.base);
    $("#buCbu").innerHTML = cbu.length ? `Holistor informa compras de bienes de uso por <b>$ ${fmt(cbu.reduce((a, x) => a + x.base, 0))}</b> (${cbu.map(x => esc(x.cod)).join(", ")}). Cargalas como altas con su mes. <button type="button" class="add" id="addCbu">Agregar como alta</button>` : "";
    $("#buVbu").innerHTML = vbu.length ? `Holistor informa ventas de bienes de uso por <b>$ ${fmt(vbu.reduce((a, x) => a + x.base, 0))}</b> (${vbu.map(x => esc(x.cod)).join(", ")}). <button type="button" class="add" id="addVbu">Agregar como venta</button>` : "";
    // AXI
    const X = R.axi;
    $("#axiRes").innerHTML = X.aplica ? det([
      ["Coeficiente del ejercicio (IPC " + mesTxt(EJ.cierreAnt) + " a " + mesTxt(EJ.cierre) + ")", fmt(R.ipc.coefAnual, 4)], ["Patrimonio neto computable al inicio", fmt(X.pn)],
      ["Ajuste estático", fmt(X.estatico)], ["Ajuste dinámico: compras de bienes de uso", fmt(X.dinamicoBU)],
      ["Ajuste dinámico: " + (pj ? "retiros / dividendos" : "consumo / retiros") + " (coef. medio " + fmt(X.factorRetiros, 4) + ")", fmt(X.dinamicoRetiros)],
      ["Ajuste por inflación (positivo suma, negativo resta)", fmt(X.total), "tot"]]) : `<p class="nota">No se aplica.</p>`;
    // Deducciones
    R.dedGen.forEach(x => { const a = $(`[data-dg="${x.k}"]`), b = $(`[data-dgn="${x.k}"]`); if (a) a.textContent = fmt(x.comp); if (b) b.textContent = x.nota; });
    if (!pj) {
      $("#dgTot").textContent = fmt(R.dedGenTotal);
      $("#dedPRes").innerHTML = det(R.dedPers.map(x => [esc(x.nombre), fmt(x.imp)]).concat([["Total deducciones personales", fmt(R.dedPersTotal), "tot"]]));
    }
    $("#fJub").hidden = !(p.cuarta && (C.cuarta || []).some(x => x.tipo === "jubilacion"));
    pintarLiquidacion(); pintarResumen();
  }
  function pintarLiquidacion() {
    const rows = PREVIA.cuadro(C, R, P0).map(([t, v, k]) => k === "det" ? [`<span class="cmv">${esc(t)}</span>`, `<span class="cmv">${v == null ? "" : fmt(v)}</span>`, "det"] : [k ? "<b>" + esc(t) + "</b>" : esc(t), v == null ? "" : fmt(v), k]);
    const it = rows.pop();
    rows.push([it[0] + (R.tramo ? ` <span class="muted">(fijo $ ${fmt(R.tramo[2])} + ${fmt(R.tramo[3], R.tramo[3] % 1 ? 1 : 0)} % s/ excedente de $ ${fmt(R.tramo[4])})</span>` : ""), it[1], it[2]]);
    rows.push(["Alícuota marginal", fmt(R.alicMarginal, R.alicMarginal % 1 ? 1 : 0) + " %"]);
    rows.push(["Alícuota efectiva (impuesto / ganancia sujeta)", fmtP(R.alicEfectiva)]);
    rows.push(["Impuesto / ganancia neta", fmtP(R.alicSobreGN)]);
    $("#liqDet").innerHTML = det(rows);
    $("#liqSaldo").innerHTML = det([["Impuesto determinado", fmt(R.impuesto)], ["(−) Pagos a cuenta", neg(R.pagosTotal)], [R.saldo >= 0 ? "Saldo a pagar" : "Saldo a favor", fmt(Math.abs(R.saldo)), "tot"]]);
    const A = R.anticipos, per = +C.periodo || P0.periodo, pj = esPJ();
    const sig = pj ? "ejercicio " + mm(R.ejercicio.mesCierre) + "/" + (per + 1) : String(per + 1);
    if (pj) $("#liqAnt").innerHTML = det([
      ["Impuesto determinado − retenciones, percepciones y pagos a cuenta", fmt(A.base), "sub"],
      [A.cantidad + " anticipos del " + fmt(A.pct) + " % (RG 5685/2025)", A.cuota ? "$ " + fmt(A.cuota) + " c/u" : "No corresponden"],
      ["Total anticipos del " + sig, fmt(A.total), "tot"]]);
    else $("#liqAnt").innerHTML = det([
      ["Impuesto determinado − retenciones, percepciones y pagos a cuenta", fmt(A.baseSinAct)],
      A.actualizar ? ["Actualización IPC (variación julio a diciembre " + per + ")", fmt(A.kIPC, 4)] : "-",
      ["Base de anticipos " + (per + 1), fmt(A.base), "sub"],
      [A.cantidad + " anticipos del " + A.pct + " %", A.cuota ? "$ " + fmt(A.cuota) + " c/u" : "No corresponden (base ≤ $ " + fmt(P0.anticipos.minimo, 0) + ")"],
      ["Total anticipos " + (per + 1), fmt(A.total), "tot"]]);
    const cmp = R.comparativo;
    $("#liqComp").innerHTML = `<table class="ed"><thead><tr><th>Concepto</th><th class="r">${pj ? "Cierre " + mm(R.ejercicio.mesCierre) + "/" + (per - 1) : per - 1}</th><th class="r">${pj ? "Cierre " + mm(R.ejercicio.mesCierre) + "/" + per : per} (previa)</th><th class="r">Diferencia</th><th class="r">Var. %</th></tr></thead><tbody>${cmp.map(f => `<tr${f.sub ? ' class="muted"' : ""}><td>${f.sub ? "&nbsp;&nbsp;&nbsp;" + f.nombre.trim() : f.nombre}</td><td class="v">${f.ant ? fmt(f.ant) : "—"}</td><td class="v">${fmt(f.act)}</td><td class="v">${f.ant ? fmt(f.dif) : "—"}</td><td class="v">${f.pct == null ? "—" : fmt(f.pct * 100, 1) + " %"}</td></tr>`).join("")}
      <tr><td>Alícuota efectiva</td><td class="v">${R.alicEfectivaAnt == null ? "—" : fmtP(R.alicEfectivaAnt)}</td><td class="v">${fmtP(R.alicEfectiva)}</td><td></td><td></td></tr></tbody></table>`;
  }
  function pintarResumen() {
    const s = R.saldo, avisos = R.controles.map(x => `<li>${esc(x)}</li>`).concat(R.avisos.map(x => `<li class="info">${esc(x)}</li>`));
    const pj = esPJ(), EJ = R.ejercicio;
    if (!pj && (+C.periodo || P0.periodo) !== P0.periodo) avisos.unshift(`<li>Los parámetros cargados son del período ${P0.periodo}.</li>`);
    if (pj) {
      $("#res").innerHTML = `<h3>${esc(C.nombre || "")}${C.tipoSoc ? " " + esc(C.tipoSoc) : ""} · cierre ${mm(EJ.mesCierre)}/${esc(C.periodo || "")}</h3>
      <div class="big"><span class="k">Impuesto determinado</span><span class="v">$ ${fmt(R.impuesto, 0)}</span></div>
      <div class="big saldo ${s < 0 ? "favor" : ""}"><span class="k">${s >= 0 ? "Saldo a pagar" : "Saldo a favor"}</span><span class="v">$ ${fmt(Math.abs(s), 0)}</span></div>
      ${det([["Resultado del ejercicio", fmt(R.tercera, 0)], R.quebrantos ? ["Quebrantos", fmt(-R.quebrantos, 0)] : "-", R.dedGenTotal ? ["Donaciones", fmt(-R.dedGenTotal, 0)] : "-",
        ["Ganancia sujeta", fmt(R.gsi, 0), "sub"], ["Alícuota marginal", fmt(R.alicMarginal, R.alicMarginal % 1 ? 1 : 0) + " %"], ["Alícuota efectiva", fmtP(R.alicEfectiva, 1)],
        ["Pagos a cuenta", fmt(R.pagosTotal, 0)], ["Anticipos (" + R.anticipos.cantidad + " c/u)", fmt(R.anticipos.cuota, 0)]])}
      ${avisos.length ? `<ul class="avisos">${avisos.join("")}</ul>` : ""}`;
      return;
    }
    $("#res").innerHTML = `<h3>${esc(C.nombre || "")} · previa ${esc(C.periodo || "")}</h3>
      <div class="big"><span class="k">Impuesto determinado</span><span class="v">$ ${fmt(R.impuesto, 0)}</span></div>
      <div class="big saldo ${s < 0 ? "favor" : ""}"><span class="k">${s >= 0 ? "Saldo a pagar" : "Saldo a favor"}</span><span class="v">$ ${fmt(Math.abs(s), 0)}</span></div>
      ${det([R.hayTercera ? ["Resultado 3ra categoría", fmt(R.tercera, 0)] : "-", (C.perfil || {}).alquileres ? ["1ra categoría", fmt(R.primera, 0)] : "-", (C.perfil || {}).cuarta ? ["4ta categoría", fmt(R.cuarta, 0)] : "-",
        ["Ganancia neta", fmt(R.gananciaNeta, 0), "sub"], ["Deducciones", fmt(-(R.dedGenTotal + R.dedPersTotal + R.quebrantos), 0)], ["Ganancia sujeta", fmt(R.gsi, 0), "sub"],
        ["Alícuota efectiva", fmtP(R.alicEfectiva, 1)], ["Pagos a cuenta", fmt(R.pagosTotal, 0)], ["Anticipos " + ((+C.periodo || P0.periodo) + 1) + " (c/u)", fmt(R.anticipos.cuota, 0)]])}
      ${avisos.length ? `<ul class="avisos">${avisos.join("")}</ul>` : ""}`;
  }

  /* ---------------- Visibilidad según perfil ---------------- */
  function visibilidad() {
    if (!C) return;
    const pj = esPJ();
    document.body.classList.toggle("modo-pj", pj);
    const p = pj ? Object.assign({}, C.perfil || {}, { explotacion: true, alquileres: false, cuarta: false }) : (C.perfil || {}), ex = !!p.explotacion, agro = ex && p.tipo === "agro";
    $("#perfExpl").hidden = !ex; $("#perfAgro").hidden = p.tipo !== "agro";
    $("#perfExpl").style.paddingLeft = pj ? "0" : "26px";
    const vis = { cli: true, ing: ex, exi: ex && (p.tipo === "agro" || p.tipo === "comercial"), arr: agro && !!p.agricola, bu: ex, axi: ex, otr: !pj && !!(p.alquileres || p.cuarta), ded: true, liq: true };
    $$("#tabs button").forEach(b => { b.hidden = !vis[b.dataset.tab]; });
    $("#pxPrecios").hidden = $("#pxGranos").hidden = $("#pxSem").hidden = !(agro && p.agricola);
    $("#pxHac").hidden = !(agro && p.ganadera);
    $("#pxMer").hidden = p.tipo !== "comercial";
    const simple = modoArr() === "simple";
    $("#arrSimple").hidden = !simple; $("#tArr").hidden = simple;
    const buTot = modoBu() === "total";
    $("#buTotal").hidden = !buTot; $("#tBuAnt").hidden = buTot;
    $("#p1ra").hidden = !p.alquileres; $("#p4ta").hidden = !p.cuarta; $("#otrVacio").hidden = !!(p.alquileres || p.cuarta);
    const act = $("#tabs button[aria-selected=true]");
    if (act && act.hidden) tab("cli");
  }
  function tab(id) {
    $$("#tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === id ? "true" : "false"));
    $$("[data-panel]").forEach(s => { s.hidden = s.dataset.panel !== id; });
    try { sessionStorage.setItem("ac.tab", id); } catch (e) {}
  }
  $("#tabs").addEventListener("click", e => { const b = e.target.closest("button[data-tab]"); if (b) tab(b.dataset.tab); });

  function renderTodo() {
    if (!C) return;
    pintarPreciosExist(); pintarDedGen();
    pintarCampos(document);
    TABLAS.forEach(t => t.render());
    visibilidad(); recalc();
    holInfo();
  }

  /* ---------------- Importar Holistor ---------------- */
  let xlsxProm = null;
  const cargarXLSX = () => xlsxProm || (xlsxProm = new Promise((ok, mal) => {
    if (window.XLSX) return ok(window.XLSX);
    const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
    s.onload = () => ok(window.XLSX); s.onerror = () => { xlsxProm = null; mal(new Error("No se pudo cargar el lector de Excel (¿sin internet?).")); };
    document.head.appendChild(s);
  }));
  function holInfo() {
    const h = C.hol || {};
    $("#holInfo").innerHTML = h.archivo ? `Archivo: <b>${esc(h.archivo)}</b> · ${esc(h.empresa || "")} · período ${dmy(h.desde)} al ${dmy(h.hasta)} (${h.meses} meses)${h.importado ? " · importado el " + new Date(h.importado).toLocaleDateString("es-AR") : ""}` : "";
  }
  async function importarHolistor(file) {
    try {
      const X = await cargarXLSX();
      const wb = X.read(await file.arrayBuffer(), { type: "array" });
      const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: null });
      const h = HOLISTOR.parseHolistor(rows, P0, C.rubros);
      const prev = (C.hol && C.hol.renglones) || [];
      const manuales = prev.filter(r => r.manual);
      const porCod = {}; prev.filter(r => !r.manual).forEach(r => { porCod[r.sec + r.cod] = r; });
      h.renglones.forEach(r => {
        const a = porCod[r.sec + r.cod];
        if (a) { if (a.incl === false && !r.flag) r.incl = false; if (a.anual) r.anual = true; }
        if (r.sec === "egr" && C.anual && C.anual[r.cod]) r.anual = true;
      });
      const nombreAnt = C.hol && C.hol.empresa;
      C.hol = Object.assign(h, { archivo: file.name, importado: new Date().toISOString(), renglones: h.renglones.concat(manuales) });
      if (esNuevo(C.nombre)) { C.nombre = h.empresa; $("#cNom").value = h.empresa; pintarSelector(); }
      const okIng = Math.abs(h.renglones.filter(r => r.sec === "ing").reduce((a, r) => a + r.orig, 0) - (h.totIng || 0)) <= 1;
      const okEgr = Math.abs(h.renglones.filter(r => r.sec === "egr").reduce((a, r) => a + r.orig, 0) - (h.totEgr || 0)) <= 1;
      tIng.render(); tEgr.render(); holInfo(); cambio();
      let msg = `Importado: ${h.renglones.length} renglones, ${h.meses} meses. ` + (okIng && okEgr ? "Los totales coinciden con el archivo." : "OJO: los totales no coinciden con el archivo.");
      if (nombreAnt && nombreAnt !== h.empresa) msg += ` El archivo es de “${h.empresa}” y el anterior era de “${nombreAnt}”.`;
      else if (C.nombre && h.empresa && !mismoNombre(C.nombre, h.empresa)) msg += ` El archivo dice “${h.empresa}”: revisá que sea este cliente.`;
      toast(msg, 7000);
    } catch (e) { toast(e.message || String(e), 7000); }
  }
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z ]/g, " ").split(/\s+/).filter(w => w.length > 2);
  const mismoNombre = (a, b) => { const x = norm(a), y = norm(b); return x.some(w => y.includes(w)); };
  const drop = $("#dropHol");
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("on"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("on"); }));
  drop.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (f) importarHolistor(f); });
  $("#fileHol").addEventListener("change", e => { const f = e.target.files[0]; if (f) importarHolistor(f); e.target.value = ""; });

  /* Botones de Bienes de uso y existencias */
  document.addEventListener("click", e => {
    if (e.target.id === "addCbu") {
      R.hol.renglones.filter(x => x.flag === "cbu" && x.base).forEach(x => arr(C, "bu.altas").push({ desc: x.desc + " (Holistor " + x.cod + ")", imp: x.base, vida: 10 }));
      TABLAS.forEach(t => t.render()); cambio(); toast("Agregadas. Completá el mes de compra y la vida útil de cada una.");
    } else if (e.target.id === "addVbu") {
      R.hol.renglones.filter(x => x.flag === "vbu" && x.base).forEach(x => arr(C, "bu.ventas").push({ desc: x.desc + " (Holistor " + x.cod + ")", precio: x.base }));
      TABLAS.forEach(t => t.render()); cambio(); toast("Agregada. Completá el mes de venta y el valor residual.");
    }
  });
  $("#btnPizHoy").addEventListener("click", () => {
    if (!HOY || !HOY.precios) return toast("No pude leer la pizarra del tablero.");
    C.exist = C.exist || {}; C.exist.pizarra = Object.assign({}, HOY.precios); C.exist.pizarraFecha = HOY.fecha;
    pintarCampos($("#tPiz")); cambio(); toast("Pizarra del " + dmy(HOY.fecha) + " cargada para este cliente." + (Object.keys(P0.granos).some(k => !HOY.precios[k]) ? " Falta algún grano: quedó el de la planilla." : ""));
  });
  $("#btnPizPlan").addEventListener("click", () => { if (C.exist) { delete C.exist.pizarra; delete C.exist.pizarraFecha; } pintarCampos($("#tPiz")); cambio(); });

  /* ---------------- Pizarra Rosario (del Tablero de Mercados) ---------------- */
  async function cargarPizarra() {
    const box = $("#piz");
    const urls = ["../tablero-mercados/data/data.json", "https://cisnerosale-maker.github.io/tablero-mercados/data/data.json"];
    let d = null;
    for (const u of urls) { try { const r = await fetch(u + "?t=" + Date.now(), { cache: "no-store" }); if (r.ok) { d = await r.json(); break; } } catch (e) {} }
    const items = d && d.items || {};
    const g = [["soja", "Soja"], ["maiz", "Maíz"], ["trigo", "Trigo"], ["girasol", "Girasol"], ["sorgo", "Sorgo"]];
    const precios = {}; let fecha = "";
    g.forEach(([k]) => { const r = items[k] && items[k].rosario; if (r && r.ars_tn) { precios[k] = r.ars_tn; if (!fecha || r.fecha > fecha) fecha = r.fecha; } });
    if (Object.keys(precios).length) HOY = { precios, fecha };
    box.innerHTML = `<h3>Pizarra Rosario</h3>` + (HOY ? `<table>${g.map(([k, n]) => { const r = items[k] && items[k].rosario; return `<tr><td>${n}${r && r.estimado ? " <span class='muted'>(E)</span>" : ""}</td><td>${r && r.ars_tn ? "$ " + fmt(r.ars_tn, 0) + "/tn" : "—"}</td></tr>`; }).join("")}</table><p class="nota">Último cierre: ${dmy(fecha)}${g.some(([k]) => items[k] && items[k].rosario && items[k].rosario.estimado) ? " · (E) sin cotización, precio estimado de la Cámara" : ""} · <a href="https://www.cac.bcr.com.ar/es/precios-de-pizarra" target="_blank" rel="noopener">Bolsa de Comercio de Rosario ↗</a></p>` : `<p class="nota">No se pudo leer el Tablero de Mercados.</p>`);
    if (C) recalc();
  }

  /* ---------------- Diálogos ---------------- */
  function dialogo(tit, html, si, no) {
    return new Promise(ok => {
      const d = $("#dlg"); $("#dlgTit").textContent = tit; $("#dlgBody").innerHTML = html;
      $("#dlgSi").textContent = si || "Aceptar"; $("#dlgNo").textContent = no || "Cancelar"; $("#dlgNo").hidden = no === false;
      let hecho = false;
      const fin = v => { if (hecho) return; hecho = true; d.close(); ok(v); };
      $("#dlgForm").onsubmit = e => { e.preventDefault(); const o = {}; $$("input,select,textarea", $("#dlgBody")).forEach(i => { o[i.name] = i.type === "checkbox" ? i.checked : i.value; }); fin(o); };
      $("#dlgNo").onclick = () => fin(null); d.oncancel = e => { e.preventDefault(); fin(null); };
      d.showModal(); const f = $("input", $("#dlgBody")); if (f) f.focus();
    });
  }
  const pedirPass = async (txt) => { const r = await dialogo("Contraseña del archivo", `<p class="nota">${txt}</p><div class="field"><label>Contraseña</label><input type="password" name="p" autocomplete="off"></div>`); return r && r.p; };
  async function leerCifrado(env) {
    try { return await BOVEDA.leerArchivo(env); }
    catch (e) { if (e.code !== "PIDE_PASS") throw e; const p = await pedirPass("Este archivo se guardó con otra contraseña. Ingresala para abrirlo."); if (!p) return null; return BOVEDA.leerArchivo(env, p); }
  }
  function fusionar(entrante) {
    let nuevos = 0, act = 0, igual = 0;
    Object.values(entrante.clientes || {}).forEach(c => {
      const loc = D.clientes[c.id];
      if (!loc) { D.clientes[c.id] = c; nuevos++; }
      else if ((c.actualizado || "") > (loc.actualizado || "")) { D.clientes[c.id] = c; act++; }
      else igual++;
    });
    if (entrante.config && entrante.config.ghToken && !D.config.ghToken) D.config.ghToken = entrante.config.ghToken;
    if (!D.actual || !D.clientes[D.actual]) D.actual = clienteDelModo(MODO);
    C = D.clientes[D.actual]; MODO = tipoDe(C);
    pintarModo(); pintarSelector(); renderTodo(); guardarYa();
    return `${nuevos} clientes nuevos, ${act} actualizados, ${igual} sin cambios (se queda la versión más reciente de cada uno).`;
  }
  function descargar(nombre, texto) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], { type: "application/json" })); a.download = nombre;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const hoyTxt = () => new Date().toISOString().slice(0, 10).replace(/-/g, "");

  /* ---------------- Barra y menú ---------------- */
  $("#selCli").addEventListener("change", e => elegir(e.target.value));
  $("#btnNuevoCli").addEventListener("click", () => { const c = clienteNuevo(null, MODO); D.clientes[c.id] = c; elegir(c.id); tab("cli"); $("#cNom").select(); cambio(); });
  $("#btnMenu").addEventListener("click", e => { e.stopPropagation(); const m = $("#menu"); m.hidden = !m.hidden; $("#btnMenu").setAttribute("aria-expanded", String(!m.hidden)); });
  document.addEventListener("click", e => { if (!e.target.closest(".menu")) { $("#menu").hidden = true; $("#btnMenu").setAttribute("aria-expanded", "false"); } });
  $("#menu").addEventListener("click", async e => {
    const a = e.target.closest("button[data-a]"); if (!a) return;
    $("#menu").hidden = true;
    try { await ACCIONES[a.dataset.a](); } catch (err) { toast(err.message || String(err), 7000); }
  });
  const ACCIONES = {
    async ghSubir() {
      await guardarYa();
      if (!D.config.ghToken) return dialogo("Subir a GitHub", `<p>Pedime <b>“subí las previas”</b> y la subo yo desde tu Chrome (solo viaja el archivo cifrado).</p><p class="nota">Si preferís hacerlo desde acá, cargá un token de GitHub en Datos → Token de GitHub.</p>`, "Entendido", false);
      toast("Subiendo…"); await BOVEDA.subirGitHub(D.config.ghToken); toast("Copia cifrada subida a GitHub.");
    },
    async ghTraer() {
      const env = await BOVEDA.traerGitHub(); const d = await leerCifrado(env); if (!d) return;
      toast("GitHub: " + fusionar(d), 7000);
    },
    async expRespaldo() { await guardarYa(); descargar("previas-respaldo-cifrado-" + hoyTxt() + ".json", JSON.stringify(BOVEDA.copiaCifrada(), null, 1)); toast("Respaldo cifrado descargado. Sin tu contraseña no se puede abrir."); },
    async impRespaldo() { $("#fileResp").dataset.modo = "fusionar"; $("#fileResp").click(); },
    async duplicar() {
      const c = JSON.parse(JSON.stringify(C)); c.id = clienteNuevo().id; c.nombre = (C.nombre || "") + " (copia)"; c.creado = c.actualizado = new Date().toISOString();
      D.clientes[c.id] = c; elegir(c.id); cambio(); toast("Copia creada. Cambiá el período y lo que haga falta.");
    },
    async borrar() {
      const r = await dialogo("Eliminar cliente", `<p>¿Eliminar <b>${esc(C.nombre)}</b> (${esc(C.periodo)}) de este equipo?</p><p class="nota">Si ya estaba subido a GitHub o en un respaldo, ahí sigue hasta que vuelvas a subir.</p>`, "Eliminar");
      if (!r) return;
      delete D.clientes[C.id];
      elegir(clienteDelModo(MODO)); cambio();
    },
    async token() {
      const r = await dialogo("Token de GitHub", `<p class="nota">Opcional: con un token (fine-grained, solo el repositorio <b>alejandro-cisneros</b>, permiso Contents: lectura y escritura) podés subir la copia cifrada desde esta pantalla. Queda guardado dentro de los datos cifrados.</p><div class="field"><label>Token</label><input type="password" name="t" autocomplete="off" placeholder="${D.config.ghToken ? "(hay uno cargado)" : "github_pat_…"}"></div><label class="check"><input type="checkbox" name="b"> <span>Borrar el token cargado</span></label>`, "Guardar");
      if (!r) return; if (r.b) delete D.config.ghToken; else if (r.t) D.config.ghToken = r.t.trim(); await guardarYa(); toast("Listo.");
    },
    async pass() {
      const r = await dialogo("Cambiar contraseña", `<div class="field"><label>Nueva contraseña (mínimo 10 caracteres)</label><input type="password" name="a" autocomplete="new-password"></div><div class="field"><label>Repetila</label><input type="password" name="b" autocomplete="new-password"></div><label class="check"><input type="checkbox" name="r"> <span>Recordar en este equipo</span></label>`, "Cambiar");
      if (!r) return; if ((r.a || "").length < 10) return toast("Mínimo 10 caracteres."); if (r.a !== r.b) return toast("No coinciden.");
      await BOVEDA.cambiarPass(r.a, D, r.r); toast("Contraseña cambiada. Volvé a subir la copia a GitHub y a exportar el respaldo.", 7000);
    },
    async cerrar() { await guardarYa(); BOVEDA.cerrar(); location.reload(); }
  };
  $("#fileResp").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try {
      const env = JSON.parse(await f.text());
      if (e.target.dataset.modo === "lock") { await abrirDesdeArchivo(env); return; }
      const d = await leerCifrado(env); if (!d) return; toast("Respaldo: " + fusionar(d), 7000);
    } catch (err) { toast(err.message || "No se pudo leer el archivo.", 7000); }
  });

  /* ---------------- Bloqueo ---------------- */
  let modo = "abrir";
  function modoLock(m) {
    modo = m;
    $("#lock").hidden = false;
    $("#lkTit").textContent = m === "abrir" ? "Ingresá tu contraseña" : "Primera vez en este equipo";
    $("#lkTxt").textContent = m === "abrir" ? "Los datos de los clientes están cifrados en este equipo." : "Creá una contraseña (mínimo 10 caracteres). Con ella se cifran todos los datos; si la perdés, no se pueden recuperar. Si ya usaste la web en otro equipo, traé la copia de GitHub o importá el respaldo con la misma contraseña.";
    $("#lkRepWrap").hidden = m === "abrir"; $("#lkBtn").textContent = m === "abrir" ? "Abrir" : "Crear";
    $("#lkGh").hidden = $("#lkImp").hidden = m === "abrir";
    $("#lkPass").autocomplete = m === "abrir" ? "current-password" : "new-password";
    setTimeout(() => $("#lkPass").focus(), 50);
  }
  const lkErr = t => { $("#lkErr").textContent = t || ""; };
  $("#lkForm").addEventListener("submit", async e => {
    e.preventDefault(); lkErr("");
    const p = $("#lkPass").value, rec = $("#lkRec").checked;
    $("#lkBtn").disabled = true;
    try {
      if (modo === "abrir") abrirDatos(await BOVEDA.abrir(p, rec));
      else {
        if (p.length < 10) throw new Error("Usá al menos 10 caracteres.");
        if (p !== $("#lkRep").value) throw new Error("Las contraseñas no coinciden.");
        const d = datosVacios(); const c = clienteNuevo(); d.clientes[c.id] = c; d.actual = c.id;
        abrirDatos(await BOVEDA.crear(p, d, rec));
      }
    } catch (err) { lkErr(err.message); } finally { $("#lkBtn").disabled = false; }
  });
  async function abrirDesdeArchivo(env) {
    const p = $("#lkPass").value; if (!p) { lkErr("Escribí primero la contraseña con la que se guardó esa copia."); return; }
    try { abrirDatos(await BOVEDA.abrirArchivo(env, p, $("#lkRec").checked)); } catch (err) { lkErr(err.message); }
  }
  $("#lkGh").addEventListener("click", async () => { lkErr(""); try { const env = await BOVEDA.traerGitHub(); await abrirDesdeArchivo(env); } catch (err) { lkErr(err.message); } });
  $("#lkImp").addEventListener("click", () => { $("#fileResp").dataset.modo = "lock"; $("#fileResp").click(); });

  function abrirDatos(d) {
    D = d || datosVacios(); D.clientes = D.clientes || {}; D.config = D.config || {};
    if (!Object.keys(D.clientes).length) { const c = clienteNuevo(); D.clientes[c.id] = c; }
    let m = location.hash === "#pj" ? "pj" : location.hash === "#ph" ? "ph" : null;
    if (!m) { try { m = sessionStorage.getItem("ac.modo"); } catch (e) {} }
    MODO = m === "pj" ? "pj" : "ph";
    if (!D.actual || !D.clientes[D.actual] || tipoDe(D.clientes[D.actual]) !== MODO) D.actual = clienteDelModo(MODO);
    $("#lock").hidden = true; $("#lkPass").value = $("#lkRep").value = "";
    C = D.clientes[D.actual];
    pintarModo(); pintarSelector(); renderTodo();
    let t = "cli"; try { t = sessionStorage.getItem("ac.tab") || "cli"; } catch (e) {}
    tab(t); visibilidad();
    estado("Datos abiertos (cifrados en este equipo)");
    cargarPizarra();
  }
  $("#btnXls").hidden = $("#btnPdf").hidden = !window.PREVIA_EXPORT;
  $("#btnXls").addEventListener("click", () => window.PREVIA_EXPORT && PREVIA_EXPORT.excel(C, R, Pcur()));
  $("#btnPdf").addEventListener("click", () => window.PREVIA_EXPORT && PREVIA_EXPORT.pdf(C, R, Pcur()));

  (async () => {
    const d = await BOVEDA.reabrir();
    if (d) abrirDatos(d); else modoLock(BOVEDA.existe() ? "abrir" : "nuevo");
  })();
  window.__previas = { get D() { return D; }, get C() { return C; }, get R() { return R; }, recalc };
})();
