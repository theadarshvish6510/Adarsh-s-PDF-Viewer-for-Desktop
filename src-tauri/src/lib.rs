use std::sync::Mutex;
use tauri::{Emitter, Manager};

#[derive(Default)]
pub struct AppState {
    pub initial_file: Mutex<Option<String>>,
}

#[tauri::command]
fn get_cli_pdf_path(state: tauri::State<AppState>) -> Option<String> {
    state.initial_file.lock().unwrap().clone()
}

#[tauri::command]
fn read_pdf_file(path: String) -> Result<Vec<u8>, String> {
    std::fs::read(&path).map_err(|e| format!("Failed to read file {}: {}", path, e))
}

#[tauri::command]
fn save_pdf_file(path: String, contents: Vec<u8>) -> Result<(), String> {
    std::fs::write(&path, contents).map_err(|e| format!("Failed to save file {}: {}", path, e))
}

#[tauri::command]
fn get_file_name(path: String) -> String {
    std::path::Path::new(&path)
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "document.pdf".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Check if a PDF file was passed as a command-line argument (e.g. from Windows File Explorer)
    let initial_pdf = std::env::args().skip(1).find(|arg| {
        let lower = arg.to_lowercase();
        lower.ends_with(".pdf") && !arg.starts_with("--")
    });

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if let Some(pdf_arg) = argv.into_iter().skip(1).find(|a| a.to_lowercase().ends_with(".pdf") && !a.starts_with("--")) {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                    let _ = window.emit("open-pdf-file", pdf_arg);
                }
            }
        }))
        .manage(AppState {
            initial_file: Mutex::new(initial_pdf),
        })
        .invoke_handler(tauri::generate_handler![
            get_cli_pdf_path,
            read_pdf_file,
            save_pdf_file,
            get_file_name
        ])
        .run(tauri::generate_context!())
        .expect("error while running AM PDF Studio tauri application");
}
