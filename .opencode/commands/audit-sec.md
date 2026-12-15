Actúa como auditor AppSec (OWASP API Security Top 10 y cumplimiento de Ley N.° 548 de protección de menores).
Analiza @docs/api.md, `backend/src/middleware/`, `backend/src/routes/`, `backend/src/services/` y `backend/src/models/`.
No edites archivos. Devuelve una tabla de riesgos con:
Vulnerabilidad | Archivo y línea | Probabilidad/Impacto | Escenario de ataque | Mitigación recomendada.
Enfócate en:
- IDOR / RBAC (aislamiento estricto por familia, curso, rol y confidencialidad del historial disciplinario).
- Inyección SQL (uso exclusivo de consultas parametrizadas) y XSS (sanitización de entradas).
- Manejo de JWT/sesión (cookies HttpOnly/SameSite/Secure, expiración corta, revocación).
- Fuerza bruta en login/código de acceso/recuperación (rate limiting).
- Exposición de datos sensibles de menores, teléfonos personales docentes o rankings prohibidos.
- Secretos hardcodeados o archivos `.env` expuestos.
