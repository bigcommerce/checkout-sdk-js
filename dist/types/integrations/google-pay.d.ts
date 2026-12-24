import { AddressRequestBody } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { AddressRequestBody as AddressRequestBody_2 } from '@bigcommerce/checkout-sdk/wallet-button-integration';
import { BigCommercePaymentsIntent } from '@bigcommerce/checkout-sdk/bigcommerce-payments-utils';
import { BillingAddressRequestBody } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { BrowserInfo } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { BuyNowCartRequestBody } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CheckoutButtonInitializeOptions } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CheckoutButtonStrategy } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CheckoutButtonStrategyFactory } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CustomerInitializeOptions } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CustomerStrategy } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { CustomerStrategyFactory } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { ExecutePaymentMethodCheckoutOptions } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { FormPoster } from '@bigcommerce/form-poster';
import { HostedInstrument } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { Omit as Omit_2 } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { OrderPaymentRequestBody } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { OrderRequestBody } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentInitializeOptions } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentIntegrationSelectors } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentIntegrationService } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentMethod } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentRequestOptions } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentStrategy } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentStrategyFactory } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PayPalCommerceIntent } from '@bigcommerce/checkout-sdk/paypal-commerce-utils';
import { RedirectToCheckoutUrlInputData } from '@bigcommerce/checkout-sdk/wallet-button-integration';
import { RequestSender } from '@bigcommerce/request-sender';
import { ResolvableModule } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { ScriptLoader } from '@bigcommerce/script-loader';
import { ShippingAddressUpdateResult } from '@bigcommerce/checkout-sdk/wallet-button-integration';
import { ShippingLineItem } from '@bigcommerce/checkout-sdk/wallet-button-integration';
import { ShippingOption } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { WalletButtonIntegrationService } from '@bigcommerce/checkout-sdk/wallet-button-integration';
import { WalletPaymentButtonStrategyFactory } from '@bigcommerce/checkout-sdk/wallet-button-integration';

declare enum CallbackIntentsType {
    OFFER = "OFFER",
    PAYMENT_AUTHORIZATION = "PAYMENT_AUTHORIZATION",
    SHIPPING_ADDRESS = "SHIPPING_ADDRESS",
    SHIPPING_OPTION = "SHIPPING_OPTION"
}

declare enum CallbackTriggerType {
    INITIALIZE = "INITIALIZE",
    SHIPPING_OPTION = "SHIPPING_OPTION",
    SHIPPING_ADDRESS = "SHIPPING_ADDRESS",
    OFFER = "OFFER"
}

export declare const createGooglePayAdyenV2ButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayAdyenV2CustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayAdyenV2PaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayAdyenV3ButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayAdyenV3CustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayAdyenV3PaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayAuthorizeDotNetButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayAuthorizeDotNetCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayAuthorizeNetPaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayBigCommercePaymentsButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayBigCommercePaymentsCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayBigCommercePaymentsPaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayBigCommercePaymentsWalletStrategy: ResolvableModule<WalletPaymentButtonStrategyFactory<GooglePayWalletStrategy>, {
id: string;
}>;

export declare const createGooglePayBnzCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayBraintreeButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayBraintreeCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayBraintreePaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayBraintreeWalletStrategy: ResolvableModule<WalletPaymentButtonStrategyFactory<GooglePayWalletStrategy>, {
id: string;
}>;

export declare const createGooglePayCheckoutComButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayCheckoutComCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayCheckoutComPaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayCybersourceButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayCybersourceCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayCybersourcePaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayOrbitalButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayOrbitalCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayOrbitalPaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayPayPalCommerceButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayPayPalCommerceCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayPayPalCommerceWalletStrategy: ResolvableModule<WalletPaymentButtonStrategyFactory<GooglePayWalletStrategy>, {
id: string;
}>;

export declare const createGooglePayPPCPPaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayStripeButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayStripeCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayStripePaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayStripeUpeCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayTdOnlineMartButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayTdOnlineMartCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayTdOnlineMartPaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

export declare const createGooglePayWorldpayAccessButtonStrategy: ResolvableModule<CheckoutButtonStrategyFactory<GooglePayButtonStrategy>, {
id: string;
}>;

export declare const createGooglePayWorldpayAccessCustomerStrategy: ResolvableModule<CustomerStrategyFactory<GooglePayCustomerStrategy>, {
id: string;
}>;

export declare const createGooglePayWorldpayAccessPaymentStrategy: ResolvableModule<PaymentStrategyFactory<GooglePayPaymentStrategy>, {
id: string;
}>;

declare enum ErrorReasonType {
    OFFER_INVALID = "OFFER_INVALID",
    PAYMENT_DATA_INVALID = "PAYMENT_DATA_INVALID",
    SHIPPING_ADDRESS_INVALID = "SHIPPING_ADDRESS_INVALID",
    SHIPPING_ADDRESS_UNSERVICEABLE = "SHIPPING_ADDRESS_UNSERVICEABLE",
    SHIPPING_OPTION_INVALID = "SHIPPING_OPTION_INVALID",
    OTHER_ERROR = "OTHER_ERROR"
}

declare interface ExtraPaymentData {
    deviceSessionId?: string;
    browser_info?: BrowserInfo;
    shouldSaveInstrument?: boolean;
}

declare type FundingType = string[];

declare interface GooglePayAdyenV2InitializationData extends GooglePayBaseInitializationData {
    originKey?: string;
    clientKey?: string;
    environment?: string;
    prefillCardHolderName?: boolean;
    paymentMethodsResponse: object;
}

declare interface GooglePayAdyenV3InitializationData extends GooglePayBaseInitializationData {
    clientKey: string;
    environment?: string;
    prefillCardHolderName?: boolean;
    paymentMethodsResponse: object;
}

declare type GooglePayAuthMethod = 'PAN_ONLY' | 'CRYPTOGRAM_3DS';

declare interface GooglePayAuthorizeNetInitializationData extends GooglePayBaseInitializationData {
    paymentGatewayId: string;
}

declare interface GooglePayBaseCardPaymentMethod extends GooglePayPaymentMethod<GooglePayCardParameters> {
    type: 'CARD';
    parameters: GooglePayCardParameters;
}

declare interface GooglePayBaseInitializationData {
    card_information?: {
        type: string;
        number: string;
        bin?: string;
        isNetworkTokenized?: boolean;
    };
    gateway: string;
    gatewayMerchantId?: string;
    googleMerchantId: string;
    googleMerchantName: string;
    isThreeDSecureEnabled: boolean;
    nonce?: string;
    platformToken: string;
    storeCountry?: string;
    buyerCountry?: string;
    isWebViewExperimentOn?: boolean;
    isPlaceOrderInModalExperimentOn?: boolean;
}

declare interface GooglePayBigCommercePaymentsInitializationData extends GooglePayBaseInitializationData {
    merchantId?: string;
    clientId: string;
    attributionId?: string;
    availableAlternativePaymentMethods: FundingType;
    buttonStyle?: PayPalButtonStyleOptions;
    buyerCountry?: string;
    clientToken?: string;
    enabledAlternativePaymentMethods: FundingType;
    isDeveloperModeApplicable?: boolean;
    intent?: BigCommercePaymentsIntent;
    isHostedCheckoutEnabled?: boolean;
    isPayPalCreditAvailable?: boolean;
    isVenmoEnabled?: boolean;
    isGooglePayEnabled?: boolean;
    orderId?: string;
    shouldRenderFields?: boolean;
    paymentButtonStyles?: Record<string, PayPalButtonStyleOptions>;
}

declare interface GooglePayBraintreeGatewayParameters extends GooglePayGatewayBaseParameters {
    'braintree:apiVersion'?: string;
    'braintree:authorizationFingerprint'?: string;
    'braintree:merchantId'?: string;
    'braintree:sdkVersion'?: string;
}

declare type GooglePayButtonColor = 'default' | 'black' | 'white';

declare interface GooglePayButtonInitializeOptions {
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
    filterAvailableShippingOptions?: (shippingOptions: ShippingOption[]) => Promise<ShippingOption[]>;
    /**
     * A callback that gets called when GooglePay fails to initialize or
     * selects a payment option.
     *
     * @param error - The error object describing the failure.
     */
    onError?(error: Error): void;
}

declare interface GooglePayButtonOptions {
    onClick: (event: MouseEvent) => Promise<void>;
    allowedPaymentMethods: [GooglePayBaseCardPaymentMethod];
    buttonColor?: GooglePayButtonColor;
    buttonSizeMode?: GooglePayButtonSizeMode;
    buttonType?: GooglePayButtonType;
}

declare type GooglePayButtonSizeMode = 'static' | 'fill';

declare class GooglePayButtonStrategy implements CheckoutButtonStrategy {
    private _paymentIntegrationService;
    private _googlePayPaymentProcessor;
    private _paymentButton?;
    private _methodId?;
    private _buyNowCart?;
    private _currencyCode?;
    private _buyNowInitializeOptions?;
    private _countryCode?;
    private _shouldPayImmediately;
    private _placeOrderError?;
    private _paymentStrategy;
    private _loadingIndicator;
    private _loadingIndicatorContainer?;
    constructor(_paymentIntegrationService: PaymentIntegrationService, _googlePayPaymentProcessor: GooglePayPaymentProcessor, paymentStrategy?: GooglePayPaymentStrategy);
    initialize(options: CheckoutButtonInitializeOptions & WithGooglePayButtonInitializeOptions): Promise<void>;
    deinitialize(): Promise<void>;
    private _handleClick;
    private _interactWithPaymentSheet;
    private _processPaymentSheetResponse;
    private _toggleLoadingIndicator;
    private _getGooglePayClientOptions;
    private _createBuyNowCartOrThrow;
    private _getBuyNowTransactionInfo;
    private _getTransactionInfo;
    private _getMethodOrThrow;
    private _getCurrencyCodeOrThrow;
}

declare type GooglePayButtonType = 'book' | 'buy' | 'checkout' | 'donate' | 'order' | 'pay' | 'plain' | 'subscribe' | 'long' | 'short';

declare interface GooglePayBuyNowInitializeOptions {
    getBuyNowCartRequestBody?(): BuyNowCartRequestBody;
}

declare interface GooglePayCardData extends GooglePayPaymentMethodData<GooglePayCardInfo> {
    type: 'CARD';
}

declare interface GooglePayCardDataResponse extends GooglePayPaymentDataResponse<GooglePayCardInfo> {
    paymentMethodData: GooglePayCardData;
}

declare interface GooglePayCardInfo {
    cardNetwork: GooglePayCardNetwork;
    cardDetails: string;
    billingAddress?: GooglePayFullBillingAddress;
}

declare enum GooglePayCardNetwork {
    AMEX = "AMEX",
    DISCOVER = "DISCOVER",
    INTERAC = "INTERAC",
    JCB = "JCB",
    MC = "MASTERCARD",
    VISA = "VISA"
}

declare interface GooglePayCardParameters {
    allowedAuthMethods: GooglePayAuthMethod[];
    allowedCardNetworks: GooglePayCardNetwork[];
    billingAddressRequired?: boolean;
    billingAddressParameters?: {
        format?: 'MIN' | 'FULL';
        phoneNumberRequired?: boolean;
    };
}

declare interface GooglePayCardPaymentMethod extends GooglePayBaseCardPaymentMethod {
    tokenizationSpecification: {
        type: 'PAYMENT_GATEWAY';
        parameters: GooglePayGatewayParameters;
    };
}

declare interface GooglePayCheckoutComInitializationData extends GooglePayBaseInitializationData {
    checkoutcomkey: string;
}

declare interface GooglePayCustomerInitializeOptions {
    /**
     * This container is used to set an event listener, provide an element ID if you want users to be able to launch
     * the GooglePay wallet modal by clicking on a button. It should be an HTML element.
     */
    container: string;
    /**
     * All Google Pay payment buttons exist in two styles: dark (default) and light.
     * To provide contrast, use dark buttons on light backgrounds and light buttons on dark or colorful backgrounds.
     */
    buttonColor?: GooglePayButtonColor;
    /**
     * Variant buttons:
     * book: The "Book with Google Pay" payment button.
     * buy: The "Buy with Google Pay" payment button.
     * checkout: The "Checkout with Google Pay" payment button.
     * donate: The "Donate with Google Pay" payment button.
     * order: The "Order with Google Pay" payment button.
     * pay: The "Pay with Google Pay" payment button.
     * plain: The Google Pay payment button without the additional text (default).
     * subscribe: The "Subscribe with Google Pay" payment button.
     *
     * Note: "long" and "short" button types have been renamed to "buy" and "plain", but are still valid button types
     * for backwards compatability.
     */
    buttonType?: GooglePayButtonType;
    /**
     * When enabled, the payment is submitted straight after the shopper confirms
     * the Google Pay payment sheet, instead of redirecting them to the payment step.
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
    filterAvailableShippingOptions?: (shippingOptions: ShippingOption[]) => Promise<ShippingOption[]>;
    /**
     * A callback that gets called when GooglePay fails to initialize or
     * selects a payment option.
     *
     * @param error - The error object describing the failure.
     */
    onError?(error: Error): void;
    /**
     * Callback that get called on wallet button click
     */
    onClick?(): void;
}

declare class GooglePayCustomerStrategy implements CustomerStrategy {
    private _paymentIntegrationService;
    private _googlePayPaymentProcessor;
    private _paymentButton?;
    private _methodId?;
    private _shouldPayImmediately;
    private _placeOrderError?;
    private _paymentStrategy;
    private _loadingIndicator;
    private _loadingIndicatorContainer?;
    constructor(_paymentIntegrationService: PaymentIntegrationService, _googlePayPaymentProcessor: GooglePayPaymentProcessor, paymentStrategy?: GooglePayPaymentStrategy);
    initialize(options?: CustomerInitializeOptions & WithGooglePayCustomerInitializeOptions): Promise<void>;
    signIn(): Promise<void>;
    signOut(): Promise<void>;
    executePaymentMethodCheckout(options?: ExecutePaymentMethodCheckoutOptions): Promise<void>;
    deinitialize(): Promise<void>;
    private _getGooglePayClientOptions;
    private _addPaymentButton;
    private _handleClick;
    private _interactWithPaymentSheet;
    private _processPaymentSheetResponse;
    private _toggleLoadingIndicator;
    private _getMethodId;
}

declare interface GooglePayError {
    message: string;
    reason: ErrorReasonType;
    intent: CallbackTriggerType;
}

declare interface GooglePayFullBillingAddress extends GooglePayMinBillingAddress {
    address1: string;
    address2: string;
    address3: string;
    locality: string;
    administrativeArea: string;
    sortingCode: string;
}

declare class GooglePayGateway {
    private _gatewayIdentifier;
    private _paymentIntegrationService;
    private _getPaymentMethodFn?;
    private _isBuyNowFlow;
    private _shouldRequestShipping;
    private _currencyCode?;
    private _currencyService?;
    private _isWebViewExperimentOn;
    private _filterAvailableShippingOptions?;
    constructor(_gatewayIdentifier: string, _paymentIntegrationService: PaymentIntegrationService);
    mapToShippingAddressRequestBody({ shippingAddress, }: GooglePayCardDataResponse): AddressRequestBody | undefined;
    mapToBillingAddressRequestBody(response: GooglePayCardDataResponse): BillingAddressRequestBody | undefined;
    mapToExternalCheckoutData(response: GooglePayCardDataResponse): Promise<GooglePaySetExternalCheckoutData>;
    getRequiredData(): Promise<GooglePayRequiredPaymentData>;
    getCallbackIntents(): CallbackIntentsType[];
    getCallbackTriggers(): Record<string, CallbackTriggerType[]>;
    getNonce(methodId: string): Promise<string>;
    extraPaymentData(_paymentData?: OrderPaymentRequestBody['paymentData']): Promise<undefined | ExtraPaymentData>;
    getMerchantInfo(): GooglePayMerchantInfo;
    getTransactionInfo(): GooglePayTransactionInfo;
    isWebViewWithRestrictions(): boolean;
    setIsWebViewExperimentOn(isWebViewExperimentOn: boolean): void;
    setFilterAvailableShippingOptions(filterAvailableShippingOptions?: (shippingOptions: ShippingOption[]) => Promise<ShippingOption[]>): void;
    getPaymentGatewayParameters(): Promise<GooglePayGatewayParameters> | GooglePayGatewayParameters;
    getCardParameters(): GooglePayCardParameters;
    initialize(getPaymentMethod: () => PaymentMethod<GooglePayInitializationData>, isBuyNowFlow?: boolean, currencyCode?: string): Promise<void>;
    handleShippingAddressChange(shippingAddress?: GooglePayFullBillingAddress): Promise<ShippingOptionParameters | undefined>;
    handleShippingOptionChange(optionId: string): Promise<PaymentIntegrationSelectors | undefined>;
    getTotalPrice(): string;
    handleCoupons(offerData: IntermediatePaymentData['offerData']): Promise<HandleCouponsOut>;
    getAppliedCoupons(): GooglePayPaymentDataRequest['offerInfo'];
    applyCoupon(code: string): Promise<GooglePayError | void>;
    setShouldRequestShipping(isRequired: boolean): void;
    protected getGooglePayInitializationData(): GooglePayInitializationData;
    protected getPaymentMethod(): PaymentMethod<GooglePayInitializationData>;
    protected getGatewayIdentifier(): string;
    protected setGatewayIdentifier(gateway?: string): void;
    private _isShippingAddressRequired;
    private _mapToAddressRequestBody;
    private _getCurrencyCodeOrThrow;
    private _getGooglePayShippingOption;
}

declare interface GooglePayGatewayBaseParameters {
    gateway: string;
}

declare interface GooglePayGatewayBaseRequest {
    apiVersion: 2;
    apiVersionMinor: 0;
}

declare type GooglePayGatewayBaseResponse = GooglePayGatewayBaseRequest;

declare type GooglePayGatewayParameters = GooglePayRegularGatewayParameters | GooglePayStripeGatewayParameters | GooglePayBraintreeGatewayParameters;

declare type GooglePayInitializationData = GooglePayBaseInitializationData | GooglePayAdyenV2InitializationData | GooglePayAdyenV3InitializationData | GooglePayAuthorizeNetInitializationData | GooglePayStripeInitializationData | GooglePayCheckoutComInitializationData | GooglePayPayPalCommerceInitializationData | GooglePayBigCommercePaymentsInitializationData;

declare interface GooglePayIsReadyToPayRequest extends GooglePayGatewayBaseRequest {
    allowedPaymentMethods: [GooglePayBaseCardPaymentMethod];
}

declare interface GooglePayIsReadyToPayResponse {
    result: boolean;
}

/**
 * The recognized keys to pass the initialization options for Google Pay.
 */
declare enum GooglePayKey {
    ADYEN_V2 = "googlepayadyenv2",
    ADYEN_V3 = "googlepayadyenv3",
    AUTHORIZE_NET = "googlepayauthorizenet",
    BNZ = "googlepaybnz",
    BRAINTREE = "googlepaybraintree",
    PAYPAL_COMMERCE = "googlepaypaypalcommerce",
    BIGCOMMERCE_PAYMENTS = "googlepay_bigcommerce_payments",
    CHECKOUT_COM = "googlepaycheckoutcom",
    CYBERSOURCE_V2 = "googlepaycybersourcev2",
    ORBITAL = "googlepayorbital",
    STRIPE = "googlepaystripe",
    STRIPE_UPE = "googlepaystripeupe",
    STRIPE_OCS = "googlepaystripeocs",
    WORLDPAY_ACCESS = "googlepayworldpayaccess",
    TD_ONLINE_MART = "googlepaytdonlinemart"
}

declare interface GooglePaymentsClient {
    isReadyToPay(request: GooglePayIsReadyToPayRequest): Promise<GooglePayIsReadyToPayResponse>;
    createButton(options: GooglePayButtonOptions): HTMLElement;
    loadPaymentData(request: GooglePayPaymentDataRequest): Promise<GooglePayCardDataResponse>;
    prefetchPaymentData(request: GooglePayPaymentDataRequest): void;
}

declare interface GooglePayMerchantInfo {
    merchantName: string;
    merchantId: string;
    authJwt: string;
}

declare interface GooglePayMinBillingAddress {
    name: string;
    postalCode: string;
    countryCode: string;
    phoneNumber?: string;
}

declare type GooglePayPaymentDataChangedResponse = NewTransactionInfo & NewShippingOptionParameters & NewOfferInfo & {
    error?: GooglePayError;
};

declare interface GooglePayPaymentDataRequest extends GooglePayGatewayBaseRequest {
    allowedPaymentMethods: [GooglePayCardPaymentMethod];
    transactionInfo: GooglePayTransactionInfo;
    merchantInfo: GooglePayMerchantInfo;
    emailRequired?: boolean;
    shippingAddressRequired?: boolean;
    shippingAddressParameters?: {
        allowedCountryCodes?: string[];
        phoneNumberRequired?: boolean;
    };
    offerInfo?: Offers;
    shippingOptionRequired?: boolean;
    callbackIntents?: CallbackIntentsType[];
}

declare interface GooglePayPaymentDataResponse<T> extends GooglePayGatewayBaseResponse {
    paymentMethodData: GooglePayPaymentMethodData<T>;
    shippingAddress?: GooglePayFullBillingAddress;
    email?: string;
}

/**
 * A set of options that are required to initialize the GooglePay payment method
 *
 * If the customer chooses to pay with GooglePay, they will be asked to
 * enter their payment details via a modal. You can hook into events emitted by
 * the modal by providing the callbacks listed below.
 *
 * ```html
 * <!-- This is where the GooglePay button will be inserted -->
 * <div id="wallet-button"></div>
 * ```
 *
 * ```js
 * service.initializePayment({
 *     // Using GooglePay provided by Braintree as an example
 *     methodId: 'googlepaybraintree',
 *     googlepaybraintree: {
 *         walletButton: 'wallet-button'
 *     },
 * });
 * ```
 *
 * Additional event callbacks can be registered.
 *
 * ```js
 * service.initializePayment({
 *     methodId: 'googlepaybraintree',
 *     googlepaybraintree: {
 *         walletButton: 'wallet-button',
 *         onError(error) {
 *             console.log(error);
 *         },
 *         onPaymentSelect() {
 *             console.log('Selected');
 *         },
 *     },
 * });
 * ```
 *
 * Alternatively, a container-based Google Pay button can be rendered directly
 * in the payment step (replacing the Place Order button):
 *
 * ```js
 * service.initializePayment({
 *     methodId: 'googlepaybraintree',
 *     googlepaybraintree: {
 *         container: 'checkout-payment-continue',
 *         onInit(renderButton) {
 *             // Hide Place Order, then render the button once container is in DOM
 *             renderButton();
 *         },
 *         onError(error) {
 *             console.log(error);
 *         },
 *     },
 * });
 * ```
 */
declare interface GooglePayPaymentInitializeOptions {
    /**
     * A container for loading spinner.
     */
    loadingContainerId?: string;
    /**
     * This walletButton is used to set an event listener, provide an element ID if you want
     * users to be able to launch the GooglePay wallet modal by clicking on a button.
     * It should be an HTML element.
     */
    walletButton?: string;
    /**
     * The ID of the container element where the Google Pay button will be rendered.
     * When provided, a branded Google Pay button is created inside this container.
     * Clicking the button opens the Google Pay payment sheet and, on success, submits
     * the order and redirects to the order confirmation page directly — no separate
     * "Place Order" step is needed.
     */
    container?: string;
    /**
     * The color of the Google Pay button rendered into `container`.
     * Defaults to `'default'`.
     */
    buttonColor?: GooglePayButtonColor;
    /**
     * The size mode of the Google Pay button rendered into `container`.
     * Defaults to `'fill'`.
     */
    buttonSizeMode?: GooglePayButtonSizeMode;
    /**
     * The type/label of the Google Pay button rendered into `container`.
     * Defaults to `'pay'`.
     */
    buttonType?: GooglePayButtonType;
    /**
     * Called after the Google Pay processor is fully initialized, with a
     * `renderButton` function that — when invoked — creates the Google Pay
     * button inside `container`.  Use this callback to control timing: hide
     * the Place Order button first, then call `renderButton()` once the
     * container element is present in the DOM.
     *
     * Only used when `container` is provided.
     */
    onInit?(renderButton: () => void): void;
    /**
     * A callback that gets called when GooglePay fails to initialize or
     * selects a payment option.
     *
     * @param error - The error object describing the failure.
     */
    onError?(error: Error): void;
    /**
     * A callback that gets called when the customer selects a payment option.
     */
    onPaymentSelect?(): void;
    /**
     * A callback that returns the shopper's stored-instrument choices from the
     * checkout form. It is invoked when the shopper pays, not when the strategy
     * is initialized, so it always reflects the current state of the
     * "save payment method" checkbox.
     */
    getFieldsValues?(): HostedInstrument;
    onPaymentMethodSelectionReset?(): void;
}

declare interface GooglePayPaymentMethod<T> {
    type: string;
    parameters: T;
}

declare interface GooglePayPaymentMethodData<T> {
    description: string;
    tokenizationData: {
        type: 'PAYMENT_GATEWAY';
        token: string;
    };
    type: string;
    info: T;
}

declare interface GooglePayPaymentOptions {
    paymentDataCallbacks?: {
        onPaymentDataChanged(intermediatePaymentData: IntermediatePaymentData): onPaymentDataChangedOut;
    };
}

declare class GooglePayPaymentProcessor {
    private _scriptLoader;
    private _gateway;
    private _requestSender;
    private _formPoster;
    private _paymentsClient?;
    private _baseRequest;
    private _baseCardPaymentMethod?;
    private _cardPaymentMethod?;
    private _paymentDataRequest?;
    private _isReadyToPayRequest?;
    constructor(_scriptLoader: GooglePayScriptLoader, _gateway: GooglePayGateway, _requestSender: RequestSender, _formPoster: FormPoster);
    initialize(getPaymentMethod: () => PaymentMethod<GooglePayInitializationData>, googlePayPaymentOptions?: GooglePayPaymentOptions, isBuyNowFlow?: boolean, currencyCode?: string): Promise<void>;
    initializeWidget(): Promise<void>;
    getNonce(methodId: string): Promise<string>;
    extraPaymentData(paymentData?: OrderPaymentRequestBody['paymentData']): Promise<ExtraPaymentData | undefined>;
    addPaymentButton(containerId: string, options: Omit_2<GooglePayButtonOptions, 'allowedPaymentMethods'>): HTMLElement | undefined;
    showPaymentSheet(): Promise<GooglePayCardDataResponse>;
    setExternalCheckoutXhr(provider: string, response: GooglePayCardDataResponse, cartId?: string): Promise<void>;
    setExternalCheckoutForm(provider: string, response: GooglePayCardDataResponse, siteLink?: string): Promise<void>;
    mapToBillingAddressRequestBody(response: GooglePayCardDataResponse): BillingAddressRequestBody | undefined;
    mapToShippingAddressRequestBody(response: GooglePayCardDataResponse): AddressRequestBody | undefined;
    processAdditionalAction(error: unknown, methodId?: string): Promise<void>;
    signOut(providerId: string): Promise<void>;
    getCallbackTriggers(): Record<string, CallbackTriggerType[]>;
    setShouldRequestShipping(isRequired: boolean): void;
    handleShippingAddressChange(shippingAddress: GooglePayFullBillingAddress): Promise<ShippingOptionParameters | undefined>;
    handleShippingOptionChange(optionId: string): Promise<void>;
    handleCoupons(offerData: IntermediatePaymentData['offerData']): Promise<HandleCouponsOut>;
    getTotalPrice(): string;
    _setExternalCheckout(provider: string, response: GooglePayCardDataResponse, useFormPoster?: boolean, siteLink?: string, cartId?: string): Promise<void>;
    isWebViewWithRestrictions(): boolean;
    setIsWebViewExperimentOn(isWebViewExperimentOn: boolean): void;
    setFilterAvailableShippingOptions(filterAvailableShippingOptions?: (shippingOptions: ShippingOption[]) => Promise<ShippingOption[]>): void;
    private _prefetchGooglePaymentData;
    private _determineReadinessToPay;
    private _buildButtonPayloads;
    private _buildWidgetPayloads;
    private _getBaseCardPaymentMethod;
    private _getPaymentDataRequest;
    private _getIsReadyToPayRequest;
    private _getPaymentsClient;
    private _getOrThrow;
}

declare class GooglePayPaymentStrategy implements PaymentStrategy {
    protected _paymentIntegrationService: PaymentIntegrationService;
    protected _googlePayPaymentProcessor: GooglePayPaymentProcessor;
    private _loadingIndicator;
    private _loadingIndicatorContainer?;
    private _paymentButton?;
    private _clickListener?;
    private _methodId?;
    private _isDeinitializationBlocked;
    private _isContainerMode;
    private _getFieldsValues?;
    private _onPaymentMethodSelectionReset?;
    constructor(_paymentIntegrationService: PaymentIntegrationService, _googlePayPaymentProcessor: GooglePayPaymentProcessor);
    initialize(options?: PaymentInitializeOptions & WithGooglePayPaymentInitializeOptions): Promise<void>;
    execute({ payment }: OrderRequestBody): Promise<void>;
    finalize(options?: PaymentRequestOptions): Promise<void>;
    deinitialize(): Promise<void>;
    payWithSheetResponse(methodId: keyof WithGooglePayPaymentInitializeOptions, response: GooglePayCardDataResponse, { signOutOnFailure, cartId }?: {
        signOutOnFailure?: boolean;
        cartId?: string;
    }): Promise<void>;
    protected _handleSubmitPaymentFailure(error: unknown, methodId: string): Promise<void>;
    protected _addPaymentButton(walletButton: string, callbacks: Omit_2<GooglePayPaymentInitializeOptions, 'walletButton'>): void;
    protected _addPaymentButtonToContainer(googlePayOptions: GooglePayPaymentInitializeOptions): void;
    protected _handleContainerButtonClick(onError: GooglePayPaymentInitializeOptions['onError']): (event: MouseEvent) => Promise<void>;
    protected _handleClick({ onPaymentSelect, onError, }: Omit_2<GooglePayPaymentInitializeOptions, 'walletButton'>): (event: MouseEvent) => unknown;
    protected _interactWithPaymentSheetAndPay(): Promise<void>;
    protected _completeCheckoutFlow(): void;
    protected _getMethodId(): keyof WithGooglePayPaymentInitializeOptions;
    protected _getIsSignedInOrThrow(): Promise<boolean>;
    protected _handleOfferTrigger(offerData: IntermediatePaymentData['offerData']): Promise<Partial<HandleCouponsOut>>;
    protected _getGooglePayClientOptions(countryCode?: string): GooglePayPaymentOptions;
    private _runGooglePayWidgetInteractionWithErrorHandling;
    private _toggleBlockDeinitialization;
    private _toggleLoadingIndicator;
    private _signOutAfterFailedPayment;
    private _invalidateStalePaymentToken;
    private _forgetCheckout;
    private _isPlaceOrderInModalExperimentOn;
    private _isHandleUnsuccessful3dsCheckExperimentOn;
}

declare interface GooglePayPayPalCommerceInitializationData extends GooglePayBaseInitializationData {
    merchantId?: string;
    clientId: string;
    attributionId?: string;
    availableAlternativePaymentMethods: FundingType;
    buttonStyle?: PayPalButtonStyleOptions;
    buyerCountry?: string;
    clientToken?: string;
    enabledAlternativePaymentMethods: FundingType;
    isDeveloperModeApplicable?: boolean;
    intent?: PayPalCommerceIntent;
    isHostedCheckoutEnabled?: boolean;
    isPayPalCreditAvailable?: boolean;
    isVenmoEnabled?: boolean;
    isGooglePayEnabled?: boolean;
    orderId?: string;
    paymentButtonStyles?: Record<string, PayPalButtonStyleOptions>;
}

declare interface GooglePayRegularGatewayParameters extends GooglePayGatewayBaseParameters {
    gatewayMerchantId: string;
}

declare type GooglePayRequiredPaymentData = Pick<GooglePayPaymentDataRequest, 'emailRequired' | 'shippingAddressRequired' | 'shippingAddressParameters' | 'shippingOptionRequired'>;

declare class GooglePayScriptLoader {
    private _scriptLoader;
    private _paymentsClient?;
    private _window;
    constructor(_scriptLoader: ScriptLoader);
    getGooglePaymentsClient(testMode?: boolean, options?: GooglePayPaymentOptions): Promise<GooglePaymentsClient>;
}

declare interface GooglePaySetExternalCheckoutData {
    nonce: string;
    card_information: {
        type: string;
        number: string;
        bin?: string;
        isNetworkTokenized?: boolean;
    };
    cart_id?: string;
}

declare interface GooglePayStripeGatewayParameters extends GooglePayGatewayBaseParameters {
    'stripe:version'?: string;
    'stripe:publishableKey'?: string;
}

declare interface GooglePayStripeInitializationData extends GooglePayBaseInitializationData {
    stripeConnectedAccount: string;
    stripePublishableKey: string;
    stripeVersion: string;
    shopperLanguage: string;
}

declare interface GooglePayTransactionInfo {
    /** [!] Required for EEA countries */
    countryCode?: string;
    currencyCode: string;
    totalPriceStatus: TotalPriceStatusType;
    totalPrice: string;
}

declare interface GooglePayWalletGateway {
    initialize(paymentMethod: PaymentMethod<GooglePayInitializationData>, currencyCode: string): Promise<void>;
    getPaymentGatewayParameters(merchantInfo: GooglePayMerchantInfo, transactionInfo: GooglePayTransactionInfo): GooglePayGatewayParameters;
    getRedirectData(response: GooglePayCardDataResponse, cartId: string): Promise<GooglePayWalletRedirectData>;
    deinitialize(): Promise<void>;
}

declare interface GooglePayWalletInitializeOptions {
    cartId: string;
    currency: {
        code: string;
        /**
         * Used to format the total price shown on the payment sheet, e.g. 3 for KWD.
         */
        decimalPlaces: number;
    };
    amount: number;
    /**
     * Base64 encoded payment method returned by the wallet buttons GraphQL query.
     */
    initializationData: string;
    /**
     * Required by gateways that tokenize through their own client SDK (e.g. Braintree).
     */
    clientToken?: string;
    lineItems?: ShippingLineItem[];
    supportedShippingCountriesCodes?: string[];
    buttonColor?: GooglePayButtonColor;
    buttonType?: GooglePayButtonType;
    onAuthorizeError?(error: Error): void;
    onError?(error: Error): void;
    onEligibilityFailure?(): void;
}

declare type GooglePayWalletRedirectData = Omit<RedirectToCheckoutUrlInputData, 'cartEntityId'>;

declare class GooglePayWalletService {
    private walletButtonIntegrationService;
    private scriptLoader;
    private gateway;
    private formPoster;
    private baseRequest;
    private paymentsClient?;
    private baseCardPaymentMethod?;
    private paymentDataRequest?;
    private paymentButton?;
    private shippingContext?;
    private transactionInfo?;
    private shippingUpdateResult?;
    constructor(walletButtonIntegrationService: WalletButtonIntegrationService, scriptLoader: GooglePayScriptLoader, gateway: GooglePayWalletGateway, formPoster: FormPoster);
    /**
     *
     * Google Pay SDK methods
     *
     */
    initialize(paymentMethod: PaymentMethod<GooglePayInitializationData>, transactionInfo: GooglePayTransactionInfo, supportedShippingCountriesCodes?: string[], shippingContext?: GooglePayWalletShippingContext): Promise<void>;
    isReadyToPay(): Promise<boolean>;
    renderButton(containerId: string, options: Omit<GooglePayButtonOptions, 'allowedPaymentMethods'>): void;
    showPaymentSheet(): Promise<GooglePayCardDataResponse>;
    deinitialize(): Promise<void>;
    /**
     *
     * Payment tokenizing and redirect methods
     *
     */
    addBillingAddress(cartId: string, response: GooglePayCardDataResponse): Promise<void>;
    updateShippingAddress(cartId: string, address: AddressRequestBody_2, lineItems?: ShippingLineItem[], consignmentEntityId?: string): Promise<ShippingAddressUpdateResult | undefined>;
    selectShippingOption(cartId: string, consignmentEntityId: string, shippingOptionEntityId: string): Promise<ShippingAddressUpdateResult>;
    mapToShippingAddress(response: GooglePayCardDataResponse): AddressRequestBody_2 | undefined;
    redirectToCheckout(cartId: string, response: GooglePayCardDataResponse): Promise<void>;
    /**
     *
     * Utils methods
     *
     */
    /**
     * Follows the transport the mutation asked for. The method comes from GraphQL and is not checked
     * at runtime, so an unknown value fails instead of silently turning a POST into a navigation.
     */
    private handOffToCheckout;
    private mapToBillingAddress;
    private mapToAddressRequestBody;
    private getPaymentDataCallbacks;
    private handlePaymentDataChanged;
    private handleShippingAddressCallback;
    private handleShippingOptionCallback;
    private getShippingAddressCallbackResponse;
    private getNewTransactionInfo;
    private formatShippingTotalPrice;
    private getPreferredShippingOption;
    private mapToGooglePayShippingOption;
    private getShippingCallbackError;
    private getShippingErrorReason;
    private buildPaymentRequests;
    private isShippingRequired;
    private getMerchantInfo;
    private getPaymentsClientOrThrow;
    private getBaseCardPaymentMethodOrThrow;
    private getPaymentDataRequestOrThrow;
    private getOrThrow;
}

declare interface GooglePayWalletShippingContext {
    cartId: string;
    lineItems?: ShippingLineItem[];
    currencyDecimalPlaces: number;
}

declare class GooglePayWalletStrategy implements CheckoutButtonStrategy {
    private googlePayWalletService;
    private isPaymentInProgress;
    constructor(googlePayWalletService: GooglePayWalletService);
    initialize(options: CheckoutButtonInitializeOptions & WithGooglePayWalletInitializeOptions): Promise<void>;
    deinitialize(): Promise<void>;
    private handleClick;
    private parsePaymentMethod;
    private getTransactionInfo;
}

declare interface GoogleShippingOption {
    id: string;
    label?: string;
    description?: string;
}

declare interface HandleCouponsOut {
    newOfferInfo: GooglePayPaymentDataRequest['offerInfo'];
    error?: GooglePayError;
}

declare interface IntermediatePaymentData {
    callbackTrigger: CallbackTriggerType;
    shippingAddress: GooglePayFullBillingAddress;
    shippingOptionData: GoogleShippingOption;
    offerData: {
        redemptionCodes: string[];
    };
}

declare interface NewOfferInfo {
    newOfferInfo?: Offers;
}

declare interface NewShippingOptionParameters {
    newShippingOptionParameters?: ShippingOptionParameters;
}

declare interface NewTransactionInfo {
    newTransactionInfo: {
        currencyCode: string;
        totalPrice: string;
        totalPriceStatus: TotalPriceStatusType;
    };
}

declare interface OfferInfoItem {
    redemptionCode: string;
    description: string;
}

declare interface Offers {
    offers: OfferInfoItem[];
}

declare type onPaymentDataChangedOut = Promise<GooglePayPaymentDataChangedResponse | void>;

declare interface PayPalButtonStyleOptions {
    color?: StyleButtonColor;
    shape?: StyleButtonShape;
    height?: number;
    label?: StyleButtonLabel;
}

declare interface ShippingOptionParameters {
    defaultSelectedOptionId?: string;
    shippingOptions?: GoogleShippingOption[];
}

declare enum StyleButtonColor {
    gold = "gold",
    blue = "blue",
    silver = "silver",
    black = "black",
    white = "white"
}

declare enum StyleButtonLabel {
    paypal = "paypal",
    checkout = "checkout",
    buynow = "buynow",
    pay = "pay",
    installment = "installment"
}

declare enum StyleButtonShape {
    pill = "pill",
    rect = "rect"
}

declare enum TotalPriceStatusType {
    ESTIMATED = "ESTIMATED",
    FINAL = "FINAL",
    NOT_CURRENTLY_KNOWN = "NOT_CURRENTLY_KNOWN"
}

/**
 * The options that are required to initialize the GooglePay payment method.
 * They can be omitted unless you need to support GooglePay.
 */
declare type WithGooglePayButtonInitializeOptions = {
    [k in GooglePayKey]?: GooglePayButtonInitializeOptions;
};

/**
 * The options that are required to initialize the GooglePay payment method.
 * They can be omitted unless you need to support GooglePay.
 */
declare type WithGooglePayCustomerInitializeOptions = {
    [k in GooglePayKey]?: GooglePayCustomerInitializeOptions;
};

/**
 * The options that are required to initialize the GooglePay payment method.
 * They can be omitted unless you need to support GooglePay.
 */
declare type WithGooglePayPaymentInitializeOptions = {
    [k in GooglePayKey]?: GooglePayPaymentInitializeOptions;
};

declare interface WithGooglePayWalletInitializeOptions {
    braintreegooglepay?: GooglePayWalletInitializeOptions;
    bigcommerce_paymentsgooglepay?: GooglePayWalletInitializeOptions;
    paypalcommercegooglepay?: GooglePayWalletInitializeOptions;
}

