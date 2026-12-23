import { ShippingOption } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { StripeAppearanceOptions, StripeCustomFont } from '@bigcommerce/checkout-sdk/stripe-utils';

export default interface StripeBCPCustomerInitializeOptions {
    buttonHeight?: number;

    /**
     * The ID of a container which the stripe iframe should be inserted.
     */
    container: string;

    /**
     * The identifier of the payment method.
     */
    methodId: string;

    gatewayId: string;

    onComplete?: (orderId?: number) => Promise<never>;

    loadingContainerId?: string;

    onReady?: () => void;

    /**
     * Stripe appearance options. Pass the same value as for the payment step so the Link
     * button and the Payment Element share consistent styling.
     */
    appearance?: StripeAppearanceOptions;

    /**
     * Stripe fonts options. The Checkout Session instance is shared with the payment step and
     * fonts can only be set when it is first initialized, so pass the same value as for the
     * payment step.
     */
    fonts?: StripeCustomFont[];

    /**
     * @param shippingOptions - The available shipping options.
     * @returns The filtered shipping options.
     * A function that filters the available shipping options.
     */
    filterAvailableShippingOptions?: (
        shippingOptions: ShippingOption[],
    ) => Promise<ShippingOption[]>;
}

export interface WithStripeBCPCustomerInitializeOptions {
    sbcpayments?: StripeBCPCustomerInitializeOptions;
}
