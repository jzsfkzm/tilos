import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('monitor', Path(__file__).with_name('monitor-tilos.py'))
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)


def sample(time, website=200, api=None):
    return {'time': time, 'website': {'status': website, 'ms': 10},
            'api': {'status': api, 'ms': 15}}


class MonitorTest(unittest.TestCase):
    def test_archive_probe_uses_head(self):
        with patch.object(monitor.urllib.request, 'urlopen') as urlopen:
            urlopen.return_value.__enter__.return_value.status = 200
            self.assertEqual(monitor.check(monitor.TARGETS['archive'])['status'], 200)
            self.assertEqual(urlopen.call_args.args[0].get_method(), 'HEAD')

    def test_stream_probe_reads_metadata_and_requires_the_live_mount(self):
        with patch.object(monitor.urllib.request, 'urlopen') as urlopen:
            response = urlopen.return_value.__enter__.return_value
            response.status = 200
            response.read.return_value = json.dumps({'icestats': {'source': [
                {'listenurl': 'https://stream.tilos.hu:443/tilos_128.mp3'}]}}).encode()
            self.assertTrue(monitor.check(monitor.TARGETS['stream'])['available'])
            self.assertEqual(urlopen.call_args.args[0].full_url, monitor.TARGETS['stream'])
            response.read.return_value = b'{"icestats": {"source": []}}'
            missing = monitor.check(monitor.TARGETS['stream'])
            self.assertEqual(missing['status'], 200)
            self.assertFalse(missing['available'])
            hours = {}
            monitor.add_to_hours(hours, {'time': 1000000000, 'stream': missing})
            self.assertEqual(next(iter(hours.values()))['stream']['success'], 0)

    def test_migrates_old_samples_and_counts_each_check_once(self):
        now = 1_000_000_000
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'status.json'
            output.write_text(json.dumps([
                sample(now - 31 * 24 * monitor.HOUR_MS),
                sample(now - 7 * monitor.HOUR_MS),
                sample(now - monitor.HOUR_MS),
            ]))
            with patch.object(monitor, 'OUTPUT', str(output)), \
                    patch.object(monitor.time, 'time', return_value=now / 1000), \
                    patch.object(monitor, 'check', side_effect=[
                        {'status': 200, 'ms': 10}, {'status': None, 'ms': 15},
                        {'status': 200, 'ms': 12}, {'status': 200, 'ms': 20, 'available': True},
                        {'status': 503, 'ms': 10},
                        {'status': 200, 'ms': 15}, {'status': 200, 'ms': 12},
                        {'status': 200, 'ms': 20, 'available': True}]):
                monitor.main()
                first = json.loads(output.read_text())
                samples = [item for item in first if 'status' in item['website']]
                hours = [item for item in first if 'success' in item['website']]
                self.assertEqual(len(samples), 2)
                self.assertEqual(sum(hour['website']['total'] for hour in hours), 3)
                self.assertEqual(sum(hour['api']['success'] for hour in hours), 0)
                self.assertEqual(sum(hour.get('archive', {}).get('total', 0) for hour in hours), 1)
                self.assertEqual(sum(hour.get('stream', {}).get('total', 0) for hour in hours), 1)
                monitor.main()
            history = json.loads(output.read_text())
            samples = [item for item in history if 'status' in item['website']]
            hours = [item for item in history if 'success' in item['website']]
            self.assertEqual(len(samples), 3)
            self.assertEqual(sum(hour['website']['total'] for hour in hours), 4)
            self.assertEqual(sum(hour['website']['success'] for hour in hours), 3)
            self.assertEqual(sum(hour['api']['success'] for hour in hours), 1)
            self.assertEqual(sum(hour.get('archive', {}).get('success', 0) for hour in hours), 2)
            self.assertEqual(sum(hour.get('stream', {}).get('success', 0) for hour in hours), 2)
            self.assertEqual(output.stat().st_mode & 0o777, 0o644)

    def test_stream_is_checked_once_per_monitor_run(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'status.json'
            with patch.object(monitor, 'OUTPUT', str(output)), \
                    patch.object(monitor.time, 'time', side_effect=[1000000, 1000299, 1000301]), \
                    patch.object(monitor, 'check', return_value={'status': 200, 'ms': 1}) as check:
                monitor.main()
                monitor.main()
                monitor.main()
            self.assertEqual(sum(call.args[0] == monitor.TARGETS['stream']
                                 for call in check.call_args_list), 3)
            history = json.loads(output.read_text())
            samples = [item for item in history if 'status' in item['website']]
            self.assertEqual(['stream' in item for item in samples], [True, True, True])


if __name__ == '__main__':
    unittest.main()
