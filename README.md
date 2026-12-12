# Secretos PUBG PC (Android)

App offline para Android con mapas interactivos de alta resolución (`2048×2048`) y **181 ubicaciones secretas** de **PUBG: Battlegrounds (PC)**.

## Descargar APK

Descargá la última versión lista para instalar en tu celular desde la sección de Releases:

👉 **[Descargar Secretos-PUBG-PC.apk (v1.0.0)](https://github.com/Iankan24/pubg-pc-secrets-android/releases/latest/download/Secretos-PUBG-PC.apk)**

*(En Android, habilitá "Instalar apps desconocidas" si el sistema te lo pide al abrir el APK).*

## Mapas incluidos (181 ubicaciones)

| Mapa | Ubicaciones | Mecánica / Llave |
|---|---:|---|
| **Erangel** | 22 | 15 sótanos secretos (*Llave de Sala Secreta* + escotilla cruz roja) + 7 accesos a Shelter y Búnker Norte |
| **Miramar** | 18 | 15 minas/salas secretas (*Llave de Sala Secreta*) + 3 accesos subterráneos en Los Leones |
| **Taego** | 15 | 15 salas bajo casas de techo azul corrugado (*Llave Secreta de Taego*) |
| **Deston** | 39 | 39 salas de seguridad vidriadas en Ripton y complejos (*Tarjeta de Seguridad*) |
| **Rondo** | 15 | 15 salas secretas de 4 puertas sincronizadas (*Llave de Sala Secreta*) |
| **Vikendi** | 20 | 10 salas de seguridad (*Llave de Seguridad*) + 10 cuevas de osos (sin llave) + guía de Lab Camps |
| **Paramo** | 8 | 8 salas secretas en ruinas de piedra (*Llave de Sala Secreta*) |
| **Karakin** | 22 | 22 entradas de túneles/búnkeres (*Bomba Pegajosa* / *Panzerfaust*) |
| **Haven** | 22 | 22 edificios candidatos a *Pillar Supply Cache* (5 activos por partida) |

## Funciones

- **100% offline**: no requiere internet ni permisos invasivos.
- **Zoom táctil hasta 9×** (pinch-to-zoom, paneo fluido y doble toque) con pines que mantienen tamaño legible.
- **Cuadrícula `A1–H8`** activable para ubicar rápido cada sala según el mapa del juego.
- **Buscador y filtros** por tipo de sala, ciudad o cuadrícula.
- **Checklist de partida**: marcá salas como looteadas y reiniciá el progreso en 1 toque.
- **Pantalla siempre encendida**: toggle para dejar el teléfono encendido junto al teclado mientras jugás.

## Compilar desde código fuente

Requisitos: JDK 17 y Android SDK (`compileSdk 34`, `buildTools 34.0.0`).

```bash
./gradlew assembleDebug
```

Para generar un APK release firmado, creá un archivo `keystore.properties` en la raíz del proyecto:

```properties
storeFile=release.jks
storePassword=TU_PASSWORD
keyAlias=TU_ALIAS
keyPassword=TU_PASSWORD
```

Y ejecutá:

```bash
./gradlew assembleRelease
```

## Avisos y atribuciones

Ver [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
