# Revisión de Código Asistida por IA (independiente)

## Metadatos

- Proyecto: Plataforma Educativa IDS (SAVIO)
- Rama: feat/quality-security
- Base: main (e8a55f4)
- Commits revisados: d5e9907, 9fb4008
- PR: pendiente de apertura
- Revisor: revisión asistida por IA, pendiente de decisión humana de Rodolfo Vargas
- Alcance: lint, cobertura, Semgrep, JWT, trust proxy, rate limiting, pruebas y compatibilidad de despliegue.
- No se modificaron CI/CD, Docker, Dockerfiles, Compose, Render ni Nginx.

## Validaciones reales

| Validación | Resultado |
|---|---|
| npm ci backend | Exitoso; 241 paquetes, 0 vulnerabilidades reportadas |
| npm ci frontend | Exitoso; 267 paquetes, 4 vulnerabilidades moderadas |
| npm run lint backend | Exitoso, 0 errores; advertencias no bloqueantes |
| npm run lint frontend | Exitoso, 0 errores; advertencias no bloqueantes |
| npm test backend | 7 archivos, 26 tests aprobados |
| npm test frontend | 11 archivos, 53 tests aprobados |
| npm run test:coverage backend | Exitoso; 73.44 % statements, 73.33 % lines |
| npm run test:coverage frontend | Exitoso; 73.52 % statements, 75.52 % lines |
| npm run build frontend | Exitoso |
| git diff --check | Exitoso |
| Semgrep local | No ejecutado: semgrep no está instalado; debe ejecutarlo Josué en GitHub Actions |

Una ejecución concurrente de npm ci y Vitest produjo EPERM/ENOTEMPTY temporal en Windows. Tras reinstalar secuencialmente, todas las validaciones pasaron.

## Hallazgos para decisión humana

### REV-01

- **Archivo y línea:** backend/src/app.js:20; referencia remota docker/render-nginx.conf.template
- **Severidad:** Alta
- **Descripción del problema:** Express confía en exactamente dos saltos. La cadena Render → Nginx → Express coincide con ese número, pero la plantilla Nginx usa $proxy_add_x_forwarded_for, que conserva el encabezado entrante y agrega otra dirección. Una cadena manipulada puede influir en la IP resultante si la topología real no coincide exactamente.
- **Evidencia concreta:** app.set('trust proxy', INFRAESTRUCTURA_CONFIG.SALTOS_PROXY_CONFIABLES); y SALTOS_PROXY_CONFIABLES: 2. La plantilla remota contiene proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;.
- **Impacto:** Una IP falsificada puede afectar controles que dependen de req.ip, limitación de intentos y auditoría.
- **Corrección recomendada:** Confirmar la topología efectiva y restringir la confianza a proxies identificables mediante redes/función confiable o sanitizar el encabezado en el primer proxy. No confiar en true ni solo en un número sin prueba de cadena.
- **Prueba sugerida:** Enviar solicitudes con cero, uno, dos y tres valores X-Forwarded-For, incluyendo valores falsificados, y verificar req.ip y la clave del rate limiter.
- **Decisión Humana de Rodolfo Vargas:** Pendiente de revisión

### REV-02

- **Archivo y línea:** backend/src/middleware/rateLimitMiddleware.js:7
- **Severidad:** Media
- **Descripción del problema:** El rate limiter usa la clave predeterminada basada en req.ip y no define keyGenerator. Su aislamiento depende completamente de la configuración trust proxy.
- **Evidencia concreta:** return rateLimit({ ... }) sin keyGenerator; la aplicación configura trust proxy en backend/src/app.js:20.
- **Impacto:** Puede evadirse o concentrarse el límite alterando X-Forwarded-For, o varios usuarios pueden compartir una clave si se interpreta mal la cadena.
- **Corrección recomendada:** Corregir la confianza de proxies y añadir prueba de aislamiento por IP real y resistencia a spoofing. Mantener el límite activo en autenticación.
- **Prueba sugerida:** Superar AUTH_MAX_ATTEMPTS con el mismo origen real y distintos encabezados falsificados; esperar 429 y no permitir que el encabezado cambie arbitrariamente la identidad.
- **Decisión Humana de Rodolfo Vargas:** Pendiente de revisión

### REV-03

- **Archivo y línea:** backend/package.json:11; frontend/package.json:11; configuraciones ESLint
- **Severidad:** Baja
- **Descripción del problema:** lint no usa max-warnings=0 y no-unused-vars está configurado como advertencia. El pipeline puede terminar exitosamente aunque se acumulen advertencias.
- **Evidencia concreta:** Ambos scripts son eslint . y ambos configs declaran no-unused-vars como warn. La salida observada terminó con código 0 y advertencias.
- **Impacto:** Regresiones de calidad estática podrían no bloquear CI.
- **Corrección recomendada:** Acordar si las advertencias deben bloquear CI; si procede, elevar reglas críticas o usar max-warnings=0 tras resolver el baseline.
- **Prueba sugerida:** Introducir temporalmente una variable no usada en aplicación y confirmar el comportamiento esperado del job.
- **Decisión Humana de Rodolfo Vargas:** Pendiente de revisión

## Candidatos a falso positivo o bajo riesgo

La auditoría npm del frontend reportó 4 vulnerabilidades moderadas en glob/minimatch, transitivas de js-beautify/editorconfig. Son dependencias de desarrollo; no se aplicó npm audit fix para evitar cambios de versiones no revisados. Rodolfo debe decidir si se documentan como deuda técnica o se actualizan separadamente.

## Verificaciones sin hallazgo

- No existe respaldo literal de JWT_SECRET en autenticación; si falta, obtenerSecretoJwt lanza error.
- SE-06 verifica ausencia de JWT_SECRET; el setup usa un secreto ficticio exclusivo de Vitest.
- El entrypoint remoto de Render valida JWT_SECRET con mínimo 32 bytes y render.yaml lo declara sync: false.
- No se detectaron .env, certificados, claves privadas, node_modules ni temporales versionados.
- No se modificaron CI/CD, Docker, despliegue ni Nginx.
- No se observaron cambios de funcionalidades, contratos API o interfaces MVP.

## Resumen para Parte VI — Control de Calidad Asistido por IA

Se realizó una revisión independiente y trazable de feat/quality-security. Se verificaron npm ci, lint, pruebas, cobertura V8 y build. Aprobaron 26 tests backend y 53 frontend; el build frontend también fue exitoso. Se confirmó la eliminación del respaldo JWT y se añadió una prueba de ausencia de configuración. Se identificaron dos riesgos relacionados: confianza fija de dos saltos en trust proxy frente a X-Forwarded-For y dependencia del rate limiter respecto de esa IP; además, ESLint permite advertencias sin bloquear. Los hallazgos quedan pendientes de decisión humana de Rodolfo Vargas y no se aplicaron correcciones automáticas durante esta revisión.
