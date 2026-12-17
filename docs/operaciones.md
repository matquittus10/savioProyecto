# Guía de Operaciones, Respaldos y Rollback — `savioProyecto`

Manual operativo técnico diseñado para mitigar el riesgo de administrador único (`bus factor = 1`, `RNF-05`), asegurando despliegues reproducibles, respaldos verificables de SQLite y reversión rápida ante fallos.

---

## 1. Requisitos Previos y Configuración de Entorno
1. Copiar la plantilla versionada `.env.example` hacia `.env` (nunca versionar `.env` en Git):
   ```bash
   cp .env.example .env
   ```
2. Editar `.env` en producción con valores seguros:
   - `NODE_ENV=production`
   - `JWT_SECRET`: cadena aleatoria de mínimo 32 caracteres (`openssl rand -hex 32`)
   - `COOKIE_SECURE=true` (cuando el sitio opera detrás de proxy HTTPS/TLS 1.3)
   - `DEMO_MOSTRAR_CODIGO=false`
   - `CORS_ORIGIN=https://plataforma.ids.edu.bo` (o `http://localhost:8080` en entorno de prueba Docker)

---

## 2. Despliegue con Docker Compose

### 2.1 Arranque local desde código fuente
```bash
docker compose up -d --build
```
- **Backend**: puerto `3000`, base de datos SQLite persistida en el volumen nombrado `savio_sqlite_data` montado en `/app/data/savio.db`.
- **Frontend PWA (Nginx)**: puerto `8080`, sirve el bundle ligero compilado y hace proxy transparente de `/api/` y `/health` hacia `backend:3000`.

### 2.2 Arranque usando imágenes publicadas en GHCR
```bash
export IMAGE_TAG=1.0.0
docker compose pull
docker compose up -d
```

---

## 3. Smoke Test de Verificación (`/health`)
Tras cada despliegue o rollback, verificar que el backend y SQLite respondan `200 OK`:

```bash
# Directo al backend
curl -fsS http://localhost:3000/health

# A través del proxy Nginx del frontend
curl -fsS http://localhost:8080/health
```
Respuesta esperada:
```json
{"status":"ok","database":"connected","timestamp":"2026-12-15T01:16:24.239Z"}
```
*(Estado de esta etapa: el endpoint `GET /health` existe y su respuesta local fue verificada previamente. El workflow `.github/workflows/ci.yml` ahora construye y levanta los contenedores, comprueba el backend, el proxy Nginx y el frontend, y solo después publica en GHCR. La estación actual no tiene Docker instalado; la ejecución real de contenedores queda pendiente de GitHub Actions.)*

---

## 4. Respaldos Diarios y Restauración SQLite (RNF-05: RPO <= 24h, RTO < 30 min)

### 4.1 Respaldo en caliente sin corrupción WAL
```bash
FECHA=$(date +%Y%m%d-%H%M)
docker compose exec -T backend node -e "
  const Database = require('better-sqlite3');
  const db = new Database('/app/data/savio.db', { readonly: true });
  db.backup('/app/data/backup-${FECHA}.db').then(() => { db.close(); console.log('Respaldo completado'); });
"
docker cp savio-backend:/app/data/backup-${FECHA}.db ./backups/backup-${FECHA}.db
```
Copiar el archivo `./backups/backup-${FECHA}.db` diariamente a almacenamiento en nube independiente (ej. bucket cifrado o Google Drive/OneDrive institucional).

### 4.2 Procedimiento de restauración (< 30 minutos)
```bash
docker compose stop backend
docker run --rm -v savioproyecto_savio_sqlite_data:/data -v "$(pwd)/backups:/backup" alpine \
  cp /backup/backup-YYYYMMDD-HHMM.db /data/savio.db
docker compose start backend
curl -fsS http://localhost:3000/health
```

---

## 5. Procedimiento de Rollback (`v1.1.0` defectuosa → `v1.0.0` estable)

Si un despliegue etiquetado como `v1.1.0` falla el smoke test `/health` o introduce una regresión crítica:

1. **Publicación previa de referencia**: El workflow `.github/workflows/ci.yml` ejecuta los controles y el smoke test antes de publicar las imágenes por versión semántica al crear cada tag Git:
   ```bash
   git tag v1.0.0 && git push origin v1.0.0
   # Imágenes resultantes en GHCR:
   # ghcr.io/matquittus10/savioproyecto-backend:1.0.0
   # ghcr.io/matquittus10/savioproyecto-frontend:1.0.0
   ```
2. **Detectar el fallo en `v1.1.0`**:
   ```bash
   curl -i http://localhost:3000/health
   docker compose logs --tail=100 backend
   ```
3. **Ejecutar rollback inmediato fijando `IMAGE_TAG=1.0.0`**:
   ```bash
   export IMAGE_TAG=1.0.0
   docker compose pull backend frontend
   docker compose up -d --no-build --force-recreate backend frontend
   ```
4. **Verificar recuperación de servicio**:
   ```bash
   curl -fsS http://localhost:3000/health
   curl -fsS http://localhost:8080/health
   ```
5. **Confirmar persistencia de datos**: Al residir SQLite en el volumen `savio_sqlite_data`, el rollback de imágenes no elimina registros escolares. Si `v1.1.0` aplicó una migración destructiva de esquema, restaurar primero el respaldo previo de la Sección 4.2.

---

## 6. Demo en un servicio Render Free (Fase CI/CD 02)

El despliegue opcional en Render utiliza `render.yaml` y el Dockerfile multietapa `docker/render.Dockerfile`. Una sola instancia ejecuta Nginx para el frontend y proxy, y Node/Express para la API. Docker Compose y los Dockerfiles originales de backend/frontend siguen siendo la arquitectura local de dos servicios.

### 6.1 Variables de Render

Configurar `JWT_SECRET` como secreto aleatorio de al menos 32 bytes, `CORS_ORIGIN` con el origen HTTPS del servicio y mantener `NODE_ENV=production` y `COOKIE_SECURE=true`. El valor predeterminado es `DEMO_MOSTRAR_CODIGO=false`. Render entrega `PORT`. La aplicación usa `/tmp/savio.db` en este servicio.

### 6.2 CI y despliegue

El workflow `.github/workflows/ci.yml` construye y prueba la imagen Render antes de publicar y de solicitar un despliegue. El job de publicación pública requiere `RENDER_DEPLOY_HOOK` y `RENDER_PUBLIC_URL`, solicita el SHA del mismo push a `main` y espera que `/__version`, `/health` y `/` respondan con ese commit antes de marcar exitoso.

Los pasos completos para crear el servicio gratuito, conectar GitHub y configurar el hook/variables están en [`docs/FASE_CICD_02_RENDER.md`](./FASE_CICD_02_RENDER.md).

### 6.3 Pérdida de datos en el plan gratuito

Render Free tiene almacenamiento efímero y no permite discos persistentes. SQLite en `/tmp/savio.db` se puede perder al suspender, reiniciar o redesplegar el servicio. La semilla ficticia se vuelve a cargar cuando la base está vacía. No hay persistencia garantizada ni respaldo operativo; usar esta opción solo para demostración con datos ficticios.

### 6.4 Ingreso familiar para una demostración académica

**Mostrar el código de un solo uso en la misma pantalla es una simulación académica. No constituye un segundo factor real ni acredita la posesión del celular.** No hay proveedor de SMS. Cualquier visitante que conozca un identificador autorizado podrá entrar en esa cuenta ficticia durante la demostración. Usar únicamente una instancia sin datos reales.

1. Esperar a que CI/CD despliegue la versión con esta corrección. Comparar `/__version` con el SHA del push a `main` y comprobar `/health`.
2. En el panel de Render abrir el servicio web → **Environment** → **Edit**. Cambiar solo `DEMO_MOSTRAR_CODIGO` a `true` en minúsculas. Mantener `NODE_ENV=production`, las cookies seguras y los controles de red. Seleccionar **Save and deploy** y esperar a que el servicio esté disponible. [Opciones de guardado de Render](https://render.com/docs/configure-environment-variables).
3. Abrir `/login` en una ventana privada. En «Accesos para demostración académica» elegir un perfil familiar o ingresar su celular ficticio y pulsar «Recibir código». Las tres familias autorizadas son multihijo (`71520101`), solo consulta (`71520102`) y apoderada no parental (`72033445`). Comprobar el aviso, el código de seis números y el acceso al portal tras pulsar «Ingresar al portal familiar».
4. Confirmar que «Recupera tu ingreso» nunca muestra un código. La recuperación simulada se limita a las tres familias y la docente ficticia `martha.gutierrez`. Sin canal de entrega, solo las pruebas automatizadas completan ese recorrido leyendo SQLite en memoria. Evitar capturas que incluyan códigos o cookies.
5. Al terminar, cerrar sesión, restaurar `DEMO_MOSTRAR_CODIGO=false` y volver a elegir **Save and deploy**. Verificar que una solicitud nueva ya no muestra el código. Revisar el valor tras sincronizar el Blueprint, que conserva el valor predeterminado seguro.

La semilla registra los identificadores internos en `cuentas_demo` al crear una base vacía. La autorización exige coincidencia de cuenta, rol, carnet, teléfono y usuario. Las bases anteriores reciben la tabla vacía sin autorizaciones retroactivas. Si falta el registro, usar una instancia de demostración con una base nueva y ficticia. No borrar datos existentes ni autorizar por coincidencia de teléfono.
