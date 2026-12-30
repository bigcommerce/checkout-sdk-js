import { PaymentIntegrationSelectors } from '@bigcommerce/checkout-sdk/payment-integration-api';

import {
    BigCommercePaymentsInitializationData,
    BigCommercePaymentsShopperCurrencyOffer,
} from '../bigcommerce-payments-types';

/**
 * The offer of the currency the shopper chose to pay in instead of the cart one.
 * It is taken from the PayPal method, which shows the choice, when the method being paid with
 * does not have it (null means that nothing is offered for the method)
 */
export default function getSelectedShopperCurrencyOffer(
    state: PaymentIntegrationSelectors,
    methodOffer?: BigCommercePaymentsShopperCurrencyOffer | null,
): BigCommercePaymentsShopperCurrencyOffer | undefined {
    const offer =
        methodOffer === undefined
            ? state.getPaymentMethod<BigCommercePaymentsInitializationData>('bigcommerce_payments')
                  ?.initializationData?.shopperCurrencyOffer
            : methodOffer;

    return offer?.isSelected ? offer : undefined;
}
