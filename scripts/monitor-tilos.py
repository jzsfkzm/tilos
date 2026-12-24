#!/usr/bin/env python3
"""Record Tilos service availability for the app's status graphs."""
import json
import os
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

OUTPUT = '/var/www/tilos.rambutan.hu/tilos-status.json'
HOUR_MS = 60 * 60 * 1000
RAW_RETENTION_MS = 6 * HOUR_MS
HISTORY_RETENTION_MS = 30 * 24 * HOUR_MS
TARGETS = {'website': 'https://tilos.hu/', 'api': 'https://tilos.hu/api/show?status=all',
           'archive': 'https://archive.tilos.hu/',
           'stream': 'https://stream.tilos.hu/status-json.xsl'}
STREAM_MOUNT = '/tilos_128.mp3'


def check(url):
    start = time.monotonic()
    status = None
    stream_available = False
    try:
        request = urllib.request.Request(
            url, headers={'User-Agent': 'TilosPlayerMonitor/1.0'},
            method='HEAD' if url == TARGETS['archive'] else 'GET')
        with urllib.request.urlopen(request, timeout=15) as response:
            status = response.status
            if url == TARGETS['stream']:
                stats = json.loads(response.read(256 * 1024))
                sources = stats.get('icestats', {}).get('source', [])
                sources = sources if isinstance(sources, list) else [sources]
                stream_available = any(
                    isinstance(source, dict)
                    and isinstance(source.get('listenurl'), str)
                    and urllib.parse.urlsplit(source['listenurl']).path == STREAM_MOUNT
                    for source in sources)
    except urllib.error.HTTPError as error:
        status = error.code
    except (urllib.error.URLError, OSError, TimeoutError, ValueError, AttributeError, TypeError):
        pass
    result = {'status': status, 'ms': round((time.monotonic() - start) * 1000)}
    if url == TARGETS['stream']:
        result['available'] = stream_available
    return result


def add_to_hours(hours, sample):
    hour = int(sample['time'] // HOUR_MS) * HOUR_MS
    bucket = hours.setdefault(hour, {'time': hour, **{
        target: {'success': 0, 'total': 0} for target in TARGETS
    }})
    for target in TARGETS:
        result = sample.get(target)
        if result is None:
            continue
        status = result['status']
        counts = bucket.setdefault(target, {'success': 0, 'total': 0})
        counts['total'] += 1
        if status is not None and 200 <= status < 400 and result.get('available', True):
            counts['success'] += 1


def main():
    now = int(time.time() * 1000)
    try:
        with open(OUTPUT, encoding='utf-8') as file:
            previous = json.load(file)
    except (OSError, ValueError):
        previous = []

    # Keep an array so older open app tabs can continue reading individual samples.
    samples = [item for item in previous if 'status' in item['website']]
    hours = {item['time']: item for item in previous if 'success' in item['website']}
    if not hours:
        # The original format retained only individual samples. Summarize them once.
        for sample in samples:
            if sample['time'] >= now - HISTORY_RETENTION_MS:
                add_to_hours(hours, sample)
    samples = [sample for sample in samples if sample['time'] >= now - RAW_RETENTION_MS]
    cutoff_hour = ((now - HISTORY_RETENTION_MS) // HOUR_MS + 1) * HOUR_MS
    hours = {hour: data for hour, data in hours.items() if hour >= cutoff_hour}
    sample = {'time': now, **{name: check(url) for name, url in TARGETS.items()}}
    samples.append(sample)
    add_to_hours(hours, sample)
    history = samples + sorted(hours.values(), key=lambda hour: hour['time'])
    directory = os.path.dirname(OUTPUT)
    fd, temporary = tempfile.mkstemp(prefix='.tilos-status-', dir=directory)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as file:
            json.dump(history, file, separators=(',', ':'))
        os.chmod(temporary, 0o644)
        os.replace(temporary, OUTPUT)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


if __name__ == '__main__':
    main()
