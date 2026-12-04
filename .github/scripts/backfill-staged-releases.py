"""Recover npm publication metadata for drafts with verifiable archives."""

import argparse
import base64
import hashlib
import io
import json
import os
import re
import subprocess
import tarfile
import urllib.error
import urllib.parse
import urllib.request
import zipfile


MARKER = re.compile(r"<!-- release-publication:v1 ([A-Za-z0-9+/=]+) -->")
TAG = re.compile(
    r"(@moyarich/moyaforge(?:-[a-z0-9-]+)?)@"
    r"(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?)"
)
NPM_TARGET = {
    "alias": "npm",
    "registry": "npm",
    "url": "https://registry.npmjs.org",
    "query": {"type": "npm"},
    "tokenSource": "npm-token",
}


class Blocked(Exception):
    pass


def github(repo, path, *args, payload=None):
    command = ["gh", "api", f"repos/{repo}/{path}", *args]
    data = json.dumps(payload).encode() if payload is not None else None
    return subprocess.run(command, input=data, stdout=subprocess.PIPE, check=True).stdout


def releases_for(repo):
    pages = json.loads(github(repo, "releases?per_page=100", "--paginate", "--slurp"))
    return [release for page in pages for release in page]


def npm_version(package, version):
    url = f"{NPM_TARGET['url']}/{urllib.parse.quote(package, safe='')}/{version}"
    try:
        with urllib.request.urlopen(url, timeout=30) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return None
        raise


def read_asset(repo, asset):
    data = github(repo, f"releases/assets/{asset['id']}", "-H", "Accept: application/octet-stream")
    digest = "sha256:" + hashlib.sha256(data).hexdigest()
    if asset.get("state") != "uploaded" or len(data) != asset["size"] or digest != asset.get("digest"):
        raise Blocked(f"GitHub digest or size could not be verified for {asset['name']}")
    return data


def archive_files(members, name, read):
    files = {}
    for member in members:
        path = name(member)
        if path in files:
            raise Blocked(f"Duplicate archive entry {path}")
        files[path] = read(member)
    return files


def verify_archives(repo, release, package, version, dist):
    stem = f"{package[1:].replace('/', '-')}-{version}"
    assets = release["assets"]
    tarballs = [asset for asset in assets if asset["name"] == f"{stem}.tgz"]
    if len(tarballs) != 1:
        raise Blocked("Missing or ambiguous canonical npm tarball")
    data = read_asset(repo, tarballs[0])
    integrity = "sha512-" + base64.b64encode(hashlib.sha512(data).digest()).decode()
    if not dist.get("integrity") and not dist.get("shasum"):
        raise Blocked("npm provides no archive checksum")
    if dist.get("integrity") and dist["integrity"] != integrity:
        raise Blocked("Tarball SHA-512 differs from npm")
    if dist.get("shasum") and dist["shasum"] != hashlib.sha1(data).hexdigest():
        raise Blocked("Tarball SHA-1 differs from npm")
    with tarfile.open(fileobj=io.BytesIO(data)) as archive:
        members = archive.getmembers()
        if any(not m.name.startswith("package/") or not (m.isfile() or m.isdir()) for m in members):
            raise Blocked("Unexpected npm tarball layout")
        files = archive_files(
            (m for m in members if m.isfile()),
            lambda m: m.name.removeprefix("package/"), lambda m: archive.extractfile(m).read(),
        )
    manifest = json.loads(files["package.json"])
    if (manifest.get("name"), manifest.get("version")) != (package, version):
        raise Blocked("Tarball package identity differs from the tag")
    for asset in assets:
        if asset["id"] == tarballs[0]["id"]:
            continue
        if asset["name"] != f"{stem}.zip":
            raise Blocked(f"Cannot verify additional asset {asset['name']} against npm")
        with zipfile.ZipFile(io.BytesIO(read_asset(repo, asset))) as archive:
            zip_files = archive_files(
                (m for m in archive.infolist() if not m.is_dir()),
                lambda m: m.filename, archive.read,
            )
        if zip_files != files:
            raise Blocked("ZIP contents differ from the verified npm tarball")


def canonical_commit(repo, tag):
    ref = urllib.parse.quote(f"refs/tags/{tag}", safe="")
    return json.loads(github(repo, f"commits/{ref}"))["sha"]


def check_ownership(release, releases):
    matches = [r for r in releases if r["tag_name"] == release["tag_name"] and r["id"] != release["id"]]
    if any(not r["draft"] for r in matches):
        reason = "Canonical tag already has a published GitHub release"
        if not release["assets"]:
            reason += " and the draft has no attached archives"
        raise Blocked(reason)
    if matches:
        raise Blocked("Multiple drafts claim the canonical tag")


def recover(repo, release, releases, *, dry_run):
    tag = release["tag_name"]
    body = release["body"] or ""
    match = TAG.fullmatch(tag)
    if not match:
        return "Skipped — no canonical MoyaForge npm tag on draft"
    package, version = match.groups()
    if "release-publication:v1" in body:
        markers = MARKER.findall(body)
        if len(markers) != 1:
            raise Blocked("Malformed or duplicate publication metadata")
        info = json.loads(base64.b64decode(markers[0], validate=True))
        if (info.get("schemaVersion"), info.get("tag"), info.get("package"), info.get("version")) != (
            1, tag, package, version
        ) or not re.fullmatch(r"[a-f0-9]{40}", info.get("commit", "")) or not info.get("targets"):
            raise Blocked("Existing publication metadata has an invalid identity")
        return "Skipped — publication metadata already present"

    published = npm_version(package, version)
    if published is None:
        return "Skipped — version absent from npm"
    check_ownership(release, releases)
    if not release["assets"]:
        raise Blocked("Draft has no attached archives to verify")
    if release.get("immutable"):
        raise Blocked("Draft is immutable")
    commit = canonical_commit(repo, tag)
    if (published.get("name"), published.get("version")) != (package, version):
        raise Blocked("Registry package identity differs from the tag")
    if published.get("gitHead") and published["gitHead"] != commit:
        raise Blocked("npm gitHead differs from the canonical tag commit")

    package_dir = package.split("/")[1]
    manifest_path = f"contents/packages/{package_dir}/package.json?ref={commit}"
    manifest = json.loads(base64.b64decode(json.loads(github(repo, manifest_path))["content"]))
    if (manifest.get("name"), manifest.get("version")) != (package, version):
        raise Blocked("Package manifest at the tagged commit differs from npm")
    verify_archives(repo, release, package, version, published["dist"])

    info = {
        "schemaVersion": 1, "tag": tag, "commit": commit,
        "package": package, "version": version, "targets": [NPM_TARGET],
    }
    if dry_run:
        return f"Verified — would append npm metadata for commit `{commit}`"

    latest = releases_for(repo)
    current = next((r for r in latest if r["id"] == release["id"]), None)
    fields = ("body", "draft", "tag_name", "target_commitish", "assets", "immutable")
    if current is None or any(current.get(key) != release.get(key) for key in fields):
        raise Blocked("Release changed during verification")
    check_ownership(current, latest)
    if canonical_commit(repo, tag) != commit:
        raise Blocked("Tag changed during verification")
    encoded = base64.b64encode(json.dumps(info, separators=(",", ":")).encode()).decode()
    updated_body = f"{body}\n\n<!-- release-publication:v1 {encoded} -->\n"
    updated = json.loads(github(
        repo, f"releases/{release['id']}", "--method", "PATCH", "--input", "-",
        payload={"body": updated_body},
    ))
    if updated["body"] != updated_body or any(updated.get(key) != release.get(key) for key in fields[1:]):
        raise RuntimeError("Unexpected GitHub response after updating the release body")
    return f"Updated — appended npm metadata for commit `{commit}`"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Append metadata to verified drafts")
    args = parser.parse_args()
    repo = os.environ["GITHUB_REPOSITORY"]
    releases = releases_for(repo)
    lines = ["## Staged npm metadata recovery", "", "| Draft | Result |", "| --- | --- |"]
    for release in releases:
        if not release["draft"]:
            continue
        try:
            result = recover(repo, release, releases, dry_run=not args.apply)
        except (Blocked, OSError, subprocess.CalledProcessError, ValueError, KeyError, RuntimeError,
                tarfile.TarError, zipfile.BadZipFile) as error:
            result = f"Blocked — {error}"
        tag = release["tag_name"].replace("|", "\\|")
        result = " ".join(result.splitlines()).replace("|", "\\|")
        lines.append(f"| [{tag}]({release['html_url']}) | {result} |")
    summary = "\n".join(lines) + "\n"
    print(summary, end="")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as output:
            output.write(summary)


if __name__ == "__main__":
    main()
