"""Monta o icon.ico: versão simplificada em 16/24/32 px e a completa de 48 px para cima.

O `tauri icon` gera o .ico a partir de uma única imagem, então a versão
simplificada (src-tauri/icons/source/icon-small.svg) não chegaria à barra de tarefas.
O contêiner ICO é escrito à mão porque o Pillow só grava quadros derivados de uma imagem.

Uso:
    npx tauri icon src-tauri/icons/source/icon.svg -o <pasta-grande>
    npx tauri icon src-tauri/icons/source/icon-small.svg -o <pasta-pequena>
    python -I -X utf8 scripts/build-icon-ico.py <pasta-grande> <pasta-pequena> src-tauri/icons/icon.ico
"""

import io
import struct
import sys
from pathlib import Path

from PIL import Image

SMALL_SIZES = [16, 24, 32]
BIG_SIZES = [48, 64, 128, 256]


def png_bytes(source: Image.Image, size: int) -> bytes:
    buffer = io.BytesIO()
    source.resize((size, size), Image.LANCZOS).save(buffer, format="PNG")
    return buffer.getvalue()


def build_ico(frames: list[tuple[int, bytes]]) -> bytes:
    header = struct.pack("<HHH", 0, 1, len(frames))
    offset = len(header) + 16 * len(frames)
    entries = b""
    for size, data in frames:
        # largura/altura 0 significa 256 no formato ICO
        dimension = 0 if size >= 256 else size
        entries += struct.pack("<BBBBHHII", dimension, dimension, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
    return header + entries + b"".join(data for _, data in frames)


def main(big_dir: Path, small_dir: Path, output: Path) -> None:
    big = Image.open(big_dir / "icon.png").convert("RGBA")
    small = Image.open(small_dir / "icon.png").convert("RGBA")

    frames = [(size, png_bytes(small, size)) for size in SMALL_SIZES]
    frames += [(size, png_bytes(big, size)) for size in BIG_SIZES]
    output.write_bytes(build_ico(frames))


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]))
