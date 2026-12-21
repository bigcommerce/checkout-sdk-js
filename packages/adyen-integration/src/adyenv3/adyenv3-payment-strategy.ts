import { some } from 'lodash';

import {
    AdyenAction,
    AdyenActions,
    AdyenAdditionalAction,
    AdyenClient,
    AdyenComponent,
    AdyenComponentEventState,
    AdyenComponentOptions,
    AdyenComponentType,
    AdyenError,
    AdyenPaymentMethodType,
    AdyenPlaceholderData,
    AdyenV3ActionType,
    AdyenV3PaymentInitializeOptions,
    AdyenV3PaymentMethodInitializationData,
    AdyenV3ScriptLoader,
    CardStateErrors,
    FAILED_CHECKOUT_ATTEMPT_ID,
    isBoletoState,
    isCardState,
    WithAdyenV3PaymentInitializeOptions,
} from '@bigcommerce/checkout-sdk/adyen-utils';
import {
    BillingAddress,
    getBrowserInfo,
    InvalidArgumentError,
    isHostedInstrumentLike,
    isRequestError,
    isVaultedInstrument,
    NotInitializedError,
    NotInitializedErrorType,
    OrderFinalizationNotRequiredError,
    OrderRequestBody,
    Payment,
    PaymentArgumentInvalidError,
    PaymentInitializeOptions,
    PaymentIntegrationSelectors,
    PaymentIntegrationService,
    PaymentInvalidFormError,
    PaymentInvalidFormErrorDetails,
    PaymentMethod,
    PaymentMethodCancelledError,
    PaymentRequestOptions,
    PaymentStrategy,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { isExperimentEnabled } from '@bigcommerce/checkout-sdk/utility';

const ADYEN_SDK_UPGRADE_EXPERIMENT = 'PI-5661.adyen_sdk_upgrade';

export default class Adyenv3PaymentStrategy implements PaymentStrategy {
    private static readonly mountContainerMaxWaitMs = 5000;
    private static readonly mountContainerPollIntervalMs = 50;

    private adyenClient?: AdyenClient;
    private cardVerificationComponent?: AdyenComponent;
    private componentState?: AdyenComponentEventState;
    private isAdyenSdkUpgradeEnabled = false;
    private paymentComponent?: AdyenComponent;
    private paymentInitializeOptions?: AdyenV3PaymentInitializeOptions;

    constructor(
        private paymentIntegrationService: PaymentIntegrationService,
        private scriptLoader: AdyenV3ScriptLoader,
    ) {}

    async initialize(
        options: PaymentInitializeOptions & WithAdyenV3PaymentInitializeOptions,
    ): Promise<void> {
        const { adyenv3 } = options;

        if (!adyenv3) {
            throw new InvalidArgumentError(
                'Unable to initialize payment because "options.adyenv3" argument is not provided.',
            );
        }

        this.paymentInitializeOptions = adyenv3;

        const { checkoutSettings } = this.paymentIntegrationService
            .getState()
            .getStoreConfigOrThrow();

        this.isAdyenSdkUpgradeEnabled = isExperimentEnabled(
            checkoutSettings.features,
            ADYEN_SDK_UPGRADE_EXPERIMENT,
            true,
        );

        const { getBillingAddress, getPaymentMethodOrThrow } =
            this.paymentIntegrationService.getState();
        const paymentMethod = getPaymentMethodOrThrow<AdyenV3PaymentMethodInitializationData>(
            options.methodId,
        );
        const { environment, clientKey, paymentMethodsResponse, installmentOptions } =
            paymentMethod.initializationData || {};
        const billingAddress = getBillingAddress();

        this.adyenClient = await this.scriptLoader.load(
            {
                ...(!this.isAdyenSdkUpgradeEnabled
                    ? {
                          paymentMethodsConfiguration: {
                              klarna: {
                                  useKlarnaWidget: true,
                              },
                              klarna_account: {
                                  useKlarnaWidget: true,
                              },
                              klarna_paynow: {
                                  useKlarnaWidget: true,
                              },
                              ...(installmentOptions
                                  ? {
                                        card: {
                                            installmentOptions: {
                                                showInstallmentAmounts: true,
                                                ...installmentOptions,
                                            },
                                        },
                                    }
                                  : {}),
                          },
                      }
                    : {}),
                environment,
                locale: this._getLocale(),
                clientKey,
                ...(this.isAdyenSdkUpgradeEnabled
                    ? { countryCode: billingAddress?.countryCode }
                    : {}),
                paymentMethodsResponse,
                showPayButton: false,
                translations: {
                    es: { 'creditCard.expiryDateField.title': 'Fecha de caducidad' },
                    'es-AR': { 'creditCard.expiryDateField.title': 'Fecha de caducidad' },
                    'es-ES': { 'creditCard.expiryDateField.title': 'Fecha de caducidad' },
                    'es-MX': { 'creditCard.expiryDateField.title': 'Fecha de caducidad' },
                    'es-CL': { 'creditCard.expiryDateField.title': 'Fecha de caducidad' },
                    'es-CO': { 'creditCard.expiryDateField.title': 'Fecha de caducidad' },
                    'es-PE': { 'creditCard.expiryDateField.title': 'Fecha de caducidad' },
                },
            },
            this.isAdyenSdkUpgradeEnabled,
        );

        if (this._shouldMountPaymentComponent(paymentMethod.method)) {
            this.paymentComponent = await this._mountPaymentComponent(paymentMethod);
        }

        if (
            paymentMethod.method === AdyenPaymentMethodType.CreditCard ||
            paymentMethod.method === AdyenPaymentMethodType.Bancontact
        ) {
            this.cardVerificationComponent = await this._mountCardVerificationComponent();
        }

        return Promise.resolve();
    }

    async execute(payload: OrderRequestBody, options?: PaymentRequestOptions): Promise<void> {
        const { payment, ...order } = payload;

        if (!payment) {
            throw new PaymentArgumentInvalidError(['payment']);
        }

        const paymentData = payment.paymentData;

        const { shouldSaveInstrument, shouldSetAsDefaultInstrument } = isHostedInstrumentLike(
            paymentData,
        )
            ? paymentData
            : { shouldSaveInstrument: false, shouldSetAsDefaultInstrument: false };

        this._validateCardData();

        if (
            payment.methodId === 'klarna' ||
            payment.methodId === 'klarna_account' ||
            payment.methodId === 'klarna_paynow'
        ) {
            this.paymentComponent?.submit();
        }

        await this.paymentIntegrationService.submitOrder(order, options);

        const componentState = this.componentState || {
            data: { paymentMethod: { type: payment.methodId } },
        };

        if (paymentData && isVaultedInstrument(paymentData)) {
            let bigpayToken = {};

            if (isCardState(componentState)) {
                const {
                    encryptedCardNumber,
                    encryptedSecurityCode,
                    encryptedExpiryMonth,
                    encryptedExpiryYear,
                } = componentState.data.paymentMethod;

                bigpayToken = {
                    credit_card_number_confirmation: encryptedCardNumber,
                    expiry_month: encryptedExpiryMonth,
                    expiry_year: encryptedExpiryYear,
                    verification_value: encryptedSecurityCode,
                };
            }

            try {
                await this.paymentIntegrationService.submitPayment({
                    ...payment,
                    paymentData: {
                        formattedPayload: {
                            bigpay_token: {
                                ...bigpayToken,
                                token: paymentData.instrumentId,
                            },
                            origin: window.location.origin,
                            browser_info: getBrowserInfo(),
                            checkout_attempt_id: this._getCheckoutAttemptId(componentState),
                            set_as_default_stored_instrument: shouldSetAsDefaultInstrument || null,
                        },
                    },
                });

                return;
            } catch (error) {
                await this._processAdditionalAction(
                    error,
                    shouldSaveInstrument,
                    shouldSetAsDefaultInstrument,
                    paymentData.instrumentId,
                    bigpayToken,
                );

                return;
            }
        }

        let paymentToken = JSON.stringify({
            ...componentState.data.paymentMethod,
            type: payment.methodId,
            origin: window.location.origin,
        });

        if (payment.methodId === 'boletobancario' && isBoletoState(componentState)) {
            paymentToken = JSON.stringify({
                socialSecurityNumber: componentState.data.socialSecurityNumber,
                ...componentState.data.shopperName,
                type: payment.methodId,
                origin: window.location.origin,
            });
        }

        try {
            await this.paymentIntegrationService.submitPayment({
                methodId: payment.methodId,
                paymentData: {
                    formattedPayload: {
                        credit_card_token: {
                            token: paymentToken,
                        },
                        ...(isCardState(componentState) && componentState.data.installments
                            ? {
                                  installments: {
                                      value: componentState.data.installments.value,
                                      plan: componentState.data.installments.plan || 'regular',
                                  },
                              }
                            : {}),
                        browser_info: getBrowserInfo(),
                        vault_payment_instrument: shouldSaveInstrument || null,
                        set_as_default_stored_instrument: shouldSetAsDefaultInstrument || null,
                    },
                },
            });
        } catch (error) {
            await this._processAdditionalAction(
                error,
                shouldSaveInstrument,
                shouldSetAsDefaultInstrument,
            );
        }
    }

    finalize(): Promise<void> {
        return Promise.reject(new OrderFinalizationNotRequiredError());
    }

    deinitialize(): Promise<void> {
        this.componentState = undefined;

        if (this.paymentComponent) {
            this.paymentComponent.unmount();
            this.paymentComponent = undefined;
        }

        if (this.cardVerificationComponent) {
            this.cardVerificationComponent.unmount();
            this.cardVerificationComponent = undefined;
        }

        return Promise.resolve();
    }

    private _updateComponentState(componentState: AdyenComponentEventState) {
        this.componentState = componentState;
    }

    private _getCheckoutAttemptId(componentState?: AdyenComponentEventState): string | null {
        if (!componentState || !isCardState(componentState)) {
            return null;
        }

        const { checkoutAttemptId } = componentState.data.paymentMethod;

        if (!checkoutAttemptId || checkoutAttemptId === FAILED_CHECKOUT_ATTEMPT_ID) {
            return null;
        }

        return checkoutAttemptId;
    }

    private _getLocale(): string | undefined {
        const locale = this.paymentIntegrationService.getState().getLocale();

        if (locale && locale.startsWith('es')) {
            return 'es';
        }

        return locale;
    }

    private _getAdyenClient(): AdyenClient {
        if (!this.adyenClient) {
            throw new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized);
        }

        return this.adyenClient;
    }

    private _getPaymentInitializeOptions(): AdyenV3PaymentInitializeOptions {
        if (!this.paymentInitializeOptions) {
            throw new InvalidArgumentError(
                '"options.adyenv3" argument was not provided during initialization.',
            );
        }

        return this.paymentInitializeOptions;
    }

    private _handleAction(additionalAction: AdyenAdditionalAction): Promise<Payment> {
        return new Promise((resolve, reject) => {
            const { additionalActionOptions } = this._getPaymentInitializeOptions();
            const { onBeforeLoad, containerId, onLoad, onComplete, widgetSize, onActionHandled } =
                additionalActionOptions;
            const adyenAction: AdyenAction = JSON.parse(additionalAction.action);

            const handleAdditionalDetails = (
                additionalActionState: { data?: unknown },
                _component?: AdyenComponent,
                actions?: AdyenActions,
            ) => {
                const paymentPayload = {
                    methodId: adyenAction.paymentMethodType,
                    paymentData: {
                        nonce: JSON.stringify(additionalActionState.data),
                    },
                };

                if (onComplete && typeof onComplete === 'function') {
                    onComplete();
                }

                if (this.isAdyenSdkUpgradeEnabled) {
                    actions?.resolve();
                }

                resolve(paymentPayload);
            };

            const shouldRenderKlarnaWidget =
                this.isAdyenSdkUpgradeEnabled &&
                adyenAction.type === AdyenV3ActionType.Sdk &&
                this._isKlarnaPaymentMethod(adyenAction.paymentMethodType);

            const additionalActionComponent = shouldRenderKlarnaWidget
                ? this._createComponent(this._getAdyenClient(), adyenAction.paymentMethodType, {
                      useKlarnaWidget: true,
                      onActionHandled: () => {
                          if (onActionHandled && typeof onActionHandled === 'function') {
                              onActionHandled();
                          }
                      },
                      onAdditionalDetails: handleAdditionalDetails,
                      onError: (error: AdyenError) => reject(error),
                  } as unknown as AdyenComponentOptions)
                : this._getAdyenClient().createFromAction(adyenAction, {
                      onActionHandled: (additionalActionState) => {
                          if (
                              onActionHandled &&
                              typeof onActionHandled === 'function' &&
                              additionalActionState.componentType !== '3DS2Fingerprint'
                          ) {
                              onActionHandled();
                          }
                      },
                      onAdditionalDetails: handleAdditionalDetails,
                      challengeWindowSize: widgetSize || '05',
                      onError: (error: AdyenError) => reject(error),
                  });

            if (onBeforeLoad && typeof onBeforeLoad === 'function') {
                onBeforeLoad(
                    adyenAction.type === AdyenV3ActionType.ThreeDS2 ||
                        adyenAction.type === AdyenV3ActionType.QRCode ||
                        adyenAction.type === AdyenV3ActionType.Sdk,
                );
            }

            void this._mountElement(additionalActionComponent, containerId)
                .then(async () => {
                    if (shouldRenderKlarnaWidget) {
                        await this._waitUntil(() => !!additionalActionComponent.componentRef);
                        additionalActionComponent.handleAction?.(adyenAction);
                    }

                    if (onLoad && typeof onLoad === 'function') {
                        onLoad(() => {
                            reject(new PaymentMethodCancelledError());
                            additionalActionComponent.unmount();
                        });
                    }
                })
                .catch(reject);
        });
    }

    private _mapAdyenPlaceholderData(
        billingAddress?: BillingAddress,
        prefillCardHolderName?: boolean,
    ): AdyenPlaceholderData {
        if (!billingAddress) {
            return {};
        }

        const {
            firstName,
            lastName,
            address1: street,
            address2: houseNumberOrName,
            postalCode,
            city,
            stateOrProvinceCode: stateOrProvince,
            countryCode: country,
        } = billingAddress;

        return {
            holderName: prefillCardHolderName ? `${firstName} ${lastName}` : '',
            firstName: prefillCardHolderName ? firstName : '',
            lastName: prefillCardHolderName ? lastName : '',
            billingAddress: {
                street,
                houseNumberOrName,
                postalCode,
                city,
                stateOrProvince,
                country,
            },
        };
    }

    private _createComponent(
        adyenClient: AdyenClient,
        type: string,
        componentOptions: AdyenComponentOptions,
    ): AdyenComponent {
        if (this.isAdyenSdkUpgradeEnabled) {
            if (!adyenClient.createComponent) {
                throw new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized);
            }

            return adyenClient.createComponent(type, componentOptions);
        }

        return adyenClient.create(type, componentOptions);
    }

    private async _mountCardVerificationComponent(): Promise<AdyenComponent | undefined> {
        const adyenv3 = this._getPaymentInitializeOptions();
        const adyenClient = this._getAdyenClient();

        if (!adyenv3.cardVerificationContainerId) {
            return undefined;
        }

        const cardVerificationComponent = this._createComponent(
            adyenClient,
            this.isAdyenSdkUpgradeEnabled
                ? AdyenComponentType.CustomCard
                : AdyenComponentType.SecuredFields,
            {
                ...adyenv3.options,
                styles: {
                    ...adyenv3.options?.styles,
                    placeholder: {
                        color: 'transparent',
                        caretColor: '#000',
                        ...adyenv3.options?.styles?.placeholder,
                    },
                },
                onChange: (componentState) => this._updateComponentState(componentState),
                ...(this.isAdyenSdkUpgradeEnabled
                    ? {
                          onValidationError: (fieldResults) => {
                              fieldResults.forEach((fieldResult) => {
                                  adyenv3.validateCardFields({
                                      fieldType: fieldResult.fieldType,
                                      valid: !fieldResult.error,
                                      error: fieldResult.error,
                                      errorKey: fieldResult.errorMessage,
                                  });
                              });
                          },
                      }
                    : {
                          onError: (validateState) => adyenv3.validateCardFields(validateState),
                          onFieldValid: (validateState) =>
                              adyenv3.validateCardFields(validateState),
                      }),
                ...(this.isAdyenSdkUpgradeEnabled && adyenv3.cardVerificationBrand
                    ? {
                          brands: [
                              adyenv3.cardVerificationBrand === 'american_express'
                                  ? 'amex'
                                  : adyenv3.cardVerificationBrand,
                          ],
                      }
                    : {}),
            },
        );

        try {
            await this._mountElement(
                cardVerificationComponent,
                adyenv3.cardVerificationContainerId,
            );
        } catch {
            throw new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized);
        }

        return cardVerificationComponent;
    }

    private async _mountPaymentComponent(paymentMethod: PaymentMethod): Promise<AdyenComponent> {
        const adyenv3 = this._getPaymentInitializeOptions();
        const adyenClient = this._getAdyenClient();
        const billingAddress = this.paymentIntegrationService.getState().getBillingAddress();
        const { prefillCardHolderName, installmentOptions } = paymentMethod.initializationData;

        const paymentComponent = this._createComponent(adyenClient, paymentMethod.method, {
            ...(this._isOneyPaymentMethod(paymentMethod.method)
                ? {
                      visibility: {
                          personalDetails: 'hidden',
                          billingAddress: 'hidden',
                          deliveryAddress: 'hidden',
                      },
                  }
                : {}),
            ...adyenv3.options,
            ...(this.isAdyenSdkUpgradeEnabled && installmentOptions
                ? {
                      installmentOptions: {
                          showInstallmentAmounts: true,
                          ...installmentOptions,
                      },
                  }
                : {}),
            ...(this.isAdyenSdkUpgradeEnabled && this._isKlarnaPaymentMethod(paymentMethod.method)
                ? { useKlarnaWidget: true }
                : {}),
            ...(!this.isAdyenSdkUpgradeEnabled ? { showBrandsUnderCardNumber: false } : {}),
            billingAddressRequired: false,
            showEmailAddress: false,
            onChange: (componentState) => this._updateComponentState(componentState),
            onSubmit: (componentState, _component, actions) => {
                this._updateComponentState(componentState);

                if (this.isAdyenSdkUpgradeEnabled) {
                    actions?.resolve();
                }
            },
            ...(billingAddress
                ? { data: this._mapAdyenPlaceholderData(billingAddress, prefillCardHolderName) }
                : {}),
        });

        try {
            await this._mountElement(paymentComponent, adyenv3.containerId);
        } catch {
            throw new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized);
        }

        return paymentComponent;
    }

    // Adyen's Atome component ignores `visibility` and always shows and validates its own name,
    // phone and billing address inputs. BigPay sends these from the order, so it is not mounted.
    private _shouldMountPaymentComponent(method: string): boolean {
        return method !== AdyenPaymentMethodType.Atome;
    }

    private _isOneyPaymentMethod(method: string): boolean {
        return method.startsWith('facilypay');
    }

    private _isKlarnaPaymentMethod(method: string): boolean {
        return (
            method === AdyenPaymentMethodType.Klarna ||
            method === AdyenPaymentMethodType.KlarnaAccount ||
            method === AdyenPaymentMethodType.KlarnaPayNow
        );
    }

    private async _processAdditionalAction(
        error: unknown,
        shouldSaveInstrument?: boolean,
        shouldSetAsDefaultInstrument?: boolean,
        paymentToken?: string,
        bigpayToken?: Record<string, unknown>,
    ): Promise<PaymentIntegrationSelectors | void> {
        if (
            !isRequestError(error) ||
            !some(error.body.errors, { code: 'additional_action_required' })
        ) {
            throw error;
        }

        const payment = await this._handleAction(error.body.provider_data);

        try {
            const basePaymentData = {
                ...payment.paymentData,
                shouldSaveInstrument,
                shouldSetAsDefaultInstrument,
            };

            const tokenData =
                shouldSetAsDefaultInstrument && !shouldSaveInstrument
                    ? {
                          instrumentId: paymentToken,
                          formattedPayload: {
                              bigpay_token: {
                                  ...bigpayToken,
                                  token: paymentToken,
                              },
                          },
                      }
                    : {};

            await this.paymentIntegrationService.submitPayment({
                ...payment,
                paymentData: {
                    ...basePaymentData,
                    ...tokenData,
                },
            });
        } catch (paymentError) {
            return this._processAdditionalAction(
                paymentError,
                shouldSaveInstrument,
                shouldSetAsDefaultInstrument,
                paymentToken,
                bigpayToken,
            );
        }
    }

    private _validateCardData(): void {
        const adyenv3 = this._getPaymentInitializeOptions();
        const cardComponent = adyenv3.hasVaultedInstruments
            ? this.cardVerificationComponent
            : this.paymentComponent;

        if (!cardComponent?.componentRef?.showValidation || !cardComponent.state) {
            return;
        }

        cardComponent.componentRef.showValidation();

        if (Object.keys(cardComponent.state).length === 0 || !cardComponent.state.isValid) {
            throw new PaymentInvalidFormError(this._mapCardErrors(cardComponent.state.errors));
        }
    }

    private _mapCardErrors(cardStateErrors: CardStateErrors = {}): PaymentInvalidFormErrorDetails {
        const errors: PaymentInvalidFormErrorDetails = {};

        Object.keys(cardStateErrors).forEach((key) => {
            errors[key] = [
                {
                    message: cardStateErrors[key],
                    type: key,
                },
            ];
        });

        return errors;
    }

    private async _mountElement(
        adyenComponent: AdyenComponent,
        containerId: string,
    ): Promise<void> {
        await this._waitForMountContainer(containerId);

        try {
            adyenComponent.mount(`#${containerId}`);
        } catch {
            throw new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized);
        }
    }

    private async _waitForMountContainer(containerId: string): Promise<void> {
        await this._waitUntil(() => !!document.getElementById(containerId));
    }

    private async _waitUntil(condition: () => boolean): Promise<void> {
        const maxAttempts = Math.ceil(
            Adyenv3PaymentStrategy.mountContainerMaxWaitMs /
                Adyenv3PaymentStrategy.mountContainerPollIntervalMs,
        );
        const pollIntervalMs = Adyenv3PaymentStrategy.mountContainerPollIntervalMs;

        let step = 0;

        const poll = async (): Promise<void> => {
            if (step === maxAttempts) {
                throw new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized);
            }

            if (condition()) {
                return;
            }

            await new Promise<void>((resolve) => {
                setTimeout(resolve, pollIntervalMs);
            });

            step += 1;
            await poll();
        };

        await poll();
    }
}
