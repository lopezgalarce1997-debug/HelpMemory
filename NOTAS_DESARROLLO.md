# Notas de desarrollo

## Resumen

Help Memory se construyo como una app movil con Expo y React Native. El objetivo fue crear una experiencia simple para recordatorios personales, con diseno oscuro, tarjetas visuales, plan semanal, alertas locales y una identidad visual propia.

## Decisiones importantes

- Se uso Expo SDK 54 porque el telefono de prueba tenia Expo Go compatible con SDK 54.
- Se creo una base estable separada para evitar los cierres que aparecieron en copias anteriores.
- Se mantuvo la informacion en almacenamiento local con AsyncStorage.
- Se uso Expo Notifications para recordatorios locales.
- Se incorporo sonido personalizado desde `assets/sounds/alarma1.mp3`.
- Se uso `assets/images/app-icon.png` como logo de instalacion y logo interno.
- Se preparo build `preview` para APK instalable y build `production` para AAB de Google Play.

## Flujo de datos

Los recordatorios viven en AsyncStorage bajo una clave local de la app. Las pantallas `Inicio` y `Plan` leen la misma fuente de datos, por eso el borrado y completado quedan sincronizados.

Al eliminar un recordatorio:

- Se cancela su notificacion programada.
- Se elimina de AsyncStorage.
- Desaparece de Inicio y Plan.

## Notificaciones

La app programa notificaciones locales con:

- Sonido personalizado.
- Vibracion.
- Prioridad alta.
- Acciones para marcar como hecho o aplazar.

Android puede requerir que el usuario active permisos de notificaciones y permita mostrar alertas en pantalla bloqueada.

## Publicacion

Para Google Play se usa:

```powershell
npx.cmd eas-cli@latest build -p android --profile production
```

Eso genera un archivo `.aab`, que es el formato correcto para tienda.

Para instalacion personal se usa:

```powershell
npx.cmd eas-cli@latest build -p android --profile preview
```

Eso genera una APK instalable directamente.

## Permisos Android

La app solicita permisos relacionados con:

- Notificaciones.
- Vibracion.
- Alarmas exactas.
- Wake lock.

Estos permisos existen porque la app funciona como recordatorio/alarma local.

## Archivos principales

- `src/app/index.tsx`: pantalla principal, formulario, recordatorios, progreso y ventana de alarma.
- `src/app/planner.tsx`: plan semanal.
- `src/app/_layout.tsx`: navegacion por pestañas.
- `src/lib/reminders.ts`: tipos y utilidades de recordatorios.
- `src/lib/storage.ts`: almacenamiento local y borrado sincronizado.
- `src/lib/notifications.ts`: permisos, canales y programacion de notificaciones.
- `assets/images/app-icon.png`: logo final.
- `assets/sounds/alarma1.mp3`: sonido de alarma.

