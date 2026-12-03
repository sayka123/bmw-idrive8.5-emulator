import pathlib


def current_config_profile(coding):
    if coding.get('SERIES') == 'I20':
        return 'ix40'
    return 'g80-m' if coding.get('HMI_BRAND') == 'bmw_m' else 'g26'


def mock_state_file(state, profile, runtime, filename):
    source = state / 'profiles' / runtime / 'mock' / filename
    if profile != 'ix40' or source.is_file():
        return source if source.is_file() else None
    for legacy in ('ix40-bmw', 'ix20'):
        candidate = state / 'profiles' / legacy / 'mock' / filename
        if candidate.is_file():
            return candidate
    return None
