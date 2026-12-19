/* OpenRouter catalog prices are USD per token; present comparable per-million rates. */
(() => {
    'use strict';
    function rate(value) {
        if (typeof value !== 'string' && typeof value !== 'number') return 'Unavailable';
        if (typeof value === 'string' && !value.trim()) return 'Unavailable';
        const amount = Number(value) * 1000000;
        return Number.isFinite(amount) && amount >= 0
            ? '$' + amount.toLocaleString('en-US', { maximumSignificantDigits: 6 })
            : 'Unavailable';
    }
    function describe(model, kind) {
        const pricing = model?.pricing;
        if (kind === 'image') {
            const imageOutput = rate(pricing?.image_output ?? pricing?.image_token);
            return `Text input ${rate(pricing?.prompt)} · Image output ${imageOutput} / 1M tokens (USD, catalog rates)`;
        }
        return `Input ${rate(pricing?.prompt)} · Output ${rate(pricing?.completion)} / 1M tokens (USD)`;
    }
    window.ST3GGModelPricing = Object.freeze({ describe });
})();
