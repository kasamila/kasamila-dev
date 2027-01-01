"""Bundle two small shared sources so each distribution installs independently."""

import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COPIES = {
    "runtime.py": (
        "livekit/packages/livekit-plugins-kasamila/livekit/plugins/kasamila/api.py",
        "pipecat/packages/pipecat-kasamila/pipecat_kasamila/api.py",
    ),
    "runtime.js": (
        "livekit/packages/kasamila-livekit/src/runtime.js",
        "pipecat/packages/kasamila-pipecat/src/runtime.js",
    ),
}

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    check = parser.parse_args().check
    for name, paths in COPIES.items():
        expected = (ROOT / "voice-avatar" / name).read_text("utf-8")
        for path in paths:
            target = ROOT / path
            if check:
                if target.read_text("utf-8") != expected:
                    raise SystemExit(
                        f"Run python voice-avatar/sync.py to refresh {path}"
                    )
            else:
                target.write_text(expected, encoding="utf-8", newline="\n")
