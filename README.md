# Peaceful Journal

Diario personal con React 19 + Vite 7 + MUI 6 y Firebase (Auth + Realtime Database). Incluye entradas por día con editor enriquecido, gestión de perfil/idioma y vista “Acerca de”.

## Requisitos
- Node 20+
- Proyecto Firebase con Auth (Email/Password) y Realtime Database habilitados

## Configuración rápida
1) Copia variables de entorno y complétalas con tu proyecto Firebase:
  ```
  cp .env.example .env
  ```
2) Instala dependencias:
  ```
  npm ci
  ```
3) Ejecuta en local:
  ```
  npm run dev
  ```

## Funcionalidades
- Autenticación email/contraseña con Firebase.
- Página de diario: calendario por día, creación/edición/eliminación de entradas, editor enriquecido, etiquetas (#tags), ánimo, borradores y autosave por sesión, filtro de calendario por etiquetas y renombrado global de etiquetas.
- Perfil: actualizar nombre e idioma de la interfaz (es/en), importar entradas desde CSV, enviar verificación de correo y cambiar contraseña con reautenticación (requiere email verificado).
- Uso con IA (opcional): copia el diario al Google Drive del usuario para que Claude, ChatGPT o Gemini lo lean con su conector de Drive.
- Navegación superior con avatar iniciales y menú Perfil, Acerca de y Logout.
- Página Acerca de con resumen de uso, privacidad y requisitos de entorno.
- Internacionalización con i18next; preferencia de idioma persistida en `localStorage`.

## Arquitectura rápida
- [src/main.jsx](src/main.jsx): monta `<App/>` con `ThemeProvider` y `CssBaseline` usando el tema de [src/theme.js](src/theme.js).
- [src/firebase.js](src/firebase.js): inicializa Firebase App/Auth/DB leyendo `import.meta.env.VITE_*`.
- [src/i18n.js](src/i18n.js): recursos es/en y persistencia de idioma.
- [src/App.jsx](src/App.jsx): gestiona sesión y navega entre Diario, Perfil y Acerca de.
- Páginas: [src/pages/LoginPage.jsx](src/pages/LoginPage.jsx), [src/pages/JournalPage.jsx](src/pages/JournalPage.jsx), [src/pages/ProfilePage.jsx](src/pages/ProfilePage.jsx), [src/pages/AboutPage.jsx](src/pages/AboutPage.jsx).
- Componentes clave: [TopNavBar](src/components/TopNavBar.jsx), [RichTextEditor](src/components/RichTextEditor.jsx), [TwoStepConfirmDialog](src/components/TwoStepConfirmDialog.jsx).
- Datos: [src/data/journalDb.js](src/data/journalDb.js) suscribe/guarda entradas y perfil.
- Copia en Drive: [src/hooks/useDriveSync.js](src/hooks/useDriveSync.js) coordina, [src/data/driveExport.js](src/data/driveExport.js) genera un documento por mes y [src/data/googleDrive.js](src/data/googleDrive.js) habla con Google.

## Scripts útiles
- `npm run dev`: arranque en local.
- `npm run build`: bundle de producción.
- `npm run preview`: sirve el build.
- `npm run lint`: linting con la config React 9 + hooks.
- `npm test`: pruebas de la copia en Google Drive.

## Copia en Google Drive (opcional)
No necesita backend: todo ocurre en el navegador. Sin `VITE_GOOGLE_CLIENT_ID` la función queda oculta.

1) En Google Cloud Console, habilita la **Google Drive API** en el proyecto.
2) Configura la pantalla de consentimiento OAuth como externa, con el scope `https://www.googleapis.com/auth/drive.file`, y pásala a producción.
3) Crea un ID de cliente OAuth de tipo aplicación web con estos orígenes de JavaScript: el dominio de producción y `http://localhost:5173`.
4) Ponlo en `.env` y en el secret `VITE_GOOGLE_CLIENT_ID` de GitHub.

Límites: la copia solo se actualiza con la app abierta, Google pide un clic cuando vence el permiso (cerca de una hora) y no funciona en los canales de vista previa de PR, porque su dominio cambia. Solo se copian entradas guardadas, nunca borradores ni autosaves.

## Deploy Firebase Hosting
1) Build: `npm run build`
2) `firebase.json` ya mapea `dist` y rewrite a `index.html`.
3) Desplegar manualmente: `firebase deploy --only hosting` (requiere `firebase login` y proyecto configurado).

## CI/CD
- Workflows en `.github/workflows` ejecutan `npm ci && npm run build` y despliegan a canales de Firebase Hosting usando secrets `VITE_*` y `FIREBASE_SERVICE_ACCOUNT_BARRETOEXE_PEACE_JOURNAL`.

## Notas de datos
- Las claves `VITE_*` quedan expuestas en cliente; protege datos sensibles ajustando las reglas de Realtime Database.
