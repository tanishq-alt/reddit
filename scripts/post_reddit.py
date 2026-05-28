#!/usr/bin/env python3
"""
Reddit posting agent — triggered by GitHub Actions.
Reads DUE_POSTS_JSON from env, posts each to Reddit via PRAW,
then reports results back to the Next.js API.
"""

import os
import sys
import json
import time
import random
import logging
import requests
import praw

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)

# ── Config ────────────────────────────────────────────────────────────────────

REDDIT_CLIENT_ID     = os.environ["REDDIT_CLIENT_ID"]
REDDIT_CLIENT_SECRET = os.environ["REDDIT_CLIENT_SECRET"]
REDDIT_USERNAME      = os.environ["REDDIT_USERNAME"]
REDDIT_PASSWORD      = os.environ["REDDIT_PASSWORD"]
REDDIT_USER_AGENT    = os.environ["REDDIT_USER_AGENT"]
APP_URL              = os.environ["APP_URL"].rstrip("/")
CRON_SECRET          = os.environ["CRON_SECRET"]

# Vary the user-agent string to reduce pattern-matching rate limits.
# Each still satisfies Reddit's format: platform:app_id:version (by /u/user)
UA_VARIANTS = [
    f"script:reddit-poster:v1.0-a (by /u/{REDDIT_USERNAME})",
    f"script:reddit-poster:v1.0-b (by /u/{REDDIT_USERNAME})",
    f"script:reddit-poster:v1.0-c (by /u/{REDDIT_USERNAME})",
    f"script:reddit-poster:v1.0-d (by /u/{REDDIT_USERNAME})",
]

# ── Reddit client pool ────────────────────────────────────────────────────────

def build_clients() -> list[praw.Reddit]:
    clients = []
    for ua in UA_VARIANTS:
        clients.append(praw.Reddit(
            client_id=REDDIT_CLIENT_ID,
            client_secret=REDDIT_CLIENT_SECRET,
            username=REDDIT_USERNAME,
            password=REDDIT_PASSWORD,
            user_agent=ua,
        ))
    return clients

# ── Helpers ───────────────────────────────────────────────────────────────────

def compute_delay(latest_time_str: str) -> float:
    """Seconds to sleep before posting — random within remaining window."""
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    h, m = map(int, latest_time_str.split(":"))
    window_end = now.replace(hour=h, minute=m, second=0, microsecond=0)
    remaining = (window_end - now).total_seconds()
    if remaining <= 60:
        return random.uniform(2, 10)
    return random.uniform(30, min(remaining * 0.7, 600))


def report(post_id: str, success: bool, post_url: str | None,
           reddit_id: str | None, error: str | None) -> None:
    """Call /api/posts/complete to mark the result."""
    payload = {
        "id": post_id,
        "success": success,
        "post_url": post_url,
        "reddit_id": reddit_id,
        "error": error,
    }
    try:
        res = requests.post(
            f"{APP_URL}/api/posts/complete",
            json=payload,
            headers={"Authorization": f"Bearer {CRON_SECRET}"},
            timeout=15,
        )
        res.raise_for_status()
        log.info("Reported result for %s: success=%s", post_id, success)
    except Exception as exc:
        log.error("Failed to report result for %s: %s", post_id, exc)


# ── Main ──────────────────────────────────────────────────────────────────────

def main() -> None:
    due_json = os.environ.get("DUE_POSTS_JSON", "")
    if not due_json:
        log.info("DUE_POSTS_JSON is empty — nothing to post.")
        return

    try:
        data = json.loads(due_json)
    except json.JSONDecodeError as exc:
        log.error("Failed to parse DUE_POSTS_JSON: %s", exc)
        sys.exit(1)

    if data.get("paused"):
        log.info("Agent is paused. Exiting.")
        return

    posts = data.get("posts", [])
    if not posts:
        log.info("No posts due. Exiting.")
        return

    log.info("Posts due this run: %d", len(posts))

    reddit_pool = build_clients()
    stats = {"attempted": 0, "succeeded": 0, "failed": 0}

    for post in posts:
        post_id   = post["id"]
        subreddit = post["subreddit"]
        title     = post["title"]
        body      = post["body"]
        latest    = post["latest_time"]

        delay = compute_delay(latest)
        log.info("Sleeping %.1fs before posting to r/%s", delay, subreddit)
        time.sleep(delay)

        reddit = random.choice(reddit_pool)
        stats["attempted"] += 1

        try:
            sub = reddit.subreddit(subreddit)
            submission = sub.submit(
                title=title,
                selftext=body,
                resubmit=True,
                send_replies=False,
            )
            post_url  = f"https://redd.it/{submission.id}"
            reddit_id = submission.fullname
            log.info("Posted to r/%s — %s", subreddit, post_url)
            report(post_id, True, post_url, reddit_id, None)
            stats["succeeded"] += 1

        except praw.exceptions.RedditAPIException as exc:
            err_str = str(exc)
            log.error("RedditAPIException for %s: %s", post_id, err_str)
            report(post_id, False, None, None, err_str)
            stats["failed"] += 1
            if "RATELIMIT" in err_str.upper():
                log.warning("Rate limit hit — sleeping 65s")
                time.sleep(65)

        except Exception as exc:
            err_str = str(exc)
            log.error("Unexpected error for %s: %s", post_id, err_str)
            report(post_id, False, None, None, err_str)
            stats["failed"] += 1

    log.info(
        "Run complete — attempted: %d, succeeded: %d, failed: %d",
        stats["attempted"], stats["succeeded"], stats["failed"]
    )


if __name__ == "__main__":
    main()
