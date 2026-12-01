# MockREST Studio 3.0 — Multiusuario

Alternativa autohospedada a M0ckly.site, orientada a desarrollo y enseñanza. Cada persona crea una cuenta con nombre de usuario y contraseña, entra en su espacio y genera APIs REST desde JSON. El código se distribuye con licencia MIT. No necesita servicios de pago.

## Inicio rápido

Para Docker, consulta [DOCKER.md](DOCKER.md). Para ejecutar en local, instala Node.js 22.13 o superior, abre una terminal en esta carpeta y ejecuta `npm start`. No requiere `npm install`. Abre http://localhost:8787, pulsa «¿No tienes cuenta? Regístrate» y crea una cuenta. Las cuentas, sesiones, proyectos y datos se guardan en SQLite dentro de `.local/`. `npm test` ejecuta dieciséis pruebas automatizadas.

## Cuentas y proyectos

- Nombre de usuario de 3 a 32 caracteres: letras ASCII, números o guiones bajos; se normaliza a minúsculas. Contraseña de 8 a 128 caracteres.
- Contraseñas con PBKDF2-SHA256 (600 000 iteraciones y sal aleatoria); sesiones con tokens aleatorios, guardados como hash en SQLite, caducidad de siete días y revocación al cerrar sesión. El navegador guarda su token en sessionStorage.
- Cada cuenta de alumno ve, crea, modifica y elimina exclusivamente sus proyectos. El administrador supervisa todos. La comprobación de propietario se realiza en el servidor, no solo en la interfaz. Límite predeterminado de 30 proyectos por cuenta, configurable.
- Dos usuarios pueden crear un proyecto con el mismo identificador local: `alicia--meteorologia` y `bruno--meteorologia`. Las URLs son `/api/alicia--meteorologia/observaciones` y `/api/bruno--meteorologia/observaciones`.
- La cuenta del estudio es independiente del registro y login JWT de cada API. No se puede utilizar el token de sesión del estudio como JWT de un proyecto ni viceversa.
- El registro del estudio se habilita por defecto. `ALLOW_SIGNUP=false` lo desactiva sin impedir el login de cuentas existentes. Hay una limitación básica en memoria para intentos de registro/login (120 por IP de conexión en 10 minutos y 12 por nombre de usuario y acción en 5 minutos); detrás de un proxy puede aplicarse de forma compartida.
- No hay recuperación por correo, verificación de correo ni protección avanzada contra abuso. El administrador puede restablecer contraseñas de alumnos. Para clases o equipos, restringe el acceso a la red autorizada o VPN y configura HTTPS si hay acceso remoto.

## Crear una API

Pega o importa un archivo JSON, indica un nombre y un identificador de proyecto y pulsa «Generar API REST». Se aceptan arrays (indica el nombre de la colección) u objetos con varios arrays. Por ejemplo:

```json
{"observaciones":[{"id":1,"ciudad":"Málaga","temperatura":24.5,"nubosidad":15,"lluvia":0}]}
```

Para un usuario `alicia` y proyecto `meteorologia`, la base es `/api/alicia--meteorologia`. La aplicación muestra la URL completa y permite probar las rutas en el navegador.

| Método | Ruta relativa a la base |
| --- | --- |
| GET | /observaciones |
| GET | /observaciones/1 |
| POST | /observaciones |
| PUT | /observaciones/1 |
| PATCH | /observaciones/1 |
| DELETE | /observaciones/1 |

Se generan ID automáticos cuando faltan. Los cambios se guardan en SQLite. El límite es de 30 colecciones por proyecto, 1000 registros y 400 KB de JSON por colección, y aproximadamente 1,2 MB por petición de importación.

## JWT de las APIs generadas

Cada proyecto tiene registro opcional y sus propios usuarios de prueba. `POST /auth/register` y `POST /auth/login` reciben `{"email":"demo@ejemplo.test","password":"demo12345"}` y devuelven `accessToken` y `refreshToken`. Utiliza `Authorization: Bearer <accessToken>` para acceder a las colecciones protegidas o `GET /auth/me`. `POST /auth/refresh` recibe `{"refreshToken":"..."}`. Los JWT firmados HS256 son específicos de cada proyecto. Access token: una hora; refresh token: siete días. La configuración permite proteger todas las colecciones o solo algunas.

**Importante:** una colección sin protección JWT es pública para lectura y escritura por diseño, aunque solo el propietario pueda administrarla. Usa datos ficticios. El registro de usuarios JWT de cada proyecto, si se habilita, permite a terceros obtener un token de ese proyecto. Desactívalo después de crear usuarios de prueba si quieres restringir el acceso.

## Retardo, errores y consultas

- Retardo configurable de 0 a 10 000 ms, o `?_delay=3000` por petición.
- Simulación de estado HTTP 400–599 con `?_status=503` o configuración global.
- Filtros `?ciudad=Málaga`, `?temperatura_gte=20`, búsqueda `?q=Bilbao`.
- Ordenación `?_sort=temperatura&_order=desc`, paginación `?_page=1&_limit=10`.
- Relaciones básicas `?_embed=comentarios`, mediante claves como `observacionId`.
- CORS habilitado para usar la API desde Angular, React, Postman y otros clientes.
- Exportación/reimportación JSON, consola de pruebas y gestión de configuración.

## Actualización desde 1.0

Consulta [DOCKER.md](DOCKER.md). La migración añade las tablas de cuentas y sesiones si faltan, propietario de proyectos antiguos, roles, grupos, estados, ajustes y auditoría. Los proyectos anteriores mantienen sus URLs y datos, pero quedan sin dueño hasta asignarlos explícitamente desde el servidor. No se puede reclamar un proyecto antiguo desde la web. El antiguo ADMIN_TOKEN ya no concede acceso a la administración.

Esta edición está preparada para Docker y Node local, no para Cloudflare Workers. Se han verificado las pruebas automatizadas del backend; no se ha podido realizar la prueba visual en Chromium (política del entorno) ni construir la imagen Docker (Docker no está instalado en el entorno de creación). No es un servicio de producción auditado.


## Edición educativa 3.0

Consulta [DOCKER.md](DOCKER.md) para crear el primer administrador. En el menú Administración:

- **Resumen**: cuentas, activos, proyectos y colecciones.
- **Usuarios**: buscar, filtrar por grupo y estado, crear, bloquear/desbloquear, aprobar altas, asignar grupo, limitar proyectos, restablecer contraseña y eliminar (con todos sus proyectos). Las cuentas administrativas solo se gestionan desde el servidor. Las contraseñas temporales exigen cambio en el siguiente inicio de sesión; el cambio revoca las sesiones anteriores.
- **Importar CSV**: en Usuarios, selecciona el grupo y un archivo con cabecera `usuario,contraseña` o `usuario;contraseña`, máximo 100 cuentas por importación. No se guardan las contraseñas en texto claro; protege y elimina el CSV cuando ya no lo necesites. Si hay duplicados, se rechaza toda la importación.
- **Grupos**: crear, renombrar, exportar proyectos y eliminar el grupo sin eliminar alumnos. También permite eliminar todos los alumnos del grupo y sus proyectos mediante confirmación escrita del nombre del grupo. No elimina administradores.
- **Proyectos**: consultar, editar, exportar y eliminar proyectos de cualquier usuario.
- **Configuración**: registro abierto/cerrado, aprobación previa, límites de proyectos (1–50), colecciones (1–30), registros (1–1000), retardo (0–10000 ms). El límite individual de proyectos sustituye al global. Límites reducidos no borran datos anteriores; las nuevas importaciones y altas deben respetarlos, y el retardo efectivo queda acotado. Cada colección sigue limitada a 400 KB de JSON.
- **Copias**: descarga consistente de SQLite; restaura desde Docker siguiendo el manual. El secreto JWT se guarda aparte.
- **Actividad**: últimas 200 operaciones administrativas registradas, sin contraseñas. No es un registro de todas las solicitudes API ni una auditoría inmutable.

Bloquear una cuenta revoca sus sesiones y suspende el acceso a sus APIs en nuevas peticiones. Desbloquearla no recupera sesiones antiguas. El administrador puede editar proyectos bloqueados. Los alumnos no pueden utilizar las rutas administrativas.

Pruebas: `npm test` con Node 22.16.0; 16 pruebas automatizadas. La prueba de navegador no pudo completarse por una política de acceso a localhost. Docker no está disponible en el entorno de creación. No se ha realizado una auditoría de seguridad independiente ni una prueba de carga. Para uso educativo, despliega en una red autorizada con HTTPS, copias periódicas y límites de tráfico.

## Versión 3.0.2

Admite `BASE_PATH=/mockapi` para publicar en un subdirectorio. Consulta [ALWAYSDATA.md](ALWAYSDATA.md). El valor predeterminado sigue siendo `/`.
