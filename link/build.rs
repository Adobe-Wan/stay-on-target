// What Windows knows about the app: its icon, its name and version (Properties, Task Manager, the "unknown publisher"
// screen's file details), and a manifest. Without the manifest its messages have Windows 95 buttons and are blurred on a
// scaled screen. Only on Windows builds.
use std::{env, fs, path::PathBuf};

fn main() {
    for f in ["build.rs", "assets/link.ico", "assets/link.manifest"] {
        println!("cargo:rerun-if-changed={f}");
    }
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    let part = |k: &str| env::var(format!("CARGO_PKG_VERSION_{k}")).unwrap();
    let numbers = format!("{},{},{},0", part("MAJOR"), part("MINOR"), part("PATCH"));
    let version = env::var("CARGO_PKG_VERSION").unwrap();
    let assets = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap()).join("assets").display().to_string().replace('\\', "/");
    let rc = format!(
        r#"1 ICON "{assets}/link.ico"
1 24 "{assets}/link.manifest"
1 VERSIONINFO
FILEVERSION {numbers}
PRODUCTVERSION {numbers}
FILEOS 0x40004
FILETYPE 1
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "040904B0"
    BEGIN
      VALUE "CompanyName", "AdobeWan"
      VALUE "FileDescription", "Stay On Target Link"
      VALUE "FileVersion", "{version}"
      VALUE "OriginalFilename", "StayOnTarget-Link.exe"
      VALUE "ProductName", "Stay On Target"
      VALUE "ProductVersion", "{version}"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x409, 1200
  END
END
"#
    );
    let out = PathBuf::from(env::var("OUT_DIR").unwrap()).join("link.rc");
    fs::write(&out, rc).unwrap();
    embed_resource::compile(&out, embed_resource::NONE).manifest_required().unwrap();
}
