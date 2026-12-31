# Frontend de Web GIS Enterprise

Aplicación React con Vite y Leaflet para consultar capas y editar equipamientos municipales. Se conecta a la API Express y utiliza su sesión OIDC; los controles de edición reflejan los permisos recibidos del backend.

## Desarrollo

Configura primero los servicios y variables siguiendo la [guía de demostración](../docs/demo-environment.md). Desde esta carpeta:

```powershell
npm ci
npm run dev -- --host localhost --port 5173
```

## Comandos

| Comando | Función |
|---|---|
| `npm run lint` | Revisión estática |
| `npm run build` | Compilación en dist/ |
| `npm run test:e2e` | Pruebas de interfaz con API simulada |
| `npm run test:e2e:real` | Login Keycloak y CRUD persistido en PostGIS |

Playwright necesita Chromium instalado con `npx playwright install chromium`. La suite real inicia su backend en el puerto 3000 y su frontend en el 4173; ambos deben estar libres. Consulta la guía de demostración antes de ejecutarla.

## Persistencia

Los equipamientos municipales se guardan mediante la API en PostGIS. El dibujo genérico se conserva en LocalStorage; la cola de sincronización sigue en memoria y no ofrece edición offline durable ni resolución de conflictos.

Consulta el [README principal](../README.md) para arquitectura, roles, evidencia de CI y pendientes.
