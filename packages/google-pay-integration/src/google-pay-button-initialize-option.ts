import { ShippingOption } from '@bigcommerce/checkout-sdk/payment-integration-api';

import { GooglePayKey } from './google-pay-payment-initialize-options';
import {
    GooglePayButtonColor,
    GooglePayButtonType,
    GooglePayBuyNowInitializeOptions,
} from './types';

export interface GooglePayButtonInitializeOptions {
    /**
     * The color of the GooglePay button that will be inserted.
     *  black (default): a black button suitable for use on white or light backgrounds.
     *  white: a white button suitable for use on colorful backgrounds.
     */
    buttonColor?: GooglePayButtonColor;

    /**
     * The size of the GooglePay button that will be inserted.
     *  long: "Buy with Google Pay" button (default). A translated button label may appear
     *         if a language specified in the viewer's browser matches an available language.
     *  short: Google Pay payment button without the "Buy with" text.
     */
    buttonType?: GooglePayButtonType;

    /**
     * The options that are required to initialize Buy Now functionality.
     */
    buyNowInitializeOptions?: GooglePayBuyNowInitializeOptions;

    /**
     * The option that is required to load payment method configuration for provided currency code in Buy Now flow.
     */
    currencyCode?: string;

    /**
     * When enabled, the payment is submitted straight after the shopper confirms
     * the Google Pay payment sheet, instead of redirecting them to the checkout page.
     * By default, it follows the `isPlaceOrderInModalExperimentOn` flag of the payment method.
     */
    payImmediately?: boolean;

    /**
     * The ID of an HTML element where a loading spinner is shown while the payment is being
     * submitted after the shopper confirms the Google Pay payment sheet.
     * It is used only when `payImmediately` is enabled.
     */
    loadingContainerId?: string;

    /**
     * @param shippingOptions - The available shipping options.
     * @returns The filtered shipping options.
     * A function that filters the available shipping options.
     */
    filterAvailableShippingOptions?: (
        shippingOptions: ShippingOption[],
    ) => Promise<ShippingOption[]>;

    /**
     * A callback that gets called when GooglePay fails to initialize or
     * selects a payment option.
     *
     * @param error - The error object describing the failure.
     */
    onError?(error: Error): void;
}

/**
 * The options that are required to initialize the GooglePay payment method.
 * They can be omitted unless you need to support GooglePay.
 */
// eslint-disable-next-line @typescript-eslint/consistent-indexed-object-style
export type WithGooglePayButtonInitializeOptions = {
    [k in GooglePayKey]?: GooglePayButtonInitializeOptions;
};
