use serde::{Deserialize, Serialize};
use std::time::Duration;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct VideoPreview {
    pub title: String,
    pub author: Option<String>,
    pub thumbnail: Option<String>,
}

const PREVIEW_TIMEOUT: Duration = Duration::from_secs(3);

// O oEmbed do TikTok responde 200 mas sem título, autor nem miniatura
// (testado em 2026-12), então só o YouTube tem prévia por enquanto.
const YOUTUBE_HOSTS: &[&str] = &[
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
];

#[derive(Deserialize)]
struct OembedResponse {
    title: Option<String>,
    author_name: Option<String>,
    thumbnail_url: Option<String>,
}

pub fn oembed_endpoint_for(url: &str) -> Option<String> {
    let parsed = url::Url::parse(url).ok()?;
    let host = parsed.host_str()?;
    if !YOUTUBE_HOSTS.contains(&host) {
        return None;
    }
    let encoded: String = url::form_urlencoded::byte_serialize(url.as_bytes()).collect();
    Some(format!(
        "https://www.youtube.com/oembed?format=json&url={encoded}"
    ))
}

pub fn parse_oembed(body: &str) -> Option<VideoPreview> {
    let response: OembedResponse = serde_json::from_str(body).ok()?;
    let title = response.title.filter(|title| !title.trim().is_empty())?;
    Some(VideoPreview {
        title,
        author: response.author_name.filter(|name| !name.is_empty()),
        thumbnail: response.thumbnail_url.filter(|url| !url.is_empty()),
    })
}

/// Com proxy configurado, a prévia nunca sai direto: quem usa proxy por
/// privacidade não pode ter o IP real exposto ao site.
fn preview_agent(proxy: Option<&str>) -> Option<ureq::Agent> {
    let proxy = match proxy {
        Some(raw) => Some(
            ureq::Proxy::new(raw)
                .inspect_err(|error| log::debug!("Preview skipped, unusable proxy: {error}"))
                .ok()?,
        ),
        None => None,
    };
    Some(
        ureq::Agent::config_builder()
            .timeout_global(Some(PREVIEW_TIMEOUT))
            .proxy(proxy)
            .build()
            .into(),
    )
}

/// Título, autor e miniatura em ~0,5 s, para mostrar enquanto o yt-dlp
/// extrai os formatos. Qualquer falha vira `None`: a prévia é opcional.
pub fn fetch_preview(url: &str, proxy: Option<&str>) -> Option<VideoPreview> {
    let endpoint = oembed_endpoint_for(url.trim())?;
    let agent = preview_agent(proxy)?;
    let body = agent
        .get(&endpoint)
        .call()
        .and_then(|mut response| response.body_mut().read_to_string())
        .inspect_err(|error| log::debug!("Preview request failed: {error}"))
        .ok()?;
    parse_oembed(&body)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn endpoint_for_youtube_variants() {
        assert_eq!(
            oembed_endpoint_for("https://youtu.be/abc").as_deref(),
            Some("https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fyoutu.be%2Fabc")
        );
        assert_eq!(
            oembed_endpoint_for("https://www.youtube.com/watch?v=abc").as_deref(),
            Some("https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dabc")
        );
        assert!(oembed_endpoint_for("https://music.youtube.com/watch?v=abc").is_some());
        assert!(oembed_endpoint_for("https://m.youtube.com/watch?v=abc").is_some());
    }

    #[test]
    fn endpoint_none_for_unknown_host() {
        assert!(oembed_endpoint_for("https://www.tiktok.com/@a/video/1").is_none());
        assert!(oembed_endpoint_for("https://vimeo.com/1").is_none());
        assert!(oembed_endpoint_for("https://notyoutube.com/watch?v=1").is_none());
        assert!(oembed_endpoint_for("não é url").is_none());
    }

    #[test]
    fn parse_oembed_reads_fields() {
        let body = r#"{"title":"Me at the zoo","author_name":"jawed","thumbnail_url":"https://i.ytimg.com/vi/x/hqdefault.jpg"}"#;
        assert_eq!(
            parse_oembed(body),
            Some(VideoPreview {
                title: "Me at the zoo".to_string(),
                author: Some("jawed".to_string()),
                thumbnail: Some("https://i.ytimg.com/vi/x/hqdefault.jpg".to_string()),
            })
        );
    }

    #[test]
    fn preview_agent_routes_through_configured_proxy() {
        let direct = preview_agent(None).unwrap();
        assert!(direct.config().proxy().is_none());
        let proxied = preview_agent(Some("socks5://127.0.0.1:1080")).unwrap();
        let proxy = proxied.config().proxy().unwrap();
        assert_eq!(proxy.host(), "127.0.0.1");
        assert_eq!(proxy.port(), 1080);
    }

    #[test]
    fn preview_agent_refuses_unusable_proxy_instead_of_going_direct() {
        assert!(preview_agent(Some("não é proxy")).is_none());
    }

    #[test]
    fn parse_oembed_rejects_empty_title() {
        assert_eq!(parse_oembed(r#"{"title":""}"#), None);
        assert_eq!(parse_oembed("{}"), None);
        assert_eq!(parse_oembed("<html>"), None);
    }
}
