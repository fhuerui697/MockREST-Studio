# MockREST Studio 3.0.2 — alwaysdata

Instalación independiente en una ruta de una cuenta existente. No cambies el sitio raíz ni la versión global de Node.js.

1. Descomprime el ZIP en tu equipo. Por SFTP crea `/home/fede/mockrest` y sube el contenido de la carpeta del proyecto (local.mjs, schema.sql, package.json, public/, src/). No lo subas a la carpeta pública de otra aplicación. No se necesitan npm install ni Docker. Se creará una base de datos nueva; no se copian datos de Docker automáticamente.
2. En Web > Sites > Add a site, configura:
   - Addresses: `fede.alwaysdata.net/mockapi` (debe estar libre).
   - Type: Node.js.
   - Command: `node local.mjs`.
   - Working directory: `mockrest` (el panel incluye `/home/fede/`).
   - Environment:
     ```env
     NODEJS_VERSION=22
     HOST=::
     BASE_PATH=/mockapi
     ALLOW_SIGNUP=false
     ```
   - No configures PORT: lo proporciona alwaysdata.
3. Antes de abrir el registro, crea el administrador desde SSH. Desde Windows: `ssh fede@ssh-fede.alwaysdata.net`. Una vez dentro del servidor ejecuta:
   ```bash
   cd ~/mockrest
   chmod 700 .
   NODEJS_VERSION=22 node -v
   NODEJS_VERSION=22 node -e "require('node:sqlite'); console.log('SQLite OK')"
   read -rsp 'Contraseña del administrador (mínimo 8 caracteres): ' ADMIN_PASSWORD; echo
   export ADMIN_PASSWORD
   NODEJS_VERSION=22 node local.mjs admin profesor
   unset ADMIN_PASSWORD
   ```
   Es recomendable utilizar una contraseña larga y exclusiva. No publiques los ficheros `.local/` ni sus copias.
4. Guarda el sitio, activa la redirección HTTPS si está disponible y abre `https://fede.alwaysdata.net/mockapi/`. Accede como profesor. Si falla, consulta los logs del sitio. Comprueba también el sitio raíz existente.
5. En el panel de Alwaysdata cambia ALLOW_SIGNUP=true solo para este sitio cuando quieras abrir altas y configura la aprobación previa en el panel de administración. La variable false impide altas aunque estén habilitadas en SQLite.

La aplicación adapta las rutas de archivos estáticos, cuentas, administración y API. El servidor admite que el proxy conserve o elimine el prefijo. Las sesiones del navegador tienen una clave diferenciada por ruta. Un subdirectorio no constituye aislamiento de seguridad entre aplicaciones del mismo origen: utiliza únicamente aplicaciones de confianza en ese dominio. El alojamiento comparte recursos y la aplicación usa datos ficticios. El despliegue en un servidor real de alwaysdata no se ha verificado; se han ejecutado pruebas HTTP locales para raíz y prefijo.

Docker sigue funcionando como antes: BASE_PATH=/ por defecto. El volumen y el formato SQLite no cambian. Para migrar datos existentes se debe copiar de forma coherente la base de datos y secrets.json con el servidor detenido.
