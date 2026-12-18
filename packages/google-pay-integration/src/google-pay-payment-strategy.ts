import {
    guard,
    HostedInstrument,
    InvalidArgumentError,
    MissingDataError,
    MissingDataErrorType,
    NotInitializedError,
    NotInitializedErrorType,
    Omit,
    OrderFinalizationNotRequiredError,
    OrderRequestBody,
    PaymentArgumentInvalidError,
    PaymentInitializeOptions,
    PaymentIntegrationService,
    PaymentMethodBankDeclinedAuthenticationError,
    PaymentMethodCancelledError,
    PaymentMethodFailedError,
    PaymentRequestOptions,
    PaymentStatusTypes,
    PaymentStrategy,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { DEFAULT_CONTAINER_STYLES, LoadingIndicator } from '@bigcommerce/checkout-sdk/ui';
import { isExperimentEnabled } from '@bigcommerce/checkout-sdk/utility';

import GooglePayPaymentInitializeOptions, {
    WithGooglePayPaymentInitializeOptions,
} from './google-pay-payment-initialize-options';
import GooglePayPaymentProcessor from './google-pay-payment-processor';
import isGooglePayErrorObject from './guards/is-google-pay-error-object';
import isGooglePayKey from './guards/is-google-pay-key';
import {
    CallbackTriggerType,
    ErrorReasonType,
    GooglePayCardDataResponse,
    GooglePayError,
    GooglePayInitializationData,
    GooglePayPaymentOptions,
    HandleCouponsOut,
    IntermediatePaymentData,
    TotalPriceStatusType,
} from './types';

export default class GooglePayPaymentStrategy implements PaymentStrategy {
    private _loadingIndicator: LoadingIndicator;
    private _loadingIndicatorContainer?: string;
    private _paymentButton?: HTMLElement;
    private _clickListener?: (event: MouseEvent) => unknown;
    private _methodId?: keyof WithGooglePayPaymentInitializeOptions;
    private _isDeinitializationBlocked = false;
    private _isContainerMode = false;
    private _getFieldsValues?: () => HostedInstrument;
    private _onPaymentMethodSelectionReset?: () => void;

    constructor(
        protected _paymentIntegrationService: PaymentIntegrationService,
        protected _googlePayPaymentProcessor: GooglePayPaymentProcessor,
    ) {
        this._loadingIndicator = new LoadingIndicator({
            containerStyles: DEFAULT_CONTAINER_STYLES,
        });
    }

    async initialize(
        options?: PaymentInitializeOptions & WithGooglePayPaymentInitializeOptions,
    ): Promise<void> {
        if (!options?.methodId || !isGooglePayKey(options.methodId)) {
            throw new InvalidArgumentError(
                'Unable to proceed because "methodId" is not a valid key.',
            );
        }

        this._methodId = options.methodId;

        const googlePayOptions = options[this._getMethodId()];

        if (!googlePayOptions?.walletButton && !googlePayOptions?.container) {
            throw new InvalidArgumentError('Unable to proceed without valid options.');
        }

        const {
            walletButton,
            loadingContainerId,
            container,
            buttonColor,
            buttonSizeMode,
            buttonType,
            onInit,
            getFieldsValues,
            ...callbacks
        } = googlePayOptions;

        this._loadingIndicatorContainer = loadingContainerId;
        this._getFieldsValues = getFieldsValues;
        this._onPaymentMethodSelectionReset = callbacks.onPaymentMethodSelectionReset;

        await this._paymentIntegrationService.loadPaymentMethod(this._getMethodId());

        const paymentMethod = this._paymentIntegrationService
            .getState()
            .getPaymentMethodOrThrow<GooglePayInitializationData>(this._getMethodId());

        this._googlePayPaymentProcessor.setIsWebViewExperimentOn(
            !!paymentMethod.initializationData?.isWebViewExperimentOn,
        );
        await this._googlePayPaymentProcessor.initialize(
            () => paymentMethod,
            this._getGooglePayClientOptions(paymentMethod.initializationData?.storeCountry),
        );

        if (container) {
            this._isContainerMode = true;

            const renderButton = () => this._addPaymentButtonToContainer(googlePayOptions);

            if (onInit) {
                onInit(renderButton);
            } else {
                renderButton();
            }
        } else {
            this._addPaymentButton(walletButton!, callbacks);
        }
    }

    async execute({ payment }: OrderRequestBody): Promise<void> {
        if (!payment?.methodId) {
            throw new PaymentArgumentInvalidError(['payment']);
        }

        await this._paymentIntegrationService.submitOrder();

        const nonce = await this._googlePayPaymentProcessor.getNonce(payment.methodId);
        const extraData = await this._googlePayPaymentProcessor.extraPaymentData(
            payment.paymentData,
        );

        try {
            await this._paymentIntegrationService.submitPayment({
                ...payment,
                paymentData: { nonce, ...extraData },
            });
        } catch (error) {
            await this._handleSubmitPaymentFailure(error, payment.methodId);
        }
    }

    async finalize(options?: PaymentRequestOptions): Promise<void> {
        const { methodId } = options ?? {};

        if (!this._isHandleUnsuccessful3dsCheckExperimentOn()) {
            return Promise.reject(new OrderFinalizationNotRequiredError());
        }

        const state = this._paymentIntegrationService.getState();
        const order = state.getOrder();
        const status = state.getPaymentStatus();

        if (
            order &&
            (status === PaymentStatusTypes.FINALIZE || status === PaymentStatusTypes.INITIALIZE)
        ) {
            if (methodId) {
                await this._invalidateStalePaymentToken(methodId);

                if (this._isPlaceOrderInModalExperimentOn(methodId)) {
                    await this._forgetCheckout(methodId);
                }
            }

            throw new PaymentMethodBankDeclinedAuthenticationError();
        }

        return Promise.reject(new OrderFinalizationNotRequiredError());
    }

    deinitialize(): Promise<void> {
        if (this._isDeinitializationBlocked) {
            return Promise.resolve();
        }

        if (this._isContainerMode) {
            this._paymentButton?.remove();
        } else if (this._clickListener) {
            this._paymentButton?.removeEventListener('click', this._clickListener);
        }

        this._paymentButton = undefined;
        this._clickListener = undefined;
        this._methodId = undefined;
        this._isContainerMode = false;

        return Promise.resolve();
    }

    async payWithSheetResponse(
        methodId: keyof WithGooglePayPaymentInitializeOptions,
        response: GooglePayCardDataResponse,
        { signOutOnFailure = false, cartId }: { signOutOnFailure?: boolean; cartId?: string } = {},
    ): Promise<void> {
        this._methodId = methodId;

        await this._googlePayPaymentProcessor.setExternalCheckoutXhr(methodId, response, cartId);

        await this._paymentIntegrationService.loadPaymentMethod(methodId);

        const freshPaymentMethod = this._paymentIntegrationService
            .getState()
            .getPaymentMethodOrThrow<GooglePayInitializationData>(methodId);

        await this._googlePayPaymentProcessor.initialize(() => freshPaymentMethod);

        try {
            await this.execute({
                useStoreCredit: false,
                payment: {
                    methodId,
                    paymentData: this._getFieldsValues?.() ?? {},
                },
            });

            this._completeCheckoutFlow();
        } catch (error) {
            await this._paymentIntegrationService.loadCheckout();

            if (signOutOnFailure) {
                await this._signOutAfterFailedPayment();
            }

            throw error;
        }
    }

    protected async _handleSubmitPaymentFailure(error: unknown, methodId: string): Promise<void> {
        const isHandleUnsuccessful3dsCheckExperimentOn =
            this._isHandleUnsuccessful3dsCheckExperimentOn();
        const isPlaceOrderInModalExperimentOn = this._isPlaceOrderInModalExperimentOn(methodId);

        try {
            await this._googlePayPaymentProcessor.processAdditionalAction(error, methodId);
        } catch (additionalActionError) {
            if (isHandleUnsuccessful3dsCheckExperimentOn) {
                await this._invalidateStalePaymentToken(methodId);

                if (isPlaceOrderInModalExperimentOn) {
                    await this._forgetCheckout(methodId);
                }
            }

            throw additionalActionError;
        }
    }

    protected _addPaymentButton(
        walletButton: string,
        callbacks: Omit<GooglePayPaymentInitializeOptions, 'walletButton'>,
    ): void {
        if (this._paymentButton) {
            return;
        }

        const paymentButton = document.getElementById(walletButton);

        if (!paymentButton) {
            throw new InvalidArgumentError('Unable to proceed without a walletButton.');
        }

        this._paymentButton = paymentButton;
        this._clickListener = this._handleClick(callbacks);

        this._paymentButton.addEventListener('click', this._clickListener);
    }

    protected _addPaymentButtonToContainer(
        googlePayOptions: GooglePayPaymentInitializeOptions,
    ): void {
        if (this._paymentButton) {
            return;
        }

        const { container, buttonColor, buttonSizeMode, buttonType, onError } = googlePayOptions;

        if (!container) {
            throw new InvalidArgumentError('Unable to proceed: container ID is not valid.');
        }

        const button = this._googlePayPaymentProcessor.addPaymentButton(container, {
            buttonColor: buttonColor ?? 'default',
            buttonSizeMode: buttonSizeMode ?? 'fill',
            buttonType: buttonType ?? 'pay',
            onClick: this._handleContainerButtonClick(onError),
        });

        if (!button) {
            throw new InvalidArgumentError(
                `Unable to proceed: container element "#${container}" not found in the DOM.`,
            );
        }

        this._paymentButton = button;
    }

    protected _handleContainerButtonClick(
        onError: GooglePayPaymentInitializeOptions['onError'],
    ): (event: MouseEvent) => Promise<void> {
        return async (event: MouseEvent) => {
            event.preventDefault();

            await this._runGooglePayWidgetInteractionWithErrorHandling(onError, async () => {
                this._googlePayPaymentProcessor.setShouldRequestShipping(false);
                await this._googlePayPaymentProcessor.initializeWidget();
                await this._interactWithPaymentSheetAndPay();
            });
        };
    }

    protected _handleClick({
        onPaymentSelect,
        onError,
    }: Omit<GooglePayPaymentInitializeOptions, 'walletButton'>): (event: MouseEvent) => unknown {
        return async (event: MouseEvent) => {
            event.preventDefault();

            // TODO: Dispatch Widget Actions
            await this._runGooglePayWidgetInteractionWithErrorHandling(onError, async () => {
                this._googlePayPaymentProcessor.setShouldRequestShipping(false);
                await this._googlePayPaymentProcessor.initializeWidget();

                await this._interactWithPaymentSheetAndPay();
            });

            onPaymentSelect?.();
        };
    }

    protected async _interactWithPaymentSheetAndPay(): Promise<void> {
        const response = await this._googlePayPaymentProcessor.showPaymentSheet();

        this._toggleBlockDeinitialization(true);
        this._toggleLoadingIndicator(true);

        const methodId = this._getMethodId();

        const state = this._paymentIntegrationService.getState();
        const { features } = state.getStoreConfigOrThrow().checkoutSettings;
        const isGooglePayDontOverrideAddresssExperimentOn = isExperimentEnabled(
            features,
            'PI-5031.google_pay_dont_override_address',
        );

        const billingAddress =
            this._googlePayPaymentProcessor.mapToBillingAddressRequestBody(response);

        if (billingAddress && !isGooglePayDontOverrideAddresssExperimentOn) {
            await this._paymentIntegrationService.updateBillingAddress(billingAddress);
        }

        await this.payWithSheetResponse(methodId, response);
    }

    protected _completeCheckoutFlow(): void {
        window.location.replace('/checkout/order-confirmation');
        this._toggleLoadingIndicator(false);
        this._toggleBlockDeinitialization(false);
    }

    protected _getMethodId(): keyof WithGooglePayPaymentInitializeOptions {
        return guard(
            this._methodId,
            () => new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized),
        );
    }

    protected async _getIsSignedInOrThrow(): Promise<boolean> {
        try {
            return !!(await this._googlePayPaymentProcessor.getNonce(this._getMethodId()));
        } catch (e) {
            if (
                e instanceof MissingDataError &&
                e.subtype === MissingDataErrorType.MissingPaymentToken
            ) {
                return false;
            }

            throw e;
        }
    }

    protected async _handleOfferTrigger(
        offerData: IntermediatePaymentData['offerData'],
    ): Promise<Partial<HandleCouponsOut>> {
        let isSignedIn = false;
        let errorMessage = 'Sign in to Google Pay first to apply or remove promo codes.';

        try {
            isSignedIn = await this._getIsSignedInOrThrow();
        } catch (error) {
            if (error instanceof MissingDataError) {
                errorMessage = error.message;
            }
        }

        // We can only apply/remove coupons on the payment step only if we are logged into Google Pay, otherwise we will get an error
        if (isSignedIn) {
            const { newOfferInfo, error } = await this._googlePayPaymentProcessor.handleCoupons(
                offerData,
            );

            return {
                newOfferInfo,
                error,
            };
        }

        return {
            error: {
                reason: ErrorReasonType.OFFER_INVALID,
                message: errorMessage,
                intent: CallbackTriggerType.OFFER,
            },
        };
    }

    protected _getGooglePayClientOptions(countryCode?: string): GooglePayPaymentOptions {
        if (this._googlePayPaymentProcessor.isWebViewWithRestrictions()) {
            return {};
        }

        return {
            paymentDataCallbacks: {
                onPaymentDataChanged: async ({ callbackTrigger, offerData }) => {
                    if (
                        callbackTrigger !== CallbackTriggerType.INITIALIZE &&
                        callbackTrigger !== CallbackTriggerType.OFFER
                    ) {
                        return;
                    }

                    const { offerChangeTriggers } =
                        this._googlePayPaymentProcessor.getCallbackTriggers();

                    const { newOfferInfo, error: couponsError } = offerChangeTriggers.includes(
                        callbackTrigger,
                    )
                        ? await this._handleOfferTrigger(offerData)
                        : {};

                    // We can add another errors if needed 'couponsError || shippingError || anotherError'
                    const error: GooglePayError | undefined = couponsError;

                    await this._paymentIntegrationService.loadCheckout();

                    const { code: currencyCode } = this._paymentIntegrationService
                        .getState()
                        .getCartOrThrow().currency;
                    const totalPrice = this._googlePayPaymentProcessor.getTotalPrice();

                    return {
                        newTransactionInfo: {
                            ...(countryCode && { countryCode }),
                            currencyCode,
                            totalPriceStatus: TotalPriceStatusType.FINAL,
                            totalPrice,
                        },
                        ...(newOfferInfo && {
                            newOfferInfo,
                        }),
                        ...(error && {
                            error,
                        }),
                    };
                },
            },
        };
    }

    private async _runGooglePayWidgetInteractionWithErrorHandling(
        onError: GooglePayPaymentInitializeOptions['onError'],
        interaction: () => Promise<void>,
    ): Promise<void> {
        try {
            await interaction();
        } catch (error) {
            let err: unknown = error;

            this._toggleLoadingIndicator(false);

            if (isGooglePayErrorObject(error)) {
                if (error.statusCode === 'CANCELED') {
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
        } finally {
            this._toggleBlockDeinitialization(false);
        }
    }

    private _toggleBlockDeinitialization(isBlocked: boolean) {
        this._isDeinitializationBlocked = isBlocked;
    }

    private _toggleLoadingIndicator(isLoading: boolean): void {
        if (isLoading && this._loadingIndicatorContainer) {
            this._loadingIndicator.show(this._loadingIndicatorContainer);
        } else {
            this._loadingIndicator.hide();
        }
    }

    private async _signOutAfterFailedPayment(): Promise<void> {
        const providerId = this._paymentIntegrationService.getState().getPaymentId()?.providerId;

        if (providerId) {
            await this._googlePayPaymentProcessor.signOut(providerId);
            await this._paymentIntegrationService.loadCheckout();
        }
    }

    private async _invalidateStalePaymentToken(methodId: string): Promise<void> {
        try {
            await this._paymentIntegrationService.loadPaymentMethod(methodId);
        } catch {
            // If the reload fails, the stale state will persist
            // until the next successful reload.
        }
    }

    private async _forgetCheckout(methodId: string): Promise<void> {
        try {
            await this._paymentIntegrationService.forgetCheckout(methodId);

            const checkoutId = this._paymentIntegrationService.getState().getCheckout()?.id;

            if (checkoutId) {
                await this._paymentIntegrationService.loadCheckout(checkoutId);
            }

            this._onPaymentMethodSelectionReset?.();

            await this._paymentIntegrationService.loadPaymentMethods();
        } catch {
            // If the reload fails, the stale state will persist
            // until the next successful reload.
        }
    }

    private _isPlaceOrderInModalExperimentOn(methodId: string): boolean {
        return !!this._paymentIntegrationService
            .getState()
            .getPaymentMethod<GooglePayInitializationData>(methodId)?.initializationData
            ?.isPlaceOrderInModalExperimentOn;
    }

    private _isHandleUnsuccessful3dsCheckExperimentOn(): boolean {
        const { features } = this._paymentIntegrationService
            .getState()
            .getStoreConfigOrThrow().checkoutSettings;

        return isExperimentEnabled(
            features,
            'PI-5643.google_pay_handle_unsuccessful_3ds_check',
            false,
        );
    }
}
