import { RequestOptions } from '../common/http-request';

import { CheckoutButtonMethodType } from './strategies';
import { PaypalButtonInitializeOptions } from './strategies/paypal';

export type { CheckoutButtonInitializeOptions } from '../generated/checkout-button-initialize-options';

/**
 * The set of options for configuring the checkout button.
 */
export interface CheckoutButtonOptions extends RequestOptions {
    /**
     * The identifier of the payment method.
     */
    methodId: CheckoutButtonMethodType;
}

export interface BaseCheckoutButtonInitializeOptions extends CheckoutButtonOptions {
    [key: string]: unknown;

    /**
     * The ID of a container which the checkout button should be inserted.
     */
    containerId: string;

    /**
     * The option that is required to load payment method configuration for provided currency code in Buy Now flow.
     */
    currencyCode?: string;

    /**
     * A callback that gets called when the button is rendered and ready.
     * Providers that do not support it ignore it.
     */
    onReady?: () => void;

    /**
     * The options that are required to facilitate PayPal. They can be omitted
     * unless you need to support Paypal.
     */
    paypal?: PaypalButtonInitializeOptions;
}
