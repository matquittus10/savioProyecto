# Plataforma Educativa Institucional IDS — `savioProyecto`

MVP web progresivo (PWA) liviano, inclusivo y seguro para el **Nivel Secundario del Instituto Domingo Savio (La Paz, Bolivia)**, complementario al **SIE** del Ministerio de Educación.

## Stack y Arquitectura
- **Backend**: Node.js + Express + SQLite (`better-sqlite3`) con arquitectura estricta por capas (`db/`, `models/`, `services/`, `controllers/`, `routes/`, `middleware/`, `utils/`).
- **Frontend**: Vue 3 + Vite + Pinia + Vue Router + Axios (PWA móvil-first, bundle productivo ~83 KB gzipped, WCAG AA, 100 % español).
- **Pruebas**: Vitest + Supertest (`backend/tests/` incluyendo `security.test.js` y `frontend/tests/`).
- **Despliegue y CI/CD**: Docker + Docker Compose + GitHub Actions (`.github/workflows/ci.yml`, con validación, smoke test y publicación condicionada en GHCR).

## Módulos Implementados (V1 — RF-01 a RF-10 + IT-01 a IT-06)
- **M1 — Acceso Inclusivo**: Familias sin correo obligatorio (CI o celular + *"Código de 6 números enviado a tu celular"*), acceso institucional + SSO Microsoft 365 simulado, recuperación autónoma y cookies `HttpOnly` con revocación.
- **M2 — Gestión Académica y SIE**: Calificaciones por dimensiones bolivianas (`Ser 5 / Saber 45 / Hacer 40 / Decidir 5 / Autoevaluación 5`), alerta interna `< 51`, recuperación pedagógica, autoguardado local ante cortes de Wi-Fi (`IT-02`), importación CSV validada por RUDE, filtro `< 51` (`IT-05`) y exportación SIE sin estudiantes retirados.
- **M3 — Portal Familiar y Estudiantil**: Selector multihijo en 1 sesión, permisos diferenciados (`Autorizado para retiro escolar` vs. `Solo consulta académica`), soporte para apoderados no parentales, resumen semanal (`En proceso / recuperable`), cero rankings públicos (Ley N.° 548) y Modo ahorro de datos (`IT-06`).
- **M4 — Regencia Rápida y Directorio**: Registro táctil 1-mano (`>= 48x48px`, `Deshacer` 5s, `IT-03`), tolerancia `07:40`, falta `> 08:00`, citación automática al 3.° atraso mensual, difusión inmediata de licencias médicas a docentes, búsqueda de retiros `< 5s`, permisos temporales de retiro por el día (`IT-04`) e historial disciplinario confidencial.
- **M5 — Comunicados Oficiales**: Flujo de aprobación por Dirección, plantillas urgentes preaprobadas con copia inmediata a Dirección y constancia exacta de lectura por familia.
- **M6 — Calendario, Guías, Mensajería y Trámites**: Calendario unificado, descarga de guías livianas, mensajería/citas con encolado silencioso fuera del horario laboral docente (sin exponer teléfonos personales) y bandeja digital de trámites.

*(Nota: `RF-11` — pagos QR y facturación electrónica SIAT/SIN — permanece diferido a Fase 2 conforme a la especificación).*

## Ejecución Rápida Local
```bash
# 1. Backend (puerto 3000)
cd backend
npm install
npm test
npm run dev

# 2. Frontend (puerto 5173, en otra terminal)
cd frontend
npm install
npm test
npm run dev
```

## Cuentas de Demostración (100 % Ficticias — Ley N.° 548)
- **Familias (CI o celular + código demo de 6 dígitos)**:
  - `71520101` — Sra. Patricia Arce (Madre multihijo · Autorizada para retiro)
  - `71520102` — Sr. Roberto Flores (Padre separado · Solo consulta académica)
  - `72033445` — Sra. Rosa María Villarroel (Abuela apoderada no parental, sin correo)
- **Institucional (contraseña `Savio2026!`)**:
  - `diego.morales` (Docente Mat/Fís) · `martha.gutierrez` (Docente Com)
  - `ana.quispe` (Estudiante 3.° A) · `julio.garcia` (Regente)
  - `carmen.valdez` (Secretaría) · `eduardo.salinas` (Director General)

## Documentación del Repositorio
- [`AGENTS.md`](./AGENTS.md) — Reglas de arquitectura, código limpio y Guardrails de Seguridad.
- [`docs/dominio.md`](./docs/dominio.md) — Actores, reglas de negocio y máquinas de estado.
- [`docs/api.md`](./docs/api.md) — Contrato completo de endpoints REST.
- [`docs/qa-plan.md`](./docs/qa-plan.md) — Estrategia QA, TDD y bitácora de defectos.
- [`docs/security-plan.md`](./docs/security-plan.md) — Auditoría OWASP API Top 10, matriz de riesgos y hardening.
- [`docs/operaciones.md`](./docs/operaciones.md) — Despliegue Docker, smoke test `/health`, respaldos SQLite y rollback.
- [`docs/prompts-log.md`](./docs/prompts-log.md) — Bitácora técnica de iteraciones y correcciones.
