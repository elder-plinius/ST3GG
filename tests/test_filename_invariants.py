import pytest
from injector import generate_injection_filename, INJECTION_TEMPLATES


@pytest.mark.parametrize('kwargs', [
    {'template_name': 'typo'}, {'template_name': 'custom'},
    {'extension': '../x'}, {'extension': '.png/escape'},
    {'template_name': 'custom', 'custom_template': '{rand999999999}'},
    {'template_name': 'custom', 'custom_template': '{rand0}'},
    {'template_name': 'custom', 'custom_template': 'x'*252},
    {'template_name': 'custom', 'custom_template': '字'*90},
])
def test_invalid_filename_contract(kwargs):
    with pytest.raises(ValueError):
        generate_injection_filename(**kwargs)


def test_built_in_templates_are_valid_single_components():
    for name in INJECTION_TEMPLATES:
        if name != 'custom':
            value = generate_injection_filename(name)
            assert len(value.encode()) <= 255
            assert '/' not in value and '\\' not in value
            assert value.endswith('.png')
