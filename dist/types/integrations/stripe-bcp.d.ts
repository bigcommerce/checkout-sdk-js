import { CheckoutButtonInitializeOptions } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CheckoutButtonStrategy } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CheckoutButtonStrategyFactory } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CustomerInitializeOptions } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CustomerStrategy } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CustomerStrategyFactory } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { LoadingIndicator } from '@bigcommerce/checkout-sdk/ui';
import { OrderRequestBody } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentInitializeOptions } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentIntegrationService } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentRequestOptions } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentStrategy } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentStrategyFactory } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { ResolvableModule } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { ShippingOption } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { StripeAppearanceOptions } from '@bigcommerce/checkout-sdk/stripe-utils';
import { StripeAppearanceValues } from '@bigcommerce/checkout-sdk/stripe-utils';
import { StripeCustomFont } from '@bigcommerce/checkout-sdk/stripe-utils';
import { StripeIntegrationService } from '@bigcommerce/checkout-sdk/stripe-utils';
import { StripePaymentInitializeOptions } from '@bigcommerce/checkout-sdk/stripe-utils';
import { StripeScriptLoader } from '@bigcommerce/checkout-sdk/stripe-utils';

export declare const createStripeBCPCheckoutSessionPaymentStrategy: ResolvableModule<PaymentStrategyFactory<StripeBCPCheckoutSessionPaymentStrategy>, {
gateway: string;
id: string;
}>;

export declare const createStripeBCPLinkButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<StripeBCPLinkButtonStrategy>, {
id: string;
}>;

export declare const createStripeBCPLinkCustomerStrategy: ResolvableModule<CustomerStrategyFactory<StripeBCPLinkCustomerStrategy>, {
id: string;
}>;

declare class StripeBCPCheckoutSessionPaymentStrategy implements PaymentStrategy {
    private readonly paymentIntegrationService;
    private readonly scriptLoader;
    private readonly stripeIntegrationService;
    private stripeClient?;
    private stripeCheckout?;
    private selectedMethod?;
    private stripeInitializationOptions?;
    constructor(paymentIntegrationService: PaymentIntegrationService, scriptLoader: StripeScriptLoader, stripeIntegrationService: StripeIntegrationService);
    initialize(options: PaymentInitializeOptions & WithStripeBCPPaymentInitializeOptions): Promise<void>;
    execute(orderRequest: OrderRequestBody, options?: PaymentRequestOptions): Promise<void>;
    finalize(): Promise<void>;
    deinitialize(): Promise<void>;
    getSelectedSubMethodId(): string | undefined;
    private _initStripeCheckoutSession;
    private _initializePaymentElement;
    private _loadStripeJs;
    private _getStripeActionsOrThrow;
    private _getStripeElement;
    private _onStripeElementChange;
    private _collapseStripeElement;
    private _validateStripeElementsOrThrow;
    private _updateCheckoutSessionDataBeforePay;
    /**
     * For some flows (e.g. vaulting), the Stripe checkout session has no shipping address by the
     * time of Stripe confirmation, even though it was sent before. An additional config request
     * triggers another BE session update, which populates it. Applies only to the
     * migrateLinkButtonToCheckoutSession flow, otherwise the address is set on the FE side.
     */
    private _ensureShippingAddressInCheckoutSession;
    private _getPaymentPayload;
    private _processAdditionalAction;
    private _confirmStripePayment;
    private _updateStripeShopperData;
    private _updateStripeCheckoutSessionState;
    private _updateStripeEmail;
    private _updateStripeShippingAddress;
    private _updateStripeBillingAddress;
    private _getTokenizedOptions;
    private _initializeAdaptivePricingElement;
    private _getCurrencySelectorElement;
    private _initAdaptivePricingEvents;
    private _reinitializeStrategy;
    private _rerenderPlaceholderButton;
}

declare interface StripeBCPCustomerInitializeOptions {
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
    filterAvailableShippingOptions?: (shippingOptions: ShippingOption[]) => Promise<ShippingOption[]>;
}

declare class StripeBCPLinkButtonStrategy implements CheckoutButtonStrategy {
    private paymentIntegrationService;
    private scriptLoader;
    private stripeIntegrationService;
    private loadingIndicator;
    private _stripeClient?;
    private _stripeElements?;
    private _stripeCheckout?;
    private _gatewayId?;
    private _cachedMethodId?;
    private _pendingShippingRateUpdate;
    private _linkV2Element?;
    private _amountTransformer?;
    private _onComplete?;
    private _onReady?;
    private _filterAvailableShippingOptions?;
    private _loadingIndicatorContainer?;
    private _currencyCode?;
    private _captureMethod?;
    constructor(paymentIntegrationService: PaymentIntegrationService, scriptLoader: StripeScriptLoader, stripeIntegrationService: StripeIntegrationService, loadingIndicator: LoadingIndicator);
    initialize(options: CheckoutButtonInitializeOptions & WithStripeBCPCustomerInitializeOptions): Promise<void>;
    signIn(): Promise<void>;
    signOut(): Promise<void>;
    executePaymentMethodCheckout(): Promise<void>;
    deinitialize(): Promise<void>;
    private _mountExpressCheckoutElement;
    private _mountCheckoutSessionExpressCheckoutElement;
    private _runReadyCallback;
    /** Events * */
    private _initializeEvents;
    private _onShippingAddressChange;
    private _mapPartialShippingAddress;
    private _initializeCheckoutSessionShippingEvents;
    private _onCheckoutSessionShippingAddressChange;
    private _onCheckoutSessionShippingRateChange;
    private _scheduleShippingRateUpdate;
    private _syncCheckoutSessionShippingChange;
    private _getShippingOptionIdByRate;
    private _onCancel;
    private _onShippingRateChange;
    /** Confirm methods * */
    private _onConfirm;
    private _onCheckoutSessionConfirm;
    private _processCheckoutSessionAdditionalAction;
    private _getStripeCheckoutActionsOrThrow;
    private _syncCheckoutSession;
    private _updateShippingAndBillingAddress;
    private _mapShippingAddress;
    private _mapBillingAddress;
    private _processAdditionalAction;
    private _confirmStripePaymentOrThrow;
    private _completeCheckoutFlow;
    private _getPaymentPayload;
    /** Utils * */
    private _shouldRequireShippingAddress;
    private _isCheckoutSessionExperimentOn;
    private _isCheckoutSessionTokenMissing;
    private _isCheckoutSessionMethod;
    private _isCheckoutSessionToken;
    private _loadCheckoutSessionPaymentMethod;
    private _updateDisplayedPrice;
    private _getCurrency;
    private _getTotalPrice;
    private _getAvailableCountries;
    private _getAvailableShippingOptions;
    private _getStripeShippingOption;
    private _handleShippingOptionChange;
    private _getAmountTransformer;
    private _toCents;
    private _toggleLoadingIndicator;
    private _getPaymentMethod;
}

declare class StripeBCPLinkCustomerStrategy implements CustomerStrategy {
    private paymentIntegrationService;
    private scriptLoader;
    private stripeIntegrationService;
    private loadingIndicator;
    private _stripeClient?;
    private _stripeElements?;
    private _stripeCheckout?;
    private _linkV2Element?;
    private _gatewayId?;
    private _amountTransformer?;
    private _onComplete?;
    private _onReady?;
    private _filterAvailableShippingOptions?;
    private _loadingIndicatorContainer?;
    private _captureMethod?;
    private _currencyCode?;
    private _cachedMethodId?;
    private _pendingShippingRateUpdate;
    constructor(paymentIntegrationService: PaymentIntegrationService, scriptLoader: StripeScriptLoader, stripeIntegrationService: StripeIntegrationService, loadingIndicator: LoadingIndicator);
    initialize(options: CustomerInitializeOptions & WithStripeBCPCustomerInitializeOptions): Promise<void>;
    signIn(): Promise<void>;
    signOut(): Promise<void>;
    executePaymentMethodCheckout(): Promise<void>;
    deinitialize(): Promise<void>;
    private _mountExpressCheckoutElement;
    private _mountCheckoutSessionExpressCheckoutElement;
    private _getExpressCheckoutPaymentMethods;
    /** Events * */
    private _initializeEvents;
    private _onShippingAddressChange;
    private _mapPartialShippingAddress;
    private _initializeCheckoutSessionShippingEvents;
    private _onCheckoutSessionShippingAddressChange;
    private _onCheckoutSessionShippingRateChange;
    private _scheduleShippingRateUpdate;
    private _syncCheckoutSessionShippingChange;
    private _getShippingOptionIdByRate;
    private _onCancel;
    private _onShippingRateChange;
    /** Confirm methods * */
    private _onConfirm;
    private _onCheckoutSessionConfirm;
    private _processCheckoutSessionAdditionalAction;
    private _getStripeCheckoutActionsOrThrow;
    private _syncCheckoutSession;
    private _updateShippingAndBillingAddress;
    private _mapShippingAddress;
    private _mapBillingAddress;
    private _processAdditionalAction;
    private _confirmStripePaymentOrThrow;
    private _completeCheckoutFlow;
    private _getPaymentPayload;
    /** Utils * */
    private _shouldRequireShippingAddress;
    private _updateDisplayedPrice;
    private _getCheckoutSessionToken;
    private _isCheckoutSessionTokenMissing;
    private _isCheckoutSessionMethod;
    private _loadCheckoutSessionPaymentMethod;
    private _getCurrency;
    private _getTotalPrice;
    private _getAvailableCountries;
    private _getAvailableShippingOptions;
    private _getStripeShippingOption;
    private _handleShippingOptionChange;
    private _getAmountTransformer;
    private _toCents;
    private _toggleLoadingIndicator;
    private _getPaymentMethod;
}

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
declare interface StripeBCPPaymentInitializeOptions extends StripePaymentInitializeOptions {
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

declare interface WithStripeBCPCustomerInitializeOptions {
    sbcpayments?: StripeBCPCustomerInitializeOptions;
}

declare interface WithStripeBCPPaymentInitializeOptions {
    sbcpayments?: StripeBCPPaymentInitializeOptions;
}

