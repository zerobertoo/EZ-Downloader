use std::path::PathBuf;
use std::sync::Mutex;
use uuid::Uuid;

// Os links de mídia do YouTube expiram em algumas horas; 1 h deixa folga
// para o download começar antes disso.
const MAX_AGE_SECS: i64 = 3600;
const MAX_ENTRIES: usize = 8;

struct Entry {
    url: String,
    path: PathBuf,
    proxy: Option<String>,
    stored_at: i64,
}

/// Guarda o `--dump-json` da busca de formatos para o download reaproveitar
/// via `--load-info-json`, pulando uma segunda extração completa.
pub(super) struct InfoCache {
    dir: PathBuf,
    entries: Mutex<Vec<Entry>>,
}

impl InfoCache {
    /// Apaga sobras de execuções anteriores: o manager é clonado e não tem um
    /// ponto de saída confiável para limpar ao fechar.
    pub(super) fn new(dir: PathBuf) -> Self {
        let _ = std::fs::remove_dir_all(&dir);
        Self {
            dir,
            entries: Mutex::new(Vec::new()),
        }
    }

    pub(super) fn store(&self, url: &str, json: &str, proxy: Option<String>, now: i64) {
        if let Err(error) = std::fs::create_dir_all(&self.dir) {
            log::warn!("Could not create info cache dir: {error}");
            return;
        }
        let path = self.dir.join(format!("{}.info.json", Uuid::new_v4()));
        if let Err(error) = std::fs::write(&path, json) {
            log::warn!("Could not write info cache file: {error}");
            return;
        }
        self.invalidate(url);
        let url = url.trim().to_string();
        let mut entries = self.entries.lock().unwrap();
        entries.push(Entry {
            url,
            path,
            proxy,
            stored_at: now,
        });
        while entries.len() > MAX_ENTRIES {
            let oldest = entries.remove(0);
            let _ = std::fs::remove_file(&oldest.path);
        }
    }

    pub(super) fn lookup(&self, url: &str, proxy: Option<&str>, now: i64) -> Option<PathBuf> {
        let url = url.trim();
        let entries = self.entries.lock().unwrap();
        entries
            .iter()
            .find(|entry| {
                entry.url == url
                    && now - entry.stored_at < MAX_AGE_SECS
                    && entry.proxy.as_deref() == proxy
                    && entry.path.exists()
            })
            .map(|entry| entry.path.clone())
    }

    pub(super) fn invalidate(&self, url: &str) {
        let url = url.trim();
        self.entries.lock().unwrap().retain(|entry| {
            let keep = entry.url != url;
            if !keep {
                let _ = std::fs::remove_file(&entry.path);
            }
            keep
        });
    }
}

/// O JSON da busca foi extraído sem a sessão do navegador: com cookies, os
/// formatos e links podem ser outros, então o download refaz a extração.
pub(super) fn info_json_source(
    cache: &InfoCache,
    item_url: &str,
    uses_cookies: bool,
    proxy: Option<&str>,
    now: i64,
) -> Option<PathBuf> {
    if uses_cookies {
        return None;
    }
    cache.lookup(item_url, proxy, now)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static COUNTER: AtomicUsize = AtomicUsize::new(0);

    fn fresh_cache() -> (InfoCache, PathBuf) {
        let dir = std::env::temp_dir().join(format!(
            "ez-test-info-cache-{}-{}",
            std::process::id(),
            COUNTER.fetch_add(1, Ordering::SeqCst)
        ));
        (InfoCache::new(dir.clone()), dir)
    }

    #[test]
    fn lookup_returns_path_for_fresh_entry_with_same_proxy() {
        let (cache, _dir) = fresh_cache();
        cache.store("https://y/v", "{}", None, 1000);
        let path = cache.lookup(" https://y/v ", None, 1000 + 3599).unwrap();
        assert!(path.exists());
    }

    #[test]
    fn lookup_expires_after_one_hour() {
        let (cache, _dir) = fresh_cache();
        cache.store("https://y/v", "{}", None, 1000);
        assert!(cache.lookup("https://y/v", None, 1000 + 3600).is_none());
    }

    #[test]
    fn lookup_rejects_different_proxy() {
        let (cache, _dir) = fresh_cache();
        cache.store("https://y/v", "{}", Some("http://p:1".to_string()), 1000);
        assert!(cache.lookup("https://y/v", None, 1000).is_none());
        assert!(cache
            .lookup("https://y/v", Some("http://p:2"), 1000)
            .is_none());
        assert!(cache
            .lookup("https://y/v", Some("http://p:1"), 1000)
            .is_some());
    }

    #[test]
    fn lookup_rejects_other_url() {
        let (cache, _dir) = fresh_cache();
        cache.store("https://y/v", "{}", None, 1000);
        assert!(cache.lookup("https://y/w", None, 1000).is_none());
    }

    #[test]
    fn store_replaces_and_deletes_previous_file() {
        let (cache, _dir) = fresh_cache();
        cache.store("https://y/v", "{\"a\":1}", None, 1000);
        let first = cache.lookup("https://y/v", None, 1000).unwrap();
        cache.store("https://y/v", "{\"a\":2}", None, 1001);
        let second = cache.lookup("https://y/v", None, 1001).unwrap();
        assert_ne!(first, second);
        assert!(!first.exists());
        assert_eq!(std::fs::read_to_string(second).unwrap(), "{\"a\":2}");
    }

    #[test]
    fn store_evicts_oldest_beyond_max_entries() {
        let (cache, _dir) = fresh_cache();
        cache.store("https://y/0", "{}", None, 1000);
        let oldest = cache.lookup("https://y/0", None, 1000).unwrap();
        for index in 1..=8 {
            cache.store(&format!("https://y/{index}"), "{}", None, 1000 + index);
        }
        assert!(cache.lookup("https://y/0", None, 1010).is_none());
        assert!(!oldest.exists());
        assert!(cache.lookup("https://y/8", None, 1010).is_some());
    }

    #[test]
    fn invalidate_removes_entry_and_file() {
        let (cache, _dir) = fresh_cache();
        cache.store("https://y/v", "{}", None, 1000);
        let path = cache.lookup("https://y/v", None, 1000).unwrap();
        cache.invalidate("https://y/v");
        assert!(cache.lookup("https://y/v", None, 1000).is_none());
        assert!(!path.exists());
    }

    #[test]
    fn lookup_returns_none_when_file_was_deleted() {
        let (cache, _dir) = fresh_cache();
        cache.store("https://y/v", "{}", None, 1000);
        let path = cache.lookup("https://y/v", None, 1000).unwrap();
        std::fs::remove_file(path).unwrap();
        assert!(cache.lookup("https://y/v", None, 1000).is_none());
    }

    #[test]
    fn cookies_disable_cached_info() {
        let (cache, _dir) = fresh_cache();
        cache.store("https://y/v", "{}", None, 1000);
        assert!(info_json_source(&cache, "https://y/v", true, None, 1000).is_none());
        assert!(info_json_source(&cache, "https://y/v", false, None, 1000).is_some());
    }

    #[test]
    fn new_clears_leftovers_from_previous_runs() {
        let (_cache, dir) = fresh_cache();
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("old.info.json"), "{}").unwrap();
        let _reopened = InfoCache::new(dir.clone());
        assert!(!dir.join("old.info.json").exists());
    }
}
