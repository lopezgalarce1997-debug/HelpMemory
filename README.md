# Help Memory

Help Memory es una aplicacion movil de recordatorios personales pensada para crear habitos pequenos y mantenerlos visibles durante la semana.

## Funciones principales

- Crear recordatorios con nombre, detalle, categoria, dias y hora.
- Selector visual de hora con AM/PM.
- Opcion `Permanente` para guardar recordatorios durante el mes.
- Completar recordatorios con `Ya hice`.
- Aplazar recordatorios hasta 3 veces.
- Eliminar recordatorios manteniendo presionada la tarjeta.
- Plan semanal sincronizado con la pantalla de inicio.
- Notificaciones locales con sonido personalizado.
- Persistencia local en el telefono.
- Icono personalizado de Help Memory.

## Tecnologias usadas

- Expo SDK 54
- React Native 0.81
- React 19
- Expo Router
- TypeScript
- AsyncStorage
- Expo Notifications
- Expo Linear Gradient
- Lucide React Native
- EAS Build

## Instalar dependencias

```powershell
npm.cmd install
```

## Ejecutar en desarrollo

```powershell
npx.cmd expo start
```

## Verificar el proyecto

```powershell
npx.cmd tsc --noEmit
npx.cmd expo export --platform android
```

## Generar APK personal

```powershell
npx.cmd eas-cli@latest build -p android --profile preview
```

## Generar AAB oficial para Google Play

```powershell
npx.cmd eas-cli@latest build -p android --profile production
```

El archivo `.aab` es el formato correcto para subir a Google Play Console.

## Builds

Los builds APK/AAB se generan con EAS Build y no se publican en este repositorio.

Para generar una APK personal:

```powershell
npx.cmd eas-cli@latest build -p android --profile preview
```

Para generar el AAB oficial de Google Play:

```powershell
npx.cmd eas-cli@latest build -p android --profile production
```

## Identidad Android

- Nombre: Help Memory
- Package: `com.bladimir.helpmemory`
- Version: `1.9.0`
- VersionCode: `10`

Despues de publicar en Google Play, no se debe cambiar el package.
