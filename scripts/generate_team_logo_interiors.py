"""Build local NCAA team logos with white interiors. Requires Pillow and PyMuPDF."""

import csv
import re
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

import pymupdf
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "public/logos/ncaa_team_logos.csv"
OUTPUT = ROOT / "src/assets/team-logo-interiors"
SOURCE = re.compile(
    r"https://www\.ncaa\.com/sites/default/files/images/logos/schools/bgl/([a-z0-9-]+)\.svg"
)
MAX_SIDE = 360


def download_svg(url):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(request, timeout=25) as response:
        return response.read()


def render_with_white_interior(svg):
    with pymupdf.open(stream=svg, filetype="svg") as document:
        page = document[0]
        scale = MAX_SIDE / max(page.rect.width, page.rect.height)
        pixels = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=True)
        logo = Image.frombytes("RGBa", (pixels.width, pixels.height), pixels.samples).convert("RGBA")

    # The pad connects the exterior even when the artwork touches a canvas edge.
    transparent = logo.getchannel("A").point(lambda a: 255 if a <= 127 else 0)
    regions = ImageOps.expand(transparent, border=1, fill=255)
    ImageDraw.floodfill(regions, (0, 0), 128)
    regions = regions.crop((1, 1, regions.width - 1, regions.height - 1))
    interior = regions.point(lambda value: 255 if value == 255 else 0)
    if interior.getbbox() is None:
        return None

    # Extend the white under the antialiased inner edge and exclude exterior pixels.
    non_exterior = regions.point(lambda value: 0 if value == 128 else 255)
    matte = ImageChops.multiply(interior.filter(ImageFilter.MaxFilter(3)), non_exterior)
    white = Image.new("RGBA", logo.size, "white")
    white.putalpha(matte)

    result = BytesIO()
    Image.alpha_composite(white, logo).save(result, format="PNG", optimize=True)
    return result.getvalue()


def main():
    sources = {}
    with CATALOG.open(encoding="utf-8-sig", newline="") as catalog:
        for row in csv.DictReader(catalog):
            url = row["url"].strip()
            match = SOURCE.fullmatch(url)
            if match:
                sources[match[1]] = url

    images = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        for slug, svg in zip(sources, pool.map(download_svg, sources.values())):
            image = render_with_white_interior(svg)
            if image is not None:
                images[slug] = image

    OUTPUT.mkdir(parents=True, exist_ok=True)
    for slug, image in images.items():
        (OUTPUT / f"{slug}.png").write_bytes(image)
    # Retire generated variants if an upstream logo no longer needs the fill.
    for slug in sources.keys() - images.keys():
        (OUTPUT / f"{slug}.png").unlink(missing_ok=True)
    print(f"Generated {len(images)} white-interior variants from {len(sources)} NCAA logos.")


if __name__ == "__main__":
    main()
