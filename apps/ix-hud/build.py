#!/usr/bin/env python3
"""Build an SDK-free MGU Store release artifact using an existing app kit."""
import argparse
import base64
import hashlib
import json
import shutil
import subprocess
import tarfile
import tempfile
import zlib
from pathlib import Path
from urllib.parse import urlsplit

APP = Path(__file__).resolve().parent
SPEC = json.loads((APP / "app.json").read_text(encoding="utf-8"))


def build(kit_checkout, output, image=None, full_image=False, catalog_artifact_url=None):
    if catalog_artifact_url is not None:
        parsed_url = urlsplit(catalog_artifact_url)
        if parsed_url.scheme != "https" or not parsed_url.netloc:
            raise SystemExit("GitHub katalog yayini icin --artifact-url mutlak HTTPS adresi olmalidir")
    kit = kit_checkout.resolve() / "kit"
    if not (kit / "tools" / "build.py").is_file():
        raise SystemExit("App kit bulunamadi: --kit-checkout idrive7-apps kok dizini olmali")
    output.mkdir(parents=True, exist_ok=True)
    artifact = output.resolve() / (SPEC["id"] + "@" + SPEC["version"] + ".tgz")
    with tempfile.TemporaryDirectory(prefix="ix-hud-build-") as directory:
        root = Path(directory)
        shutil.copytree(kit, root / "kit")
        (root / "apps").mkdir()
        shutil.copytree(APP, root / "apps" / SPEC["id"],
                        ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "tests"))
        if image is not None:
            try:
                from PIL import Image, ImageOps
            except ImportError as exc:
                raise SystemExit("--image icin Pillow gereklidir") from exc
            with Image.open(image) as source:
                if full_image:
                    source = ImageOps.fit(source, (800, 260), method=Image.Resampling.LANCZOS)
                else:
                    source.thumbnail((376, 205), Image.Resampling.LANCZOS)
                rgba = source.convert("RGBA")
                flattened = Image.new("RGBA", rgba.size, (11, 17, 28, 255))
                flattened.alpha_composite(rgba)
                if full_image:
                    pixels = flattened.load()
                    for left, right, top, bottom in ((100, 166, 92, 142), (635, 705, 92, 160)):
                        for y in range(top, bottom):
                            before, after = pixels[left - 1, y], pixels[right, y]
                            for x in range(left, right):
                                fraction = (x - left + 1) / (right - left + 1)
                                pixels[x, y] = tuple(round(a + (b - a) * fraction)
                                                     for a, b in zip(before, after))
                data = base64.b64encode(zlib.compress(flattened.tobytes(), 9)).decode("ascii")
                art = {"width": flattened.width, "height": flattened.height, "data": data}
                if full_image:
                    art["layout"] = "full"
                (root / "apps" / SPEC["id"] / "car-art.js").write_text(
                    "'use strict';\nmodule.exports = " + json.dumps(art) + ";\n", encoding="utf-8")
        sdk = root / "oap-sdk"
        sdk.mkdir()
        # The builder only copies these files; the archive below excludes them.
        (sdk / "index.js").write_text("throw new Error('SDK placeholder');\n", encoding="utf-8")
        (sdk / "package.json").write_text('{"name":"oap-sdk","version":"0.0.0"}\n', encoding="utf-8")
        subprocess.run(["python3", str(root / "kit" / "tools" / "build.py"), SPEC["id"]],
                       cwd=str(root), check=True)
        source = root / "dist" / SPEC["id"] / "source"
        package_file = source / "package.json"
        package = json.loads(package_file.read_text(encoding="utf-8"))
        package["mguHmi"] = ["ID8"]
        package_file.write_text(json.dumps(package, indent=2) + "\n", encoding="utf-8")

        def exclude_sdk(info):
            name = info.name.rstrip("/")
            if name == "package/node_modules/oap-sdk" or name.startswith("package/node_modules/oap-sdk/"):
                return None
            return info

        with tarfile.open(artifact, "w:gz") as archive:
            archive.add(source, arcname="package", filter=exclude_sdk)
    with tarfile.open(artifact, "r:gz") as archive:
        names = archive.getnames()
        if any(name == "package/node_modules/oap-sdk" or name.startswith("package/node_modules/oap-sdk/")
               for name in names):
            artifact.unlink()
            raise SystemExit("SDK pakette bulundu; paket silindi")
        package = json.load(archive.extractfile("package/package.json"))
        if package["name"] != SPEC["id"] or package["version"] != SPEC["version"] or package["mguHmi"] != ["ID8"]:
            artifact.unlink()
            raise SystemExit("Paket kimligi veya hedefi uyusmuyor")
        application = json.load(archive.extractfile("package/rhmiData/application.json"))["application"]
        id8 = [ui for ui in application.get("uiDescriptions", []) if "ID8" in ui.get("hmi", [])]
        if not any(ui.get("applicationFilePath") == "./uiDescriptions/ID8/application.xml" and
                   ui.get("uiDescriptionFilePath") == "./uiDescriptions/ID8/uiDescription.json"
                   for ui in id8) or not all("package/rhmiData/uiDescriptions/ID8/" + name in names
                                             for name in ("application.xml", "uiDescription.json")):
            artifact.unlink()
            raise SystemExit("Paketin ID8 arayuz tanimi eksik")
    digest = hashlib.sha256()
    with artifact.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    catalog = {
        "schema": 2,
        "components": [{
            "id": SPEC["id"],
            "kind": "app",
            "title": SPEC["title"],
            "description": SPEC["description"],
            "version": SPEC["version"],
            "mguHmi": ["ID8"],
            "requires": SPEC["requires"],
            "artifact": {
                "name": artifact.name,
                "size": artifact.stat().st_size,
                "sha256": digest.hexdigest(),
                "url": catalog_artifact_url or artifact.name
            }
        }]
    }
    (output.resolve() / "catalog.json").write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")
    print("SDK icermeyen paket:", artifact)
    return artifact


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kit-checkout", type=Path, required=True, help="Local idrive7-apps checkout root")
    parser.add_argument("--output", type=Path, default=APP.parent.parent / ".local" / "ix-hud")
    parser.add_argument("--image", type=Path, help="Local personal-use image to include in this build (requires Pillow)")
    parser.add_argument("--full-image", action="store_true", help="Use the local image as a full-screen application background")
    parser.add_argument("--artifact-url", help="Absolute HTTPS asset URL for a GitHub catalog release; omit for USB catalogs")
    args = parser.parse_args()
    if args.full_image and args.image is None:
        parser.error("--full-image requires --image")
    build(args.kit_checkout, args.output, args.image, args.full_image, args.artifact_url)
