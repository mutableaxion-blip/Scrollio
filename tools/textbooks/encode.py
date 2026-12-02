#!/usr/bin/env python3
"""The pictures of each OpenStax textbook, encoded small for the app (round 215, Readfeed 185).

  encode.py <figs json dir> <assets figs dir> [key ...]

Reads each book's <key>.figures.json (from figures.py) and writes every image it names as a webp into
<assets figs dir>/<key>/<basename>.webp: the longest side capped at 800 px (the phone's screen), quality 60,
the slow encoder (method 5) for the smallest files. Six gigabytes of OpenStax jpg and png come down to about a
gigabyte. A picture already encoded is left alone, so the run can be stopped and started again. The four
processors share the work.
"""
import glob
import json
import multiprocessing
import os
import sys
import time

MAX_SIDE = 800
QUALITY = 60
METHOD = 5


def targets(figs_dir, out_dir, keys):
    """Every (source, destination) pair, one webp name per source file within a book."""
    jobs = []
    for f in sorted(glob.glob(os.path.join(figs_dir, "*.figures.json"))):
        key = os.path.basename(f)[: -len(".figures.json")]
        if keys and key not in keys:
            continue
        r = json.load(open(f, encoding="utf-8"))
        used = {}
        for fg in r["figures"]:
            for src, _alt in fg["media"]:
                if src in used:
                    continue
                stem, ext = os.path.splitext(os.path.basename(src))
                name = stem
                if name in used.values():          # x.jpg beside x.png: the second keeps its kind in its name
                    name = stem + "-" + ext.lstrip(".").lower()
                used[src] = name
                jobs.append((src, os.path.join(out_dir, key, name + ".webp")))
    return jobs


def encode(job):
    src, dst = job
    if os.path.exists(dst) and os.path.getsize(dst) > 0:
        return (dst, "kept", 0)
    try:
        from PIL import Image, ImageOps
        Image.MAX_IMAGE_PIXELS = 400_000_000
        with Image.open(src) as im:
            im = ImageOps.exif_transpose(im)
            if im.mode in ("P", "LA", "PA") or (im.mode == "RGBA" and im.getextrema()[3][0] < 255):
                im = im.convert("RGBA")
            elif im.mode != "RGB":
                im = im.convert("RGB")
            if max(im.size) > MAX_SIDE:
                im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            tmp = dst + ".part"
            im.save(tmp, "WEBP", quality=QUALITY, method=METHOD)
            os.replace(tmp, dst)
        return (dst, "made", os.path.getsize(dst))
    except Exception as e:                           # a broken source: named, not fatal
        return (dst, "failed: " + str(e)[:120], 0)


def main():
    figs_dir, out_dir = sys.argv[1], sys.argv[2]
    keys = set(sys.argv[3:])
    jobs = targets(figs_dir, out_dir, keys)
    print("images:", len(jobs), flush=True)
    t0 = time.time()
    made = kept = failed = 0
    size = 0
    with multiprocessing.Pool(max(1, os.cpu_count() or 1)) as pool:
        for k, (dst, how, n) in enumerate(pool.imap_unordered(encode, jobs, chunksize=8)):
            if how == "made":
                made += 1
                size += n
            elif how == "kept":
                kept += 1
            else:
                failed += 1
                print("FAILED", dst, how, flush=True)
            if (k + 1) % 500 == 0:
                print(k + 1, "of", len(jobs), "·", round(time.time() - t0), "s · made", made, "kept", kept, "failed", failed, flush=True)
    total = 0
    for f in glob.glob(os.path.join(out_dir, "*", "*.webp")):
        total += os.path.getsize(f)
    print("done: made", made, "kept", kept, "failed", failed, "·", round(time.time() - t0), "s · new bytes", size, "· all webp bytes", total, flush=True)


if __name__ == "__main__":
    main()
