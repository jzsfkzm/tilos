#!/usr/bin/env python3
"""Record website and API availability for the app's status graph."""
import json
import os
import tempfile
import time
import urllib.error
import urllib.request

OUTPUT = '/var/www/tilos.rambutan.hu/tilos-status.json'
RETENTION_SECONDS = 7 * 24 * 60 * 60
TARGETS = {'website': 'https://tilos.hu/', 'api': 'https://tilos.hu/api/show?status=all'}


def check(url):
    start = time.monotonic()
    status = None
    try:
        request = urllib.request.Request(url, headers={'User-Agent': 'TilosPlayerMonitor/1.0'})
        with urllib.request.urlopen(request, timeout=15) as response:
            status = response.status
    except urllib.error.HTTPError as error:
        status = error.code
    except (urllib.error.URLError, OSError, TimeoutError):
        pass
    return {'status': status, 'ms': round((time.monotonic() - start) * 1000)}


def main():
    now = int(time.time() * 1000)
    try:
        with open(OUTPUT, encoding='utf-8') as file:
            previous = json.load(file)
        samples = [sample for sample in previous if isinstance(sample, dict)
                   and isinstance(sample.get('time'), (int, float))
                   and sample['time'] >= now - RETENTION_SECONDS * 1000]
    except (OSError, ValueError, TypeError):
        samples = []
    samples.append({'time': now, **{name: check(url) for name, url in TARGETS.items()}})
    directory = os.path.dirname(OUTPUT)
    fd, temporary = tempfile.mkstemp(prefix='.tilos-status-', dir=directory)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as file:
            json.dump(samples, file, separators=(',', ':'))
        os.chmod(temporary, 0o644)
        os.replace(temporary, OUTPUT)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


if __name__ == '__main__':
    main()
