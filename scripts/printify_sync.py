#!/usr/bin/env python3
"""Create or update a Blappos magnet from the approved Printify master product."""

import argparse
# Daily publishing checkpoint: November 22 retrigger after exact November 21 asset restoration.
import base64
import copy
import io
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

API = "https://api.printify.com/v1"


def request(method, path, token, payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    req = urllib.request.Request(
        f"{API}{path}", data=data, method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": "Blappos-Magnet-Automation/1.0",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as response:
            body = response.read()
            return json.loads(body) if body else {}
    except urllib.error.HTTPError as error:
        detail = error.read().decode(errors="replace")
        raise RuntimeError(f"Printify {method} {path} failed ({error.code}): {detail}") from error


def upload_image(token, payload, attempts=3):
    """Retry Printify's transient image-processing failure without retrying other API errors."""
    for attempt in range(attempts):
        try:
            return request("POST", "/uploads/images.json", token, payload)
        except RuntimeError as error:
            is_transient = '"code":10300' in str(error) or '"code": 10300' in str(error)
            if not is_transient or attempt == attempts - 1:
                raise
            delay = 15 * (attempt + 1)
            print(f"Printify image upload returned 10300; retrying in {delay}s ({attempt + 2}/5)", flush=True)
            time.sleep(delay)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--shop-id", required=True)
    parser.add_argument("--template-id", required=True)
    parser.add_argument("--story-id", required=True)
    parser.add_argument("--title", required=True)
    parser.add_argument("--place", required=True)
    parser.add_argument("--image", required=True)
    parser.add_argument("--result", default="printify-test-result.json")
    parser.add_argument("--update-id")
    args = parser.parse_args()

    token = os.environ["PRINTIFY_API_TOKEN"]
    shop_id = args.shop_id
    template = request("GET", f"/shops/{shop_id}/products/{args.template_id}.json", token)

    image_path = Path(args.image)
    image_bytes = image_path.read_bytes()
    upload_suffix = image_path.suffix.lower()
    if upload_suffix not in {".png", ".jpg", ".jpeg"}:
        converted = io.BytesIO()
        Image.open(io.BytesIO(image_bytes)).convert("RGB").save(converted, "PNG")
        image_bytes = converted.getvalue()
        upload_suffix = ".png"

    if image_path.suffix.lower() in {".png", ".jpg", ".jpeg"}:
        # Printify documents URL ingestion as its future-proof upload path. Pin
        # the public asset to this workflow's commit so the product receives the
        # exact reviewed artwork even if main moves during product rendering.
        commit_sha = os.environ.get("GITHUB_SHA", "main")
        raw_path = urllib.parse.quote(image_path.as_posix(), safe="/")
        artwork_url = f"https://raw.githubusercontent.com/LOKWOD/Blappos.com/{commit_sha}/{raw_path}"
        upload_payload = {"file_name": f"{args.story_id}{upload_suffix}", "url": artwork_url}
    else:
        upload_payload = {
            "file_name": f"{args.story_id}{upload_suffix}",
            "contents": base64.b64encode(image_bytes).decode(),
        }
    try:
        upload = upload_image(token, upload_payload)
    except RuntimeError as error:
        if '"code":10300' not in str(error) and '"code": 10300' not in str(error):
            raise
        print("Printify URL ingestion failed; retrying the same reviewed artwork as base64 contents.", flush=True)
        upload = upload_image(token, {
            "file_name": f"{args.story_id}{upload_suffix}",
            "contents": base64.b64encode(image_bytes).decode(),
        })

    print_areas = copy.deepcopy(template["print_areas"])
    for area in print_areas:
        for placeholder in area.get("placeholders", []):
            for image in placeholder.get("images", []):
                image["id"] = upload["id"]

    variants = [{
        "id": variant["id"],
        "price": 999,
        "is_enabled": bool(variant.get("is_enabled")),
    } for variant in template["variants"]]

    payload = {
        "title": f"{args.place} Magnet — {args.title}",
        "description": (
            f"A 3-inch square Blappos magnet inspired by the illustrated satire card "
            f"for {args.place}. Rigid, scratch-resistant and printed to order. "
            "Artwork is satirical commentary, not documentary photography."
        ),
        "blueprint_id": template["blueprint_id"],
        "print_provider_id": template["print_provider_id"],
        "variants": variants,
        "print_areas": print_areas,
    }

    if args.update_id:
        product = request("PUT", f"/shops/{shop_id}/products/{args.update_id}.json", token, payload)
    else:
        product = request("POST", f"/shops/{shop_id}/products.json", token, payload)
    product_id = product["id"]

    request("POST", f"/shops/{shop_id}/products/{product_id}/publish.json", token, {
        "title": True, "description": True, "images": True, "variants": True,
        "tags": True, "keyFeatures": True, "shipping_template": True,
    })

    external_id = None
    for _ in range(8):
        time.sleep(5)
        current = request("GET", f"/shops/{shop_id}/products/{product_id}.json", token)
        external_id = (current.get("external") or {}).get("id")
        if external_id:
            break

    result = {
        "story_id": args.story_id,
        "printify_product_id": product_id,
        "external_id": external_id,
        "product_url": f"https://blappos.printify.me/product/{external_id}" if external_id else None,
    }
    Path(args.result).write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result))


if __name__ == "__main__":
    main()
