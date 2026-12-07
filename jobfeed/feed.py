
"""Tiny job feed for freshers. Read data/jobs.json, clean it, and filter it."""

import json
import re
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode


CITY_ALIASES = {
    "bangalore": "Bengaluru",
    "gurgaon": "Gurugram",
    "delhi": "New Delhi",
    "navi mumbai": "Mumbai",
}


def load(path="data/jobs.json"):
    """Load job listings from a JSON file."""
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def normalize_city(city):
    """Normalize city names and aliases without depending on casing."""
    if not isinstance(city, str):
        return city

    cleaned = " ".join(city.strip().split())

    if not cleaned:
        return cleaned

    return CITY_ALIASES.get(cleaned.casefold(), cleaned.title())


def min_years(experience):
    """Return the minimum experience required by a job."""
    e = str(experience or "").lower()

    if "fresher" in e or "intern" in e:
        return 0

    nums = re.findall(r"\d+", e)

    return min(map(int, nums)) if nums else None


def is_fresher(job):
    """A post is for freshers if it accepts 0 or 1 years."""
    y = min_years(job.get("experience", ""))
    return y is not None and y <= 1

def _normalized_url(url):
    if not url:
        return ""

    parts = urlsplit(url.strip())

    query = [
        (key, value)
        for key, value in parse_qsl(parts.query, keep_blank_values=True)
        if not key.lower().startswith("utm_")
        and key.lower() not in {"fbclid", "gclid"}
    ]

    return urlunsplit((
        parts.scheme.lower(),
        parts.netloc.lower(),
        parts.path.rstrip("/"),
        urlencode(query),
        ""
    ))

def dedupe(jobs):
    """Remove duplicate posts using case-insensitive company, title and city."""
    seen = set()
    out = []

    for job in jobs:
        key = (
            str(job.get("company", "")).strip().casefold(),
            str(job.get("title", "")).strip().casefold(),
            str(normalize_city(job.get("city", ""))).strip().casefold(),
            _normalized_url(job.get("url", "")),
        )

        if key not in seen:
            seen.add(key)
            out.append(job)

    return out


def fresher_feed(jobs):
    """Return deduplicated fresher posts with normalized city labels."""
    return [
        dict(job, city=normalize_city(job.get("city", "")))
        for job in dedupe(jobs)
        if is_fresher(job)
    ]
