!macro customInstall
  ; Register zero-admin per-user Windows File Explorer right-click menu
  WriteRegStr HKCU "Software\Classes\*\shell\ConverterDonut" "" "Convert with Converter"
  WriteRegStr HKCU "Software\Classes\*\shell\ConverterDonut" "Icon" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  WriteRegStr HKCU "Software\Classes\*\shell\ConverterDonut\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --donut "%1"'

  ; Optional auto-start in tray so Ctrl+Alt+C is always ready in File Explorer
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Converter" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --background'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\*\shell\ConverterDonut"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Converter"
!macroend
