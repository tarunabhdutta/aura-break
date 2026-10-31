// First-run integrity check. The installer ships a SHA-256 manifest of
// every bundled asset; if a file is missing or tampered, we surface it.
use anyhow::{anyhow, Result};
use sha2::{Digest, Sha256};
use std::path::Path;
use tauri::{AppHandle, Manager};

pub fn verify_assets(app: &AppHandle) -> Result<()> {
    let resource_dir = app
        .path()
        .resource_dir()
        .map_err(|e| anyhow!("resource dir: {e}"))?;
    let manifest_path = resource_dir.join("assets/manifest.sha256");
    if !manifest_path.exists() {
        log::warn!("no asset manifest found — skipping integrity check (dev build?)");
        return Ok(());
    }
    let manifest = std::fs::read_to_string(&manifest_path)?;
    let mut failures = Vec::new();

    for line in manifest.lines().filter(|l| !l.trim().is_empty()) {
        // format:  <sha256>  <relative/path>
        let Some((hash, rel)) = line.split_once("  ") else { continue };
        let file = resource_dir.join(rel.trim());
        match hash_file(&file) {
            Ok(actual) if actual.eq_ignore_ascii_case(hash.trim()) => {}
            _ => failures.push(rel.trim().to_string()),
        }
    }

    if failures.is_empty() {
        log::info!("asset integrity verified");
        Ok(())
    } else {
        Err(anyhow!("integrity check failed for {} asset(s)", failures.len()))
    }
}

fn hash_file(path: &Path) -> Result<String> {
    let bytes = std::fs::read(path)?;
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    Ok(format!("{:x}", hasher.finalize()))
}
