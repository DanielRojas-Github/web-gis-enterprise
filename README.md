# Web GIS Enterprise

Prototipo de portafolio para consultar información geográfica y gestionar equipamientos municipales. Combina React y Leaflet, una API Express, PostgreSQL/PostGIS, GeoServer y autenticación OIDC con Keycloak.

## Funcionalidad disponible

- Inicio y cierre de sesión OIDC, con permisos de lectura y edición.
- Visor con capas, selección y herramientas de dibujo.
- Creación, edición y eliminación de equipamientos municipales mediante la API; PostGIS conserva estos cambios al recargar.
- Dibujo genérico con persistencia local en el navegador, separado de los equipamientos municipales.
- Pruebas de API, integración PostGIS y navegador, incluyendo un recorrido real de login y CRUD.

## Arquitectura

```mermaid
flowchart LR
  UI[React / Leaflet] --> API[API Express]
  API --> DB[(PostgreSQL / PostGIS)]
  API --> GS[GeoServer / WFS]
  UI --> ID[Keycloak / login]
  API --> ID
```

La API valida los permisos y persiste los equipamientos. La sesión se almacena en PostgreSQL. El dibujo genérico local no se sincroniza automáticamente con PostGIS.

## Ejecutar la demostración

Requisitos: Node.js 24, npm y Docker Engine con Docker Compose. Sigue la [guía de demostración](docs/demo-environment.md) para configurar las variables, levantar los servicios, aplicar migraciones e iniciar las aplicaciones.

| Servicio | Dirección local |
|---|---|
| Aplicación | http://localhost:5173/login |
| API | http://localhost:3000 |
| Keycloak | http://localhost:8081 |
| GeoServer | http://localhost:8080/geoserver |

Las cuentas de demostración y el flujo de identidad están documentados en la [guía OIDC](backend/src/docs/oidc-authentication.md).

## Roles

| Rol | Consulta GIS | Edita equipamientos | Estado |
|---|---|---|---|
| `gis-reader` | Sí | No | Cuenta demo: `demo-viewer` |
| `gis-editor` | Sí | Sí | Cuenta demo: `demo-editor` |
| `gis-admin` | Sí | Sí | Comparte permisos de edición; administración adicional pendiente |

## Validación

[GitHub Actions](https://github.com/DanielRojas-Github/web-gis-enterprise/actions) ejecuta tres trabajos: backend con PostGIS; lint, build y pruebas de interfaz; y navegador con OIDC/PostGIS reales. La [ejecución del commit 5c847fa](https://github.com/DanielRojas-Github/web-gis-enterprise/actions/runs/52869580555) completó el pipeline correctamente.

Para repetir las pruebas en tu equipo, consulta los requisitos y puertos en la [guía de demostración](docs/demo-environment.md#pruebas). Las pruebas reales escriben datos temporales en la base configurada.

## Alcance y próximos pasos

El alcance actual es una demostración local conectada. Quedan pendientes el control de conflictos multiusuario, la idempotencia de creación, la cola offline durable y los permisos administrativos específicos. Staging, monitoreo y rollback necesitan validación antes de un despliegue público.

- [Plan y estado consolidado](docs/plan-recuperacion-rectificacion-produccion.md#11-estado-consolidado-y-orden-de-trabajo)
- [Checklist de staging](docs/staging-checklist.md)
- [Respaldo y restauración de demostración](docs/demo-environment.md#respaldo-y-restauración-aislada)
