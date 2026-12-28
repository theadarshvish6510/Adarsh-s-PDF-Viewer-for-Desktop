; Custom NSIS Installer Hook — Registers Adarsh's PDF Studio as default .pdf viewer on install
!macro customInstall
  ; Register ProgID in HKCU (works for both per-user and admin installs)
  WriteRegStr HKCU "Software\Classes\AdarshPdfStudio.PDF" "" "PDF Document (Adarsh's PDF Studio)"
  WriteRegStr HKCU "Software\Classes\AdarshPdfStudio.PDF" "FriendlyTypeName" "PDF Document"
  WriteRegStr HKCU "Software\Classes\AdarshPdfStudio.PDF\DefaultIcon" "" "$INSTDIR\resources\pdf-file-icon.ico,0"
  WriteRegStr HKCU "Software\Classes\AdarshPdfStudio.PDF\shell" "" "open"
  WriteRegStr HKCU "Software\Classes\AdarshPdfStudio.PDF\shell\open" "" "Open with Adarsh's PDF Studio"
  WriteRegStr HKCU "Software\Classes\AdarshPdfStudio.PDF\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'

  ; Associate .pdf extension directly and register OpenWithProgids
  WriteRegStr HKCU "Software\Classes\.pdf" "" "AdarshPdfStudio.PDF"
  WriteRegStr HKCU "Software\Classes\.pdf" "Content Type" "application/pdf"
  WriteRegStr HKCU "Software\Classes\.pdf" "PerceivedType" "document"
  WriteRegStr HKCU "Software\Classes\.pdf\OpenWithProgids" "AdarshPdfStudio.PDF" ""
  DeleteRegValue HKCU "Software\Classes\.pdf" "NoOpenWith"

  ; Register App Capabilities & RegisteredApplications (Windows 10/11 Default Apps integration)
  WriteRegStr HKCU "Software\AdarshPdfStudio\Capabilities" "ApplicationName" "Adarsh's PDF Studio"
  WriteRegStr HKCU "Software\AdarshPdfStudio\Capabilities" "ApplicationDescription" "High-performance Material Design 3 PDF Viewer and Editor"
  WriteRegStr HKCU "Software\AdarshPdfStudio\Capabilities\FileAssociations" ".pdf" "AdarshPdfStudio.PDF"
  WriteRegStr HKCU "Software\RegisteredApplications" "AdarshPdfStudio" "Software\AdarshPdfStudio\Capabilities"

  ; Register Applications entry so Windows never loses the app in Open With
  WriteRegStr HKCU "Software\Classes\Applications\${APP_EXECUTABLE_FILENAME}" "FriendlyAppName" "Adarsh's PDF Studio"
  WriteRegStr HKCU "Software\Classes\Applications\${APP_EXECUTABLE_FILENAME}\SupportedTypes" ".pdf" ""
  WriteRegStr HKCU "Software\Classes\Applications\${APP_EXECUTABLE_FILENAME}\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'

  ; Remove Explorer prompt hash conflict only on fresh per-user HKCU where permitted & refresh shell icons
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\AdarshPdfStudio.PDF"
  DeleteRegValue HKCU "Software\Classes\.pdf\OpenWithProgids" "AdarshPdfStudio.PDF"
  DeleteRegKey HKCU "Software\AdarshPdfStudio"
  DeleteRegValue HKCU "Software\RegisteredApplications" "AdarshPdfStudio"
  DeleteRegKey HKCU "Software\Classes\Applications\${APP_EXECUTABLE_FILENAME}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
