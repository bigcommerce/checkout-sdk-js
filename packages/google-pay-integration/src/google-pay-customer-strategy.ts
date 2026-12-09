import {
    CustomerInitializeOptions,
    CustomerStrategy,
    ExecutePaymentMethodCheckoutOptions,
    guard,
    InvalidArgumentError,
    NotImplementedError,
    NotInitializedError,
    NotInitializedErrorType,
    PaymentIntegrationService,
    PaymentMethod,
    PaymentMethodCancelledError,
    PaymentMethodFailedError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';

import GooglePayCustomerInitializeOptions, {
    WithGooglePayCustomerInitializeOptions,
} from './google-pay-customer-initialize-options';
import GooglePayPaymentProcessor from './google-pay-payment-processor';
import isGooglePayAdditionalActionRequiredError from './guards/is-google-pay-additional-action-required-error';
import isGooglePayErrorObject from './guards/is-google-pay-error-object';
import isGooglePayKey from './guards/is-google-pay-key';
import {
    ErrorReasonType,
    GooglePayCardDataResponse,
    GooglePayError,
    GooglePayInitializationData,
    GooglePayPaymentAuthorizationResult,
    GooglePayPaymentOptions,
    TotalPriceStatusType,
} from './types';

export default class GooglePayCustomerStrategy implements CustomerStrategy {
    protected _additionalActionResult?: Promise<boolean>;
    private _paymentButton?: HTMLElement;
    private _methodId?: keyof WithGooglePayCustomerInitializeOptions;
    private _onPaymentAuthorize?: GooglePayCustomerInitializeOptions['onPaymentAuthorize'];
    private _onPaymentAuthorizeError?: GooglePayCustomerInitializeOptions['onPaymentAuthorizeError'];
    private _hasPaymentAuthorizeFailed = false;

    constructor(
        protected _paymentIntegrationService: PaymentIntegrationService,
        protected _googlePayPaymentProcessor: GooglePayPaymentProcessor,
    ) {}

    async initialize(
        options?: CustomerInitializeOptions & WithGooglePayCustomerInitializeOptions,
    ): Promise<void> {
        if (!options?.methodId || !isGooglePayKey(options.methodId)) {
            throw new InvalidArgumentError(
                'Unable to proceed because "methodId" is not a valid key.',
            );
        }

        this._methodId = options.methodId;

        const googlePayOptions = options[this._getMethodId()];

        if (!googlePayOptions) {
            throw new InvalidArgumentError('Unable to proceed without valid options.');
        }

        let state = this._paymentIntegrationService.getState();
        let paymentMethod: PaymentMethod<GooglePayInitializationData>;

        try {
            paymentMethod = state.getPaymentMethodOrThrow(this._getMethodId());
        } catch {
            state = await this._paymentIntegrationService.loadPaymentMethod(this._getMethodId());
            paymentMethod = state.getPaymentMethodOrThrow(this._getMethodId());
        }

        try {
            this._googlePayPaymentProcessor.setIsWebViewExperimentOn(
                !!paymentMethod.initializationData?.isWebViewExperimentOn,
            );
            this._googlePayPaymentProcessor.setFilterAvailableShippingOptions(
                googlePayOptions.filterAvailableShippingOptions,
            );

            if (
                // TODO: PI-5805 temporarily hardcoded for testing, use paymentMethod.initializationData?.isPlaceOrderInModalExperimentOn
                true &&
                !this._googlePayPaymentProcessor.isWebViewWithRestrictions()
            ) {
                this._onPaymentAuthorize = googlePayOptions.onPaymentAuthorize;
                this._onPaymentAuthorizeError = googlePayOptions.onPaymentAuthorizeError;
            }

            this._googlePayPaymentProcessor.setShouldPlaceOrderInModal(!!this._onPaymentAuthorize);
            await this._googlePayPaymentProcessor.initialize(
                () =>
                    this._paymentIntegrationService
                        .getState()
                        .getPaymentMethodOrThrow<GooglePayInitializationData>(this._getMethodId()),
                this._getGooglePayClientOptions(paymentMethod.initializationData?.storeCountry),
            );
        } catch {
            return;
        }

        this._addPaymentButton(googlePayOptions);
    }

    signIn(): Promise<void> {
        return Promise.reject(
            new NotImplementedError(
                'In order to sign in via Google Pay, the shopper must click on "Google Pay" button.',
            ),
        );
    }

    async signOut(): Promise<void> {
        const providerId = this._paymentIntegrationService.getState().getPaymentId()?.providerId;

        if (providerId) {
            await this._googlePayPaymentProcessor.signOut(providerId);
        }
    }

    executePaymentMethodCheckout(options?: ExecutePaymentMethodCheckoutOptions): Promise<void> {
        options?.continueWithCheckoutCallback?.();

        return Promise.resolve();
    }

    deinitialize(): Promise<void> {
        this._paymentButton?.remove();
        this._paymentButton = undefined;
        this._methodId = undefined;
        this._onPaymentAuthorize = undefined;
        this._onPaymentAuthorizeError = undefined;
        this._hasPaymentAuthorizeFailed = false;
        this._additionalActionResult = undefined;

        return Promise.resolve();
    }

    protected async _placeOrder(
        methodId: keyof WithGooglePayCustomerInitializeOptions,
        isDeferred: boolean,
    ): Promise<void> {
        await this._paymentIntegrationService.submitOrder({ useStoreCredit: false });

        const nonce = await this._googlePayPaymentProcessor.getNonce(methodId);
        const extraData = await this._googlePayPaymentProcessor.extraPaymentData();
        const payment = { methodId, paymentData: { nonce, ...extraData } };

        try {
            await this._paymentIntegrationService.submitPayment(payment);
        } catch (error) {
            if (!isGooglePayAdditionalActionRequiredError(error)) {
                throw error;
            }

            const additionalAction = this._googlePayPaymentProcessor.processAdditionalAction(
                error,
                methodId,
            );

            if (isDeferred) {
                await additionalAction;
            } else {
                this._additionalActionResult = additionalAction.then(
                    () => true,
                    () => false,
                );
            }
        }
    }

    protected _getMethodId(): keyof WithGooglePayCustomerInitializeOptions {
        return guard(
            this._methodId,
            () => new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized),
        );
    }

    private _getGooglePayClientOptions(countryCode?: string): GooglePayPaymentOptions {
        if (this._googlePayPaymentProcessor.isWebViewWithRestrictions()) {
            return {};
        }

        return {
            paymentDataCallbacks: {
                onPaymentDataChanged: async ({
                    callbackTrigger,
                    shippingAddress,
                    shippingOptionData,
                    offerData,
                }) => {
                    const {
                        availableTriggers,
                        addressChangeTriggers,
                        shippingOptionsChangeTriggers,
                        offerChangeTriggers,
                    } = this._googlePayPaymentProcessor.getCallbackTriggers();

                    if (!availableTriggers.includes(callbackTrigger)) {
                        return;
                    }

                    const availableShippingOptions = addressChangeTriggers.includes(callbackTrigger)
                        ? await this._googlePayPaymentProcessor.handleShippingAddressChange(
                              shippingAddress,
                          )
                        : undefined;

                    if (shippingOptionsChangeTriggers.includes(callbackTrigger)) {
                        await this._googlePayPaymentProcessor.handleShippingOptionChange(
                            shippingOptionData.id,
                        );
                    }

                    const { newOfferInfo, error: couponsError } = offerChangeTriggers.includes(
                        callbackTrigger,
                    )
                        ? await this._googlePayPaymentProcessor.handleCoupons(offerData)
                        : {};

                    // We can add another errors if needed 'couponsError || shippingError || anotherError'
                    const error: GooglePayError | undefined = couponsError;

                    await this._paymentIntegrationService.loadCheckout();

                    const totalPrice = this._googlePayPaymentProcessor.getTotalPrice();
                    const { code: currencyCode } = this._paymentIntegrationService
                        .getState()
                        .getCartOrThrow().currency;

                    return {
                        newTransactionInfo: {
                            ...(countryCode && { countryCode }),
                            currencyCode,
                            totalPriceStatus: TotalPriceStatusType.FINAL,
                            totalPrice,
                        },
                        ...(availableShippingOptions && {
                            newShippingOptionParameters: availableShippingOptions,
                        }),
                        ...(newOfferInfo && {
                            newOfferInfo,
                        }),
                        ...(error && {
                            error,
                        }),
                    };
                },
                ...(this._onPaymentAuthorize && {
                    onPaymentAuthorized: async (response: GooglePayCardDataResponse) =>
                        this._handlePaymentAuthorized(response),
                }),
            },
        };
    }

    private async _handlePaymentAuthorized(
        response: GooglePayCardDataResponse,
    ): Promise<GooglePayPaymentAuthorizationResult> {
        const methodId = this._getMethodId();

        try {
            await this._updateAddresses(response);
            await this._googlePayPaymentProcessor.setExternalCheckoutXhr(methodId, response);
            await this._paymentIntegrationService.loadPaymentMethod(methodId);

            if (this._googlePayPaymentProcessor.requiresPaymentChallenge()) {
                this._additionalActionResult = this._placeOrder(methodId, true).then(
                    () => true,
                    () => false,
                );
            } else {
                await this._placeOrder(methodId, false);
            }

            return { transactionState: 'SUCCESS' };
        } catch {
            this._hasPaymentAuthorizeFailed = true;
            await this._signOutGuest();

            return {
                transactionState: 'ERROR',
                error: {
                    intent: 'PAYMENT_AUTHORIZATION',
                    message: 'Unable to place the order. Please try again.',
                    reason: ErrorReasonType.PAYMENT_DATA_INVALID,
                },
            };
        }
    }

    private async _signOutGuest(): Promise<void> {
        if (this._paymentIntegrationService.getState().getCustomer()?.isGuest) {
            await this._paymentIntegrationService.signOutCustomer();
        }
    }

    private async _updateAddresses(response: GooglePayCardDataResponse): Promise<void> {
        const billingAddress =
            this._googlePayPaymentProcessor.mapToBillingAddressRequestBody(response);
        const shippingAddress =
            this._googlePayPaymentProcessor.mapToShippingAddressRequestBody(response);

        if (billingAddress) {
            await this._paymentIntegrationService.updateBillingAddress(billingAddress);
        }

        if (shippingAddress) {
            await this._paymentIntegrationService.updateShippingAddress(shippingAddress);
        }
    }

    private _addPaymentButton({
        container,
        buttonColor,
        buttonType,
        onClick,
        onError,
    }: GooglePayCustomerInitializeOptions): void {
        this._paymentButton =
            this._paymentButton ??
            this._googlePayPaymentProcessor.addPaymentButton(container, {
                buttonColor: buttonColor ?? 'default',
                buttonType: buttonType ?? 'plain',
                onClick: this._handleClick(onError, onClick),
            });
    }

    private _handleClick(
        onError: GooglePayCustomerInitializeOptions['onError'],
        onClick: GooglePayCustomerInitializeOptions['onClick'],
    ): (event: MouseEvent) => Promise<void> {
        return async (event: MouseEvent) => {
            event.preventDefault();
            this._hasPaymentAuthorizeFailed = false;
            this._additionalActionResult = undefined;

            if (onClick && typeof onClick === 'function') {
                onClick();
            }

            // TODO: Dispatch Widget Actions
            try {
                await this._googlePayPaymentProcessor.initializeWidget();
                await this._interactWithPaymentSheet();
            } catch (error) {
                let err: unknown = error;

                if (isGooglePayErrorObject(error)) {
                    if (error.statusCode === 'CANCELED') {
                        if (this._hasPaymentAuthorizeFailed) {
                            this._onPaymentAuthorizeError?.();
                        }

                        throw new PaymentMethodCancelledError();
                    }

                    err = new PaymentMethodFailedError(JSON.stringify(error));
                }

                onError?.(
                    new PaymentMethodFailedError(
                        'An error occurred while requesting your Google Pay payment details.',
                    ),
                );

                throw err;
            }
        };
    }

    private async _interactWithPaymentSheet(): Promise<void> {
        const response = await this._googlePayPaymentProcessor.showPaymentSheet();

        if (this._onPaymentAuthorize) {
            if (this._additionalActionResult && !(await this._additionalActionResult)) {
                await this._signOutGuest();
                this._onPaymentAuthorizeError?.();

                throw new PaymentMethodFailedError('Unable to place the order. Please try again.');
            }

            this._onPaymentAuthorize(
                this._paymentIntegrationService.getState().getOrder()?.orderId,
            );

            return;
        }

        const siteLink =
            window.location.pathname === '/embedded-checkout'
                ? this._paymentIntegrationService.getState().getStoreConfigOrThrow().links.siteLink
                : undefined;

        await this._updateAddresses(response);

        await this._googlePayPaymentProcessor.setExternalCheckoutForm(
            this._getMethodId(),
            response,
            siteLink,
        );
    }
}
