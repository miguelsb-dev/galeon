import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import { writeFileSync } from 'fs'

const src = 'resources/icon.png'
const sizes = [16, 24, 32, 48, 64, 128, 256]
const bufs = []
for (const s of sizes) {
  bufs.push(
    await sharp(src)
      .resize(s, s, { fit: 'cover', background: { r: 36, g: 36, b: 36, alpha: 1 } })
      .png()
      .toBuffer()
  )
}
const ico = await pngToIco(bufs)
writeFileSync('resources/icon.ico', ico)
console.log('real ico', ico.length)
