<p align="center">
  <img src="docs/brand/logo.png" alt="Galeón" width="120" />
</p>

<h1 align="center">Galeón</h1>

<p align="center">
  <strong>Un galeón pirata para tu biblioteca de PC</strong><br />
  Organiza, lanza y cuida los juegos que ya tienes en disco — sin depender de una tienda online.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platform-Windows-111111?style=flat-square" alt="Windows" />
  <img src="https://img.shields.io/badge/stack-Electron%20%2B%20React-111111?style=flat-square" alt="Stack" />
  <img src="https://img.shields.io/badge/license-MIT-111111?style=flat-square" alt="MIT" />
</p>

---

<p align="center">
  <img src="docs/screenshots/01-library.png" alt="Galeón — biblioteca" width="920" />
</p>

## ¿Para qué es?

Galeón es un **galeón pirata**: el barco de quien navega su propia flota fuera de los puertos oficiales. Un hub personal para **ejecutables locales** — títulos instalados fuera de Steam o Epic, builds portátiles, y sobre todo **ports a PC de juegos de consola que no tienen (o no tuvieron) una versión nativa oficial**.

Un ejemplo claro es *Bloodborne*: un clásico de consola sin lanzamiento oficial en PC. Galeón está pensado para ese tipo de botín — cuando el juego vive en tu disco como un `.exe` y quieres tratarlo con la misma dignidad que el resto de tu colección: portada, horas, favoritos y un solo clic para jugar.

No sustituye a las tiendas. Las **complementa** cuando tu biblioteca real no cabe en un solo catálogo.

## El logo

El símbolo de Galeón es un **barco visto de frente, con los remos**, reducido a pocas líneas: proa al centro y remos a ambos lados, como si se acercara a puerto.

¿Por qué un galeón pirata? Porque la app es la **embarcación que lleva tu botín** — la biblioteca — de un puerto a otro del escritorio. Sin ruido, sin marketplace: solo el puente de mando para lo que ya está a bordo.

<p align="center">
  <img src="docs/brand/logo.png" alt="Logo Galeón" width="96" />
</p>

## Qué puedes hacer

- **Biblioteca local** — añade el `.exe`, elige portada y lanza desde un solo sitio
- **Ports y builds de consola** — ideal para títulos sin release oficial en PC
- **Wishlist** — guarda nombre y arte del juego que quieres; cuando lo tengas, enlaza el ejecutable y pasa a la biblioteca
- **Horas de juego** — cuenta el tiempo mientras el proceso está abierto
- **Amigos y chat** — cuenta opcional (Supabase): solicitudes, estado, última conexión y chat 1:1
- **Perfil local** — nombre, @handle y foto en tu máquina
- **Tema visual** — fondo negro por defecto o una imagen tuya (con historial de los últimos fondos)
- **Interfaz sobria** — escala de grises, pensada para no competir con el arte de tus juegos

## Uso rápido

### Requisitos

- Windows 10 / 11
- Node.js 20+ (solo si compilas desde el código)

### Ejecutar el build empaquetado

Si ya tienes `release/win-unpacked/Galeon.exe`:

```bash
release\win-unpacked\Galeon.exe
```

### Desarrollo

```bash
npm install
npm run dev
```

### Empaquetar

```bash
npm run dist:dir        # carpeta portable en release/win-unpacked
npm run dist:portable   # ejecutable portable
```

### Añadir un juego

1. **Añadir** → elige el `.exe` y (opcional) una portada  
2. O mételo en **Wishlist** con nombre y foto, y **enlaza el .exe** cuando esté listo  
3. Pulsa **Jugar**

Los datos (biblioteca, perfil, medios) se guardan en tu perfil de Windows (`AppData`), no en la nube.

## Stack

| Capa        | Tecnología              |
|-------------|-------------------------|
| Desktop     | Electron                |
| UI          | React 19 + TypeScript   |
| Build       | electron-vite, electron-builder |
| Social (opc.) | Supabase (auth, amigos, chat, presencia) |

### Capa social (opcional)

1. Copia `.env.example` → `.env` y rellena `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`
2. En Supabase SQL Editor, ejecuta en orden:
   - `supabase/migrations/001_social.sql`
   - `supabase/migrations/002_grants.sql`
3. En Auth → Providers → Email, desactiva **Confirm email** si quieres registro inmediato

La biblioteca, portadas y horas siguen siendo **100% locales**. Supabase solo entra si activas amigos/chat.

## Privacidad

La flota (juegos, portadas, horas) vive **en tu PC**. La capa social es opcional y va a tu proyecto Supabase. No hay telemetría de tienda.

## Licencia

MIT — úsalo, fórkealo, mejóralo.

---

<p align="center">
  <em>Un galeón pirata para lo que ya navega en tu PC.</em>
</p>
