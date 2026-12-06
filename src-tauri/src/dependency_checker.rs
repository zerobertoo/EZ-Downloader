use std::process::Command;

pub struct DependencyStatus {
    pub available: bool,
}

/// O ffmpeg só entende `-version`: com `--version` ele sai com código 8 e o
/// app achava que ele não estava instalado.
fn version_flag(bin: &str) -> &'static str {
    let name = bin.rsplit(['/', '\\']).next().unwrap_or(bin);
    if name.starts_with("ffmpeg") || name.starts_with("ffprobe") {
        "-version"
    } else {
        "--version"
    }
}

fn check_dependency(bin: &str) -> DependencyStatus {
    let mut command = Command::new(bin);
    command.arg(version_flag(bin));
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let available = command
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false);
    DependencyStatus { available }
}

pub struct Dependencies {
    pub ytdlp: DependencyStatus,
    pub ffmpeg: DependencyStatus,
}

pub fn check_dependencies(ytdlp_bin: &str, ffmpeg_bin: &str) -> Dependencies {
    Dependencies {
        ytdlp: check_dependency(ytdlp_bin),
        ffmpeg: check_dependency(ffmpeg_bin),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ffmpeg_uses_the_single_dash_version_flag() {
        assert_eq!(version_flag("ffmpeg"), "-version");
        assert_eq!(version_flag(r"C:\app\bin\win32\ffmpeg.exe"), "-version");
        assert_eq!(version_flag("/opt/app/bin/linux/ffmpeg"), "-version");
    }

    #[test]
    fn ytdlp_uses_the_double_dash_version_flag() {
        assert_eq!(version_flag("yt-dlp"), "--version");
        assert_eq!(version_flag(r"C:\Users\Jose\bin\yt-dlp.exe"), "--version");
    }
}
