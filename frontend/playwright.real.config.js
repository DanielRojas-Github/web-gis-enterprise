import { defineConfig } from '@playwright/test'
import dotenv from 'dotenv'
import process from 'node:process'

dotenv.config({ path: '../backend/.env' })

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
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        NODE_ENV: 'development',
        PORT: '3000',
        DB_HOST: process.env.DB_HOST || 'localhost',
        DB_PORT: process.env.DB_PORT || '5432',
        DB_NAME: process.env.DB_NAME || 'gisdb',
        DB_USER: process.env.DB_USER || 'postgres',
        DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
        GEOSERVER_USER: process.env.GEOSERVER_USER || 'test-user',
        GEOSERVER_PASSWORD: process.env.GEOSERVER_PASSWORD || 'test-password',
        OIDC_ISSUER: process.env.OIDC_ISSUER || 'http://localhost:8081/realms/web-gis',
        OIDC_CLIENT_ID: process.env.OIDC_CLIENT_ID || 'web-gis-backend',
        OIDC_CLIENT_SECRET: process.env.OIDC_CLIENT_SECRET || 'webgis-local-client-secret',
        OIDC_REDIRECT_URI: process.env.OIDC_REDIRECT_URI || 'http://localhost:3000/api/auth/callback',
        OIDC_ROLES_CLAIM: process.env.OIDC_ROLES_CLAIM || 'realm_access.roles',
        SESSION_SECRET: process.env.SESSION_SECRET || 'real-e2e-session-secret-with-at-least-32-characters',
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
      reuseExistingServer: false,
      env: {
        VITE_API_URL: 'http://localhost:3000/api',
      },
    },
  ],
})
