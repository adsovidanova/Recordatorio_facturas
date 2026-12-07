# Configurar una base de datos nueva

Ejecuta estos pasos en el proyecto nuevo de Supabase antes de publicar la web.

## 1. Crea las cuentas de acceso

En **Authentication → Users**, crea primero el usuario de administración con su correo y contraseña. Después crea `operador.pagos@example.com` y asigna como contraseña el código que usará la encargada. La encargada queda habilitada como acceso secundario.

## 2. Ejecuta los SQL en este orden

Abre **SQL Editor → New query**. Abre cada archivo de `supabase/sql/`, copia su contenido y ejecútalo:

1. `supabase_setup.sql`: reemplaza `REEMPLAZA_CON_TU_CORREO` por el correo exacto de la cuenta administradora que creaste en el paso 1.
2. `supabase_payment_receipts.sql`
3. `supabase_pending_count.sql`

Luego ejecuta esta consulta para asignar el perfil del usuario de pagos:

```sql
insert into public.profiles (user_id, role)
select id, 'payment_operator'
from auth.users
where lower(email) = lower('operador.pagos@example.com')
on conflict (user_id) do update set role = excluded.role;
```

## 3. Conecta la aplicación

En Supabase, copia el **Project URL** y la **Publishable key** desde **Project → Connect** o **Settings → API Keys**.

- Para desarrollo local, reemplaza esos valores en `.env.local` desde esta carpeta:

  ```env
  NEXT_PUBLIC_SUPABASE_URL=https://TU-PROJECT-REF.supabase.co
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_TU_CLAVE
  ```

- Para Render, introduce esos mismos valores en las variables de entorno del Static Site. Render los usará al compilar la web.

La clave `Publishable` puede estar en el frontend porque las tablas están protegidas por políticas RLS. No uses una clave `secret` o `service_role` en variables `NEXT_PUBLIC_*`.

## 4. Crea el sitio en Render

Sube el **contenido completo de la carpeta `dam/`** como raíz de tu repositorio. En Render usa **New → Blueprint** para leer el `render.yaml` de la raíz. Si creas el Static Site manualmente, configura Root Directory `web`, Build Command `npm ci && npm run build` y Publish Directory `out`.

Render compila el frontend con la configuración de Supabase. Los cambios en variables `NEXT_PUBLIC_*` requieren una nueva compilación/despliegue.

## 5. Activa los correos

Sigue [REMINDERS_SETUP.md](REMINDERS_SETUP.md). Los SQL necesarios para los avisos también están copiados en `supabase/sql/`. La API key de Resend y las claves de servidor se guardan en Supabase, nunca en Render ni en el código público.
