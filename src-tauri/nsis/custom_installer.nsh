; Custom NSIS Installer Hook for AM PDF Studio
; Assigns pdf-file-icon.ico as the primary file icon in Windows File Explorer for .pdf files

!macro customInstall
  DetailPrint "Configuring PDF File Association and File Explorer Icon..."
  
  ; ProgID identifier for AM PDF Studio
  StrCpy $0 "AdarshPDFStudio.pdf"
  
  ; Register ProgID description
  WriteRegStr HKCU "Software\Classes\$0" "" "PDF Document"
  WriteRegStr HKCU "Software\Classes\$0" "FriendlyTypeName" "PDF Document"
  
  ; CRITICAL: Point the DefaultIcon directly to the bundled pdf-file-icon.ico
  WriteRegStr HKCU "Software\Classes\$0\DefaultIcon" "" '"$INSTDIR\pdf-file-icon.ico",0'
  
  ; Register Open command
  WriteRegStr HKCU "Software\Classes\$0\shell\open\command" "" '"$INSTDIR\AM PDF Studio.exe" "%1"'
  
  ; Register under .pdf OpenWithProgids
  WriteRegStr HKCU "Software\Classes\.pdf\OpenWithProgids" "$0" ""
  
  ; Also write system-wide (HKLM) when elevated
  WriteRegStr HKLM "Software\Classes\$0" "" "PDF Document"
  WriteRegStr HKLM "Software\Classes\$0" "FriendlyTypeName" "PDF Document"
  WriteRegStr HKLM "Software\Classes\$0\DefaultIcon" "" '"$INSTDIR\pdf-file-icon.ico",0'
  WriteRegStr HKLM "Software\Classes\$0\shell\open\command" "" '"$INSTDIR\AM PDF Studio.exe" "%1"'
  WriteRegStr HKLM "Software\Classes\.pdf\OpenWithProgids" "$0" ""

  ; Notify Windows Explorer Shell to immediately refresh file icon cache
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  DetailPrint "Cleaning up PDF File Association..."
  StrCpy $0 "AdarshPDFStudio.pdf"
  
  DeleteRegKey HKCU "Software\Classes\$0"
  DeleteRegValue HKCU "Software\Classes\.pdf\OpenWithProgids" "$0"
  DeleteRegKey HKLM "Software\Classes\$0"
  DeleteRegValue HKLM "Software\Classes\.pdf\OpenWithProgids" "$0"
  
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend
