import sharp from 'sharp'
import { writeFileSync } from 'fs'

const size = 512
const grey = { r: 36, g: 36, b: 36, alpha: 255 }
const corner = Math.round(size * 0.18) // bordes redondeados tipo app
const src = 'resources/icon-source.png'

function roundedRectMask(s, r) {
  return Buffer.from(
    `<svg width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="0" y="0" width="${s}" height="${s}" rx="${r}" ry="${r}" fill="white"/>` +
      `</svg>`
  )
}

// Logo: transparente donde había negro
const raw = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
for (let i = 0; i < raw.data.length; i += 4) {
  if (raw.data[i] < 22 && raw.data[i + 1] < 22 && raw.data[i + 2] < 22) raw.data[i + 3] = 0
}
const cleared = await sharp(raw.data, {
  raw: { width: raw.info.width, height: raw.info.height, channels: 4 }
})
  .png()
  .toBuffer()

const trimmed = await sharp(cleared).trim({ threshold: 10 }).png().toBuffer()

// Más grande: ~86% del canvas (menos “pequeño” en barra de tareas)
const inner = Math.round(size * 0.86)
const scaled = await sharp(trimmed)
  .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toBuffer()

const meta = await sharp(scaled).metadata()
const left = Math.round((size - (meta.width || inner)) / 2)
const top = Math.round((size - (meta.height || inner)) / 2)

const square = await sharp({
  create: { width: size, height: size, channels: 4, background: grey }
})
  .composite([{ input: scaled, top, left }])
  .png()
  .toBuffer()

const rounded = await sharp(square)
  .composite([{ input: roundedRectMask(size, corner), blend: 'dest-in' }])
  .png()
  .toBuffer()

await sharp(rounded).png().toFile('resources/icon.png')
await sharp(rounded).resize(256, 256).png().toFile('src/renderer/public/icon.png')

try {
  const toIco = (await import('to-ico')).default
  const sizes = [16, 24, 32, 48, 64, 128, 256]
  const bufs = []
  for (const s of sizes) bufs.push(await sharp(rounded).resize(s, s).png().toBuffer())
  writeFileSync('resources/icon.ico', await toIco(bufs))
} catch {
  writeFileSync('resources/icon.ico', await sharp(rounded).resize(256, 256).png().toBuffer())
}

console.log('rounded + denser icon ready')
