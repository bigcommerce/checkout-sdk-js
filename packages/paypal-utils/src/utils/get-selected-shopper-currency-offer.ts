import { PaymentIntegrationSelectors } from '@bigcommerce/checkout-sdk/payment-integration-api';

import { PayPalInitializationData, PayPalShopperCurrencyOffer } from '../paypal-types';

/**
 * The offer of the currency the shopper chose to pay in instead of the cart one.
 * It is taken from the PayPal method, which shows the choice, when the method being paid with
 * does not have it (null means that nothing is offered for the method)
 */
export default function getSelectedShopperCurrencyOffer(
    state: PaymentIntegrationSelectors,
    methodOffer?: PayPalShopperCurrencyOffer | null,
): PayPalShopperCurrencyOffer | undefined {
    const offer =
        methodOffer === undefined
            ? state.getPaymentMethod<PayPalInitializationData>('bigcommerce_payments')
                  ?.initializationData?.shopperCurrencyOffer
            : methodOffer;

    return offer?.isSelected ? offer : undefined;
}
