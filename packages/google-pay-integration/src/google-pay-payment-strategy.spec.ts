import { createFormPoster } from '@bigcommerce/form-poster';
import { createRequestSender } from '@bigcommerce/request-sender';
import { createScriptLoader } from '@bigcommerce/script-loader';
import { EventEmitter } from 'events';

import {
    BillingAddressRequestBody,
    InvalidArgumentError,
    MissingDataError,
    MissingDataErrorType,
    OrderFinalizationNotRequiredError,
    OrderRequestBody,
    PaymentArgumentInvalidError,
    PaymentInitializeOptions,
    PaymentIntegrationSelectors,
    PaymentIntegrationService,
    PaymentMethod,
    PaymentMethodBankDeclinedAuthenticationError,
    PaymentMethodCancelledError,
    PaymentStatusTypes,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    getCart,
    getCheckout,
    getConfig,
    PaymentIntegrationServiceMock,
} from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import GooglePayGateway from './gateways/google-pay-gateway';
import { WithGooglePayPaymentInitializeOptions } from './google-pay-payment-initialize-options';
import GooglePayPaymentProcessor from './google-pay-payment-processor';
import GooglePayPaymentStrategy from './google-pay-payment-strategy';
import GooglePayScriptLoader from './google-pay-script-loader';
import getCardDataResponse from './mocks/google-pay-card-data-response.mock';
import { getGeneric } from './mocks/google-pay-payment-method.mock';
import getGooglePaymentsClientMocks from './mocks/google-pay-payments-client.mock';
import { createInitializeImplementationMock } from './mocks/google-pay-processor-initialize.mock';
import {
    CallbackTriggerType,
    ErrorReasonType,
    GooglePayErrorObject,
    GooglePayInitializationData,
    GooglePaymentsClient,
    NewTransactionInfo,
} from './types';

const LoadingShow = jest.fn();
const LoadingHide = jest.fn();

jest.mock('@bigcommerce/checkout-sdk/ui', () => ({
    LoadingIndicator: jest.fn().mockImplementation(() => ({
        show: LoadingShow,
        hide: LoadingHide,
    })),
}));

describe('GooglePayPaymentStrategy', () => {
    const BUTTON_ID = 'my_awesome_google_pay_button';

    let clientMocks: ReturnType<typeof getGooglePaymentsClientMocks>;
    let paymentsClient: GooglePaymentsClient;
    let scriptLoader: GooglePayScriptLoader;
    let paymentIntegrationService: PaymentIntegrationService;
    let processor: GooglePayPaymentProcessor;
    let strategy: GooglePayPaymentStrategy;
    let options: PaymentInitializeOptions & WithGooglePayPaymentInitializeOptions;
    let button: HTMLDivElement;
    let eventEmitter: EventEmitter;
    const storeConfig = getConfig().storeConfig;

    beforeEach(() => {
        paymentIntegrationService = new PaymentIntegrationServiceMock();
        eventEmitter = new EventEmitter();

        jest.spyOn(paymentIntegrationService, 'loadPaymentMethod').mockReset();

        jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethodOrThrow').mockReturnValue(
            getGeneric(),
        );

        jest.spyOn(paymentIntegrationService.getState(), 'getStoreConfigOrThrow').mockReturnValue(
            storeConfig,
        );

        clientMocks = getGooglePaymentsClientMocks();
        paymentsClient = clientMocks.paymentsClient;
        scriptLoader = new GooglePayScriptLoader(createScriptLoader());
        jest.spyOn(scriptLoader, 'getGooglePaymentsClient').mockResolvedValue(paymentsClient);

        processor = new GooglePayPaymentProcessor(
            scriptLoader,
            new GooglePayGateway('example', paymentIntegrationService),
            createRequestSender(),
            createFormPoster(),
        );
        jest.spyOn(processor, 'initialize').mockResolvedValue(undefined);
        jest.spyOn(processor, 'initializeWidget').mockResolvedValue(undefined);
        jest.spyOn(processor, 'processAdditionalAction').mockResolvedValue(undefined);
        jest.spyOn(processor, 'showPaymentSheet').mockResolvedValue(getCardDataResponse());
        jest.spyOn(processor, 'setExternalCheckoutXhr').mockResolvedValue(undefined);
        jest.spyOn(processor, 'getNonce').mockResolvedValue('abc.123.xyz');
        jest.spyOn(processor, 'handleCoupons').mockResolvedValue({
            newOfferInfo: {
                offers: [{ description: 'Coupon description', redemptionCode: 'code' }],
            },
        });
        strategy = new GooglePayPaymentStrategy(paymentIntegrationService, processor);

        options = {
            methodId: 'googlepayworldpayaccess',
            googlepayworldpayaccess: {
                loadingContainerId: 'id',
                walletButton: BUTTON_ID,
                onError: jest.fn(),
                onPaymentSelect: jest.fn(),
            },
        };
    });

    beforeEach(() => {
        button = document.createElement('div');

        button.id = BUTTON_ID;

        document.body.appendChild(button);

        jest.spyOn(button, 'addEventListener');
        jest.spyOn(button, 'removeEventListener');
    });

    afterEach(() => {
        button.remove();
    });

    describe('#initialize', () => {
        it('should initialize the strategy', async () => {
            const initialize = strategy.initialize(options);
            const initializeWidgetMock = jest.spyOn(processor, 'initializeWidget');

            await expect(initialize).resolves.toBeUndefined();
            expect(initializeWidgetMock).not.toHaveBeenCalled();
        });

        it('should initialize processor', async () => {
            const getPaymentMethod = () =>
                (
                    (processor.initialize as jest.Mock).mock
                        .calls[0][0] as () => PaymentMethod<GooglePayInitializationData>
                )();
            const paymentMethod = getGeneric();

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(paymentMethod);

            await strategy.initialize(options);

            expect(getPaymentMethod()).toBe(paymentMethod);
        });

        it('should bind payment button', async () => {
            await strategy.initialize(options);

            expect(button.addEventListener).toHaveBeenCalledWith('click', expect.any(Function));
        });

        it('should bind payment button once', async () => {
            await strategy.initialize(options);
            await strategy.initialize(options);

            expect(button.addEventListener).toHaveBeenCalledTimes(1);
        });

        describe('should fail if:', () => {
            test('options is missing', async () => {
                const initialize = strategy.initialize();

                await expect(initialize).rejects.toThrow(InvalidArgumentError);
            });

            test('methodId is empty', async () => {
                options.methodId = '';

                const initialize = strategy.initialize(options);

                await expect(initialize).rejects.toThrow(InvalidArgumentError);
            });

            test('methodId is not a google pay key', async () => {
                options.methodId = 'foo';

                const initialize = strategy.initialize(options);

                await expect(initialize).rejects.toThrow(InvalidArgumentError);
            });

            test('googlePayOptions is missing', async () => {
                delete options.googlepayworldpayaccess;

                const initialize = strategy.initialize(options);

                await expect(initialize).rejects.toThrow(InvalidArgumentError);
            });

            test('walletButton is missing', async () => {
                options.googlepayworldpayaccess = {};

                const initialize = strategy.initialize(options);

                await expect(initialize).rejects.toThrow(InvalidArgumentError);
            });

            test('walletButton is empty', async () => {
                options.googlepayworldpayaccess = {
                    walletButton: '',
                };

                const initialize = strategy.initialize(options);

                await expect(initialize).rejects.toThrow(InvalidArgumentError);
            });

            test('container is empty', async () => {
                options.googlepayworldpayaccess = {
                    container: '',
                };

                const initialize = strategy.initialize(options);

                await expect(initialize).rejects.toThrow(InvalidArgumentError);
            });
        });
    });

    describe('#initialize with WebView', () => {
        it('should call setIsWebViewExperimentOn with true when initializationData has it enabled', async () => {
            const paymentMethod = {
                ...getGeneric(),
                initializationData: {
                    ...getGeneric().initializationData,
                    isWebViewExperimentOn: true,
                },
            };

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(paymentMethod);

            jest.spyOn(processor, 'setIsWebViewExperimentOn');

            await strategy.initialize(options);

            expect(processor.setIsWebViewExperimentOn).toHaveBeenCalledWith(true);
        });

        it('should call setIsWebViewExperimentOn with false when initializationData has it disabled', async () => {
            const paymentMethod = {
                ...getGeneric(),
                initializationData: {
                    ...getGeneric().initializationData,
                    isWebViewExperimentOn: false,
                },
            };

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(paymentMethod);

            jest.spyOn(processor, 'setIsWebViewExperimentOn');

            await strategy.initialize(options);

            expect(processor.setIsWebViewExperimentOn).toHaveBeenCalledWith(false);
        });

        it('should call setIsWebViewExperimentOn with false when isWebViewExperimentOn is undefined', async () => {
            const paymentMethod = {
                ...getGeneric(),
                initializationData: {
                    ...getGeneric().initializationData,
                    isWebViewExperimentOn: undefined,
                },
            };

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(paymentMethod);

            jest.spyOn(processor, 'setIsWebViewExperimentOn');

            await strategy.initialize(options);

            expect(processor.setIsWebViewExperimentOn).toHaveBeenCalledWith(false);
        });

        it('should call setIsWebViewExperimentOn before processor.initialize', async () => {
            const callOrder: string[] = [];

            jest.spyOn(processor, 'setIsWebViewExperimentOn').mockImplementation(() => {
                callOrder.push('setIsWebViewExperimentOn');
            });

            jest.spyOn(processor, 'initialize').mockImplementation(() => {
                callOrder.push('initialize');

                return Promise.resolve();
            });

            await strategy.initialize(options);

            expect(callOrder).toStrictEqual(['setIsWebViewExperimentOn', 'initialize']);
        });
    });

    describe('#getGooglePayClientOptions with WebView', () => {
        it('should initialize processor without paymentDataCallbacks when in webview', async () => {
            jest.spyOn(processor, 'isWebViewWithRestrictions').mockReturnValue(true);

            await strategy.initialize(options);

            expect(processor.initialize).toHaveBeenCalledWith(expect.any(Function), {});
        });

        it('should initialize processor with paymentDataCallbacks when not in webview', async () => {
            jest.spyOn(processor, 'isWebViewWithRestrictions').mockReturnValue(false);

            await strategy.initialize(options);

            expect(processor.initialize).toHaveBeenCalledWith(
                expect.any(Function),
                expect.objectContaining({
                    paymentDataCallbacks: expect.objectContaining({
                        onPaymentDataChanged: expect.any(Function),
                    }),
                }),
            );
        });
    });

    describe('#execute', () => {
        let payload: OrderRequestBody;

        beforeEach(async () => {
            payload = {
                payment: {
                    methodId: 'example',
                },
            };

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...getGeneric(),
                initializationData: {
                    ...getGeneric().initializationData,
                    nonce: 'abc.123.xyz',
                },
            });

            await strategy.initialize(options);

            jest.spyOn(paymentIntegrationService, 'loadPaymentMethod').mockClear();
        });

        it('should execute the strategy', async () => {
            const execute = strategy.execute(payload);

            await expect(execute).resolves.toBeUndefined();
        });

        it('should call getPaymentMethodOrThrow', async () => {
            await strategy.execute(payload);

            expect(paymentIntegrationService.getState().getPaymentMethodOrThrow).toHaveBeenCalled();
        });

        it('should submit the order', async () => {
            await strategy.execute(payload);

            expect(paymentIntegrationService.submitOrder).toHaveBeenCalled();
        });

        it('should submit the payment', async () => {
            await strategy.execute(payload);

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId: 'example',
                paymentData: {
                    nonce: 'abc.123.xyz',
                },
            });
        });

        it('should pass the payment data to the processor when collecting extra payment data', async () => {
            jest.spyOn(processor, 'extraPaymentData');

            await strategy.execute({
                payment: { methodId: 'example', paymentData: { shouldSaveInstrument: true } },
            });

            expect(processor.extraPaymentData).toHaveBeenCalledWith({
                shouldSaveInstrument: true,
            });
        });

        it('should process additional action', async () => {
            jest.spyOn(paymentIntegrationService, 'submitPayment').mockRejectedValue('error');

            await strategy.execute(payload);

            expect(processor.processAdditionalAction).toHaveBeenCalledWith('error', 'example');
        });

        it('does not invalidate the cached payment method when the additional action is a redirect', async () => {
            jest.spyOn(paymentIntegrationService, 'submitPayment').mockRejectedValue('error');

            await strategy.execute(payload);

            expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
        });

        describe('when the PI-5643.google_pay_handle_unsuccessful_3ds_check experiment is on', () => {
            beforeEach(() => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getStoreConfigOrThrow',
                ).mockReturnValue({
                    ...storeConfig,
                    checkoutSettings: {
                        ...storeConfig.checkoutSettings,
                        features: {
                            ...storeConfig.checkoutSettings.features,
                            'PI-5643.google_pay_handle_unsuccessful_3ds_check': true,
                        },
                    },
                });
            });

            it('invalidates the cached payment method when the additional action is a hard decline', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockRejectedValue('error');
                jest.spyOn(processor, 'processAdditionalAction').mockRejectedValue(
                    new Error('Payment was declined'),
                );

                await expect(strategy.execute(payload)).rejects.toThrow('Payment was declined');

                expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith('example');
            });

            describe.each([
                [true, 'forgets'],
                [false, 'does not forget'],
            ])('when isPlaceOrderInModalExperimentOn is %s', (isOn, title) => {
                beforeEach(() => {
                    jest.spyOn(paymentIntegrationService, 'forgetCheckout').mockClear();
                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getPaymentMethod',
                    ).mockReturnValue({
                        ...getGeneric(),
                        initializationData: {
                            ...getGeneric().initializationData,
                            isPlaceOrderInModalExperimentOn: isOn,
                        },
                    });
                    jest.spyOn(paymentIntegrationService, 'submitPayment').mockRejectedValue(
                        'error',
                    );
                });

                it(`${title} the remote checkout provider when the additional action is a hard decline`, async () => {
                    jest.spyOn(processor, 'processAdditionalAction').mockRejectedValue(
                        new Error('Payment was declined'),
                    );

                    await expect(strategy.execute(payload)).rejects.toThrow('Payment was declined');

                    if (isOn) {
                        expect(paymentIntegrationService.forgetCheckout).toHaveBeenCalledWith(
                            'example',
                        );
                    } else {
                        expect(paymentIntegrationService.forgetCheckout).not.toHaveBeenCalled();
                    }
                });

                it('does not forget the remote checkout provider when the additional action is a redirect', async () => {
                    await strategy.execute(payload);

                    expect(paymentIntegrationService.forgetCheckout).not.toHaveBeenCalled();
                });
            });
        });

        describe('when the PI-5643.google_pay_handle_unsuccessful_3ds_check experiment is off', () => {
            it('does not invalidate the cached payment method when the additional action is a hard decline', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockRejectedValue('error');
                jest.spyOn(processor, 'processAdditionalAction').mockRejectedValue(
                    new Error('Payment was declined'),
                );

                await expect(strategy.execute(payload)).rejects.toThrow('Payment was declined');

                expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
            });
        });

        describe('should fail if:', () => {
            test('payment is missing', async () => {
                const execute = strategy.execute({});

                await expect(execute).rejects.toThrow(PaymentArgumentInvalidError);
            });

            test('methodId is empty', async () => {
                const execute = strategy.execute({
                    payment: {
                        methodId: '',
                    },
                });

                await expect(execute).rejects.toThrow(PaymentArgumentInvalidError);
            });

            test('nonce is missing', async () => {
                jest.spyOn(processor, 'getNonce').mockRejectedValue(
                    new MissingDataError(MissingDataErrorType.MissingConsignments),
                );
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue(getGeneric());

                await expect(strategy.execute(payload)).rejects.toThrow(MissingDataError);
            });
        });
    });

    describe('#handleClick', () => {
        const internalError = new Error('internal error');

        const createInitializeWidgetMock = (error?: unknown) =>
            jest.spyOn(processor, 'initializeWidget').mockImplementation(
                error
                    ? () => {
                          throw error;
                      }
                    : undefined,
            );

        afterEach(() => {
            jest.clearAllMocks();
        });

        it('triggers onError callback on wallet button click', async () => {
            const rejectedInitializeWidgetMock = createInitializeWidgetMock(internalError);

            await strategy.initialize(options);

            const [, clickHandler] = (button.addEventListener as jest.Mock).mock.calls.find(
                ([eventName]) => eventName === 'click',
            );

            await expect(clickHandler(new MouseEvent('click'))).rejects.toThrow(internalError);

            expect(LoadingHide).toHaveBeenCalled();
            expect(rejectedInitializeWidgetMock).toHaveBeenCalledTimes(1);
            expect(options.googlepayworldpayaccess?.onError).toHaveBeenCalled();
        });

        describe('#getGooglePayClientOptions', () => {
            let mockReturnedPaymentDataChangedValue: NewTransactionInfo;

            beforeEach(() => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getStoreConfigOrThrow',
                ).mockReturnValue(storeConfig);
                jest.spyOn(paymentIntegrationService.getState(), 'getCartOrThrow').mockReturnValue(
                    getCart(),
                );
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getCheckoutOrThrow',
                ).mockReturnValue(getCheckout());

                const initializeMock = createInitializeImplementationMock(
                    eventEmitter,
                    CallbackTriggerType.INITIALIZE,
                    (res) => {
                        if (res) {
                            mockReturnedPaymentDataChangedValue = res;
                        }
                    },
                );

                jest.spyOn(processor, 'initialize').mockImplementation(initializeMock);

                jest.spyOn(processor, 'showPaymentSheet').mockImplementation(() => {
                    eventEmitter.emit('onPaymentDataChanged');

                    return Promise.resolve(getCardDataResponse());
                });
            });

            it('should load checkout via onPaymentDataChanged callback', async () => {
                const initializeWidgetMock = jest.spyOn(processor, 'initializeWidget');

                await strategy.initialize(options);

                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.loadCheckout).toHaveBeenCalled();
                expect(initializeWidgetMock).toHaveBeenCalledTimes(1);
                expect(LoadingShow).toHaveBeenCalled();
            });

            it('should return updated transactionInfo', async () => {
                await strategy.initialize(options);

                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(mockReturnedPaymentDataChangedValue).toStrictEqual({
                    newTransactionInfo: {
                        countryCode: 'US',
                        currencyCode: 'USD',
                        totalPriceStatus: 'FINAL',
                        totalPrice: '190.00',
                    },
                });
            });

            it('should update billing address if the "do not override address" experiment is OFF', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getStoreConfigOrThrow',
                ).mockReturnValue({
                    ...storeConfig,
                    checkoutSettings: {
                        ...storeConfig.checkoutSettings,
                        features: {
                            ...storeConfig.checkoutSettings.features,
                            'PI-5031.google_pay_dont_override_address': false,
                        },
                    },
                });

                const billingAddress = { city: 'New York', address1: '5th Ave' };

                jest.spyOn(processor, 'showPaymentSheet').mockResolvedValue(getCardDataResponse());
                jest.spyOn(processor, 'mapToBillingAddressRequestBody').mockReturnValue(
                    billingAddress as BillingAddressRequestBody,
                );

                const updateAddressSpy = jest
                    .spyOn(paymentIntegrationService, 'updateBillingAddress')
                    .mockResolvedValue(paymentIntegrationService.getState());

                await strategy.initialize(options);
                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(updateAddressSpy).toHaveBeenCalledWith(billingAddress);
            });

            it('should NOT update billing address if the "do not override address" experiment is ON', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getStoreConfigOrThrow',
                ).mockReturnValue({
                    ...storeConfig,
                    checkoutSettings: {
                        ...storeConfig.checkoutSettings,
                        features: {
                            ...storeConfig.checkoutSettings.features,
                            'PI-5031.google_pay_dont_override_address': true,
                        },
                    },
                });

                jest.spyOn(processor, 'showPaymentSheet').mockResolvedValue(getCardDataResponse());

                const updateAddressSpy = jest.spyOn(
                    paymentIntegrationService,
                    'updateBillingAddress',
                );

                await strategy.initialize(options);
                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(updateAddressSpy).not.toHaveBeenCalled();
            });

            describe('Coupons', () => {
                it('should call handleCoupons on initialize', async () => {
                    const initializeMock = createInitializeImplementationMock(
                        eventEmitter,
                        CallbackTriggerType.OFFER,
                        (res) => {
                            if (res) {
                                mockReturnedPaymentDataChangedValue = res;
                            }
                        },
                    );

                    jest.spyOn(processor, 'initialize').mockImplementation(initializeMock);

                    jest.spyOn(processor, 'showPaymentSheet').mockImplementation(() => {
                        eventEmitter.emit('onPaymentDataChanged');

                        return Promise.resolve(getCardDataResponse());
                    });

                    await strategy.initialize(options);

                    button.click();

                    await new Promise((resolve) => process.nextTick(resolve));

                    expect(processor.handleCoupons).toHaveBeenCalledWith({
                        redemptionCodes: ['coupon_code'],
                    });
                });

                it('should update offers data', async () => {
                    const initializeMock = createInitializeImplementationMock(
                        eventEmitter,
                        CallbackTriggerType.OFFER,
                        (res) => {
                            if (res) {
                                mockReturnedPaymentDataChangedValue = res;
                            }
                        },
                    );

                    jest.spyOn(processor, 'initialize').mockImplementation(initializeMock);

                    jest.spyOn(processor, 'showPaymentSheet').mockImplementation(() => {
                        eventEmitter.emit('onPaymentDataChanged');

                        return Promise.resolve(getCardDataResponse());
                    });

                    await strategy.initialize(options);

                    button.click();

                    await new Promise((resolve) => process.nextTick(resolve));

                    expect(mockReturnedPaymentDataChangedValue).toStrictEqual({
                        newTransactionInfo: {
                            countryCode: 'US',
                            currencyCode: 'USD',
                            totalPriceStatus: 'FINAL',
                            totalPrice: '190.00',
                        },
                        newOfferInfo: {
                            offers: [
                                {
                                    description: 'Coupon description',
                                    redemptionCode: 'code',
                                },
                            ],
                        },
                    });
                });

                it('should return a Google Pay error', async () => {
                    jest.spyOn(processor, 'handleCoupons').mockResolvedValue({
                        error: {
                            message: 'Error message',
                            reason: ErrorReasonType.OFFER_INVALID,
                            intent: CallbackTriggerType.OFFER,
                        },
                        newOfferInfo: {
                            offers: [],
                        },
                    });

                    const initializeMock = createInitializeImplementationMock(
                        eventEmitter,
                        CallbackTriggerType.OFFER,
                        (res) => {
                            if (res) {
                                mockReturnedPaymentDataChangedValue = res;
                            }
                        },
                    );

                    jest.spyOn(processor, 'initialize').mockImplementation(initializeMock);

                    jest.spyOn(processor, 'showPaymentSheet').mockImplementation(() => {
                        eventEmitter.emit('onPaymentDataChanged');

                        return Promise.resolve(getCardDataResponse());
                    });

                    await strategy.initialize(options);

                    button.click();

                    await new Promise((resolve) => process.nextTick(resolve));

                    expect(mockReturnedPaymentDataChangedValue).toStrictEqual({
                        newTransactionInfo: {
                            countryCode: 'US',
                            currencyCode: 'USD',
                            totalPriceStatus: 'FINAL',
                            totalPrice: '190.00',
                        },
                        error: {
                            message: 'Error message',
                            reason: ErrorReasonType.OFFER_INVALID,
                            intent: CallbackTriggerType.OFFER,
                        },
                        newOfferInfo: {
                            offers: [],
                        },
                    });
                });

                it('should not call handleCoupons if user not signed it to google pay', async () => {
                    jest.spyOn(processor, 'getNonce').mockRejectedValue(
                        new MissingDataError(MissingDataErrorType.MissingConsignments),
                    );

                    const initializeMock = createInitializeImplementationMock(
                        eventEmitter,
                        CallbackTriggerType.OFFER,
                        (res) => {
                            if (res) {
                                mockReturnedPaymentDataChangedValue = res;
                            }
                        },
                    );

                    jest.spyOn(processor, 'initialize').mockImplementation(initializeMock);

                    jest.spyOn(processor, 'showPaymentSheet').mockImplementation(() => {
                        eventEmitter.emit('onPaymentDataChanged');

                        return Promise.resolve(getCardDataResponse());
                    });

                    await strategy.initialize(options);

                    const [, clickHandler] = (button.addEventListener as jest.Mock).mock.calls.find(
                        ([eventName]) => eventName === 'click',
                    );

                    await expect(clickHandler(new MouseEvent('click'))).rejects.toThrow(
                        MissingDataError,
                    );

                    expect(processor.handleCoupons).not.toHaveBeenCalled();
                });
            });
        });

        describe('direct pay on click', () => {
            let completeCheckoutFlowSpy: jest.SpyInstance;

            beforeEach(async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getStoreConfigOrThrow',
                ).mockReturnValue(storeConfig);

                jest.spyOn(processor, 'mapToBillingAddressRequestBody').mockReturnValue(undefined);

                completeCheckoutFlowSpy = jest
                    .spyOn(Object.getPrototypeOf(strategy), '_completeCheckoutFlow')
                    .mockImplementation(() => undefined);

                await strategy.initialize(options);
            });

            afterEach(() => {
                completeCheckoutFlowSpy.mockRestore();
            });

            it('should show loading indicator on button click', async () => {
                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(LoadingShow).toHaveBeenCalled();
            });

            it('should call setExternalCheckoutXhr with methodId and payment sheet response', async () => {
                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(processor.setExternalCheckoutXhr).toHaveBeenCalledWith(
                    options.methodId,
                    getCardDataResponse(),
                    undefined,
                );
            });

            it('should NOT call loadCheckout on the success path', async () => {
                const strategyInternal = strategy as unknown as {
                    _interactWithPaymentSheetAndPay(): Promise<void>;
                };

                await strategyInternal._interactWithPaymentSheetAndPay();

                expect(paymentIntegrationService.loadCheckout).not.toHaveBeenCalled();
            });

            it('should call loadCheckout and re-throw when execute() throws, to restore UI state', async () => {
                const paymentError = new Error('payment failed');

                jest.spyOn(strategy, 'execute').mockRejectedValueOnce(paymentError);

                const strategyInternal = strategy as unknown as {
                    _interactWithPaymentSheetAndPay(): Promise<void>;
                };

                await expect(strategyInternal._interactWithPaymentSheetAndPay()).rejects.toThrow(
                    paymentError,
                );

                expect(paymentIntegrationService.loadCheckout).toHaveBeenCalledTimes(1);
            });

            it('should load payment method with the correct methodId', async () => {
                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                    options.methodId,
                );
            });

            it('should re-initialize processor with fresh payment method', async () => {
                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                // called once in strategy.initialize() and once in _interactWithPaymentSheetAndPay
                expect(processor.initialize).toHaveBeenCalledTimes(2);
            });

            it('should execute payment with methodId', async () => {
                const executeSpy = jest.spyOn(strategy, 'execute');

                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(executeSpy).toHaveBeenCalledWith({
                    useStoreCredit: false,
                    payment: {
                        methodId: options.methodId,
                        paymentData: {},
                    },
                });
            });

            it('should hide loading indicator after completing checkout', async () => {
                completeCheckoutFlowSpy.mockRestore();

                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(LoadingHide).toHaveBeenCalled();
            });

            it('should update billing address if the "do not override address" experiment is OFF', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getStoreConfigOrThrow',
                ).mockReturnValue({
                    ...storeConfig,
                    checkoutSettings: {
                        ...storeConfig.checkoutSettings,
                        features: {
                            ...storeConfig.checkoutSettings.features,
                            'PI-5031.google_pay_dont_override_address': false,
                        },
                    },
                });

                const billingAddress = { city: 'New York', address1: '5th Ave' };

                jest.spyOn(processor, 'mapToBillingAddressRequestBody').mockReturnValue(
                    billingAddress as BillingAddressRequestBody,
                );

                const updateAddressSpy = jest
                    .spyOn(paymentIntegrationService, 'updateBillingAddress')
                    .mockResolvedValue(paymentIntegrationService.getState());

                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(updateAddressSpy).toHaveBeenCalledWith(billingAddress);
            });

            it('should NOT update billing address if the "do not override address" experiment is ON', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getStoreConfigOrThrow',
                ).mockReturnValue({
                    ...storeConfig,
                    checkoutSettings: {
                        ...storeConfig.checkoutSettings,
                        features: {
                            ...storeConfig.checkoutSettings.features,
                            'PI-5031.google_pay_dont_override_address': true,
                        },
                    },
                });

                const updateAddressSpy = jest.spyOn(
                    paymentIntegrationService,
                    'updateBillingAddress',
                );

                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(updateAddressSpy).not.toHaveBeenCalled();
            });
        });
    });

    describe('#initialize with container', () => {
        const CONTAINER_ID = 'checkout-payment-continue';

        let containerHost: HTMLDivElement;
        let brandedButton: HTMLButtonElement;
        let containerButtonOnClick: (event: MouseEvent) => Promise<void>;

        beforeEach(() => {
            containerHost = document.createElement('div');
            containerHost.id = CONTAINER_ID;
            document.body.appendChild(containerHost);

            brandedButton = document.createElement('button');
            jest.spyOn(brandedButton, 'remove');
            jest.spyOn(brandedButton, 'removeEventListener');

            jest.spyOn(processor, 'addPaymentButton').mockImplementation(
                (_containerId, buttonOpts) => {
                    containerButtonOnClick = buttonOpts.onClick;

                    brandedButton.onclick = (event: MouseEvent) => {
                        void buttonOpts.onClick(event);
                    };

                    return brandedButton;
                },
            );

            options = {
                methodId: 'googlepayworldpayaccess',
                googlepayworldpayaccess: {
                    loadingContainerId: 'id',
                    container: CONTAINER_ID,
                    onError: jest.fn(),
                },
            };
        });

        afterEach(() => {
            brandedButton.onclick = null;
            containerHost.remove();
        });

        describe('#initialize', () => {
            it('should initialize when only container is provided', async () => {
                const initialize = strategy.initialize(options);

                await expect(initialize).resolves.toBeUndefined();

                expect(processor.addPaymentButton).toHaveBeenCalledWith(
                    CONTAINER_ID,
                    expect.objectContaining({
                        buttonColor: 'default',
                        buttonType: 'pay',
                        buttonSizeMode: 'fill',
                        onClick: expect.any(Function),
                    }),
                );
            });

            it('should pass custom buttonColor and buttonType to addPaymentButton', async () => {
                options.googlepayworldpayaccess = {
                    ...options.googlepayworldpayaccess,
                    buttonColor: 'black',
                    buttonType: 'checkout',
                };

                await strategy.initialize(options);

                expect(processor.addPaymentButton).toHaveBeenCalledWith(
                    CONTAINER_ID,
                    expect.objectContaining({
                        buttonColor: 'black',
                        buttonType: 'checkout',
                    }),
                );
            });

            it('should defer addPaymentButton until onInit calls renderButton', async () => {
                const onInit = jest.fn();

                options.googlepayworldpayaccess = {
                    ...options.googlepayworldpayaccess,
                    onInit,
                };

                await strategy.initialize(options);

                expect(processor.addPaymentButton).not.toHaveBeenCalled();
                expect(onInit).toHaveBeenCalledWith(expect.any(Function));

                const [[renderButton]] = onInit.mock.calls;

                renderButton();

                expect(processor.addPaymentButton).toHaveBeenCalledTimes(1);
            });

            it('should add button only once when initialize is called twice', async () => {
                await strategy.initialize(options);
                await strategy.initialize(options);

                expect(processor.addPaymentButton).toHaveBeenCalledTimes(1);
            });

            it('should add button only once when renderButton is called twice via onInit', async () => {
                let capturedRenderButton!: () => void;
                const onInit = jest.fn((renderButton: () => void) => {
                    capturedRenderButton = renderButton;
                });

                options.googlepayworldpayaccess = {
                    ...options.googlepayworldpayaccess,
                    onInit,
                };

                await strategy.initialize(options);

                capturedRenderButton();
                capturedRenderButton();

                expect(processor.addPaymentButton).toHaveBeenCalledTimes(1);
            });

            describe('should fail if:', () => {
                test('container element is not in the DOM', async () => {
                    jest.spyOn(processor, 'addPaymentButton').mockReturnValue(undefined);

                    const initialize = strategy.initialize(options);

                    await expect(initialize).rejects.toThrow(InvalidArgumentError);
                });
            });
        });

        describe('when the shopper chooses to save the instrument', () => {
            let completeCheckoutFlowSpy: jest.SpyInstance;

            beforeEach(() => {
                jest.spyOn(processor, 'mapToBillingAddressRequestBody').mockReturnValue(undefined);
                completeCheckoutFlowSpy = jest
                    .spyOn(Object.getPrototypeOf(strategy), '_completeCheckoutFlow')
                    .mockImplementation(() => undefined);
            });

            afterEach(() => {
                completeCheckoutFlowSpy.mockRestore();
            });

            it('passes the save-instrument choice into execute', async () => {
                options.googlepayworldpayaccess = {
                    ...options.googlepayworldpayaccess,
                    getFieldsValues: () => ({ shouldSaveInstrument: true }),
                };

                await strategy.initialize(options);

                const executeSpy = jest.spyOn(strategy, 'execute');

                await containerButtonOnClick(new MouseEvent('click'));

                expect(executeSpy).toHaveBeenCalledWith({
                    useStoreCredit: false,
                    payment: {
                        methodId: options.methodId,
                        paymentData: { shouldSaveInstrument: true },
                    },
                });
            });

            it('reads the choice at pay time rather than at initialize time', async () => {
                let saveInstrument = false;

                options.googlepayworldpayaccess = {
                    ...options.googlepayworldpayaccess,
                    getFieldsValues: () => ({ shouldSaveInstrument: saveInstrument }),
                };

                await strategy.initialize(options);

                saveInstrument = true;

                const executeSpy = jest.spyOn(strategy, 'execute');

                await containerButtonOnClick(new MouseEvent('click'));

                expect(executeSpy).toHaveBeenCalledWith(
                    expect.objectContaining({
                        payment: expect.objectContaining({
                            paymentData: { shouldSaveInstrument: true },
                        }),
                    }),
                );
            });

            it('does not save the instrument when no choice is provided', async () => {
                await strategy.initialize(options);

                const executeSpy = jest.spyOn(strategy, 'execute');

                await containerButtonOnClick(new MouseEvent('click'));

                expect(executeSpy).toHaveBeenCalledWith({
                    useStoreCredit: false,
                    payment: {
                        methodId: options.methodId,
                        paymentData: {},
                    },
                });
            });
        });

        describe('when clicking the container payment button', () => {
            let completeCheckoutFlowSpy: jest.SpyInstance;

            beforeEach(async () => {
                jest.spyOn(processor, 'setShouldRequestShipping');
                jest.spyOn(processor, 'mapToBillingAddressRequestBody').mockReturnValue(undefined);
                completeCheckoutFlowSpy = jest
                    .spyOn(Object.getPrototypeOf(strategy), '_completeCheckoutFlow')
                    .mockImplementation(() => undefined);

                await strategy.initialize(options);
            });

            afterEach(() => {
                completeCheckoutFlowSpy.mockRestore();
            });

            it('should run direct pay flow via _interactWithPaymentSheetAndPay', async () => {
                const executeSpy = jest.spyOn(strategy, 'execute');

                brandedButton.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(processor.setShouldRequestShipping).toHaveBeenCalledWith(false);
                expect(processor.initializeWidget).toHaveBeenCalled();
                expect(processor.showPaymentSheet).toHaveBeenCalled();
                expect(executeSpy).toHaveBeenCalledWith({
                    useStoreCredit: false,
                    payment: {
                        methodId: options.methodId,
                        paymentData: {},
                    },
                });
            });

            it('should NOT call loadCheckout on the success path', async () => {
                brandedButton.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.loadCheckout).not.toHaveBeenCalled();
            });

            it('should call loadCheckout, invoke onError, hide loading indicator, and re-throw when execute() throws', async () => {
                const paymentError = new Error('payment failed');

                jest.spyOn(strategy, 'execute').mockRejectedValueOnce(paymentError);

                await expect(containerButtonOnClick(new MouseEvent('click'))).rejects.toThrow(
                    paymentError,
                );

                expect(paymentIntegrationService.loadCheckout).toHaveBeenCalledTimes(1);
                expect(options.googlepayworldpayaccess?.onError).toHaveBeenCalled();
                expect(LoadingHide).toHaveBeenCalled();
            });

            it('should call onError when initializeWidget throws', async () => {
                const widgetError = new Error('widget failed');

                jest.spyOn(processor, 'initializeWidget').mockRejectedValueOnce(widgetError);

                await expect(containerButtonOnClick(new MouseEvent('click'))).rejects.toThrow(
                    widgetError,
                );

                expect(options.googlepayworldpayaccess?.onError).toHaveBeenCalled();
                expect(LoadingHide).toHaveBeenCalled();
            });

            it('should throw PaymentMethodCancelledError when Google Pay returns CANCELED', async () => {
                const canceledError: GooglePayErrorObject = {
                    statusCode: 'CANCELED',
                };

                jest.spyOn(processor, 'initializeWidget').mockRejectedValueOnce(canceledError);

                await expect(containerButtonOnClick(new MouseEvent('click'))).rejects.toThrow(
                    PaymentMethodCancelledError,
                );
            });
        });

        describe('#deinitialize', () => {
            it('should remove the branded button instead of removeEventListener', async () => {
                await strategy.initialize(options);
                await strategy.deinitialize();

                expect(brandedButton.remove).toHaveBeenCalled();
                expect(brandedButton.removeEventListener).not.toHaveBeenCalled();
            });
        });
    });

    describe('#finalize', () => {
        const setExperiment = (isOn: boolean) => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getStoreConfigOrThrow',
            ).mockReturnValue({
                ...storeConfig,
                checkoutSettings: {
                    ...storeConfig.checkoutSettings,
                    features: {
                        ...storeConfig.checkoutSettings.features,
                        'PI-5643.google_pay_handle_unsuccessful_3ds_check': isOn,
                    },
                },
            });
        };

        beforeEach(() => {
            jest.spyOn(paymentIntegrationService, 'finalizeOrder').mockReset();
            jest.spyOn(paymentIntegrationService, 'loadPaymentMethod').mockClear();
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentStatus').mockReset();

            setExperiment(true);
        });

        it('rejects with PaymentMethodBankDeclinedAuthenticationError without reloading the payment method when methodId is not provided', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentStatus').mockReturnValue(
                PaymentStatusTypes.INITIALIZE,
            );

            await expect(strategy.finalize()).rejects.toThrow(
                PaymentMethodBankDeclinedAuthenticationError,
            );

            expect(paymentIntegrationService.finalizeOrder).not.toHaveBeenCalled();
            expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
        });

        it('rejects with OrderFinalizationNotRequiredError when payment status is neither FINALIZE nor INITIALIZE', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentStatus').mockReturnValue(
                PaymentStatusTypes.ACKNOWLEDGE,
            );

            await expect(strategy.finalize({ methodId: 'googlepaycheckoutcom' })).rejects.toThrow(
                OrderFinalizationNotRequiredError,
            );
        });

        it('rejects with OrderFinalizationNotRequiredError when there is no order', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getOrder').mockReturnValueOnce(
                undefined,
            );
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentStatus').mockReturnValue(
                PaymentStatusTypes.INITIALIZE,
            );

            await expect(strategy.finalize({ methodId: 'googlepaycheckoutcom' })).rejects.toThrow(
                OrderFinalizationNotRequiredError,
            );
        });

        describe.each([
            'googlepaycheckoutcom',
            'googlepaytdonlinemart',
            'googlepaybraintree',
            'googlepayadyenv3',
        ])('when returning to checkout after a failed 3DS challenge with %s', (methodId) => {
            it.each([PaymentStatusTypes.INITIALIZE, PaymentStatusTypes.FINALIZE])(
                'rejects with PaymentMethodBankDeclinedAuthenticationError when payment status is %s',
                async (status) => {
                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getPaymentStatus',
                    ).mockReturnValue(status);

                    await expect(strategy.finalize({ methodId })).rejects.toThrow(
                        PaymentMethodBankDeclinedAuthenticationError,
                    );
                },
            );

            it('does not call the order finalization endpoint', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentStatus',
                ).mockReturnValue(PaymentStatusTypes.INITIALIZE);

                await expect(strategy.finalize({ methodId })).rejects.toThrow(
                    PaymentMethodBankDeclinedAuthenticationError,
                );

                expect(paymentIntegrationService.finalizeOrder).not.toHaveBeenCalled();
            });

            it('invalidates the cached payment method', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentStatus',
                ).mockReturnValue(PaymentStatusTypes.INITIALIZE);

                await expect(strategy.finalize({ methodId })).rejects.toThrow(
                    PaymentMethodBankDeclinedAuthenticationError,
                );

                expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(methodId);
            });

            it('still rejects with the declined error when reloading the payment method fails', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentStatus',
                ).mockReturnValue(PaymentStatusTypes.INITIALIZE);
                jest.spyOn(paymentIntegrationService, 'loadPaymentMethod').mockRejectedValueOnce(
                    new Error('load failed'),
                );

                await expect(strategy.finalize({ methodId })).rejects.toThrow(
                    PaymentMethodBankDeclinedAuthenticationError,
                );
            });

            describe('when isPlaceOrderInModalExperimentOn is off', () => {
                it('does not forget the remote checkout provider', async () => {
                    jest.spyOn(paymentIntegrationService, 'forgetCheckout').mockClear();
                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getPaymentMethod',
                    ).mockReturnValue({
                        ...getGeneric(),
                        initializationData: {
                            ...getGeneric().initializationData,
                            isPlaceOrderInModalExperimentOn: false,
                        },
                    });
                    jest.spyOn(
                        paymentIntegrationService.getState(),
                        'getPaymentStatus',
                    ).mockReturnValue(PaymentStatusTypes.INITIALIZE);

                    await expect(strategy.finalize({ methodId })).rejects.toThrow(
                        PaymentMethodBankDeclinedAuthenticationError,
                    );

                    expect(paymentIntegrationService.forgetCheckout).not.toHaveBeenCalled();
                });
            });

            it('forgets the remote checkout provider and reloads payment methods when isPlaceOrderInModalExperimentOn is on', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethod',
                ).mockReturnValue({
                    ...getGeneric(),
                    initializationData: {
                        ...getGeneric().initializationData,
                        isPlaceOrderInModalExperimentOn: true,
                    },
                });
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentStatus',
                ).mockReturnValue(PaymentStatusTypes.INITIALIZE);

                await expect(strategy.finalize({ methodId })).rejects.toThrow(
                    PaymentMethodBankDeclinedAuthenticationError,
                );

                expect(paymentIntegrationService.forgetCheckout).toHaveBeenCalledWith(methodId);
                expect(paymentIntegrationService.loadPaymentMethods).toHaveBeenCalled();
            });
        });

        describe('when the PI-5643.google_pay_handle_unsuccessful_3ds_check experiment is off', () => {
            beforeEach(() => {
                setExperiment(false);
            });

            it('always rejects with OrderFinalizationNotRequiredError regardless of payment status', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentStatus',
                ).mockReturnValue(PaymentStatusTypes.INITIALIZE);

                await expect(
                    strategy.finalize({ methodId: 'googlepaycheckoutcom' }),
                ).rejects.toThrow(OrderFinalizationNotRequiredError);

                expect(paymentIntegrationService.finalizeOrder).not.toHaveBeenCalled();
                expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
            });
        });
    });

    describe('#deinitialize', () => {
        it('should deinitialize the strategy', async () => {
            const deinitialize = strategy.deinitialize();

            await expect(deinitialize).resolves.toBeUndefined();
        });

        it('should NOT deinitialize the strategy if deinitialization is blocked', async () => {
            const delayedPromise = new Promise((r) => {
                setTimeout(r, 100);
            });

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getStoreConfigOrThrow',
            ).mockReturnValue({
                ...storeConfig,
                checkoutSettings: {
                    ...storeConfig.checkoutSettings,
                    features: {
                        ...storeConfig.checkoutSettings.features,
                        'PI-5031.google_pay_dont_override_address': false,
                    },
                },
            });

            jest.spyOn(processor, 'showPaymentSheet').mockResolvedValue(
                Promise.resolve(getCardDataResponse()),
            );
            jest.spyOn(paymentIntegrationService, 'updateBillingAddress').mockReturnValue(
                delayedPromise as Promise<PaymentIntegrationSelectors>,
            );

            jest.spyOn(button, 'removeEventListener');

            await strategy.initialize(options);

            button.click();
            await new Promise((resolve) => process.nextTick(resolve));
            await strategy.deinitialize();

            expect(button.removeEventListener).not.toHaveBeenCalled();
        });

        it('should unbind payment button', async () => {
            await strategy.initialize(options);
            await strategy.deinitialize();

            expect(button.removeEventListener).toHaveBeenCalledWith('click', expect.any(Function));
        });
    });
});
