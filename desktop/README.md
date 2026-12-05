# Converter Windows Desktop App

Installs **Converter** locally on Windows 10/11 with **File Explorer Radial Donut** integration:

- **Right-Click in Windows File Explorer**: Select one or more files → right-click → **Convert with Converter**.
- **Global Hotkey (`Ctrl+Alt+C`)**: Select files in File Explorer and press `Ctrl+Alt+C` to pop the transparent Donut menu right at your cursor.
- **Saves Beside the Original**: Outputs are automatically written into the exact same Explorer folder as the selected file(s), with collision-safe names (`photo.webp`, `photo (1).webp`).
- **Zero Admin Required**: The NSIS installer registers everything under `HKCU\Software\Classes\*\shell\ConverterDonut`.

## Build Locally on Windows

From the repository root:

```powershell
npm install
npm run build
cd desktop
npm install
npm run build:win
```

Installers will be generated in `desktop/release/`:
- `Converter-1.0.0-win-x64-nsis.exe` (Setup Wizard + Explorer context menu)
- `Converter-1.0.0-win-arm64-nsis.exe` (Windows on ARM Setup)
- `Converter-1.0.0-win-x64-portable.exe` (Portable copy; toggle Explorer menu anytime inside **Settings → Windows File Explorer** or run `windows/install-context-menu.ps1`)
