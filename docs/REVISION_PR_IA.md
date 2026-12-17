# Revisión de Código Asistida por IA (independiente)

## Metadatos

- Proyecto: Plataforma Educativa IDS (SAVIO)
- Rama: feat/quality-security
- Base: main (e8a55f4)
- Commits revisados: d5e9907, 9fb4008
- PR: [#2](https://github.com/matquittus10/savioProyecto/pull/2)
- Revisor: revisión asistida por IA, pendiente de decisión humana de Rodolfo Vargas
- Alcance: lint, cobertura, Semgrep, JWT, trust proxy, rate limiting, pruebas y compatibilidad de despliegue.
- No se modificaron CI/CD, Docker, Dockerfiles, Compose, Render ni Nginx.

## Seguimiento técnico del PR #2

Revisión local sobre `3a01f0b` en `feat/quality-security`. Se consultaron los seis archivos de despliegue de `origin/feat/ci-cd-deployment` en `7cab652` mediante `git show`. Las secciones de la revisión inicial se conservan como antecedente. El estado técnico actual es el siguiente.

| Hallazgo | Estado | Evidencia y alcance |
|---|---|---|
| REV-01 · Alta | Corregido en Express | Se eliminó la confianza en dos saltos. Por defecto se usa la IP del socket. Solo un Nginx configurado por IP exacta puede aportar una dirección en `/api/`. Queda pendiente verificar qué dirección recibe Nginx en Render. |
| REV-02 · Media | Corregida la manipulación por cabeceras en los escenarios probados | El limitador conserva `req.ip`, 25 intentos por 15 minutos y las rutas actuales. El intento 26 devuelve `429` aunque cambien las cabeceras. El aislamiento por cliente en producción depende de que el proxy identifique al cliente. |
| REV-03 · Baja | Advertencias no bloqueantes por decisión de alcance | Se mantienen los scripts y las reglas actuales. ESLint sigue fallando ante errores. Queda visible una advertencia de `no-unused-vars` por `vi` en `frontend/tests/DashboardComponents.test.js:1`. La política de advertencias queda para decisión del equipo. |

### Origen de la IP

El acceso directo y las rutas con proxy tienen longitudes distintas. Con dos saltos fijos, Express podía llegar a una posición de `X-Forwarded-For` controlada por el cliente. El limitador heredaba esa dirección como clave. La [guía de Express sobre proxies](https://expressjs.com/en/guide/behind-proxies/) describe el riesgo de las rutas de distinta longitud.

`backend/src/middleware/proxyMiddleware.js` se ejecuta antes de las rutas. Descarta la cadena recibida, `Forwarded`, `X-Forwarded-Host` y `X-Forwarded-Proto`. Para `/api/`, ambos Nginx consultados sobrescriben `X-Real-IP` con `$remote_addr`. Solo si la conexión procede de `TRUSTED_PROXY_IP` y ese valor es una IP válida y única, el middleware genera un nuevo `X-Forwarded-For` de una sola IP. Elimina también el `X-Real-IP` original. En `/health` se conserva el socket porque esas ubicaciones no sobrescriben `X-Real-IP`. El atributo `Secure` de la cookie sigue dependiendo de la configuración de producción.

| Entorno | Trayecto observado en la configuración | Consecuencia |
|---|---|---|
| Desarrollo | Cliente → Express en 3000, o cliente → Vite en 5173 → Express | Dejar `TRUSTED_PROXY_IP` sin definir. Incluso en loopback se ignoran las cabeceras. Las solicitudes por Vite pueden compartir cupo. |
| Compose | Cliente → 8080 → Nginx → backend:3000. También se publica 3000 directamente. | Sin configuración, las solicitudes por Nginx comparten su IP. Con IP fija de Nginx se reconoce el origen que este observa. El acceso directo desde otra IP siempre usa el socket. |
| Render | Entrada externa → Nginx en ${PORT} → 127.0.0.1:3000 | Con Nginx de confianza se obtiene su par inmediato. Si es un proxy externo, varios clientes pueden compartir cupo o un cliente aparecer con distintos orígenes. La prueba local no demuestra cómo Render procesa las cabeceras. |

### Coordinación pendiente en feat/ci-cd-deployment

1. **Compose**. Reservar una IP exclusiva para `frontend`. Por ejemplo, si la subred está libre, definir `networks.default.ipam.config` con `- subnet: 172.28.0.0/24`, `services.frontend.networks.default.ipv4_address: 172.28.0.10` y `services.backend.environment.TRUSTED_PROXY_IP: "172.28.0.10"`. Limitar la publicación del backend a `127.0.0.1:${PORT:-3000}:3000` para conservar la prueba local de salud del flujo de CI. Evitar una segunda ruta pública que utilice otra clave. Si la dirección de Nginx es dinámica, dejar la variable sin definir.
2. **Render**. En `docker/render-entrypoint.js`, añadir `TRUSTED_PROXY_IP: '127.0.0.1'` al objeto `entornoBackend` del proceso Express. Reservar el acceso local para procesos de confianza. Comprobar que solo se publique el puerto de Nginx y que no exista acceso alternativo al 3000. El destino local del `proxy_pass` no restringe por sí mismo la escucha de `server.js`. No activar esta confianza en un host local compartido.
3. **Nginx**. Mantener `proxy_set_header X-Real-IP $remote_addr;` en `/api/` en ambos archivos y en `/api` en la plantilla de Render. Como defensa adicional se puede sustituir `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` por `proxy_set_header X-Forwarded-For "";` en esos bloques. Express ya descarta esa cadena. Esta corrección no requiere cambios de Dockerfile.
4. **Antes de afirmar aislamiento por cliente en Render**, verificar con dos orígenes controlados si `$remote_addr` identifica al cliente, repetir con cabeceras alteradas y comprobar los contadores y el `429`. Si se ve el ingreso externo, confirmar con el proveedor los pares exclusivos y el campo que sobrescribe. Solo si garantiza la IP del cliente en el último valor de `X-Forwarded-For`, verificar el [módulo realip de Nginx](https://nginx.org/en/docs/http/ngx_http_realip_module.html) y configurar en el bloque `server` un `set_real_ip_from <IP o CIDR verificado>;` por origen, `real_ip_header X-Forwarded-For;` y `real_ip_recursive off;`. Validar con `nginx -t` y repetir la prueba. Sin esa evidencia, conservar el par inmediato y registrar el riesgo de cupo compartido. No confiar en todas las redes privadas.

### Validaciones de la corrección

Node 22.24.0 y npm 10.9.9. Se ejecutó `npm ci` en ambos proyectos sin cambiar los archivos de bloqueo.

| Comando | Backend | Frontend |
|---|---|---|
| `npm run lint` | 0 errores, 0 advertencias | 0 errores, 1 advertencia |
| `npm test` | 31/31 en 7 archivos | 53/53 en 11 archivos |
| `npm run test:coverage` | 31/31, 73,82 % sentencias, 56,33 % ramas, 78,86 % funciones, 73,70 % líneas | 53/53, 73,65 % sentencias, 71,33 % ramas, 61,85 % funciones, 75,66 % líneas |
| `npm run build` | No aplica | Correcto |

- **SE-04 y SE-05**. Supertest comprobó acceso directo, par no autorizado, IPv4 mapeada en IPv6, IP de cliente IPv6, cadenas de cero a tres valores, cabeceras falsas o inválidas, rechazo de subredes, `/health` y cupos independientes. Se simularon el socket de Compose y la entrada externa de Render. El limitador estuvo activo en las pruebas de cuota.
- **Prueba adicional local**. Nginx 1.24.0 temporal, plantilla de Render con escucha local, Express y SQLite en memoria. Pasaron `nginx -t` y `/health` (200). Con cabeceras variables, `127.0.0.2` recibió 25 respuestas 401 y luego 429. Desde `127.0.0.3` se obtuvo 401. Se comprobó `req.ip` en los 27 envíos. No se ejecutaron Docker Compose ni un despliegue en Render.
- **JWT**. Vitest usa el secreto ficticio de `tests/setup.js` y SE-06 comprueba el error cuando falta. Compose inyecta `.env` y necesita un `JWT_SECRET` propio. La comprobación de salud por sí sola no prueba que se puedan firmar sesiones. El flujo de CI consultado genera secretos efímeros. Render usa `sync: false` y requiere configurar el secreto en el servicio. La validación del entrypoint ejecutada de forma aislada rechazó 0 y 31 bytes y aceptó 32. Se mantiene la eliminación del respaldo.
- **Semgrep 1.189.0** en entorno temporal. Se entrecomillaron los dos patrones de cookies cuya sintaxis impedía leer el YAML, conservando las cinco reglas. Sobre `backend/src` y `frontend/src`, 59 archivos y 0 hallazgos tanto con `.semgrep.yml` como al añadir `p/javascript` y `p/owasp-top-ten` con `--severity ERROR --error`. El segundo análisis ejecutó 30 reglas.
- **Git**. `git diff --check` correcto. Sin cambios en workflows, archivos de despliegue ni variables de entorno versionadas. El PR #2 puede seguir en revisión. La validación operativa de Render sigue pendiente.

---

## Validaciones reales de la revisión inicial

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

## Hallazgos originales para decisión humana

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

## Resumen de la revisión inicial para Parte VI — Control de Calidad Asistido por IA

Se realizó una revisión independiente y trazable de feat/quality-security. Se verificaron npm ci, lint, pruebas, cobertura V8 y build. Aprobaron 26 tests backend y 53 frontend; el build frontend también fue exitoso. Se confirmó la eliminación del respaldo JWT y se añadió una prueba de ausencia de configuración. Se identificaron dos riesgos relacionados: confianza fija de dos saltos en trust proxy frente a X-Forwarded-For y dependencia del rate limiter respecto de esa IP; además, ESLint permite advertencias sin bloquear. Los hallazgos quedan pendientes de decisión humana de Rodolfo Vargas y no se aplicaron correcciones automáticas durante esta revisión.
