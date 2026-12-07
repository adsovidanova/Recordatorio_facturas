# Control de facturas de la IPS

El proyecto incluye un prototipo local y una aplicación web conectada a Supabase. Para trabajar con datos compartidos, usa la aplicación de `web/`; el prototipo que abre `index.html` solo guarda datos en ese navegador y no aplica acceso por roles.

## Publicar en Render

Sube **el contenido completo de esta carpeta `dam/`** a la raíz del repositorio. No tienes que extraer `web/`: el archivo [`render.yaml`](render.yaml) ya indica a Render que compile esa subcarpeta y publique la versión estática. En Render selecciona **New → Blueprint** y conecta el repositorio. Añade las variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` cuando te las solicite.

Las carpetas `work/` y `outputs/`, las dependencias, las compilaciones y los archivos de entorno locales quedan excluidos del repositorio por [`.gitignore`](.gitignore).

## Aplicación conectada

La aplicación web permite registrar y consultar facturas, buscar por empresa, servicio y ubicación, y administrar estados y comprobantes. El acceso del encargado de pagos sigue activo como opción secundaria.

Los avisos automáticos están preparados para enviar un correo diario a `daniersena17@gmail.com` a las 8:00 a. m. de Colombia cuando haya una factura pendiente cuya fecha de corte sea dentro de cuatro días. El contenido sale de los datos registrados en la aplicación: empresa, servicio, ubicación, referencia, valor y fecha de corte.

**Los correos no se activan hasta completar la configuración externa.** Se necesita una cuenta de Resend, un remitente autorizado, secretos de Supabase y el despliegue de la Edge Function y la tarea Cron. Sigue [web/REMINDERS_SETUP.md](web/REMINDERS_SETUP.md).

Para usar facturas reales, no incluyas información de pacientes ni datos clínicos en los campos de la factura.

## Prototipo local

Abre `index.html` para revisar el flujo visual con información ficticia. Sus datos se guardan en el almacenamiento local del navegador; no se comparten con Supabase y no deben tratarse como información protegida.
