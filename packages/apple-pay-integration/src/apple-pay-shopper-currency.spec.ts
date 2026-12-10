import {
    PaymentIntegrationService,
    PaymentMethod,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentIntegrationServiceMock } from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import getApplePayShopperCurrency from './apple-pay-shopper-currency';
import { getApplePay } from './mocks/apple-pay-method.mock';

describe('getApplePayShopperCurrency', () => {
    let paymentIntegrationService: PaymentIntegrationService;
    let applePay: PaymentMethod;

    const withOffer = (offer: Record<string, unknown> | null) => {
        jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
            (methodId: string) =>
                methodId === 'bigcommerce_payments'
                    ? ({
                          id: 'bigcommerce_payments',
                          initializationData: { shopperCurrencyOffer: offer },
                      } as PaymentMethod)
                    : undefined,
        );
    };

    beforeEach(() => {
        paymentIntegrationService = new PaymentIntegrationServiceMock();
        applePay = getApplePay();
        applePay.initializationData.gateway = 'bigcommerce_payments';
    });

    it('converts amounts to the currency the shopper chose', () => {
        withOffer({ currency: 'PLN', exchangeRate: '3.5912', fxId: 'fx-1', isSelected: true });

        const shopperCurrency = getApplePayShopperCurrency(
            paymentIntegrationService.getState(),
            applePay,
        );

        expect(shopperCurrency?.currencyCode).toBe('PLN');
        expect(shopperCurrency?.convert(100)).toBe('359.12');
    });

    it('rounds half up, as BigPay does for the PayPal order', () => {
        // 0.01 * 3.5 is 0.034999... in binary floating point
        withOffer({ currency: 'PLN', exchangeRate: '3.5', fxId: 'fx-1', isSelected: true });

        expect(
            getApplePayShopperCurrency(paymentIntegrationService.getState(), applePay)?.convert(
                0.01,
            ),
        ).toBe('0.04');
    });

    it('rounds to whole units for a currency without decimals', () => {
        withOffer({ currency: 'JPY', exchangeRate: '151.5', fxId: 'fx-2', isSelected: true });

        expect(
            getApplePayShopperCurrency(paymentIntegrationService.getState(), applePay)?.convert(
                10.01,
            ),
        ).toBe('1517');
    });

    it('keeps the cart currency when the shopper did not choose the offered currency', () => {
        withOffer({ currency: 'PLN', exchangeRate: '3.5912', fxId: 'fx-1', isSelected: false });

        expect(
            getApplePayShopperCurrency(paymentIntegrationService.getState(), applePay),
        ).toBeUndefined();
    });

    it('keeps the cart currency for Apple Pay of another gateway', () => {
        withOffer({ currency: 'PLN', exchangeRate: '3.5912', fxId: 'fx-1', isSelected: true });
        applePay.initializationData.gateway = 'braintree';

        expect(
            getApplePayShopperCurrency(paymentIntegrationService.getState(), applePay),
        ).toBeUndefined();
    });
});
