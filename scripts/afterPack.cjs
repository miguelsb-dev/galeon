const { execFileSync } = require('child_process')
const { join } = require('path')
const { existsSync } = require('fs')

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return
  const exe = join(context.appOutDir, 'Galeon.exe')
  const icon = join(context.packager.projectDir, 'resources', 'icon.ico')
  const rcedit = join(context.packager.projectDir, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe')
  if (!existsSync(exe) || !existsSync(icon) || !existsSync(rcedit)) return
  execFileSync(rcedit, [
    exe,
    '--set-icon',
    icon,
    '--set-version-string',
    'FileDescription',
    'Galeon',
    '--set-version-string',
    'ProductName',
    'Galeon',
    '--set-version-string',
    'InternalName',
    'Galeon',
    '--set-version-string',
    'OriginalFilename',
    'Galeon.exe'
  ])
}
