import { PaymentIntegrationService } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentIntegrationServiceMock } from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import { getPayPalPaymentMethod } from '../mocks';
import { PayPalShopperCurrencyOffer } from '../paypal-types';

import getSelectedShopperCurrencyOffer from './get-selected-shopper-currency-offer';

describe('getSelectedShopperCurrencyOffer', () => {
    const offer: PayPalShopperCurrencyOffer = {
        currency: 'PLN',
        exchangeRate: '3.59',
        fxId: 'fx-id',
        expiryTime: '2026-12-24T00:00:00Z',
        countryCode: 'PL',
        isSelected: true,
        hasShopperChoice: true,
    };

    let paymentIntegrationService: PaymentIntegrationService;

    const mockPayPalMethodOffer = (shopperCurrencyOffer?: PayPalShopperCurrencyOffer) => {
        const paymentMethod = getPayPalPaymentMethod();

        jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockReturnValue({
            ...paymentMethod,
            id: 'bigcommerce_payments',
            initializationData: { ...paymentMethod.initializationData, shopperCurrencyOffer },
        });
    };

    beforeEach(() => {
        paymentIntegrationService = new PaymentIntegrationServiceMock();
        mockPayPalMethodOffer();
    });

    it('returns the selected offer of the method', () => {
        expect(getSelectedShopperCurrencyOffer(paymentIntegrationService.getState(), offer)).toBe(
            offer,
        );
    });

    it('returns nothing when the offer is not selected', () => {
        expect(
            getSelectedShopperCurrencyOffer(paymentIntegrationService.getState(), {
                ...offer,
                isSelected: false,
            }),
        ).toBeUndefined();
    });

    it('takes the offer from the PayPal method when the method does not have it', () => {
        mockPayPalMethodOffer(offer);

        const state = paymentIntegrationService.getState();

        expect(getSelectedShopperCurrencyOffer(state)).toBe(offer);
        expect(state.getPaymentMethod).toHaveBeenCalledWith('bigcommerce_payments');
    });

    it('does not take the offer from the PayPal method when nothing is offered for the method', () => {
        mockPayPalMethodOffer(offer);

        expect(
            getSelectedShopperCurrencyOffer(paymentIntegrationService.getState(), null),
        ).toBeUndefined();
    });

    it('returns nothing when there is no offer at all', () => {
        expect(
            getSelectedShopperCurrencyOffer(paymentIntegrationService.getState()),
        ).toBeUndefined();
    });
});
