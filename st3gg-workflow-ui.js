/* Shared presentation and result affordances; technique implementations stay separate. */
(() => {
    'use strict';
    const $ = id => document.getElementById(id), W = ST3GGWorkflow, T = ST3GGTransfers;
    function button(label, run, host) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-secondary'; b.textContent = label; b.onclick = run; host.append(b); return b; }
    function modelSummary() {
        for (const item of document.querySelectorAll('.workflow-model-summary')) item.textContent = `Image model: ${$('aiagent-image-model').value || 'Choose in Configuration'}`;
    }
    document.addEventListener('DOMContentLoaded', () => {
        const imageModel = $('aiagent-image-model');
        imageModel.addEventListener('input', modelSummary);
        imageModel.addEventListener('change', modelSummary);
        document.addEventListener('st3gg-feature-change', modelSummary);
        modelSummary();
        const textShortcut = button('Continue in Text Lab', () => {
            document.querySelector('.tabs [data-tab="textlab"]').click(); $('textlab-secret').focus();
        }, $('encode-text').parentElement);
        textShortcut.hidden = !textLabUnlocked;
        document.addEventListener('st3gg-feature-change', () => { textShortcut.hidden = !textLabUnlocked; });
        // A common action row for decoded nested/cipher payloads.
        for (const [hostId, key, nameKey, source] of [
            ['matryoshka-extracted','matryoshkaExtractedData','matryoshkaExtractedFilename','Nested image payloads'],
            ['godmode-decode-result','godmodeDecodedData','godmodeDecodedFilename','SPECTER']
        ]) {
            const row = document.createElement('div'); row.className = 'result-actions';
            const download = $(hostId).querySelector('button'); if (download) row.append(download);
            $(hostId).append(row);
            T.mount(row, () => { if (!state[key]) throw new Error('Decode a payload first.'); return W.fromBytes(state[key],state[nameKey] || 'decoded.bin',source); });
        }
        const analysisActions = document.createElement('div'); analysisActions.className = 'result-actions'; $('analyze-results-card').append(analysisActions);
        T.mount(analysisActions, () => { if (!state.analyzeFile) throw new Error('Choose media first.'); return W.fromFile(state.analyzeFile,'Analyze input'); });
        button('Use analysis report…', () => ST3GGWorkbench.open(), analysisActions);
        // Remove duplicated quick-download placement; one result row handles images and audio.
        $('quick-download-btn').hidden = true;
        for (const [id, source] of [['textlab-output','Text Lab encoded text'], ['textlab-decode-output','Text Lab decoded message']]) {
            const row = $(id).nextElementSibling;
            button('Download text', () => { try { T.download(W.textArtifact(id,source)); } catch (error) { notify(error.message,'error'); } }, row);
        }
    });
})();
