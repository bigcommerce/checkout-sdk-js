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

    /**
     * A callback that gets called when the order has been placed right in the
     * Google Pay modal. If provided, the shopper is not redirected to the checkout
     * to click "Place Order": the order and the payment are submitted as soon as the
     * shopper approves the payment in the modal. Use it to navigate to the order
     * confirmation page.
     *
     * @param orderId - The ID of the placed order, if available.
     */
    onPaymentAuthorize?(orderId?: number): void;

    /**
     * A callback that gets called when the order could not be placed in the Google Pay
     * modal and the shopper closes it. Use it to reset the page state, for example by
     * reloading it, because the guest session is signed out after the failure.
     */
    onPaymentAuthorizeError?(): void;
}

/**
 * The options that are required to initialize the GooglePay payment method.
 * They can be omitted unless you need to support GooglePay.
 */
// eslint-disable-next-line @typescript-eslint/consistent-indexed-object-style
export type WithGooglePayButtonInitializeOptions = {
    [k in GooglePayKey]?: GooglePayButtonInitializeOptions;
};
