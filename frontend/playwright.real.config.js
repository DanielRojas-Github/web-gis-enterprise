import { defineConfig } from '@playwright/test'
import process from 'node:process'

const baseURL = 'http://localhost:4173'

export default defineConfig({
  testDir: './e2e-real',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node src/server.js',
      cwd: '../backend',
      url: 'http://localhost:3000/',
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
      env: {
        NODE_ENV: 'development',
        PORT: '3000',
        DB_HOST: 'localhost',
        DB_PORT: '5432',
        DB_NAME: 'gisdb',
        DB_USER: 'postgres',
        DB_PASSWORD: 'postgres',
        GEOSERVER_USER: 'test-user',
        GEOSERVER_PASSWORD: 'test-password',
        OIDC_ISSUER: 'http://localhost:8081/realms/web-gis',
        OIDC_CLIENT_ID: 'web-gis-backend',
        OIDC_CLIENT_SECRET: 'webgis-local-client-secret',
        OIDC_REDIRECT_URI: 'http://localhost:3000/api/auth/callback',
        OIDC_ROLES_CLAIM: 'realm_access.roles',
        SESSION_SECRET: 'real-e2e-session-secret-with-at-least-32-characters',
        FRONTEND_URL: baseURL,
        CORS_ALLOWED_ORIGINS: baseURL,
        GIS_READ_ROLES: 'gis-reader,gis-editor,gis-admin',
        GIS_WRITE_ROLES: 'gis-editor,gis-admin',
        RUN_MIGRATIONS_ON_START: 'true',
      },
    },
    {
      command: 'node ./node_modules/vite/bin/vite.js --host localhost --port 4173 --strictPort',
      url: `${baseURL}/login`,
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_API_URL: 'http://localhost:3000/api',
      },
    },
  ],
})
