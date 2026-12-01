# MockREST Studio 3.0 — Docker, edición educativa

## Instalación nueva

1. Descomprime `MockREST-Studio-v3-Educativa-Docker.zip` y entra en `mockrest-studio-v3`.
2. Copia `.env.example` a `.env` y edítalo. Usa `BIND_ADDRESS=0.0.0.0` solo para una red de confianza; con proxy inverso en el host, conserva `127.0.0.1`. El puerto predeterminado es 8787.
3. Configura `ADMIN_USERNAME=profesor` y `ADMIN_PASSWORD` con una contraseña única de al menos 8 caracteres (se recomiendan 12 o más). No uses una contraseña de ejemplo. Protege el archivo `.env` (`chmod 600 .env` en Linux).
4. Ejecuta `docker compose up -d --build` y `docker compose ps`. Consulta `docker compose logs mockrest` si falla.
5. Entra en http://localhost:8787 o http://IP_DEL_SERVIDOR:8787 desde la red autorizada. Inicia sesión con la cuenta administrativa y pulsa **Administración**.
6. Tras comprobar el acceso, borra `ADMIN_PASSWORD` y `ADMIN_USERNAME` del archivo `.env` y ejecuta `docker compose up -d --force-recreate`. La cuenta ya está guardada en SQLite. El arranque normal no cambia la contraseña de una cuenta existente ni promociona una cuenta de alumno.

## Actualización desde 2.0 (o 1.0)

- Detén la instancia anterior y guarda una copia privada completa del volumen, que contiene `mockrest.sqlite` y `secrets.json`:

```sh
docker compose stop
docker compose cp mockrest:/app/.local ./backup-antes-v3
```

- Copia los archivos de v3 sobre el **directorio original** conservando `.env` y el nombre de proyecto de Compose. Si usas otro directorio, conserva el nombre mediante `docker compose -p NOMBRE_ORIGINAL ...`. No uses `down -v`. No ejecutes simultáneamente dos instancias sobre el volumen.
- Para un administrador nuevo, configura un nombre que no exista y una contraseña en `.env`; ejecuta `docker compose up -d --build`. La migración añade columnas y tablas sin borrar datos ni cambiar las URLs de los proyectos.
- Si prefieres promover una cuenta existente, arranca sin variables ADMIN_* y ejecuta desde el servidor (contraseña leída sin eco en Bash):

```bash
read -rsp 'Nueva contraseña administrativa: ' ADMIN_PASSWORD; echo
export ADMIN_PASSWORD
docker compose exec -e ADMIN_PASSWORD mockrest node local.mjs admin profesor
unset ADMIN_PASSWORD
```

Este comando explícito del operador crea o promueve la cuenta indicada, cambia su contraseña y revoca sesiones previas. También sirve para recuperar el acceso de administrador. No permite a usuarios web autoasignarse el rol.

Los proyectos de v1 que aún no tengan propietario se pueden asignar desde el servidor: `docker compose exec mockrest node local.mjs claim profesor` (añade un slug al final para asignar solo ese proyecto). Los proyectos ya asignados no se modifican.

## Copia y restauración

Desde Administración > Copias se descarga una instantánea consistente de SQLite. Contiene datos, hashes de contraseñas y sesiones; mantenla privada. El secreto de firma JWT (`secrets.json`) no se descarga por la web: guarda también una copia privada de este fichero mediante Docker. Si solo restauras SQLite sobre la misma instancia, conserva el secreto existente. Si migras de servidor, restaura también el secreto original. No publiques estos archivos ni los subas a un repositorio.

Ejemplo de restauración de `mockrest.sqlite` descargado, desde el directorio Compose original. Antes comprueba que es una copia válida y conserva un respaldo del estado actual. La restauración sustituye todos los datos actuales.

```sh
docker compose stop
docker compose cp mockrest:/app/.local ./backup-antes-restaurar
docker compose cp ./mockrest.sqlite mockrest:/app/.local/restore.sqlite
docker compose run --rm --no-deps --user root mockrest sh -c 'set -e; test -s /app/.local/restore.sqlite; rm -f /app/.local/mockrest.sqlite-wal /app/.local/mockrest.sqlite-shm /app/.local/mockrest.sqlite-journal; mv /app/.local/restore.sqlite /app/.local/mockrest.sqlite; chown node:node /app/.local/mockrest.sqlite; chmod 600 /app/.local/mockrest.sqlite'
docker compose up -d
```

Si restauras una copia antigua, las sesiones de ese momento podrían volver a estar vigentes hasta caducar. Para revocarlas todas, detén el servicio y ejecuta:

```sh
docker compose stop
docker compose run --rm --no-deps mockrest node --input-type=module -e "import {DatabaseSync} from 'node:sqlite';const d=new DatabaseSync('/app/.local/mockrest.sqlite');d.exec('DELETE FROM sessions');d.close()"
docker compose up -d
```

## Operación segura

- Un solo contenedor, Node 22 + SQLite, volumen `mockrest_data`. `docker compose down` conserva el volumen; `docker compose down -v` lo elimina.
- `ALLOW_SIGNUP=false` en `.env` impide el autorregistro aunque el panel lo habilite. Las altas administrativas siguen funcionando.
- El proxy inverso debe usar HTTPS; restringe el acceso mediante red educativa/VPN y limita peticiones. No uses datos personales reales en las colecciones. Las APIs sin JWT son públicas para lectura y escritura; el registro de usuarios JWT de las APIs es independiente.
- No se ha construido la imagen Docker en este entorno (Docker no está instalado). El backend se ha ejecutado y probado con Node.js 22.16.0. Chromium bloqueó el acceso a localhost por política del entorno; no se ha completado la prueba visual/funcional del navegador. La restauración Docker se documenta pero no se ha ejecutado aquí.
