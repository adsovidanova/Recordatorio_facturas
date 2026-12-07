# Control de facturas IPS — aplicación conectada

La aplicación Next.js de esta carpeta se exporta como sitio estático (`out/`) y se conecta a Supabase Auth, Database y Storage. El repositorio contiene también el prototipo y los SQL de configuración; el [`render.yaml`](../render.yaml) en la raíz indica a Render que compile `web/`.

## Aplicación web

1. Instala Node.js LTS.
2. Duplica `.env.example` como `.env.local` y configura la URL de Supabase y su clave publicable.
3. Ejecuta `npm install` y `npm run dev` desde esta carpeta.
4. Abre `http://localhost:3000`.

El acceso de la encargada de pagos sigue disponible como opción secundaria. Se autentica con el usuario de operador configurado en Supabase; los permisos de base de datos están en `supabase/sql/`.

## Desplegar en Render

1. Sube **el contenido completo de la carpeta `dam/`** al repositorio. No subas `.env.local`, `node_modules`, `.next` ni `out`; están excluidos por `.gitignore`.
2. En Render, crea **New → Blueprint** para leer `render.yaml`. Si prefieres crear un Static Site manualmente, usa `web` como Root Directory y configura:
   - Build Command: `npm ci && npm run build`
   - Publish Directory: `out`
3. En las variables de entorno del servicio Render, define `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` para el proyecto nuevo y despliega.

Las variables `NEXT_PUBLIC_*` se incorporan al sitio durante la compilación; si las cambias, vuelve a desplegar. No pongas claves `secret` o `service_role` en Render ni en el navegador.

Para crear las tablas y permisos en un proyecto Supabase nuevo, sigue [SUPABASE_SETUP.md](SUPABASE_SETUP.md). Para activar los correos automáticos, sigue [REMINDERS_SETUP.md](REMINDERS_SETUP.md).

Los campos de servicio y ubicación deben describir el servicio administrativo y no contener datos de pacientes ni información clínica.
