use std::time::{Duration, Instant};

/// Templates oficiais do yt-dlp (`--progress-template`): o formato é estável e
/// independe do site, ao contrário do texto da barra de progresso.
pub(super) const DOWNLOAD_TEMPLATE: &str = "download:EZP|dl|%(progress.status)s|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.fragment_index)s|%(progress.fragment_count)s|%(progress.speed)s|%(progress.eta)s";
pub(super) const POSTPROCESS_TEMPLATE: &str =
    "postprocess:EZP|pp|%(progress.status)s|%(progress.postprocessor)s";

const TEMPLATE_PREFIX: &str = "EZP";
const DOWNLOAD_FIELD_COUNT: usize = 8;
const KIB: f64 = 1024.0;

// Tags de linhas que nunca descrevem a extração. "[download] Downloading item
// 2 of 5" e "[info] Downloading 1 format(s)" contêm "Downloading", mas já são
// o download em si.
const IGNORED_TAGS: &[&str] = &["debug", "download", "info", "warning"];
const MANIFEST_HINTS: &[&str] = &["m3u8", "mpd", "manifest", "format"];

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct StageUpdate {
    pub key: &'static str,
    pub detail: Option<String>,
}

impl StageUpdate {
    pub(super) fn new(key: &'static str, detail: Option<String>) -> Self {
        Self { key, detail }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub(super) struct DownloadSample {
    pub finished: bool,
    pub percent: Option<f64>,
    pub speed_bytes_per_second: Option<f64>,
    pub eta_seconds: Option<f64>,
    pub downloaded_bytes: Option<u64>,
    pub total_bytes: Option<u64>,
    pub fragments: Option<(u32, u32)>,
}

#[derive(Debug, PartialEq)]
pub(super) enum TemplateLine {
    Download(DownloadSample),
    PostProcessStarted(String),
    PostProcessFinished,
}

#[derive(Debug, PartialEq)]
pub(super) enum LineEvent {
    Progress(DownloadSample),
    Stage(StageUpdate),
    Item { index: u32, count: u32 },
}

pub(super) fn is_template_line(line: &str) -> bool {
    line.starts_with("EZP|")
}

fn number(field: &str) -> Option<f64> {
    field.trim().parse::<f64>().ok().filter(|v| v.is_finite())
}

fn percent_of(
    downloaded: Option<f64>,
    total: Option<f64>,
    estimate: Option<f64>,
    fragment_index: Option<f64>,
    fragment_count: Option<f64>,
) -> Option<f64> {
    let ratio = match (downloaded, total.or(estimate)) {
        (Some(done), Some(whole)) if whole > 0.0 => Some(done / whole),
        _ => match (fragment_index, fragment_count) {
            (Some(index), Some(count)) if count > 0.0 => Some(index / count),
            _ => None,
        },
    };
    ratio.map(|value| (value * 100.0).clamp(0.0, 100.0))
}

fn parse_download_fields(fields: &[&str]) -> Option<TemplateLine> {
    if fields.len() < DOWNLOAD_FIELD_COUNT {
        return None;
    }
    let finished = match fields[0] {
        "downloading" => false,
        "finished" => true,
        _ => return None,
    };
    let percent = percent_of(
        number(fields[1]),
        number(fields[2]),
        number(fields[3]),
        number(fields[4]),
        number(fields[5]),
    );
    Some(TemplateLine::Download(DownloadSample {
        finished,
        percent: if finished {
            percent.or(Some(100.0))
        } else {
            percent
        },
        speed_bytes_per_second: number(fields[6]),
        eta_seconds: number(fields[7]),
        downloaded_bytes: number(fields[1]).map(|v| v as u64),
        total_bytes: number(fields[2]).or(number(fields[3])).map(|v| v as u64),
        fragments: match (number(fields[4]), number(fields[5])) {
            (Some(index), Some(count)) if count > 0.0 => Some((index as u32, count as u32)),
            _ => None,
        },
    }))
}

pub(super) fn parse_template_line(line: &str) -> Option<TemplateLine> {
    let mut parts = line.trim().split('|');
    if parts.next()? != TEMPLATE_PREFIX {
        return None;
    }
    match parts.next()? {
        "dl" => parse_download_fields(&parts.collect::<Vec<_>>()),
        "pp" => {
            let status = parts.next()?;
            let name = parts.next()?;
            match status {
                "started" => Some(TemplateLine::PostProcessStarted(name.to_string())),
                "finished" => Some(TemplateLine::PostProcessFinished),
                _ => None,
            }
        }
        _ => None,
    }
}

pub(super) fn format_speed(bytes_per_second: f64) -> String {
    if bytes_per_second < KIB {
        format!("{bytes_per_second:.0}B/s")
    } else if bytes_per_second < KIB * KIB {
        format!("{:.2}KiB/s", bytes_per_second / KIB)
    } else if bytes_per_second < KIB * KIB * KIB {
        format!("{:.2}MiB/s", bytes_per_second / (KIB * KIB))
    } else {
        format!("{:.2}GiB/s", bytes_per_second / (KIB * KIB * KIB))
    }
}

pub(super) fn format_eta(seconds: f64) -> String {
    let total = seconds.max(0.0) as u64;
    let (hours, minutes, secs) = (total / 3600, total % 3600 / 60, total % 60);
    if hours > 0 {
        format!("{hours}:{minutes:02}:{secs:02}")
    } else {
        format!("{minutes:02}:{secs:02}")
    }
}

/// A extração não tem formato oficial: cada extrator escreve `[site] id:
/// Downloading <algo>`. Reconhece só esse padrão genérico e o desafio de
/// segurança; qualquer outra linha é ignorada e a etapa anterior continua.
pub(super) fn stage_from_extraction_line(line: &str) -> Option<StageUpdate> {
    if let Some(attempt) = retry_attempt(line) {
        return Some(StageUpdate::new("retrying", Some(attempt)));
    }
    if let Some(seconds) = sleep_seconds(line) {
        return Some(StageUpdate::new("waiting", Some(seconds)));
    }
    let (tag, message) = line.strip_prefix('[')?.split_once(']')?;
    if IGNORED_TAGS.contains(&tag) {
        return None;
    }
    if message.contains("Solving JS challenge") {
        return Some(StageUpdate::new("solving-challenge", None));
    }
    if !message.contains("Downloading") && !message.contains("Extracting") {
        return None;
    }
    // Só o texto depois de "Downloading": o id do vídeo, que vem antes, pode
    // conter qualquer sequência de letras.
    if let Some((_, what)) = message.split_once("Downloading") {
        let what = what.to_ascii_lowercase();
        if MANIFEST_HINTS.iter().any(|hint| what.contains(hint)) {
            return Some(StageUpdate::new("reading-formats", None));
        }
    }
    let site = tag.split(':').next().unwrap_or(tag);
    let detail = (site != "generic").then(|| site.to_string());
    Some(StageUpdate::new("extracting", detail))
}

fn retry_attempt(line: &str) -> Option<String> {
    let (_, after) = line.split_once("Retrying (")?;
    let (attempt, _) = after.split_once(')')?;
    attempt.contains('/').then(|| attempt.to_string())
}

fn sleep_seconds(line: &str) -> Option<String> {
    let (_, after) = line.split_once("Sleeping ")?;
    let (seconds, rest) = after.split_once(' ')?;
    (rest.starts_with("seconds") && number(seconds).is_some()).then(|| seconds.to_string())
}

pub(super) fn parse_playlist_item(line: &str) -> Option<(u32, u32)> {
    let rest = line.strip_prefix("[download] Downloading item ")?;
    let (index, count) = rest.split_once(" of ")?;
    Some((index.trim().parse().ok()?, count.trim().parse().ok()?))
}

pub(super) fn stage_for_postprocessor(name: &str) -> StageUpdate {
    let key = match name {
        "Merger" => "merging",
        "ExtractAudio" => "extracting-audio",
        "EmbedThumbnail" => "embedding-thumbnail",
        "Metadata" => "writing-metadata",
        "EmbedSubtitle" => "embedding-subtitles",
        "SponsorBlock" => "sponsorblock",
        "ModifyChapters" => "editing-chapters",
        "MoveFiles" => "moving",
        other if other.starts_with("Fixup") => "fixing",
        other => return StageUpdate::new("processing", Some(other.to_string())),
    };
    StageUpdate::new(key, None)
}

pub(super) fn interpret_line(line: &str) -> Option<LineEvent> {
    match parse_template_line(line) {
        Some(TemplateLine::Download(sample)) => Some(LineEvent::Progress(sample)),
        Some(TemplateLine::PostProcessStarted(name)) => {
            Some(LineEvent::Stage(stage_for_postprocessor(&name)))
        }
        Some(TemplateLine::PostProcessFinished) => None,
        None => match parse_playlist_item(line) {
            Some((index, count)) => Some(LineEvent::Item { index, count }),
            None => stage_from_extraction_line(line).map(LineEvent::Stage),
        },
    }
}

#[derive(Default)]
pub(super) struct StageTracker {
    current: Option<StageUpdate>,
}

impl StageTracker {
    pub(super) fn changed(&mut self, stage: StageUpdate) -> Option<StageUpdate> {
        if self.current.as_ref() == Some(&stage) {
            return None;
        }
        self.current = Some(stage.clone());
        Some(stage)
    }
}

/// Para consultas sem progresso de download (a busca de formatos): entrega só
/// as mudanças de etapa da extração.
pub(super) fn stage_line_sink(
    on_stage: impl Fn(StageUpdate) + Send + 'static,
) -> impl FnMut(&str) + Send + 'static {
    let mut tracker = StageTracker::default();
    move |line: &str| {
        if let Some(stage) = stage_from_extraction_line(line) {
            if let Some(changed) = tracker.changed(stage) {
                on_stage(changed);
            }
        }
    }
}

const PROGRESS_THROTTLE: Duration = Duration::from_millis(500);

#[derive(Debug, PartialEq)]
pub(super) enum Emission {
    Stage(StageUpdate),
    Progress {
        percent: f64,
        speed: Option<String>,
        eta: Option<String>,
        downloaded_bytes: Option<u64>,
        total_bytes: Option<u64>,
        fragments: Option<(u32, u32)>,
    },
    Item {
        index: u32,
        count: u32,
    },
}

#[derive(Default)]
pub(super) struct ProgressRouter {
    stages: StageTracker,
    last_progress: Option<Instant>,
}

impl ProgressRouter {
    pub(super) fn route(&mut self, line: &str, now: Instant) -> Vec<Emission> {
        let mut emissions = Vec::new();
        match interpret_line(line) {
            Some(LineEvent::Stage(stage)) => {
                emissions.extend(self.stages.changed(stage).map(Emission::Stage));
            }
            Some(LineEvent::Progress(sample)) => {
                emissions.extend(
                    self.stages
                        .changed(StageUpdate::new("downloading", None))
                        .map(Emission::Stage),
                );
                let due = self
                    .last_progress
                    .is_none_or(|last| now.duration_since(last) >= PROGRESS_THROTTLE);
                if let Some(percent) = sample.percent.filter(|_| due || sample.finished) {
                    self.last_progress = Some(now);
                    emissions.push(Emission::Progress {
                        percent,
                        speed: sample.speed_bytes_per_second.map(format_speed),
                        eta: sample.eta_seconds.map(format_eta),
                        downloaded_bytes: sample.downloaded_bytes,
                        total_bytes: sample.total_bytes,
                        fragments: sample.fragments,
                    });
                }
            }
            Some(LineEvent::Item { index, count }) => {
                emissions.push(Emission::Item { index, count });
            }
            None => {}
        }
        emissions
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use regex::Regex;
    use std::sync::{Arc, Mutex};

    fn fill_template(template: &str, values: &[(&str, &str)]) -> String {
        let placeholder = Regex::new(r"%\(progress\.(\w+)\)s").unwrap();
        let body = template.split_once(':').unwrap().1;
        placeholder
            .replace_all(body, |caps: &regex::Captures| {
                values
                    .iter()
                    .find(|(name, _)| *name == &caps[1])
                    .map(|(_, value)| value.to_string())
                    .unwrap_or_else(|| "NA".to_string())
            })
            .to_string()
    }

    fn sample(line: &str) -> DownloadSample {
        match parse_template_line(line) {
            Some(TemplateLine::Download(sample)) => sample,
            other => panic!("esperava amostra de download, veio {other:?}"),
        }
    }

    #[test]
    fn download_template_round_trips_through_parser() {
        let line = fill_template(
            DOWNLOAD_TEMPLATE,
            &[
                ("status", "downloading"),
                ("downloaded_bytes", "1024"),
                ("total_bytes", "223779"),
                ("speed", "995818.988175284"),
                ("eta", "0"),
            ],
        );
        let parsed = sample(&line);
        assert!(!parsed.finished);
        assert!((parsed.percent.unwrap() - 0.4576).abs() < 0.001);
        assert_eq!(parsed.speed_bytes_per_second, Some(995818.988175284));
        assert_eq!(parsed.eta_seconds, Some(0.0));
    }

    #[test]
    fn parses_real_ytdlp_downloading_and_finished_lines() {
        let downloading = sample("EZP|dl|downloading|1024|223779|NA|NA|NA|995818.988175284|0");
        assert!(!downloading.finished);
        let finished = sample("EZP|dl|finished|223779|223779|NA|NA|NA|1181616.720967151|NA");
        assert!(finished.finished);
        assert_eq!(finished.percent, Some(100.0));
        assert_eq!(finished.eta_seconds, None);
    }

    #[test]
    fn percent_falls_back_to_estimate_then_fragments() {
        let estimate = sample("EZP|dl|downloading|500|NA|1000|NA|NA|NA|NA");
        assert_eq!(estimate.percent, Some(50.0));
        let fragments = sample("EZP|dl|downloading|NA|NA|NA|3|10|NA|NA");
        assert_eq!(fragments.percent, Some(30.0));
        let unknown = sample("EZP|dl|downloading|NA|NA|NA|NA|NA|NA|NA");
        assert_eq!(unknown.percent, None);
    }

    #[test]
    fn percent_never_exceeds_one_hundred() {
        let over = sample("EZP|dl|downloading|1500|1000|NA|NA|NA|NA|NA");
        assert_eq!(over.percent, Some(100.0));
    }

    #[test]
    fn parses_postprocessor_lines() {
        assert_eq!(
            parse_template_line("EZP|pp|started|Merger"),
            Some(TemplateLine::PostProcessStarted("Merger".to_string()))
        );
        assert_eq!(
            parse_template_line("EZP|pp|finished|Merger"),
            Some(TemplateLine::PostProcessFinished)
        );
    }

    #[test]
    fn ignores_lines_that_are_not_the_template() {
        assert_eq!(
            parse_template_line("[download] 45.0% of 1.4MiB at 2.1MiB/s ETA 00:02"),
            None
        );
        assert_eq!(parse_template_line("EZP|dl|downloading|1024"), None);
        assert_eq!(parse_template_line("EZP|dl|error|1|2|NA|NA|NA|NA|NA"), None);
        assert_eq!(parse_template_line(""), None);
    }

    #[test]
    fn formats_speed_like_ytdlp() {
        assert_eq!(format_speed(512.0), "512B/s");
        assert_eq!(format_speed(995818.988175284), "972.48KiB/s");
        assert_eq!(format_speed(12.5 * 1024.0 * 1024.0), "12.50MiB/s");
    }

    #[test]
    fn formats_eta_like_ytdlp() {
        assert_eq!(format_eta(0.0), "00:00");
        assert_eq!(format_eta(12.0), "00:12");
        assert_eq!(format_eta(3725.0), "1:02:05");
    }

    fn extraction(line: &str) -> Option<(&'static str, Option<String>)> {
        stage_from_extraction_line(line).map(|stage| (stage.key, stage.detail))
    }

    #[test]
    fn recognizes_real_extraction_lines() {
        let youtube = Some(("extracting", Some("youtube".to_string())));
        assert_eq!(
            extraction("[youtube] jNQXAC9IVRw: Downloading webpage"),
            youtube
        );
        assert_eq!(
            extraction("[youtube] jNQXAC9IVRw: Downloading tv samsung player API JSON"),
            youtube
        );
        assert_eq!(
            extraction("[youtube] jNQXAC9IVRw: Downloading m3u8 information"),
            Some(("reading-formats", None))
        );
        assert_eq!(
            extraction("[youtube:tab] Extracting URL: https://www.youtube.com/playlist?list=PL1"),
            youtube
        );
        assert_eq!(
            extraction("[TikTok] 6718335390845095173: Downloading webpage"),
            Some(("extracting", Some("TikTok".to_string())))
        );
    }

    #[test]
    fn recognizes_the_security_challenge_on_any_site() {
        let challenge = Some(("solving-challenge", None));
        assert_eq!(
            extraction("[youtube] [jsc:quickjs] Solving JS challenges using quickjs"),
            challenge
        );
        assert_eq!(
            extraction("[TikTok] Solving JS challenge using native Python implementation"),
            challenge
        );
    }

    #[test]
    fn ignores_lines_that_are_not_extraction_steps() {
        for line in [
            "[download] Destination: x.mp4",
            "[download] Downloading item 2 of 5",
            "[info] jNQXAC9IVRw: Downloading 1 format(s): 395+251",
            "[debug] Loaded 1747 extractors",
            "[debug] [youtube] [jsc:quickjs] Solving JS challenges using quickjs",
            "[Merger] Merging formats into \"x.mp4\"",
            "texto solto",
            "",
        ] {
            assert_eq!(extraction(line), None, "deveria ignorar {line:?}");
        }
    }

    #[test]
    fn maps_every_observed_postprocessor() {
        for (name, key) in [
            ("Merger", "merging"),
            ("ExtractAudio", "extracting-audio"),
            ("EmbedThumbnail", "embedding-thumbnail"),
            ("Metadata", "writing-metadata"),
            ("EmbedSubtitle", "embedding-subtitles"),
            ("SponsorBlock", "sponsorblock"),
            ("ModifyChapters", "editing-chapters"),
            ("MoveFiles", "moving"),
            ("FixupM3u8", "fixing"),
        ] {
            let stage = stage_for_postprocessor(name);
            assert_eq!(stage.key, key, "{name}");
            assert_eq!(stage.detail, None, "{name}");
        }
    }

    #[test]
    fn unknown_postprocessor_keeps_its_name_as_detail() {
        let stage = stage_for_postprocessor("NovoProcessador");
        assert_eq!(stage.key, "processing");
        assert_eq!(stage.detail.as_deref(), Some("NovoProcessador"));
    }

    #[test]
    fn interprets_progress_stage_and_ignored_lines() {
        assert!(matches!(
            interpret_line("EZP|dl|downloading|1024|223779|NA|NA|NA|995818.9|0"),
            Some(LineEvent::Progress(_))
        ));
        assert!(matches!(
            interpret_line("EZP|pp|started|Merger"),
            Some(LineEvent::Stage(StageUpdate { key: "merging", .. }))
        ));
        assert!(matches!(
            interpret_line("[youtube] abc: Downloading webpage"),
            Some(LineEvent::Stage(StageUpdate {
                key: "extracting",
                ..
            }))
        ));
        assert!(interpret_line("EZP|pp|finished|Merger").is_none());
        assert!(interpret_line("[download] Destination: x.mp4").is_none());
    }

    fn stage_keys(emissions: &[Emission]) -> Vec<&'static str> {
        emissions
            .iter()
            .filter_map(|emission| match emission {
                Emission::Stage(stage) => Some(stage.key),
                Emission::Progress { .. } | Emission::Item { .. } => None,
            })
            .collect()
    }

    fn progress_count(emissions: &[Emission]) -> usize {
        emissions
            .iter()
            .filter(|emission| matches!(emission, Emission::Progress { .. }))
            .count()
    }

    const DOWNLOADING: &str = "EZP|dl|downloading|1000|2000|NA|NA|NA|1048576|3";
    const FINISHED: &str = "EZP|dl|finished|2000|2000|NA|NA|NA|1048576|NA";

    #[test]
    fn router_first_progress_line_announces_downloading_and_progress() {
        let mut router = ProgressRouter::default();
        let emitted = router.route(DOWNLOADING, Instant::now());
        assert_eq!(stage_keys(&emitted), vec!["downloading"]);
        match &emitted[1] {
            Emission::Progress {
                percent,
                speed,
                eta,
                ..
            } => {
                assert_eq!(*percent, 50.0);
                assert_eq!(speed.as_deref(), Some("1.00MiB/s"));
                assert_eq!(eta.as_deref(), Some("00:03"));
            }
            other => panic!("esperava progresso, veio {other:?}"),
        }
    }

    #[test]
    fn router_throttles_progress_but_not_the_finished_sample() {
        let mut router = ProgressRouter::default();
        let start = Instant::now();
        router.route(DOWNLOADING, start);
        let soon = router.route(DOWNLOADING, start + Duration::from_millis(100));
        assert!(soon.is_empty());
        let later = router.route(DOWNLOADING, start + Duration::from_millis(600));
        assert_eq!(progress_count(&later), 1);
        let finished = router.route(FINISHED, start + Duration::from_millis(650));
        assert_eq!(progress_count(&finished), 1);
    }

    #[test]
    fn router_announces_each_stage_once_and_returns_to_downloading() {
        let mut router = ProgressRouter::default();
        let start = Instant::now();
        let extraction = router.route("[youtube] abc: Downloading webpage", start);
        assert_eq!(stage_keys(&extraction), vec!["extracting"]);
        assert!(router
            .route("[youtube] abc: Downloading tv player API JSON", start)
            .is_empty());
        let merging = router.route("EZP|pp|started|Merger", start);
        assert_eq!(stage_keys(&merging), vec!["merging"]);
        assert!(router.route("EZP|pp|started|Merger", start).is_empty());
        let again = router.route(DOWNLOADING, start + Duration::from_secs(1));
        assert_eq!(stage_keys(&again), vec!["downloading"]);
    }

    #[test]
    fn router_skips_progress_without_known_percent() {
        let mut router = ProgressRouter::default();
        let emitted = router.route("EZP|dl|downloading|500|NA|NA|NA|NA|2048|NA", Instant::now());
        assert_eq!(stage_keys(&emitted), vec!["downloading"]);
        assert_eq!(progress_count(&emitted), 0);
    }

    #[test]
    fn router_ignores_unrelated_lines() {
        let mut router = ProgressRouter::default();
        assert!(router
            .route("[download] Destination: x.mp4", Instant::now())
            .is_empty());
    }

    #[test]
    fn recognizes_retry_warnings_on_any_site() {
        let retry = stage_from_extraction_line(
            "WARNING: [youtube] ('Unable to connect to proxy', NewConnectionError('x')). Retrying (2/3)...",
        )
        .unwrap();
        assert_eq!(retry, StageUpdate::new("retrying", Some("2/3".to_string())));
        let download_retry = stage_from_extraction_line(
            "[download] Got error: The read operation timed out. Retrying (1/10)...",
        )
        .unwrap();
        assert_eq!(download_retry.key, "retrying");
        assert_eq!(download_retry.detail.as_deref(), Some("1/10"));
        assert!(stage_from_extraction_line("WARNING: [youtube] algo sem tentativa").is_none());
    }

    #[test]
    fn recognizes_site_imposed_waits() {
        let wait = stage_from_extraction_line("[youtube] Sleeping 1.0 seconds ...").unwrap();
        assert_eq!(wait, StageUpdate::new("waiting", Some("1.0".to_string())));
        let download_wait = stage_from_extraction_line(
            "[download] Sleeping 5.00 seconds as required by the site...",
        )
        .unwrap();
        assert_eq!(download_wait.key, "waiting");
        assert_eq!(download_wait.detail.as_deref(), Some("5.00"));
    }

    #[test]
    fn recognizes_playlist_item_lines() {
        assert_eq!(
            parse_playlist_item("[download] Downloading item 2 of 5"),
            Some((2, 5))
        );
        assert_eq!(
            parse_playlist_item("[download] Downloading item 12 of 120"),
            Some((12, 120))
        );
        assert_eq!(parse_playlist_item("[download] Destination: x.mp4"), None);
        assert_eq!(
            parse_playlist_item("[youtube] abc: Downloading webpage"),
            None
        );
    }

    #[test]
    fn download_sample_carries_size_and_fragment_detail() {
        let parsed = sample("EZP|dl|downloading|1024|223779|NA|3|10|2048|5");
        assert_eq!(parsed.downloaded_bytes, Some(1024));
        assert_eq!(parsed.total_bytes, Some(223779));
        assert_eq!(parsed.fragments, Some((3, 10)));
        let estimated = sample("EZP|dl|downloading|1024|NA|300000.5|NA|NA|2048|5");
        assert_eq!(estimated.total_bytes, Some(300000));
        assert_eq!(estimated.fragments, None);
    }

    #[test]
    fn router_emits_playlist_item_and_detail() {
        let mut router = ProgressRouter::default();
        let now = Instant::now();
        let item = router.route("[download] Downloading item 2 of 5", now);
        assert_eq!(item, vec![Emission::Item { index: 2, count: 5 }]);
        let progress = router.route("EZP|dl|downloading|1000|2000|NA|1|4|1048576|3", now);
        match &progress[1] {
            Emission::Progress {
                downloaded_bytes,
                total_bytes,
                fragments,
                ..
            } => {
                assert_eq!(*downloaded_bytes, Some(1000));
                assert_eq!(*total_bytes, Some(2000));
                assert_eq!(*fragments, Some((1, 4)));
            }
            other => panic!("esperava progresso, veio {other:?}"),
        }
    }

    #[test]
    fn router_announces_retry_and_wait_then_returns_to_downloading() {
        let mut router = ProgressRouter::default();
        let start = Instant::now();
        let retry = router.route("[download] Got error: timed out. Retrying (1/3)...", start);
        assert_eq!(stage_keys(&retry), vec!["retrying"]);
        let wait = router.route("[download] Sleeping 2.00 seconds ...", start);
        assert_eq!(stage_keys(&wait), vec!["waiting"]);
        let again = router.route(DOWNLOADING, start + Duration::from_secs(3));
        assert_eq!(stage_keys(&again), vec!["downloading"]);
    }

    #[test]
    fn stage_sink_forwards_only_stage_changes() {
        let seen = Arc::new(Mutex::new(Vec::new()));
        let collector = Arc::clone(&seen);
        let mut sink = stage_line_sink(move |stage| collector.lock().unwrap().push(stage.key));
        sink("[youtube] a: Downloading webpage");
        sink("[youtube] a: Downloading player API JSON");
        sink("[youtube] [jsc:quickjs] Solving JS challenges using quickjs");
        sink("[debug] ruído");
        sink("[youtube] a: Downloading m3u8 information");
        assert_eq!(
            *seen.lock().unwrap(),
            vec!["extracting", "solving-challenge", "reading-formats"]
        );
    }

    #[test]
    fn tracker_reports_only_changes() {
        let mut tracker = StageTracker::default();
        let merging = || stage_for_postprocessor("Merger");
        assert!(tracker.changed(merging()).is_some());
        assert!(tracker.changed(merging()).is_none());
        assert!(tracker
            .changed(stage_for_postprocessor("MoveFiles"))
            .is_some());
        assert!(tracker.changed(merging()).is_some());
    }
}
