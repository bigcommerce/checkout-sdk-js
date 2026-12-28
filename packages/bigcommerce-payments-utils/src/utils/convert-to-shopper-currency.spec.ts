import convertToShopperCurrency from './convert-to-shopper-currency';

describe('convertToShopperCurrency', () => {
    it.each([
        [100, '3.59', 'PLN', '359.00'],
        [201.96, '0.8343768828', 'GBP', '168.51'],
        [1.005, '1', 'EUR', '1.01'],
        [100, '152.004', 'JPY', '15200'],
        [100, '359.126', 'HUF', '35913'],
        [100, '32.505', 'TWD', '3251'],
    ])('converts %s at %s to %s', (amount, exchangeRate, currency, expected) => {
        expect(convertToShopperCurrency(amount, exchangeRate, currency)).toBe(expected);
    });
});
