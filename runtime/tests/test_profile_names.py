import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'runtime'))
sys.path.insert(0, str(ROOT / 'tools'))
sys.path.insert(0, str(ROOT / 'container'))

from cafd import profile_name
from export_profiles import current_config_profile, mock_state_file
import select_profile_guest
from mock_state import active_directory
from tempfile import TemporaryDirectory


class ProfileNameTests(unittest.TestCase):
    def test_ix40_runtime_profile_matches_persisted_directory(self):
        coding = {'SERIES': 'I20', 'HMI_BRAND': 'bmw_i'}
        self.assertEqual(profile_name(coding), 'ix40')
        self.assertEqual(select_profile_guest.identify(coding), 'ix40')
        self.assertEqual(select_profile_guest.PROFILES['ix40'], 'ix40')

    def test_ix20_is_a_compatibility_alias_for_ix40(self):
        self.assertEqual(select_profile_guest.ALIASES['ix20'], 'ix40')

    def test_start_rejects_unwired_ix_profiles_before_startup(self):
        for profile in ('ix20', 'ix40'):
            with self.subTest(profile=profile):
                result = subprocess.run(
                    ['bash', str(ROOT / 'start.sh'), profile],
                    cwd=ROOT,
                    capture_output=True,
                    text=True,
                    check=False,
                )
                self.assertEqual(result.returncode, 6)
                self.assertIn('Refusing to substitute G26 assets', result.stderr)

    def test_existing_runtime_profile_names_remain_stable(self):
        self.assertEqual(profile_name({'SERIES': 'G026BEV', 'HMI_BRAND': 'bmw'}), 'g26')
        self.assertEqual(profile_name({'SERIES': 'G080LCI', 'HMI_BRAND': 'bmw_m'}), 'g80lci-m')

    def test_export_uses_active_ix40_and_migrates_legacy_mock_state(self):
        coding = {'SERIES': 'I20', 'HMI_BRAND': 'bmw_i'}
        self.assertEqual(current_config_profile(coding), 'ix40')
        with TemporaryDirectory() as temporary:
            state = Path(temporary)
            legacy = state / 'profiles/ix40-bmw/mock/state.json'
            legacy.parent.mkdir(parents=True)
            legacy.write_text('legacy state')
            self.assertEqual(mock_state_file(state, 'ix40', 'ix40', 'state.json'), legacy)
            current = state / 'profiles/ix40/mock/state.json'
            current.parent.mkdir(parents=True)
            current.write_text('current state')
            self.assertEqual(mock_state_file(state, 'ix40', 'ix40', 'state.json'), current)

    def test_export_accepts_legacy_ix20_alias_state(self):
        with TemporaryDirectory() as temporary:
            state = Path(temporary)
            legacy = state / 'profiles/ix20/mock/state.txt'
            legacy.parent.mkdir(parents=True)
            legacy.write_text('legacy state')
            self.assertEqual(mock_state_file(state, 'ix40', 'ix40', 'state.txt'), legacy)

    def test_active_mock_state_migrates_from_old_profile_without_overwriting(self):
        with TemporaryDirectory() as temporary:
            state = Path(temporary)
            (state / 'logs').mkdir()
            (state / 'logs/active-profile.txt').write_text('ix40')
            old = state / 'profiles/ix40-bmw/mock/state.json'
            old.parent.mkdir(parents=True)
            old.write_text('old state')
            profile, directory = active_directory(state)
            self.assertEqual(profile, 'ix40')
            self.assertEqual((directory / 'state.json').read_text(), 'old state')
            (directory / 'state.json').write_text('new state')
            self.assertEqual((active_directory(state)[1] / 'state.json').read_text(), 'new state')


if __name__ == '__main__':
    unittest.main()
