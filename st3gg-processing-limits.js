/* Browser-local processing preferences. Stored values are sizes in MiB. */
(() => {
    'use strict';
    const mib = 1024 ** 2;
    const key = 'st3gg_processing_limits';
    const defaults = {
        zipFile: PolyCore.importLimits.fileBytes / mib,
        zipExpanded: PolyCore.importLimits.expandedBytes / mib,
        metadataBlock: ST3GGInspection.metadataLimits.blockBytes / mib,
        metadataScan: ST3GGInspection.metadataLimits.scanBytes / mib
    };
    const valid = value => Number.isSafeInteger(value) && value > 0 && Number.isSafeInteger(value * mib);
    let values = { ...defaults };
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        for (const name of Object.keys(defaults)) if (valid(saved?.[name])) values[name] = saved[name];
    } catch { /* The defaults remain available. */ }

    function get() {
        return {
            zip: { fileBytes: values.zipFile * mib, expandedBytes: values.zipExpanded * mib },
            analyze: { blockBytes: values.metadataBlock * mib, scanBytes: values.metadataScan * mib }
        };
    }
    window.ST3GGProcessingLimits = Object.freeze({ get });

    document.addEventListener('DOMContentLoaded', () => {
        const panel = document.getElementById('configuration-panel');
        const make = (tag, text, className) => {
            const element = document.createElement(tag);
            if (text) element.textContent = text;
            if (className) element.className = className;
            return element;
        };
        const card = make('section', '', 'card');
        card.append(make('h2', 'Browser processing limits'), make('p', 'Changes apply to the next ZIP import or Analyze scan.', 'workflow-settings-note'));
        const status = make('p', '', 'workflow-settings-note');
        status.setAttribute('role', 'status');
        const persist = () => {
            try {
                localStorage.setItem(key, JSON.stringify(values));
                status.textContent = '';
            } catch { status.textContent = 'Limits are set for this tab. The browser could not save the settings.'; }
        };
        const inputs = new Map();
        for (const [name, label] of [
            ['zipFile', 'ZIP input size (MiB)'],
            ['zipExpanded', 'Expanded ZIP data across all layers (MiB)'],
            ['metadataBlock', 'Expanded PNG metadata per block (MiB)'],
            ['metadataScan', 'Expanded PNG metadata per inspection (MiB)']
        ]) {
            const row = make('div', '', 'form-group');
            const input = make('input', '', 'input');
            input.type = 'number'; input.min = '1'; input.step = '1';
            input.id = 'processing-limit-' + name;
            input.value = values[name];
            const caption = make('label', label);
            caption.htmlFor = input.id;
            inputs.set(name, input);
            input.addEventListener('change', () => {
                if (!valid(input.valueAsNumber)) {
                    input.value = values[name];
                    status.textContent = 'Enter a positive whole number in MiB.';
                    return;
                }
                values[name] = input.valueAsNumber;
                persist();
            });
            row.append(caption, input);
            card.append(row);
        }
        const reset = make('button', 'Reset processing limits', 'btn btn-secondary btn-sm');
        reset.type = 'button';
        reset.addEventListener('click', () => {
            values = { ...defaults };
            for (const [name, input] of inputs) input.value = values[name];
            persist();
        });
        card.append(reset, status);
        panel.append(card);
    });
})();
