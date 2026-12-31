# Entorno de demostración

Esta configuración levanta una demostración local reproducible con Keycloak, PostgreSQL/PostGIS y GeoServer. El backend y el frontend se ejecutan con Node.js para conservar el flujo de desarrollo actual; los servicios de datos se ejecutan en Docker.

## Preparación

Si ya tienes archivos de entorno configurados, conserva una copia privada y combina los valores necesarios; no los sobrescribas. Usa Node.js 24 y npm.

1. Copia `.env.demo.example` a `.env.demo` y reemplaza todos los valores `replace-with-...`.
2. Copia `backend/.env.demo.example` a `backend/.env` y coloca los mismos valores de base de datos, GeoServer, Keycloak y sesión.
3. Copia `frontend/.env.demo.example` a `frontend/.env`.
4. Comprueba que Docker Engine esté iniciado y que los puertos `5432`, `8080` y `8081` estén disponibles.

Los archivos `.env` contienen secretos locales y no deben añadirse a Git. Las credenciales del realm demo (`demo-viewer` y `demo-editor`) son únicamente para localhost.

## Arranque

Desde la raíz del repositorio:

```powershell
docker compose --env-file .env.demo -f docker-compose.demo.yml up -d
```

Espera a que Keycloak responda y después ejecuta la migración controlada:

```powershell
docker compose --env-file .env.demo -f docker-compose.demo.yml ps
Invoke-WebRequest http://localhost:8081/realms/web-gis/.well-known/openid-configuration
Set-Location backend
npm ci
npm run migrate
```

En otra terminal inicia el backend:

```powershell
Set-Location backend
npm start
```

En una tercera terminal inicia el frontend:

```powershell
Set-Location frontend
npm ci
npm run dev -- --host localhost --port 5173
```

Abre `http://localhost:5173/login` y usa uno de los usuarios demo definidos en `backend/src/docs/oidc-authentication.md`.

## Pruebas

Mantén los servicios Docker activos. Para la suite real, detén el backend manual y deja libres los puertos `3000` y `4173`. Desde la raíz:

```powershell
Set-Location frontend
npx playwright install chromium
npm run test:e2e
npm run test:e2e:real
```

La suite `test:e2e` inicia su propio frontend temporal. La suite `test:e2e:real` inicia su propio backend y frontend con la configuración demo; antes de ejecutarla, detén cualquier backend o frontend manual que esté usando los puertos `3000` o `4173`. La prueba real autentica contra Keycloak y escribe en PostGIS. Limpia el equipamiento creado al finalizar; si se interrumpe antes de la limpieza, elimina manualmente el registro de prueba desde la aplicación.

### Cierre de sesión en instalaciones existentes

El realm versionado permite regresar después del logout a `http://localhost:5173/login?logged_out=1` (demo manual) y `http://localhost:4173/login?logged_out=1` (Playwright). Si Keycloak ya tenía el realm importado, verifica esas dos entradas en el cliente `web-gis-backend`, campo **Valid post logout redirect URIs**. Un reinicio con importación no actualiza automáticamente un realm existente; no elimines el realm para aplicar este ajuste.

### Evidencia del ensayo local

Ensayo realizado el 30/12/2026 sobre los servicios demo ya activos, con base de código `5c847fa` y los cambios locales de suite y realm:

- `npm run test:e2e:real`: 2 pruebas aprobadas y proceso terminado con código 0.
- Lector: login real, consulta HTTP 200, controles deshabilitados y escritura rechazada con 403.
- Logout: regreso al login y sesión/consulta protegida rechazadas con 401.
- Editor: crear, recargar y recuperar, editar y eliminar un equipamiento temporal en PostGIS.
- `/health` y `/ready`: HTTP 200; `npm run lint`: aprobado.

Se corrigió la dirección de retorno de logout para el puerto 4173 tanto en el archivo de realm como en el cliente local existente. Este ensayo valida el entorno actual; no acredita una instalación desde cero, un despliegue público ni restauración con datos representativos. La prueba del editor presupone una capa municipal sin otros marcadores; úsala en una base de demostración dedicada.

## Respaldo y restauración aislada

El script de respaldo genera un archivo custom de PostgreSQL fuera del control de Git:

```powershell
Set-Location "C:\Users\HP\Documents\Developer_Proyects\web-gis-enterprise"
.\scripts\backup-demo.ps1
```

El archivo se guarda en `backups/`, que está excluido de Git. Para validar una restauración, crea una base temporal separada y restaura allí el archivo; no restaures sobre `gisdb` mientras la demostración esté en uso:

```powershell
docker compose --env-file .env.demo -f docker-compose.demo.yml exec -T postgres createdb -U postgres gisdb_restore_check
docker compose --env-file .env.demo -f docker-compose.demo.yml exec -T postgres pg_restore --clean --if-exists --no-owner --no-privileges -U postgres -d gisdb_restore_check /tmp/demo-postgis.dump
```

Antes de usar `pg_restore`, copia el archivo generado al contenedor con `docker cp`. Comprueba después las tablas, el conteo de equipamientos y una consulta GeoJSON en la base temporal. El procedimiento de restauración productiva requiere un respaldo, una ventana aprobada y una validación del destino; esta comprobación local no sustituye ese procedimiento.

## Detención y datos

```powershell
docker compose --env-file .env.demo -f docker-compose.demo.yml down
```

Ese comando detiene los contenedores y conserva el volumen `demo_postgres_data`. Para una demostración limpia, usa un nombre de proyecto nuevo o elimina expresamente ese volumen después de confirmar que no contiene datos que quieras conservar.

Esta configuración es para demostración local. No debe exponerse a Internet ni reutilizar sus secretos en producción.
