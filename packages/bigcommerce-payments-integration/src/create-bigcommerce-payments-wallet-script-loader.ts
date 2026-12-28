import { getScriptLoader } from '@bigcommerce/script-loader';

import { PaymentMethod } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PayPalSdkScriptLoader } from '@bigcommerce/checkout-sdk/paypal-utils';

import BigCommercePaymentsScriptLoader from './bigcommerce-payments-script-loader';

/**
 * Lets the wallet service load the SDK with the BigCommerce Payments loader, the only one that
 * tracks the currency of `window.bigCommercePaymentsPayPalSDK`. The loaders order arguments differently.
 */
export default function createBigCommercePaymentsWalletScriptLoader(): Pick<
    PayPalSdkScriptLoader,
    'getPayPalSDK'
> {
    const scriptLoader = new BigCommercePaymentsScriptLoader(getScriptLoader());

    return {
        getPayPalSDK: (
            paymentMethod: PaymentMethod,
            currencyCode,
            storeLanguage,
            initializesOnCheckoutPage,
            forceLoad,
        ) =>
            scriptLoader.getPayPalSDK(
                paymentMethod,
                currencyCode,
                initializesOnCheckoutPage,
                forceLoad,
                undefined,
                storeLanguage,
            ),
    };
}
