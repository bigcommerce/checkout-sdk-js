import getStripeShippingRateDisplayName from './get-stripe-shipping-rate-display-name';

describe('getStripeShippingRateDisplayName', () => {
    it('trims the description', () => {
        expect(getStripeShippingRateDisplayName(' Flat rate ')).toBe('Flat rate');
    });

    it('keeps a description of exactly 100 characters', () => {
        expect(getStripeShippingRateDisplayName('A'.repeat(100))).toBe('A'.repeat(100));
    });

    it('shortens longer descriptions to 97 characters followed by an ellipsis', () => {
        const result = getStripeShippingRateDisplayName('A'.repeat(110));

        expect(result).toBe(`${'A'.repeat(97)}...`);
        expect(result).toHaveLength(100);
    });
});
