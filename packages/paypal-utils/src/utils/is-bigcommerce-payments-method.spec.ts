import isBigCommercePaymentsMethod from './is-bigcommerce-payments-method';

describe('isBigCommercePaymentsMethod', () => {
    it('returns true for BigCommerce Payments methods', () => {
        expect(isBigCommercePaymentsMethod('bigcommerce_payments')).toBe(true);
        expect(isBigCommercePaymentsMethod('bigcommerce_payments_paylater')).toBe(true);
    });

    it('returns false for PayPal Commerce methods', () => {
        expect(isBigCommercePaymentsMethod('paypalcommerce')).toBe(false);
    });
});
