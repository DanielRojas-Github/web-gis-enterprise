# Checklist de staging

Esta checklist define el mínimo necesario para validar el prototipo en un entorno separado del desarrollo local. No sustituye un diseño de producción de alta disponibilidad.

## Configuración

- Usar un archivo de variables fuera de Git y un `SESSION_SECRET` aleatorio.
- Configurar un proveedor OIDC HTTPS o documentar explícitamente que el entorno es solo local.
- Definir `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` y `OIDC_REDIRECT_URI` con los dominios exactos de staging.
- Usar credenciales distintas de las demo y de cualquier entorno compartido.
- Mantener PostGIS y GeoServer en una red privada; publicar solo el frontend y la API mediante el proxy del entorno.
- Ejecutar la API con `RUN_MIGRATIONS_ON_START=false`.

## Despliegue

1. Crear el respaldo de la base de staging y comprobar que el archivo no esté vacío.
2. Restaurar una copia en un destino aislado si el esquema o los datos cambian.
3. Ejecutar `npm run migrate` como una tarea controlada.
4. Iniciar el backend y comprobar `/health` y `/ready`.
5. Iniciar el frontend con `VITE_API_URL` apuntando a la API de staging.
6. Ejecutar las pruebas backend, lint, build y Playwright real.

## Criterios de aceptación

- `GET /health` responde `200` con `status: ok`.
- `GET /ready` responde `200` con `database: up`.
- Un usuario lector puede consultar la capa municipal y no ve acciones de escritura.
- Un usuario editor puede crear, editar y eliminar un equipamiento.
- Una edición sobrevive a una recarga y la API devuelve el estado persistido.
- Las rutas protegidas devuelven `401` o `403` cuando corresponde.
- No existen secretos en el repositorio ni puertos de base de datos expuestos públicamente.

## Rollback

- Conservar la versión anterior de frontend y backend hasta completar la aceptación.
- Detener escrituras si se detecta una regresión de datos.
- Volver a la versión anterior de la aplicación.
- Restaurar datos solo sobre el destino confirmado y con aprobación del propietario de datos.
- Repetir `/health`, `/ready`, login, consulta y CRUD antes de reabrir escrituras.

La evidencia de staging debe registrar versión, fecha, responsable, respaldo usado, resultado de migración, pruebas ejecutadas y decisión de continuar o revertir.
