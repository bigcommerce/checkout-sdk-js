import {
    StripeAppearanceOptions,
    StripeAppearanceValues,
    StripeCustomFont,
    StripePaymentInitializeOptions,
} from '@bigcommerce/checkout-sdk/stripe-utils';

/**
 * A set of options that are required to initialize the Stripe payment method.
 *
 * Once Stripe payment is initialized, credit card form fields, provided by the
 * payment provider as iframes, will be inserted into the current page. These
 * options provide a location and styling for each of the form fields.
 *
 * ```html
 * <!-- This is where the credit card component will be inserted -->
 * <div id="container"></div>
 * ```
 *
 * ```js
 * service.initializePayment({
 *     gateway: 'sbcpayments',
 *     id: 'checkout_session',
 *     sbcpayments: {
 *         containerId: 'container',
 *     },
 * });
 * ```
 */

export default interface StripeBCPPaymentInitializeOptions extends StripePaymentInitializeOptions {
    /**
     * The location to insert the credit card number form field.
     */
    containerId: string;

    /**
     * The location to insert the currency selector form field.
     */
    currencySelectorContainerId?: string;

    /**
     * Checkout styles from store theme
     */
    style?: Record<string, StripeAppearanceValues>;

    /**
     * Stripe BCP layout options
     */
    layout?: Record<string, string | number | boolean>;

    /**
     * Stripe BCP appearance options for styling the accordion.
     */
    appearance?: StripeAppearanceOptions;

    /**
     * Stripe BCP fonts options for styling the accordion.
     */
    fonts?: StripeCustomFont[];

    onError?(error?: Error): void;

    render(): void;

    paymentMethodSelect?(id: string): void;

    handleClosePaymentMethod?(collapseElement: () => void): void;

    togglePreloader?(showLoader: boolean): void;
}

export interface WithStripeBCPPaymentInitializeOptions {
    sbcpayments?: StripeBCPPaymentInitializeOptions;
}
