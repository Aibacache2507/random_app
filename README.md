# 🎄🎁 Amigo Secreto Chile (Multi-Grupo por WhatsApp)

Aplicación web festiva de **Amigo Secreto** pensada para Chile (`es-CL`, formato en Pesos Chilenos `$15.000`), mobile-first, 100% gratuita, sin necesidad de registro ni cuentas de usuario.

Cualquier persona puede crear un grupo, obtener su **Link Secreto de Administrador**, agregar participantes, realizar el sorteo (con el algoritmo criptográfico de **Sattolo** ejecutado en el servidor) y enviar a cada amigo su **Link Personal por WhatsApp**.

---

## ✨ Características Principales

- **Sin cuentas ni contraseñas:** Basado en tokens criptográficos largos (`crypto.randomBytes`, 48 caracteres hexadecimales).
- **Algoritmo de Sattolo en el servidor:** Garantiza un único ciclo aleatorio donde nadie se regala a sí mismo ni se forman sub-grupos aislados, usando `crypto.randomInt` de Node.js.
- **Seguridad con Row Level Security (RLS):** Todas las tablas en Supabase tienen RLS activado **sin políticas públicas**. El navegador jamás consulta Supabase directamente; todo pasa por Server Actions de Next.js con `SUPABASE_SERVICE_ROLE_KEY`.
- **Privacidad total:** Un participante solo recibe su nombre, los datos del evento y el nombre + lista de deseos de la persona que le tocó. El panel de administrador no expone asignaciones a menos que se active explícitamente el interruptor *"Permitir ver resultados"* con doble confirmación anti-spoilers.
- **Integración con WhatsApp (`wa.me`):** Envío directo al número del participante (si se ingresó teléfono) o selector de contacto con mensaje prellenado y vista previa Open Graph navideña.
- **Animación de revelación:** Caja de regalo interactiva con confeti y nieve suave optimizada para celulares.

---

## 🛠️ Stack Tecnológico

- **Framework:** Next.js (App Router) + TypeScript
- **Estilos:** Tailwind CSS + Lucide Icons + Canvas Confetti
- **Base de Datos:** Supabase (PostgreSQL)
- **Hosting:** Vercel
- **Repositorio:** GitHub

---

## 🚀 Paso a Paso de Instalación y Despliegue

### Paso 1: Crear el proyecto en Supabase

1. Entra a [https://supabase.com](https://supabase.com) e inicia sesión.
2. Haz clic en **"New project"** y elige tu organización.
3. Asigna un nombre (ej. `amigo-secreto-chile`), define una contraseña para la base de datos y selecciona la región más cercana (ej. *South America - São Paulo*).
4. Espera un par de minutos a que el proyecto termine de aprovisionarse.

---

### Paso 2: Ejecutar la Migración SQL en Supabase

1. En el menú lateral izquierdo de tu proyecto en Supabase, ve a **SQL Editor**.
2. Haz clic en **"New query"**.
3. Abre el archivo [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) de este proyecto, copia todo su contenido y pégalo en el editor SQL de Supabase.
4. Presiona el botón **"Run"** (o `Ctrl + Enter`).
5. Verás el mensaje `"Success. No rows returned"`. Con esto ya quedaron creadas las tablas `groups`, `participants` y `assignments` con **Row Level Security (RLS)** activado y sin acceso público.

---

### Paso 3: Obtener las credenciales de Supabase

1. En tu panel de Supabase, ve a **Project Settings** (ícono de engranaje abajo a la izquierda) -> **API**.
2. Copia los siguientes dos valores:
   - **Project URL:** (ej. `https://abcdefghijklm.supabase.co`) -> será tu `SUPABASE_URL`.
   - **Project API Keys -> `service_role` (secret):** Haz clic en *Reveal* y cópiala -> será tu `SUPABASE_SERVICE_ROLE_KEY`.
   > ⚠️ **Importante:** Nunca compartas la clave `service_role` públicamente ni le pongas el prefijo `NEXT_PUBLIC_`. Solo se ejecuta dentro del servidor de Next.js.

---

### Paso 4: Probar en Desarrollo Local (Opcional)

1. Copia el archivo `.env.example` a `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Completa tus variables en `.env.local`:
   ```env
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   SUPABASE_URL=https://tu-proyecto.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key-secreta
   ```
3. Instala las dependencias y levanta el servidor:
   ```bash
   npm install
   npm run dev
   ```
4. Abre `http://localhost:3000` en tu navegador.

---

### Paso 5: Subir el código a GitHub

1. Crea un nuevo repositorio en [GitHub](https://github.com/new) (por ejemplo `amigo-secreto-chile`).
2. En la carpeta de este proyecto, ejecuta en tu terminal:
   ```bash
   git init
   git add .
   git commit -m "feat: web app Amigo Secreto Chile con Next.js y Supabase"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/amigo-secreto-chile.git
   git push -u origin main
   ```
   *(El archivo `.gitignore` ya protege tu archivo `.env.local` para que nunca se suba a GitHub).*

---

### Paso 6: Configurar Variables y Desplegar en Vercel

1. Entra a [https://vercel.com](https://vercel.com) e inicia sesión con tu cuenta de GitHub.
2. Haz clic en **"Add New..." -> "Project"** e importa tu repositorio `amigo-secreto-chile`.
3. En la sección **Environment Variables**, agrega las 3 variables de entorno:
   - `SUPABASE_URL` = `https://tu-proyecto.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY` = `eyJhbGciOi...` *(tu clave service_role)*
   - `NEXT_PUBLIC_SITE_URL` = `https://tu-dominio.vercel.app` *(puedes poner la URL que te asigna Vercel o actualizarla tras el primer deploy)*
4. Haz clic en **"Deploy"**.
5. ¡Listo! En ~1 minuto tu aplicación estará publicada y lista para crear grupos y compartir los links por WhatsApp.
