use tauri::ipc::Channel;
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::{Command, CommandEvent};

#[tauri::command]
async fn run_audit(
    app: tauri::AppHandle,
    router: String,
    checks: Vec<String>,
    on_event: Channel<serde_json::Value>,
) -> Result<String, String> {
    let sidecar = app
        .shell()
        .sidecar("audit-sidecar")
        .map_err(|e| format!("failed to create sidecar command: {e}"))?;
    let command = sidecar
        .arg("--router")
        .arg(&router)
        .arg("--checks")
        .arg(checks.join(","));
    collect_audit(command, Some(on_event)).await
}

#[tauri::command]
async fn open_router_check(
    app: tauri::AppHandle,
    check: String,
    on_event: Channel<serde_json::Value>,
) -> Result<(), String> {
    if !["firmware", "remote-admin", "port-forwarding", "dmz", "upnp"].contains(&check.as_str()) {
        return Err("No router settings page is available for this step.".into());
    }
    let command = app.shell().sidecar("audit-sidecar")
        .map_err(|e| format!("failed to create sidecar command: {e}"))?
        .args(["--router", "https://192.168.1.1", "--open-check", &check]);
    collect_audit(command, Some(on_event)).await.map(|_| ())
}

async fn collect_audit(
    command: Command,
    on_event: Option<Channel<serde_json::Value>>,
) -> Result<String, String> {
    let (mut rx, _child) = command
        .spawn()
        .map_err(|e| format!("failed to spawn sidecar: {e}"))?;

    let mut report = None;
    let mut error = None;
    let mut stderr = String::new();
    let mut exit_code = None;
    while let Some(event) = rx.recv().await {
        match event {
            CommandEvent::Stdout(line) => {
                match serde_json::from_slice::<serde_json::Value>(&line) {
                    Ok(payload) => match payload["type"].as_str() {
                        Some("done") if payload["report"].is_object() => {
                            report = Some(payload["report"].to_string());
                        }
                        Some("error") => {
                            error = Some(
                                payload["message"]
                                    .as_str()
                                    .unwrap_or("Sidecar returned an error without a message")
                                    .to_string(),
                            );
                        }
                        Some("progress") | Some("finding") => {
                            if let Some(channel) = &on_event {
                                if let Err(e) = channel.send(payload) {
                                    error = Some(format!("Could not deliver audit update: {e}"));
                                }
                            }
                        }
                        _ => error = Some("Invalid audit sidecar response".into()),
                    },
                    Err(e) => error = Some(format!("Invalid audit sidecar output: {e}")),
                }
            }
            CommandEvent::Stderr(line) => {
                stderr.push_str(&String::from_utf8_lossy(&line));
                stderr.push('\n');
            }
            CommandEvent::Error(message) => error = Some(format!("Audit sidecar error: {message}")),
            CommandEvent::Terminated(payload) => exit_code = payload.code,
            _ => {}
        }
    }
    if let Some(message) = error {
        return Err(message);
    }
    if exit_code != Some(0) {
        return Err(format!(
            "Audit sidecar exited with code {exit_code:?}: {}",
            stderr.trim()
        ));
    }
    report.ok_or_else(|| "Audit sidecar produced no report".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex};
    use tauri::ipc::InvokeResponseBody;

    fn sidecar() -> Command {
        let app = tauri::test::mock_builder()
            .plugin(tauri_plugin_shell::init())
            .build(tauri::test::mock_context(tauri::test::noop_assets()))
            .unwrap();
        app.shell().sidecar("audit-sidecar").unwrap()
    }

    #[test]
    fn sidecar_errors_are_shown_instead_of_a_report() {
        let result = tauri::async_runtime::block_on(collect_audit(
            sidecar().args(["--router", "https://8.8.8.8", "--checks", "firmware"]),
            None,
        ));
        assert!(result.unwrap_err().contains("non-private"));
    }

    #[test]
    fn successful_sidecar_report_is_returned() {
        let events = Arc::new(Mutex::new(Vec::new()));
        let received = Arc::clone(&events);
        let channel = Channel::new(move |message| {
            if let InvokeResponseBody::Json(json) = message {
                received.lock().unwrap().push(serde_json::from_str::<serde_json::Value>(&json).unwrap());
            }
            Ok(())
        });
        let result = tauri::async_runtime::block_on(collect_audit(
            sidecar().args(["--router", "https://192.168.1.1", "--checks", "port-check"]),
            Some(channel),
        ))
        .unwrap();
        let report: serde_json::Value = serde_json::from_str(&result).unwrap();
        assert_eq!(report["findings"][0]["status"], "skip");
        let events = events.lock().unwrap();
        assert_eq!(events.len(), 1);
        assert_eq!(events[0]["type"], "finding");
        assert_eq!(events[0]["check"], "port-check");
        assert_eq!(events[0]["status"], "skip");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![run_audit, open_router_check])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
