Aplica estrictamente el ciclo TDD (Red-Green-Refactor) para el requisito: $ARGUMENTS

1. Lee @docs/dominio.md y @docs/api.md respetando las reglas de capas de AGENTS.md.
2. Escribe PRIMERO los tests en Vitest/Supertest (`backend/tests/` o `frontend/tests/`) cubriendo flujo normal y casos borde.
3. Ejecuta los tests y verifica que FALLEN (fase Red).
4. Implementa el código mínimo limpio respetando la separación de capas (sin SQL en controllers ni req/res en services) para que pasen (fase Green).
5. Propón refactorizaciones manteniendo todos los tests en verde y verifica no introducir números mágicos ni vulnerabilidades.
