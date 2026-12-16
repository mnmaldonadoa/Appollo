# APK de versión final (firmado)

Hoy el CI publica el **APK de prueba** (`Appollo-apk`). La **versión final** (`Appollo-apk-final`) es más liviana, más rápida y la que acepta Google Play. Se compila sola en cada cambio en cuanto el repositorio tiene la clave de firma.

## 1. Crear la clave (una sola vez, en tu computadora)

Necesitas Java (viene con Android Studio). En una terminal:

```
keytool -genkeypair -keystore appollo.jks -alias appollo -keyalg RSA -keysize 2048 -validity 10000
```

Te pide una contraseña y tus datos. **Guarda `appollo.jks` y la contraseña en dos lugares seguros** (por ejemplo, un pendrive y tu Drive personal). Si se pierden, no podrás publicar actualizaciones de la misma app en Google Play.

## 2. Darle la clave a GitHub

Convierte la clave a texto:

- Mac o Linux: `base64 -i appollo.jks | tr -d '\n' > appollo.txt`
- Windows (PowerShell): `[Convert]::ToBase64String([IO.File]::ReadAllBytes("appollo.jks")) > appollo.txt`

En GitHub: repositorio Appollo → **Settings → Secrets and variables → Actions → New repository secret**, y crea estos cuatro:

| Nombre | Valor |
| --- | --- |
| `APPOLLO_KEYSTORE_B64` | todo el texto de `appollo.txt` |
| `APPOLLO_KEYSTORE_PASSWORD` | la contraseña de la clave |
| `APPOLLO_KEY_ALIAS` | `appollo` |
| `APPOLLO_KEY_PASSWORD` | la misma contraseña (si no pusiste otra para el alias) |

Borra `appollo.txt` después.

## 3. Pasar de la versión de prueba a la final en un teléfono

El APK de prueba ya no choca con la versión final: se instala como «Appollo prueba» (`ec.appollo.app.prueba`), una app aparte. Pero la versión final firmada con tu clave tampoco se instala encima de un Appollo que vino de un APK de prueba viejo (de antes de este cambio, firmado distinto). En cada teléfono que ya tenga ese Appollo:

1. Ajustes → **Exportar respaldo** y guárdalo en Drive o WhatsApp.
2. Desinstala Appollo.
3. Instala el APK final.
4. Ajustes → **Importar respaldo**.

Desde ahí, cada versión final nueva se instala encima sin perder datos.

Para el widget y los avisos, mira [android-widget.md](android-widget.md).
