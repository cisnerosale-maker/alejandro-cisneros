# Alejandro O. Cisneros — herramientas del estudio

Web de uso personal de Alejandro O. Cisneros (Estudio Cisneros, Marcos Juárez).

**Previas de Ganancias — personas humanas.** Importa el Resumen de Compras y Ventas de Holistor, existencias agropecuarias, arrendamientos en quintales de soja, amortizaciones actualizadas por IPC, ventas de bienes de uso, ajuste por inflación, otras rentas, deducciones, liquidación con la escala 2026, anticipos del año siguiente y comparativo.

**Previas de Ganancias — personas jurídicas** (pestaña aparte). Mismo esquema de tercera categoría con mes y año de cierre, tipo societario (informativo), escala del art. 73 según el año de inicio del ejercicio (alícuotas modificables por cliente), quebrantos, donaciones (tope 5 %) y 9 anticipos del 11,11 % (RG 5685/2025).

## Datos y seguridad

- Los datos de los clientes se guardan **cifrados** en el navegador (PBKDF2-SHA256 + AES-GCM 256) con la contraseña de Alejandro. Sin la contraseña no se pueden leer.
- `data/boveda.enc.json` es la copia cifrada que se sube a GitHub para usarla en otros equipos.
- Parámetros del período (escala, deducciones, topes, IPC, existencias): `assets/parametros.js`.
