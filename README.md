# App de la liga de fútbol

Next.js 16 + Firebase (Auth, Firestore, Storage, Cloud Messaging y Functions).
Incluye todo el MVP salvo el análisis de partidos con IA, que queda preparado para la fase 2.

## Qué hay

| Rol | Pantallas |
|---|---|
| Jugador | Inicio (próximo evento + confirmar asistencia + mensaje del día), Calendario, Mi carta, Estadísticas, Jugadas, Mensajes, Torneos, Mercado, Perfil |
| Profe | Lo anterior + crear partidos y entrenamientos (también recurrentes), convocatoria en tiempo real, resultado y estadísticas por jugador, plantilla (dorsal, posición, valoraciones de la carta), jugadas y mensajes al equipo |
| Director de equipo | Como el admin pero solo para SU equipo: «Mi equipo» (nombre, escudo, código), miembros y roles jugador/profe, más todo lo del profe. No ve ni edita otros equipos, torneos ni tiendas |
| Admin | Panel de equipos (con código de acceso), usuarios y roles, tiendas aliadas, torneos con clasificación automática; puede ver y gestionar cualquier equipo |
| Tienda | Publicar productos con descuento, cupón y enlace |

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # opcional: solo para notificaciones push
npm run dev
```

Abre http://localhost:3000.

### En la consola de Firebase (proyecto `soccer-00`)

1. **Authentication** → Método de acceso → activa **Correo electrónico/contraseña**.
2. **Firestore Database** → crea la base de datos (modo producción). Ubicación recomendada: `europe-west1`.
3. **Storage** → actívalo (para fotos, escudos y productos).
4. Publica las reglas e índices:
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase deploy --only firestore,storage
   ```

### Crear el primer administrador

1. Regístrate en la app (`/registro`) sin código de equipo.
2. En la consola → Firestore → `users/{tu uid}` → cambia `role` de `player` a `admin`.
3. Recarga la app: entrarás al panel de administración.

### Flujo normal

1. El admin crea los equipos → cada equipo recibe un **código** (p. ej. `K7P2QX`).
2. Los jugadores se registran con ese código y quedan dentro de su equipo.
3. El profe se registra igual y el admin le cambia el rol a **Profesor / entrenador** en Usuarios.
4. El director de equipo: el admin le pone el rol **Director de equipo** y su equipo en Usuarios.
5. Las tiendas: el admin crea la tienda en *Tiendas* y asigna el rol **Tienda aliada** a su cuenta.

## Notificaciones push (opcional)

1. Consola → Configuración del proyecto → Cloud Messaging → *Certificados push web* → genera el par de claves.
2. Copia la clave pública en `.env.local` → `NEXT_PUBLIC_FIREBASE_VAPID_KEY=...`
3. Despliega las Functions (requiere plan **Blaze**):
   ```bash
   cd functions && npm install && cd ..
   firebase deploy --only functions
   ```
   - `onTeamMessage`: push al equipo cuando el profe escribe un mensaje.
   - `eventReminders`: cada hora avisa a quien no ha confirmado un evento de mañana y manda la motivación 2 h antes del partido.

En iPhone las notificaciones web solo funcionan si la app está **instalada en la pantalla de inicio** (Compartir → Añadir a pantalla de inicio).

## Modelo de datos (Firestore)

```
users/{uid}                 name, email, role, teamId, storeId, number, position, photoUrl, ratings, fcmTokens
teams/{teamId}              name, crestUrl, joinCode
teams/{teamId}/messages     authorId, authorName, text, type (notice|motivation), createdAt
joinCodes/{code}            teamId
events/{eventId}            teamId, type (match|training), opponent, title, startsAt, location, durationMin, status, result
events/{id}/attendance/{uid} status (yes|no|maybe)
playerStats/{eventId_uid}   eventId, teamId, uid, date, minutes, goals, assists, shotsOnTarget, cards, rating,
                            distanceKm?, heatmap?, source (manual|veo|…)
highlights/{id}             teamId, eventId, title, url, playerIds
tournaments/{id}            name, season, prize, teamIds, status
tournaments/{id}/matches    homeTeamId, awayTeamId, date, homeGoals, awayGoals, played
stores/{id} · products/{id} storeId, name, price, discountPct, couponCode, link, imageUrl, active
```

Los permisos por rol están en `firestore.rules` y `storage.rules`.

## Fase 2: cámara + IA (Veo u otro proveedor)

- Las estadísticas tienen el campo `source`. Hoy el profe las mete a mano (`manual`).
- El proveedor se conecta implementando `StatsProvider` (`src/lib/integrations/stats-provider.ts`) en una Function
  que escriba en `playerStats` con su propio `source`, incluyendo `distanceKm` y `heatmap`.
- La pantalla de Estadísticas ya tiene el hueco del Plan Pro (km, mapa de calor, velocidad).
- Las jugadas aceptan cualquier enlace (YouTube se reproduce dentro; Veo y otros se abren aparte).

## Despliegue

Con **Firebase App Hosting**: `firebase apphosting:backends:create` y conecta el repositorio de GitHub.
Pon la clave VAPID en `apphosting.yaml`. También funciona en Vercel sin cambios.
