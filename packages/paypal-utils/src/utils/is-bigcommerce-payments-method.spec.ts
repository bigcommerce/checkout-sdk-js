import isBigCommercePaymentsMethod from './is-bigcommerce-payments-method';

describe('isBigCommercePaymentsMethod', () => {
    it('returns true for BigCommerce Payments methods', () => {
        expect(isBigCommercePaymentsMethod({ id: 'bigcommerce_payments' })).toBe(true);
        expect(isBigCommercePaymentsMethod({ id: 'bigcommerce_payments_paylater' })).toBe(true);
    });

    it('returns true for the APMs of BigCommerce Payments', () => {
        expect(
            isBigCommercePaymentsMethod({ id: 'oxxo', gateway: 'bigcommerce_payments_apms' }),
        ).toBe(true);
    });

    it('returns false for PayPal Commerce methods', () => {
        expect(isBigCommercePaymentsMethod({ id: 'paypalcommerce' })).toBe(false);
        expect(
            isBigCommercePaymentsMethod({
                id: 'oxxo',
                gateway: 'paypalcommercealternativemethods',
            }),
        ).toBe(false);
    });
});
