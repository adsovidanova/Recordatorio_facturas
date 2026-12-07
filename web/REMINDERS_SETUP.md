# Activar recordatorios por correo

El acceso de la encargada de pagos permanece activo. Una vez configurados, los recordatorios se envían por separado, aunque nadie tenga abierta la aplicación.

## Qué enviará

Una vez al día, a las 8:00 a. m. hora de Colombia, el sistema busca facturas con estado **Pendiente** cuya fecha de corte sea dentro de cuatro días. El correo incluye empresa, servicio, ubicación, referencia, valor y fecha de corte. Se envía a `daniersena17@gmail.com`. Cada factura y fecha genera un solo aviso; si el proveedor rechaza el correo, el sistema vuelve a intentar en ejecuciones posteriores hasta la fecha de corte.

## Requisitos externos

1. Crear una cuenta de Resend y verificar un dominio o remitente autorizado. Copiar una API key de envío.
2. En Supabase, abrir el proyecto que usa la aplicación y desplegar la función. En PowerShell, desde la raíz del repositorio (`dam/`):

   ```powershell
   cd web
   npx --yes supabase@latest login
   npx --yes supabase@latest link --project-ref TU_PROJECT_REF
   npx --yes supabase@latest functions deploy send-invoice-reminders --no-verify-jwt
   ```

3. En **Supabase → Edge Functions → Secrets**, guardar:

   - `RESEND_API_KEY`: la API key de Resend.
   - `REMINDER_FROM_EMAIL`: remitente autorizado en Resend, por ejemplo `Recordatorios <avisos@tu-dominio.com>`.
   - `REMINDER_TO_EMAIL`: `daniersena17@gmail.com`.
   - `REMINDER_CRON_SECRET`: una clave aleatoria larga, que también se usará en Vault.

   Supabase proporciona a la función `SUPABASE_URL` y las claves privadas del proyecto en su entorno de servidor. No agregues ninguna clave privada a la aplicación web.

4. En el SQL Editor de Supabase, guardar los tres valores de Vault. Sustituir los textos entre comillas por los valores del proyecto; usar la misma clave aleatoria para `REMINDER_CRON_SECRET` y Vault:

   ```sql
   select vault.create_secret('https://TU-PROJECT-REF.supabase.co', 'invoice_reminders_project_url');
   select vault.create_secret('TU-CLAVE-PUBLICABLE-SUPABASE', 'invoice_reminders_publishable_key');
   select vault.create_secret('LA-MISMA-CLAVE-ALEATORIA-DE-REMINDER_CRON_SECRET', 'invoice_reminders_cron_secret');
   ```

5. Ejecutar `supabase/sql/supabase_invoice_reminders.sql` en el SQL Editor. Esto crea el registro de avisos y programa la tarea diaria. El script puede ejecutarse de nuevo: reemplaza la tarea con el mismo nombre.

## Verificar y probar

- Inserta una factura ficticia pendiente con fecha de corte dentro de cuatro días. Si ya pasó el horario de las 8:00 a. m., el correo saldrá en la ejecución diaria siguiente.
- Para probar de inmediato, invoca `send-invoice-reminders` desde Supabase con `Authorization: Bearer <REMINDER_CRON_SECRET>` después de crear una factura de prueba elegible.
- Revisa **Supabase → Cron → Job Runs**, los logs de la Edge Function y el registro `public.invoice_reminder_log`.
- Si cambias la fecha de corte de una factura, esa nueva fecha puede generar su propio aviso. Los fallos se reintentan y los avisos exitosos no se vuelven a enviar.

El sistema no adjunta archivos de factura; el correo contiene los datos capturados en el formulario. No incluyas datos de pacientes ni información clínica en los campos de la factura.
