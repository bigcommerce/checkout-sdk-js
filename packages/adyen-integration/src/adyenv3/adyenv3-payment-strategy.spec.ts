import { createScriptLoader, createStylesheetLoader } from '@bigcommerce/script-loader';

import {
    ActionHandledReturnObject,
    AdyenAdditionalActionState,
    AdyenComponent,
    AdyenComponentEventState,
    AdyenComponentType,
    AdyenError,
    AdyenPaymentMethodType,
    adyenV3Mock,
    AdyenV3ScriptLoader,
    ResultCode,
    WithAdyenV3PaymentInitializeOptions,
} from '@bigcommerce/checkout-sdk/adyen-utils';
import {
    InvalidArgumentError,
    NotInitializedError,
    NotInitializedErrorType,
    OrderFinalizationNotRequiredError,
    PaymentArgumentInvalidError,
    PaymentInitializeOptions,
    PaymentIntegrationSelectors,
    PaymentIntegrationService,
    PaymentInvalidFormError,
    PaymentMethodCancelledError,
    RequestError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    getCreditCardInstrument,
    getErrorPaymentResponseBody,
    getResponse,
    PaymentIntegrationServiceMock,
} from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import AdyenV3PaymentStrategy from './adyenv3-payment-strategy';

const {
    getAdditionalActionError,
    getAdyenClient,
    getAdyenError,
    getBoletoComponentState,
    getComponentCCEventState,
    getInitializeOptions,
    getInitializeOptionsWithNoCallbacks,
    getInitializeOptionsWithUndefinedWidgetSize,
    getOrderRequestBody,
    getOrderRequestBodyWithoutPayment,
    getOrderRequestBodyWithVaultedInstrument,
    getUnknownError,
    getAdyenV3,
} = adyenV3Mock;

describe('AdyenV3PaymentStrategy', () => {
    let adyenV3ScriptLoader: AdyenV3ScriptLoader;
    let paymentIntegrationService: PaymentIntegrationService;
    let strategy: AdyenV3PaymentStrategy;

    beforeEach(() => {
        const scriptLoader = createScriptLoader();
        const stylesheetLoader = createStylesheetLoader();

        adyenV3ScriptLoader = new AdyenV3ScriptLoader(scriptLoader, stylesheetLoader);
        paymentIntegrationService = new PaymentIntegrationServiceMock();

        strategy = new AdyenV3PaymentStrategy(paymentIntegrationService, adyenV3ScriptLoader);

        const mockElement = document.createElement('div');

        jest.spyOn(document, 'getElementById').mockReturnValue(mockElement);
    });

    describe('#Initializes & Executes', () => {
        let options: PaymentInitializeOptions & WithAdyenV3PaymentInitializeOptions;
        const adyenCheckout = getAdyenClient();
        let paymentComponent: AdyenComponent;
        let cardVerificationComponent: AdyenComponent;

        beforeEach(() => {
            let handleOnChange: (
                componentState: AdyenComponentEventState,
                component: AdyenComponent,
            ) => unknown;

            options = getInitializeOptions();

            paymentComponent = {
                mount: jest.fn(() => {
                    handleOnChange(getComponentCCEventState(), paymentComponent);

                    return document.createElement('div');
                }),
                unmount: jest.fn(),
                submit: jest.fn(),
            };

            cardVerificationComponent = {
                mount: jest.fn(() => {
                    handleOnChange(getComponentCCEventState(), cardVerificationComponent);

                    return document.createElement('div');
                }),
                unmount: jest.fn(),
                submit: jest.fn(),
            };

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(getAdyenV3());

            jest.spyOn(adyenV3ScriptLoader, 'load').mockReturnValue(Promise.resolve(adyenCheckout));

            jest.spyOn(adyenCheckout, 'create').mockImplementation(
                jest.fn((_method, options) => {
                    if (options && options.onChange) {
                        const { onChange } = options;

                        handleOnChange = onChange;
                    }

                    return _method === AdyenComponentType.SecuredFields ||
                        _method === AdyenComponentType.CustomCard
                        ? cardVerificationComponent
                        : paymentComponent;
                }),
            );

            adyenCheckout.createComponent = jest.fn(adyenCheckout.create);
        });

        afterEach(() => {
            jest.clearAllMocks();
        });

        describe('#initialize()', () => {
            it('does not create adyen card verification component', async () => {
                if (options.adyenv3) {
                    options.adyenv3.cardVerificationContainerId = undefined;
                }

                await strategy.initialize(options);

                expect(adyenCheckout.create).toHaveBeenCalledTimes(1);
            });

            it('does not load adyen V3 if initialization options are not provided', () => {
                options.adyenv3 = undefined;

                const response = strategy.initialize(options);

                return expect(response).rejects.toThrow(InvalidArgumentError);
            });

            it('fails mounting scheme payment component', async () => {
                const mountPaymentSpy = jest
                    .spyOn(AdyenV3PaymentStrategy.prototype as any, '_mountPaymentComponent')
                    .mockImplementation(() =>
                        Promise.reject(
                            new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized),
                        ),
                    );

                await expect(strategy.initialize(options)).rejects.toThrow(NotInitializedError);

                mountPaymentSpy.mockRestore();
            });

            it('fails mounting card verification component', async () => {
                const mountVerificationSpy = jest
                    .spyOn(
                        AdyenV3PaymentStrategy.prototype as any,
                        '_mountCardVerificationComponent',
                    )
                    .mockImplementation(() =>
                        Promise.reject(
                            new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized),
                        ),
                    );

                await expect(strategy.initialize(options)).rejects.toThrow(NotInitializedError);

                mountVerificationSpy.mockRestore();
            });

            it('fails mounting payment element if container not exist', async () => {
                jest.spyOn(document, 'getElementById').mockReturnValue(null);

                const mountPaymentSpy = jest
                    .spyOn(AdyenV3PaymentStrategy.prototype as any, '_mountPaymentComponent')
                    .mockImplementation(() =>
                        Promise.reject(
                            new NotInitializedError(NotInitializedErrorType.PaymentNotInitialized),
                        ),
                    );

                await expect(strategy.initialize(options)).rejects.toThrow(NotInitializedError);

                mountPaymentSpy.mockRestore();
            });

            it('set ES locale for es locales', () => {
                jest.spyOn(paymentIntegrationService.getState(), 'getLocale').mockReturnValue(
                    'es-419',
                );

                expect(strategy.initialize(options));
                expect(adyenV3ScriptLoader.load).toHaveBeenCalledWith(
                    expect.objectContaining({ locale: 'es' }),
                    expect.any(Boolean),
                );
            });

            it('set correct locale', () => {
                jest.spyOn(paymentIntegrationService.getState(), 'getLocale').mockReturnValue(
                    'en_US',
                );

                expect(strategy.initialize(options));
                expect(adyenV3ScriptLoader.load).toHaveBeenCalledWith(
                    expect.objectContaining({ locale: 'en_US' }),
                    expect.any(Boolean),
                );
            });

            describe('when the PI-5661.adyen_sdk_upgrade experiment is disabled', () => {
                beforeEach(() => {
                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getStoreConfigOrThrow',
                    ).mockReturnValueOnce({
                        checkoutSettings: {
                            features: { 'PI-5661.adyen_sdk_upgrade': false },
                        },
                    } as unknown as ReturnType<PaymentIntegrationSelectors['getStoreConfigOrThrow']>);
                });

                it('loads the script loader without the experiment flag enabled', async () => {
                    await strategy.initialize(options);

                    expect(adyenV3ScriptLoader.load).toHaveBeenCalledWith(
                        expect.not.objectContaining({ countryCode: expect.anything() }),
                        false,
                    );
                });

                it('sets showBrandsUnderCardNumber to false on the payment component', async () => {
                    await strategy.initialize(options);

                    expect(adyenCheckout.create).toHaveBeenCalledWith(
                        'scheme',
                        expect.objectContaining({ showBrandsUnderCardNumber: false }),
                    );
                });

                it('uses onError/onFieldValid for the card verification component', async () => {
                    await strategy.initialize(options);

                    expect(adyenCheckout.create).toHaveBeenCalledWith(
                        AdyenComponentType.SecuredFields,
                        expect.objectContaining({
                            onError: expect.any(Function),
                            onFieldValid: expect.any(Function),
                        }),
                    );
                });

                it('does not resolve submit actions', async () => {
                    await strategy.initialize(options);

                    const { onSubmit } = (adyenCheckout.create as jest.Mock).mock.calls[0][1];
                    const actions = { resolve: jest.fn(), reject: jest.fn() };

                    onSubmit(getComponentCCEventState(), paymentComponent, actions);

                    expect(actions.resolve).not.toHaveBeenCalled();
                    expect(actions.reject).not.toHaveBeenCalled();
                });

                it('sets useKlarnaWidget via paymentMethodsConfiguration for klarna', async () => {
                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getPaymentMethodOrThrow',
                    ).mockReturnValue(getAdyenV3('klarna'));

                    await strategy.initialize(options);

                    expect(adyenV3ScriptLoader.load).toHaveBeenCalledWith(
                        expect.objectContaining({
                            paymentMethodsConfiguration: expect.objectContaining({
                                klarna: { useKlarnaWidget: true },
                            }),
                        }),
                        false,
                    );
                });
            });

            describe('when the PI-5661.adyen_sdk_upgrade experiment is enabled', () => {
                beforeEach(() => {
                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getStoreConfigOrThrow',
                    ).mockReturnValueOnce({
                        checkoutSettings: {
                            features: { 'PI-5661.adyen_sdk_upgrade': true },
                        },
                    } as unknown as ReturnType<PaymentIntegrationSelectors['getStoreConfigOrThrow']>);
                });

                it('loads the script loader with the experiment flag enabled and countryCode', async () => {
                    await strategy.initialize(options);

                    expect(adyenV3ScriptLoader.load).toHaveBeenCalledWith(
                        expect.objectContaining({ countryCode: 'US' }),
                        true,
                    );
                });

                it('does not pass paymentMethodsConfiguration, which is Drop-in only in SDK 6+', async () => {
                    await strategy.initialize(options);

                    expect(adyenV3ScriptLoader.load).toHaveBeenCalledWith(
                        expect.not.objectContaining({
                            paymentMethodsConfiguration: expect.anything(),
                        }),
                        true,
                    );
                });

                it('sets useKlarnaWidget on the klarna component instead of paymentMethodsConfiguration', async () => {
                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getPaymentMethodOrThrow',
                    ).mockReturnValue(getAdyenV3('klarna'));

                    await strategy.initialize(options);

                    expect(adyenCheckout.createComponent).toHaveBeenCalledWith(
                        'klarna',
                        expect.objectContaining({ useKlarnaWidget: true }),
                    );
                });

                it('does not set showBrandsUnderCardNumber on the payment component', async () => {
                    await strategy.initialize(options);

                    expect(adyenCheckout.createComponent).toHaveBeenCalledWith(
                        'scheme',
                        expect.not.objectContaining({
                            showBrandsUnderCardNumber: expect.anything(),
                        }),
                    );
                });

                it('uses the customcard type and onValidationError for the card verification component', async () => {
                    await strategy.initialize(options);

                    expect(adyenCheckout.createComponent).toHaveBeenCalledWith(
                        AdyenComponentType.CustomCard,
                        expect.objectContaining({
                            onValidationError: expect.any(Function),
                        }),
                    );
                    expect(adyenCheckout.createComponent).not.toHaveBeenCalledWith(
                        AdyenComponentType.SecuredFields,
                        expect.anything(),
                    );
                    expect(adyenCheckout.createComponent).not.toHaveBeenCalledWith(
                        AdyenComponentType.CustomCard,
                        expect.objectContaining({
                            onError: expect.anything(),
                        }),
                    );
                });

                it('normalizes each onValidationError array entry into a single validateCardFields call', async () => {
                    await strategy.initialize(options);

                    const { onValidationError } = (
                        adyenCheckout.createComponent as jest.Mock
                    ).mock.calls.find(([type]) => type === AdyenComponentType.CustomCard)[1];

                    onValidationError([
                        { fieldType: 'encryptedSecurityCode', error: '' },
                        {
                            fieldType: 'encryptedCardNumber',
                            isValid: false,
                            error: 'incomplete field',
                        },
                    ]);

                    expect(options.adyenv3?.validateCardFields).toHaveBeenCalledWith({
                        fieldType: 'encryptedSecurityCode',
                        valid: true,
                        error: '',
                        errorKey: undefined,
                    });
                    expect(options.adyenv3?.validateCardFields).toHaveBeenCalledWith({
                        fieldType: 'encryptedCardNumber',
                        valid: false,
                        error: 'incomplete field',
                        errorKey: undefined,
                    });
                });

                it('sets brands to the vaulted instrument brand for the card verification component', async () => {
                    if (options.adyenv3) {
                        options.adyenv3.cardVerificationBrand = 'visa';
                    }

                    await strategy.initialize(options);

                    expect(adyenCheckout.createComponent).toHaveBeenCalledWith(
                        AdyenComponentType.CustomCard,
                        expect.objectContaining({ brands: ['visa'] }),
                    );
                });

                it('does not set brands on the payment component even when cardVerificationBrand is set', async () => {
                    if (options.adyenv3) {
                        options.adyenv3.cardVerificationBrand = 'visa';
                    }

                    await strategy.initialize(options);

                    expect(adyenCheckout.createComponent).toHaveBeenCalledWith(
                        'scheme',
                        expect.not.objectContaining({ brands: expect.anything() }),
                    );
                });

                it('resolves the submit actions so the component does not hang waiting for a response', async () => {
                    await strategy.initialize(options);

                    const { onSubmit } = (adyenCheckout.createComponent as jest.Mock).mock
                        .calls[0][1];
                    const actions = { resolve: jest.fn(), reject: jest.fn() };

                    onSubmit(getComponentCCEventState(), paymentComponent, actions);

                    expect(actions.resolve).toHaveBeenCalled();
                    expect(actions.reject).not.toHaveBeenCalled();
                });
            });

            it('does not hide shopper input fields for non-Oney payment methods', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue(getAdyenV3('boletobancario'));

                await strategy.initialize(options);

                expect(adyenCheckout.create).toHaveBeenCalledWith(
                    'boletobancario',
                    expect.not.objectContaining({
                        visibility: expect.anything(),
                    }),
                );
            });

            it('hides shopper input fields for Oney payment methods', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue(getAdyenV3('facilypay_3x'));

                await strategy.initialize(options);

                expect(adyenCheckout.create).toHaveBeenCalledWith(
                    'facilypay_3x',
                    expect.objectContaining({
                        visibility: {
                            personalDetails: 'hidden',
                            billingAddress: 'hidden',
                            deliveryAddress: 'hidden',
                        },
                    }),
                );
            });

            it('does not mount a payment component for Atome', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue(getAdyenV3('atome'));

                await strategy.initialize(options);

                expect(adyenCheckout.create).not.toHaveBeenCalled();
            });
        });

        describe('#execute', () => {
            const identifyShopperError = getAdditionalActionError(ResultCode.IdentifyShopper);
            const challengeShopperError = getAdditionalActionError(ResultCode.ChallengeShopper);
            let additionalActionComponent: AdyenComponent;

            beforeEach(() => {
                let handleOnAdditionalDetails: (
                    additionalActionState: AdyenAdditionalActionState,
                ) => unknown;

                additionalActionComponent = {
                    mount: jest.fn(() => {
                        handleOnAdditionalDetails({
                            data: {
                                resultCode: ResultCode.ChallengeShopper,
                                action: 'adyenAction',
                            },
                            isValid: true,
                        });

                        return document.createElement('div');
                    }),
                    unmount: jest.fn(),
                    submit: jest.fn(),
                };

                jest.spyOn(adyenCheckout, 'createFromAction').mockImplementation(
                    jest.fn((_type, options) => {
                        if (options && options.onAdditionalDetails) {
                            const { onAdditionalDetails } = options;

                            handleOnAdditionalDetails = onAdditionalDetails;
                        }

                        return additionalActionComponent;
                    }),
                );
            });

            it('throws an error when payment is not present', async () => {
                await expect(strategy.execute(getOrderRequestBodyWithoutPayment())).rejects.toThrow(
                    PaymentArgumentInvalidError,
                );
            });

            it('throws an error when card fields invalid', async () => {
                const adyenInvalidPaymentComponent = {
                    mount: jest.fn(),
                    unmount: jest.fn(),
                    submit: jest.fn(),
                    componentRef: {
                        showValidation: jest.fn(),
                    },
                    state: {
                        isValid: false,
                    },
                    props: {
                        type: 'card',
                    },
                };

                jest.spyOn(adyenCheckout, 'create').mockReturnValue(adyenInvalidPaymentComponent);

                await strategy.initialize(options);

                await expect(strategy.execute(getOrderRequestBody())).rejects.toThrow(
                    PaymentInvalidFormError,
                );
                expect(
                    adyenInvalidPaymentComponent.componentRef.showValidation,
                ).toHaveBeenCalledTimes(1);

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(0);
            });

            it('calls submitPayment when paying with vaulted instrument', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementationOnce(
                    jest.fn(),
                );

                await strategy.initialize(options);
                await strategy.execute(getOrderRequestBodyWithVaultedInstrument());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    expect.objectContaining({
                        methodId: 'scheme',
                        paymentData: {
                            formattedPayload: expect.objectContaining({
                                bigpay_token: {
                                    token: '123',
                                    credit_card_number_confirmation: 'ENCRYPTED_CARD_NUMBER',
                                    verification_value: 'ENCRYPTED_CVV',
                                    expiry_month: 'ENCRYPTED_EXPIRY_MONTH',
                                    expiry_year: 'ENCRYPTED_EXPIRY_YEAR',
                                },
                                origin: 'http://localhost',
                                browser_info: {
                                    color_depth: 24,
                                    java_enabled: false,
                                    language: 'en-US',
                                    screen_height: 0,
                                    screen_width: 0,
                                    time_zone_offset: expect.anything(),
                                },
                                checkout_attempt_id: 'CHECKOUT_ATTEMPT_ID',
                            }),
                        },
                    }),
                );
                expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
            });

            it('calls submitPayment, passing a set as default flag, when paying with a vaulted instrument that should be defaulted', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementationOnce(
                    jest.fn(),
                );

                await strategy.initialize(options);
                await strategy.execute({
                    useStoreCredit: false,
                    payment: {
                        methodId: 'scheme',
                        paymentData: { instrumentId: '123', shouldSetAsDefaultInstrument: true },
                    },
                });

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    expect.objectContaining({
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                set_as_default_stored_instrument: true,
                            }),
                        }),
                    }),
                );
            });

            it('calls submitPayment, passing a vault flag, when paying with an instrument that should be vaulted', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementationOnce(
                    jest.fn(),
                );

                await strategy.initialize(options);
                await strategy.execute({
                    payment: {
                        methodId: 'scheme',
                        paymentData: {
                            ...getCreditCardInstrument(),
                            shouldSaveInstrument: true,
                        },
                    },
                });

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    expect.objectContaining({
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                vault_payment_instrument: true,
                                set_as_default_stored_instrument: null,
                            }),
                        }),
                    }),
                );
            });

            it('calls submitPayment, passing Boleto data to paymentData', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementationOnce(
                    jest.fn(),
                );
                jest.spyOn(adyenCheckout, 'create').mockImplementation(
                    jest.fn((_method, options) => {
                        if (options && options.onChange) {
                            const { onChange } = options;

                            const handleOnChange = onChange;

                            paymentComponent = {
                                mount: jest.fn(() => {
                                    handleOnChange(getBoletoComponentState(), paymentComponent);

                                    return document.createElement('div');
                                }),
                                unmount: jest.fn(),
                                submit: jest.fn(),
                            };
                        }

                        return paymentComponent;
                    }),
                );
                await strategy.initialize(options);
                await strategy.execute({
                    payment: {
                        methodId: 'boletobancario',
                        paymentData: {
                            shouldSaveInstrument: true,
                        },
                    },
                });

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    expect.objectContaining({
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                credit_card_token: {
                                    token: JSON.stringify({
                                        socialSecurityNumber:
                                            getBoletoComponentState().data.socialSecurityNumber,
                                        ...getBoletoComponentState().data.shopperName,
                                        type: 'boletobancario',
                                        origin: window.location.origin,
                                    }),
                                },
                            }),
                        }),
                    }),
                );
            });

            it('calls submitPayment with only the payment method type for Atome', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue(getAdyenV3('atome'));

                await strategy.initialize(options);
                await strategy.execute({ payment: { methodId: 'atome' } });

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    expect.objectContaining({
                        methodId: 'atome',
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                credit_card_token: {
                                    token: JSON.stringify({
                                        type: 'atome',
                                        origin: window.location.origin,
                                    }),
                                },
                            }),
                        }),
                    }),
                );
            });

            it('calls submitPayment, with Card Installments', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementationOnce(
                    jest.fn(),
                );
                jest.spyOn(adyenCheckout, 'create').mockImplementation(
                    jest.fn((_method, options) => {
                        if (options && options.onChange) {
                            const { onChange } = options;
                            const handleOnChange = onChange;

                            const componentState = getComponentCCEventState();

                            paymentComponent = {
                                mount: jest.fn(() => {
                                    handleOnChange(componentState, paymentComponent);

                                    return document.createElement('div');
                                }),
                                unmount: jest.fn(),
                                submit: jest.fn(),
                            };
                        }

                        return paymentComponent;
                    }),
                );
                await strategy.initialize(options);
                await strategy.execute({
                    payment: {
                        methodId: 'scheme',
                        paymentData: {
                            ...getCreditCardInstrument(),
                            shouldSaveInstrument: true,
                        },
                    },
                });

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    expect.objectContaining({
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                installments: {
                                    value: 10,
                                    plan: 'regular',
                                },
                            }),
                        }),
                    }),
                );
            });

            it('calls submitPayment, passing both a vault and set as default flag, when paying with an instrument that should be vaulted and defaulted', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementationOnce(
                    jest.fn(),
                );

                await strategy.initialize(options);
                await strategy.execute({
                    payment: {
                        methodId: 'scheme',
                        paymentData: {
                            ...getCreditCardInstrument(),
                            shouldSaveInstrument: true,
                            shouldSetAsDefaultInstrument: true,
                        },
                    },
                });

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    expect.objectContaining({
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                vault_payment_instrument: true,
                                set_as_default_stored_instrument: true,
                            }),
                        }),
                    }),
                );
            });

            it('additional action component fires back onError', async () => {
                const adyenError = getAdyenError();
                let handleOnError: (error: AdyenError) => unknown;

                const additionalActionComponentWithError: AdyenComponent = {
                    mount: jest.fn(() => {
                        handleOnError(adyenError);

                        return document.createElement('div');
                    }),
                    unmount: jest.fn(),
                    submit: jest.fn(),
                };

                jest.spyOn(adyenCheckout, 'createFromAction').mockImplementation(
                    jest.fn((_type, options) => {
                        if (options) {
                            const { onError } = options;

                            handleOnError = onError;
                        }

                        return additionalActionComponentWithError;
                    }),
                );
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockReturnValueOnce(
                    Promise.reject(identifyShopperError),
                );

                await strategy.initialize(options);

                await expect(strategy.execute(getOrderRequestBody())).rejects.toMatchObject(
                    adyenError,
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(1);
                expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(1);
            });

            it('should call submitPayment with payment instrument data when setting a vaulted card as default and additional action is completed', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment')
                    .mockReturnValueOnce(Promise.reject(challengeShopperError))
                    .mockImplementationOnce(jest.fn());

                options = getInitializeOptionsWithUndefinedWidgetSize();

                await strategy.initialize(options);
                await strategy.execute({
                    useStoreCredit: false,
                    payment: {
                        methodId: 'scheme',
                        paymentData: { instrumentId: '123', shouldSetAsDefaultInstrument: true },
                    },
                });

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(
                    2,
                    expect.objectContaining({
                        methodId: 'scheme',
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                bigpay_token: {
                                    credit_card_number_confirmation: 'ENCRYPTED_CARD_NUMBER',
                                    expiry_month: 'ENCRYPTED_EXPIRY_MONTH',
                                    expiry_year: 'ENCRYPTED_EXPIRY_YEAR',
                                    token: '123',
                                    verification_value: 'ENCRYPTED_CVV',
                                },
                            }),
                            instrumentId: '123',
                            nonce: '{"resultCode":"ChallengeShopper","action":"adyenAction"}',
                            shouldSaveInstrument: undefined,
                            shouldSetAsDefaultInstrument: true,
                        }),
                    }),
                );
            });

            it('returns 3DS2 ChallengeShopper flow with default widget size', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment')
                    .mockReturnValueOnce(Promise.reject(challengeShopperError))
                    .mockImplementationOnce(jest.fn());

                options = getInitializeOptionsWithUndefinedWidgetSize();

                await strategy.initialize(options);
                await strategy.execute(getOrderRequestBody());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(1);
            });

            it('calls submitPayment, passing a set as default flag, when paying with vaulted account that should be defaulted', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue(getAdyenV3(AdyenPaymentMethodType.GiroPay));

                jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementationOnce(
                    jest.fn(),
                );

                options = getInitializeOptions(true);

                await strategy.initialize(options);
                await strategy.execute({
                    useStoreCredit: false,
                    payment: {
                        methodId: 'giropay',
                        paymentData: { instrumentId: '123', shouldSetAsDefaultInstrument: true },
                    },
                });

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    expect.objectContaining({
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                set_as_default_stored_instrument: true,
                            }),
                        }),
                    }),
                );
            });

            it('returns 3DS2 ChallengeShopper flow with no callbacks', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment')
                    .mockReturnValueOnce(Promise.reject(challengeShopperError))
                    .mockImplementationOnce(jest.fn());

                options = getInitializeOptionsWithNoCallbacks();
                await strategy.initialize(options);
                await strategy.execute(getOrderRequestBody());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(1);
            });

            it('unmounts additional component when payment fails with challengeShopperError', async () => {
                additionalActionComponent = {
                    mount: jest.fn(),
                    unmount: jest.fn(),
                    submit: jest.fn(),
                };

                jest.spyOn(paymentIntegrationService, 'submitPayment').mockReturnValueOnce(
                    Promise.reject(challengeShopperError),
                );

                const newOptions = {
                    methodId: 'adyenv3',
                    adyenv3: {
                        containerId: 'adyen-scheme-component-field',
                        cardVerificationContainerId: 'adyen-custom-card-component-field',
                        threeDS2ContainerId: 'adyen-scheme-3ds-component-field',
                        options: {
                            hasHolderName: true,
                            styles: {},
                            placeholders: {},
                        },
                        additionalActionOptions: {
                            containerId: 'adyen-scheme-additional-action-component-field',
                            onBeforeLoad: jest.fn(),
                            onComplete: jest.fn(),
                            onLoad: jest.fn((func) => {
                                func('Cancel');
                            }),
                            widgetSize: '05',
                        },
                        validateCardFields: jest.fn(),
                    },
                };

                await strategy.initialize(newOptions);

                await expect(strategy.execute(getOrderRequestBody())).rejects.toThrow(
                    PaymentMethodCancelledError,
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(1);
                expect(additionalActionComponent.unmount).toHaveBeenCalledTimes(1);
            });

            it('prefills holderName with billingAddress data if prefillCardHolderName is true', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue({
                    ...getAdyenV3(),
                    initializationData: {
                        ...getAdyenV3().initializationData,
                        prefillCardHolderName: true,
                    },
                });
                await strategy.initialize(options);

                expect(adyenCheckout.create).toHaveBeenNthCalledWith(
                    1,
                    'scheme',
                    expect.objectContaining({
                        data: {
                            billingAddress: {
                                city: 'Some City',
                                country: 'US',
                                houseNumberOrName: '',
                                postalCode: '95555',
                                stateOrProvince: 'CA',
                                street: '12345 Testing Way',
                            },
                            holderName: 'Test Tester',
                            firstName: 'Test',
                            lastName: 'Tester',
                        },
                    }),
                );
            });

            it('does not prefill holderName with billingAddress data if prefillCardHolderName is false', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue({
                    ...getAdyenV3(),
                    initializationData: {
                        ...getAdyenV3().initializationData,
                        prefillCardHolderName: false,
                    },
                });

                await strategy.initialize(options);

                expect(adyenCheckout.create).toHaveBeenNthCalledWith(
                    1,
                    'scheme',
                    expect.objectContaining({
                        data: {
                            billingAddress: {
                                city: 'Some City',
                                country: 'US',
                                houseNumberOrName: '',
                                postalCode: '95555',
                                stateOrProvince: 'CA',
                                street: '12345 Testing Way',
                            },
                            holderName: '',
                            firstName: '',
                            lastName: '',
                        },
                    }),
                );
            });

            describe('submitPayment fails with identifyShopperError', () => {
                const onActionHandled = jest.fn();
                let handleOnAdditionalDetails: (
                    additionalActionState: AdyenAdditionalActionState,
                ) => unknown;

                let handleOnActionHandled: (rtnObj: ActionHandledReturnObject) => unknown;

                beforeEach(async () => {
                    await strategy.initialize(getInitializeOptions(false, onActionHandled));

                    additionalActionComponent = {
                        mount: jest.fn(() => {
                            handleOnActionHandled({
                                componentType: '3DS2Fingerprint',
                                actionDescription: 'actionDescription',
                            });
                            handleOnAdditionalDetails({
                                data: {
                                    resultCode: ResultCode.IdentifyShopper,
                                    action: 'adyenAction',
                                },
                                isValid: true,
                            });

                            return document.createElement('div');
                        }),
                        unmount: jest.fn(),
                        submit: jest.fn(),
                    };

                    jest.spyOn(adyenCheckout, 'createFromAction').mockImplementation(
                        jest.fn((_type, options) => {
                            if (options && options.onAdditionalDetails && options.onActionHandled) {
                                const { onAdditionalDetails, onActionHandled } = options;

                                handleOnActionHandled = onActionHandled;
                                handleOnAdditionalDetails = onAdditionalDetails;
                            }

                            return additionalActionComponent;
                        }),
                    );
                });

                it('calls submitPayment when additional action completes', async () => {
                    jest.spyOn(paymentIntegrationService, 'submitPayment')
                        .mockReturnValueOnce(Promise.reject(identifyShopperError))
                        .mockImplementationOnce(jest.fn());

                    await strategy.execute(getOrderRequestBody());

                    expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(1);
                });

                it("doesn't trigger onActionHandled for the 3DS2Fingerprint componentType", async () => {
                    jest.spyOn(paymentIntegrationService, 'submitPayment')
                        .mockReturnValueOnce(Promise.reject(identifyShopperError))
                        .mockImplementationOnce(jest.fn());

                    await strategy.execute(getOrderRequestBody());

                    expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(1);
                    expect(onActionHandled).not.toHaveBeenCalled();
                });

                it('returns UNKNOWN_ERROR when submitPayment fails', async () => {
                    jest.spyOn(paymentIntegrationService, 'submitPayment')
                        .mockReturnValueOnce(Promise.reject(identifyShopperError))
                        .mockReturnValueOnce(Promise.reject(getUnknownError()))
                        .mockImplementation(jest.fn());

                    await expect(strategy.execute(getOrderRequestBody())).rejects.toThrow(
                        RequestError,
                    );

                    expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(1);
                });

                describe('submitPayment fails with challengeShopperError', () => {
                    it('calls submitPayment when additional action completes', async () => {
                        jest.spyOn(paymentIntegrationService, 'submitPayment')
                            .mockReturnValueOnce(Promise.reject(identifyShopperError))
                            .mockReturnValueOnce(Promise.reject(challengeShopperError))
                            .mockImplementation(jest.fn());

                        await strategy.execute(getOrderRequestBody());

                        expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(3);
                        expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                        expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(2);
                    });

                    it('triggers onActionHandled for the non-3DS2Fingerprint componentType', async () => {
                        additionalActionComponent = {
                            ...additionalActionComponent,
                            mount: jest.fn(() => {
                                handleOnActionHandled({
                                    componentType: '3DS2Challenge',
                                    actionDescription: 'actionDescription',
                                });
                                handleOnAdditionalDetails({
                                    data: {
                                        resultCode: ResultCode.ChallengeShopper,
                                        action: 'adyenAction',
                                    },
                                    isValid: true,
                                });

                                return document.createElement('div');
                            }),
                        };
                        jest.spyOn(paymentIntegrationService, 'submitPayment')
                            .mockReturnValueOnce(Promise.reject(identifyShopperError))
                            .mockImplementationOnce(jest.fn());

                        await strategy.execute(getOrderRequestBody());

                        expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                        expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                        expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(1);
                        expect(onActionHandled).toHaveBeenCalled();
                    });

                    it('returns UNKNOWN_ERROR when submitPayment fails', async () => {
                        jest.spyOn(paymentIntegrationService, 'submitPayment')
                            .mockReturnValueOnce(Promise.reject(identifyShopperError))
                            .mockReturnValueOnce(Promise.reject(challengeShopperError))
                            .mockReturnValue(Promise.reject(getUnknownError()));

                        await expect(strategy.execute(getOrderRequestBody())).rejects.toThrow(
                            RequestError,
                        );

                        expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(3);
                        expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                        expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(2);
                    });
                });
            });

            describe('submitPayment fails with challengeShopperError', () => {
                beforeEach(async () => {
                    jest.spyOn(paymentIntegrationService, 'submitPayment').mockReturnValueOnce(
                        Promise.reject(challengeShopperError),
                    );

                    await strategy.initialize(options);
                });

                it('calls submitPayment when additional action completes', async () => {
                    jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementationOnce(
                        jest.fn(),
                    );

                    await strategy.execute(getOrderRequestBody());

                    expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(1);
                });

                it('returns UNKNOWN_ERROR when submitPayment fails', async () => {
                    jest.spyOn(paymentIntegrationService, 'submitPayment')
                        .mockReturnValueOnce(Promise.reject(getUnknownError()))
                        .mockImplementationOnce(jest.fn());

                    await expect(strategy.execute(getOrderRequestBody())).rejects.toThrow(
                        RequestError,
                    );

                    expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.create).toHaveBeenCalledTimes(2);
                    expect(adyenCheckout.createFromAction).toHaveBeenCalledTimes(1);
                });
            });

            describe('when the klarna widget action is returned with the experiment enabled', () => {
                it('renders the widget through the klarna component instead of createFromAction', async () => {
                    const klarnaSdkActionError = new RequestError(
                        getResponse({
                            ...getErrorPaymentResponseBody(),
                            provider_data: {
                                resultCode: ResultCode.ChallengeShopper,
                                action: '{"paymentMethodType":"klarna","sdkData":{"token":"TOKEN"},"type":"sdk"}',
                            },
                            errors: [{ code: 'additional_action_required' }],
                        }),
                    );
                    let handleOnAdditionalDetails: (
                        state: AdyenAdditionalActionState,
                        component?: AdyenComponent,
                        actions?: { resolve: () => void; reject: () => void },
                    ) => unknown = jest.fn();
                    const actions = { resolve: jest.fn(), reject: jest.fn() };
                    const klarnaActionComponent: AdyenComponent = {
                        mount: jest.fn(() => document.createElement('div')),
                        unmount: jest.fn(),
                        submit: jest.fn(),
                        componentRef: { showValidation: jest.fn() },
                        handleAction: jest.fn(() => {
                            handleOnAdditionalDetails(
                                { data: { details: { authorization_token: 'TOKEN' } } } as any,
                                undefined,
                                actions,
                            );
                        }),
                    };

                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getStoreConfigOrThrow',
                    ).mockReturnValue({
                        checkoutSettings: {
                            features: { 'PI-5661.adyen_sdk_upgrade': true },
                        },
                    } as unknown as ReturnType<PaymentIntegrationSelectors['getStoreConfigOrThrow']>);
                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getPaymentMethodOrThrow',
                    ).mockReturnValue(getAdyenV3('klarna'));
                    jest.spyOn(paymentIntegrationService, 'submitPayment')
                        .mockReset()
                        .mockImplementationOnce(() => Promise.reject(klarnaSdkActionError))
                        .mockImplementationOnce(jest.fn());
                    adyenCheckout.createComponent = jest
                        .fn()
                        .mockReturnValueOnce({
                            mount: jest.fn(() => document.createElement('div')),
                            unmount: jest.fn(),
                            submit: jest.fn(),
                        })
                        .mockImplementationOnce((_type, componentOptions) => {
                            handleOnAdditionalDetails = componentOptions.onAdditionalDetails;

                            return klarnaActionComponent;
                        });
                    jest.spyOn(adyenCheckout, 'createFromAction');

                    await strategy.initialize(options);
                    await strategy.execute(getOrderRequestBody(AdyenPaymentMethodType.Klarna));

                    expect(adyenCheckout.createFromAction).not.toHaveBeenCalled();
                    expect(adyenCheckout.createComponent).toHaveBeenNthCalledWith(
                        2,
                        'klarna',
                        expect.objectContaining({
                            useKlarnaWidget: true,
                            onActionHandled: expect.any(Function),
                        }),
                    );
                    expect(klarnaActionComponent.mount).toHaveBeenCalled();
                    expect(klarnaActionComponent.handleAction).toHaveBeenCalledWith(
                        expect.objectContaining({ type: 'sdk', paymentMethodType: 'klarna' }),
                    );
                    expect(actions.resolve).toHaveBeenCalled();
                    expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                });
            });
        });
    });

    describe('#finalize()', () => {
        it('throws an error to inform that order finalization is not required', () => {
            const promise = strategy.finalize();

            return expect(promise).rejects.toBeInstanceOf(OrderFinalizationNotRequiredError);
        });
    });

    describe('#deinitialize', () => {
        beforeEach(() => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(getAdyenV3());
        });

        it('deinitialize adyen payment strategy', async () => {
            const adyenClient = getAdyenClient();
            const adyenComponent = adyenClient.create('scheme', {});

            jest.spyOn(adyenV3ScriptLoader, 'load').mockReturnValue(Promise.resolve(adyenClient));
            jest.spyOn(adyenClient, 'create').mockReturnValue(adyenComponent);
            adyenClient.createComponent = jest.fn().mockReturnValue(adyenComponent);

            await strategy.initialize(getInitializeOptions());

            const promise = strategy.deinitialize();

            expect(adyenComponent.unmount).toHaveBeenCalled();

            return expect(promise).resolves.toBeUndefined();
        });

        it('does not unmount when adyen component is not available', () => {
            const promise = strategy.deinitialize();

            return expect(promise).resolves.toBeUndefined();
        });
    });
});
