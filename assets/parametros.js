/* Parámetros del período fiscal 2026 — Ganancias personas humanas y personas jurídicas.
   Todos los valores se pueden revisar y actualizar acá (o lo hace la tarea programada). Verificados el 28/11/2026. */
window.PARAM = {
  periodo: 2026,
  verificado: "2026-11-28",

  // Escala art. 94 — liquidación anual y final 2026 (ARCA). [desde, hasta, fijo, %, excedente]
  escala: [
    [0, 2336953.69, 0, 5, 0],
    [2336953.69, 4673907.36, 116847.68, 9, 2336953.69],
    [4673907.36, 7010861.05, 327173.52, 12, 4673907.36],
    [7010861.05, 10516291.59, 607607.96, 15, 7010861.05],
    [10516291.59, 21032583.18, 1133422.54, 19, 10516291.59],
    [21032583.18, 31548874.77, 3131517.94, 23, 21032583.18],
    [31548874.77, 47323312.16, 5550265.01, 27, 31548874.77],
    [47323312.16, 70984968.25, 9809363.10, 31, 47323312.16],
    [70984968.25, Infinity, 17144476.49, 35, 70984968.25]
  ],

  // Deducciones personales anuales 2026 (art. 30)
  gni: 6019671.36,
  conyuge: 5669323.06,
  hijo: 2859060.30,
  hijoInc: 5718120.61,
  dedEspAutonomo: 21068849.76,      // ap. 1: 3,5 × GNI (3ra con trabajo personal y 4ta autónomos)
  dedEspDependencia: 28894422.53,   // ap. 2: 4,8 × GNI (relación de dependencia)

  // Topes de deducciones generales 2026
  topeSeguroVida: 753472.14,
  topeSeguroRetiro: 753472.14,
  topeSepelio: 996.23,
  topeHipotecarios: 20000,
  topeEducacion: 2407868.54,        // 40 % de la GNI
  // alquiler de vivienda: 40 % de lo pagado, con tope de la GNI · servicio doméstico: tope GNI
  // prepaga, honorarios médicos (40 %) y donaciones: hasta el 5 % de la ganancia neta

  // Anticipos del período siguiente: 5 de 20 %; base actualizada por IPC de julio a diciembre
  anticipos: { cantidad: 5, pct: 20, minimo: 20000 },

  // ---------- Personas jurídicas ----------
  // Escala art. 73 (ARCA): se elige por el AÑO DE INICIO del ejercicio. tramos = límites de los tramos 1 y 2; alic = % de cada tramo.
  // Los importes fijos se calculan solos con los límites y las alícuotas (si cambian las alícuotas, se cambian acá o por cliente).
  escalasPJ: {
    2025: { tramos: [101679575.26, 1016795752.62], alic: [25, 30, 35] },   // ejercicios iniciados desde el 01/01/2025
    2026: { tramos: [133514185.74, 1335141857.38], alic: [25, 30, 35] }    // ejercicios iniciados desde el 01/01/2026
  },
  // Anticipos de sociedades (RG 5685/2025): 9 anticipos del 11,11 % sobre el impuesto determinado menos retenciones, percepciones y pagos a cuenta
  anticiposPJ: { cantidad: 9, pct: 11.11 },
  tiposSoc: ["S.A.", "S.R.L.", "S.A.S.", "Sociedad colectiva", "S.C.S.", "Cooperativa", "Asociación civil", "Fundación", "Fideicomiso", "Otra"],

  // IPC INDEC nivel general (base dic-2016 = 100). Noviembre y diciembre se estiman con el promedio de 12 meses.
  ipc: {
    "2024-12": 7694.01,
    "2025-01": 7864.13, "2025-02": 8052.98, "2025-03": 8353.32, "2025-04": 8585.61, "2025-05": 8714.49, "2025-06": 8855.57,
    "2025-07": 9023.97, "2025-08": 9193.24, "2025-09": 9384.06,
    "2025-10": 9603.86, "2025-11": 9841.36, "2025-12": 10121.37,
    "2026-01": 10413.03, "2026-02": 10714.63, "2026-03": 11077.06, "2026-04": 11363.09, "2026-05": 11607.39,
    "2026-06": 11826.41, "2026-07": 12076.39, "2026-08": 12276.77, "2026-09": 12514.15, "2026-10": 12785.93
  },

  // Existencias agro (planilla del estudio al 30/10/2026; % y relaciones editables por cliente)
  granos: {
    maiz: { nombre: "Maíz", pctNeto: 76.9 }, soja: { nombre: "Soja", pctNeto: 81.6 }, sorgo: { nombre: "Sorgo", pctNeto: 76.5 },
    girasol: { nombre: "Girasol", pctNeto: 81.4 }, trigo: { nombre: "Trigo", pctNeto: 70.0 }
  },
  pizarra: { fecha: "2026-10-30", maiz: 273300, soja: 544000, sorgo: 282125, girasol: 808250, trigo: 312500 },
  sementeras: {
    maiz: { nombre: "Maíz", rel: 1.0 }, sojaI: { nombre: "Soja de primera", rel: 0.7 }, sojaII: { nombre: "Soja de segunda", rel: 0.5 },
    girasol: { nombre: "Girasol", rel: 0.5 }
  },
  // Hacienda vacuna general — índices de relación Ley 23.079 (editables por cliente).
  hacienda: {
    valorBase: 897334.39, catBase: "vacas", fecha: "2026-10-31",
    cats: {
      toros: { nombre: "Toros", ind: 100 }, vacas: { nombre: "Vacas", ind: 90 }, vaq23: { nombre: "Vaquillonas 2 a 3 años", ind: 85 },
      vaq12: { nombre: "Vaquillonas 1 a 2 años", ind: 70 }, novillos: { nombre: "Novillos más de 2 años", ind: 100 }, novillitos: { nombre: "Novillitos 1 a 2 años", ind: 75 },
      toritos: { nombre: "Toritos", ind: 50 }, terneros: { nombre: "Terneros", ind: 50 }, terneras: { nombre: "Terneras", ind: 50 }
    }
  },

  // Clasificación por defecto de los códigos de Holistor (se corrige por cliente y queda recordada)
  rubros: {
    costo: "Compras y gastos de producción", comerc: "Gastos de comercialización", admin: "Gastos de administración",
    financ: "Gastos financieros", nodeduc: "No deducible"
  },
  codigos: {
    ARR: "costo", CAN: "costo", CMG: "costo", CIA: "costo", INS: "costo", COM: "costo", CYL: "costo", RR: "costo", CGG: "costo",
    EXC: "costo", NGC: "costo", II: "costo", FLE: "comerc", PEA: "comerc", GG: "admin", GVA: "admin", HON: "admin", SEG: "admin",
    SP: "admin", LIB: "admin"
  },
  codBienUsoCompra: ["CBU"],
  codBienUsoVenta: ["BUH", "VBU"]
};
