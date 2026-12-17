# Guion de defensa — CI/CD y despliegue

## Guion oral de aproximadamente dos minutos

En esta parte presentamos cómo automatizamos la validación y preparación de entrega de savioProyecto. Inicialmente había dos workflows separados: uno ejecutaba las pruebas y auditorías, y otro podía publicar imágenes Docker sin esperar esos resultados. Consolidamos la cadena en un workflow de GitHub Actions y conectamos los jobs con dependencias explícitas. Así, una publicación en GHCR requiere que backend, frontend, seguridad y las pruebas de contenedores terminen correctamente para el mismo commit. Los pull requests ejecutan controles, pero no publican imágenes ni solicitan el despliegue público.

El proyecto conserva dos contenedores para uso con Docker Compose: Express con SQLite y un frontend estático servido por Nginx. Compose monta SQLite en un volumen nombrado y verifica `/health`. Además preparamos una imagen de servicio único para Render con Nginx y Node. La imagen se valida antes de que el pipeline permita continuar.

En el primer PR apareció un fallo real: Nginx no podía abrir su archivo de error y devolvía `ENXIO`. El diagnóstico encontró que Node ejecutaba `nginx -t` con pipes predeterminados, incompatibles con el enlace del log a `/dev/stderr`. Se corrigió usando `stdio: 'inherit'`, conservando la prueba de configuración. El run posterior pasó los cinco jobs de CI y los smoke tests en 42 segundos; al ser un PR, publicación y deploy se omitieron.

La etapa de calidad ya está preparada para exigir ESLint, cobertura y Semgrep, pero se encuentra pendiente de integrar los archivos del responsable de QA y ejecutar esos nuevos gates. Tampoco afirmamos publicación definitiva ni despliegue. Render Free solo se contempla para una demostración: SQLite vive en almacenamiento efímero y el servicio se suspende tras quince minutos sin tráfico. Por eso, el cierre requiere integrar QA, ejecutar el workflow en `main` y completar las evidencias finales antes de declarar el MVP desplegado.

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

**Estado actual:** el flujo está configurado; el run disponible confirma la etapa anterior a lint/cobertura/Semgrep. La publicación y el despliegue final siguen pendientes de evidencia.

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

No. El workflow tiene los gates y rutas de artefactos configurados, pero en la rama documentada aún faltaban `.semgrep.yml`, los scripts de QA y la confirmación de las rutas de cobertura. No se reporta un resultado que no haya sido ejecutado.

### 8. ¿Por qué Render Free no es adecuado para datos persistentes?

El filesystem de Render Free es efímero, no admite disco persistente y puede perder SQLite al suspenderse, reiniciarse o redesplegarse. Además, el servicio se suspende tras quince minutos sin tráfico entrante y puede tardar alrededor de un minuto en reactivarse. Se limita a una demostración con datos ficticios.

### 9. ¿Se publicó o desplegó el MVP?

No hay evidencia de publicación definitiva en GHCR, URL pública, smoke test público o SHA desplegado. El run #12 fue un PR y omitió esos jobs, como corresponde. Se completarán esos datos después de integrar QA y ejecutar el pipeline en `main`.
