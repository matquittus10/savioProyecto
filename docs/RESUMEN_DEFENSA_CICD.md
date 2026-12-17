# Guion de defensa — CI/CD y despliegue

## Guion oral de aproximadamente dos minutos

En esta parte presentamos cómo automatizamos la validación y preparación de entrega de savioProyecto. Inicialmente había dos workflows separados: uno ejecutaba las pruebas y auditorías, y otro podía publicar imágenes Docker sin esperar esos resultados. Consolidamos la cadena en un workflow de GitHub Actions y conectamos los jobs con dependencias explícitas. Así, una publicación en GHCR requiere que backend, frontend, seguridad y las pruebas de contenedores terminen correctamente para el mismo commit. Los pull requests ejecutan controles, pero no publican imágenes ni solicitan el despliegue público.

El proyecto conserva dos contenedores para uso con Docker Compose: Express con SQLite y un frontend estático servido por Nginx. Compose monta SQLite en un volumen nombrado y verifica `/health`. Además preparamos una imagen de servicio único para Render con Nginx y Node. La imagen se valida antes de que el pipeline permita continuar.

En el primer PR apareció un fallo real: Nginx no podía abrir su archivo de error y devolvía `ENXIO`. El diagnóstico encontró que Node ejecutaba `nginx -t` con pipes predeterminados, incompatibles con el enlace del log a `/dev/stderr`. Se corrigió usando `stdio: 'inherit'`, conservando la prueba de configuración. El run posterior pasó los cinco jobs de CI y los smoke tests en 42 segundos; al ser un PR, publicación y deploy se omitieron.

Integramos el trabajo de QA en `24d5d0f`. Pasaron localmente las 84 pruebas, ESLint sin errores, las auditorías al nivel alto y Semgrep. También comprobamos con Nginx y Express que cambiar cabeceras no renueva el cupo y que el intento 26 recibe un 429. Render añade proxies externos, por lo que todavía debemos medir si dos usuarios comparten contador. Para cerrar la entrega faltan los seis controles juntos en GitHub Actions, los paquetes de GHCR y la verificación pública del SHA. Render Free se reserva para una demostración con datos ficticios porque su almacenamiento es efímero.

## Diagrama simplificado

```mermaid
flowchart LR
  PR[Pull request] --> CI[Pruebas + seguridad + smoke]
  CI -->|gates aprobados| PUB{¿Push a main/tag?}
  PUB -->|No: PR| FIN[Sin publicación]
  PUB -->|Sí| GHCR[Imágenes backend/frontend]
  GHCR -->|main| RENDER[Deploy Render preparado]
  RENDER --> SMOKE[Verificar SHA + salud + frontend]
```

**Evidencias disponibles.** El [run de infraestructura](https://github.com/matquittus10/savioProyecto/actions/runs/49933941901) aprobó cinco jobs y el [run de QA](https://github.com/matquittus10/savioProyecto/actions/runs/49951659550) aprobó tres del flujo anterior. La [fase 04](FASE_CICD_04_INTEGRACION_FINAL.md) distingue esos antecedentes de las pruebas locales y la ejecución integrada pendiente.

## Preguntas técnicas y respuestas

### 1. ¿Qué problema resolvió la consolidación de workflows?

Antes, el workflow Docker podía publicar por un push a `main` o por un tag sin esperar CI. Ahora la publicación depende mediante `needs` de las pruebas, auditorías, SAST y smoke tests del mismo workflow.

### 2. ¿Qué sucede si se abre un pull request?

Se ejecutan los controles configurados. La condición de `publish-images` excluye `pull_request`, y el deploy requiere específicamente un evento `push` en `main`. El run exitoso #12 confirma que publicación y deploy se omitieron en el PR.

### 3. ¿Por qué se etiqueta la imagen con el SHA completo?

El SHA relaciona la imagen con un commit exacto y permite identificar qué código fue validado. Se conservan también tags semánticos y aliases operativos como la rama y `latest`.

### 4. ¿Qué verifica el smoke test de Docker Compose?

Comprueba que backend y SQLite responden correctamente en `/health`, que Nginx enruta esa salud y sirve el frontend, y que `/app/data` está montado como volumen Docker para la base SQLite local.

### 5. ¿Cuál fue la causa del fallo `ENXIO` de Nginx?

`spawnSync` ejecutaba `nginx -t` con pipes predeterminados. Nginx intentaba abrir `/var/log/nginx/error.log`, enlazado a `/dev/stderr`, y esa apertura fallaba en ese contexto. `stdio: 'inherit'` conectó los descriptores del proceso con los del contenedor y mantuvo tanto `nginx -t` como los logs accesibles.

### 6. ¿La corrección fue comprobada en contenedor?

Sí. El run posterior de GitHub Actions, sobre `c3d34f6`, aprobó el smoke de la imagen Render y Compose. La duración total fue 42 segundos. Docker no está instalado localmente, así que no se hizo un build local.

### 7. ¿Ya están aprobados Semgrep y los reportes de cobertura?

En local, Semgrep 1.189.0 ejecutó 30 reglas en 59 archivos sin hallazgos ERROR. La cobertura de sentencias fue 73,82 % en backend y 73,52 % en frontend. Se generaron ambos informes. Queda acreditar su publicación y descarga en Actions. ESLint conserva una advertencia y la auditoría frontend informa cuatro vulnerabilidades moderadas de desarrollo.

### 8. ¿Por qué Render Free no es adecuado para datos persistentes?

El filesystem de Render Free es efímero, no admite disco persistente y puede perder SQLite al suspenderse, reiniciarse o redesplegarse. Además, el servicio se suspende tras quince minutos sin tráfico entrante y puede tardar alrededor de un minuto en reactivarse. Se limita a una demostración con datos ficticios.

### 9. ¿Se publicó o desplegó el MVP?

No hay evidencia de publicación definitiva en GHCR, URL pública, smoke test público o SHA desplegado. El run #12 fue un PR y omitió esos jobs, como corresponde. Se completarán esos datos después de validar el PR actualizado y ejecutar el pipeline en `main`.

### 10. ¿Cómo sabemos qué IP utiliza el limitador?

En Compose solo se acepta a Nginx en `172.28.0.10`. En Render, Express escucha y confía en `127.0.0.1`. Nginx reemplaza `X-Real-IP` por el par que observa y elimina `X-Forwarded-For`. En local, un segundo origen conservó su cupo. En Render ese par puede ser un balanceador. Debemos repetir la prueba desde dos redes antes de afirmar que los contadores son independientes.

### 11. ¿Cómo se demuestra qué commit llegó a Render?

El hook recibe el SHA completo del push a `main` mediante `ref`. GitHub Actions espera que `/__version` devuelva exactamente ese SHA y exige salud de SQLite y frontend disponibles. Una respuesta 200 o 202 del hook solo acredita el inicio o la puesta en cola de la solicitud.
