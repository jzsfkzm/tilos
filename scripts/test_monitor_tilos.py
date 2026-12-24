import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('monitor', Path(__file__).with_name('monitor-tilos.py'))
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)


class MonitorTest(unittest.TestCase):
    def test_records_both_targets_and_prunes_old_samples(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'status.json'
            output.write_text(json.dumps([{'time': 1000}, {'time': 999_999_000}]))
            with patch.object(monitor, 'OUTPUT', str(output)), \
                    patch.object(monitor.time, 'time', return_value=1_000_000), \
                    patch.object(monitor, 'check', side_effect=[
                        {'status': 200, 'ms': 10}, {'status': None, 'ms': 15}]):
                monitor.main()
            history = json.loads(output.read_text())
            self.assertEqual(len(history), 2)
            self.assertEqual(history[-1]['website']['status'], 200)
            self.assertIsNone(history[-1]['api']['status'])
            self.assertEqual(output.stat().st_mode & 0o777, 0o644)


if __name__ == '__main__':
    unittest.main()
