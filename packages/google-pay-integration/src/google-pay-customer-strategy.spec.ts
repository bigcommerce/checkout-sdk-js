import { createFormPoster } from '@bigcommerce/form-poster';
import { createRequestSender } from '@bigcommerce/request-sender';
import { createScriptLoader } from '@bigcommerce/script-loader';
import { EventEmitter } from 'events';

import {
    CustomerInitializeOptions,
    InvalidArgumentError,
    NotImplementedError,
    PaymentIntegrationService,
    PaymentMethod,
    PaymentMethodCancelledError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    getConfig,
    getConsignment,
    PaymentIntegrationServiceMock,
} from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import GooglePayGateway from './gateways/google-pay-gateway';
import { WithGooglePayCustomerInitializeOptions } from './google-pay-customer-initialize-options';
import GooglePayCustomerStrategy from './google-pay-customer-strategy';
import GooglePayPaymentProcessor from './google-pay-payment-processor';
import GooglePayPaymentStrategy from './google-pay-payment-strategy';
import GooglePayScriptLoader from './google-pay-script-loader';
import getCardDataResponse from './mocks/google-pay-card-data-response.mock';
import { getGeneric } from './mocks/google-pay-payment-method.mock';
import { createInitializeImplementationMock } from './mocks/google-pay-processor-initialize.mock';
import {
    CallbackTriggerType,
    ErrorReasonType,
    GooglePayButtonOptions,
    GooglePayErrorObject,
    GooglePayInitializationData,
    NewTransactionInfo,
} from './types';

describe('GooglePayCustomerStrategy', () => {
    const CONTAINER_ID = 'my_awesome_google_pay_button_container';

    let paymentIntegrationService: PaymentIntegrationService;
    let button: HTMLButtonElement;
    let processor: GooglePayPaymentProcessor;
    let strategy: GooglePayCustomerStrategy;
    let options: CustomerInitializeOptions & WithGooglePayCustomerInitializeOptions;
    let eventEmitter: EventEmitter;
    const storeConfig = getConfig().storeConfig;

    beforeEach(() => {
        eventEmitter = new EventEmitter();

        paymentIntegrationService = new PaymentIntegrationServiceMock();

        jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethodOrThrow').mockReturnValue(
            getGeneric(),
        );
        jest.spyOn(paymentIntegrationService.getState(), 'getStoreConfigOrThrow').mockReturnValue(
            storeConfig,
        );
        button = document.createElement('button');
        jest.spyOn(button, 'remove');

        processor = new GooglePayPaymentProcessor(
            new GooglePayScriptLoader(createScriptLoader()),
            new GooglePayGateway('example', paymentIntegrationService),
            createRequestSender(),
            createFormPoster(),
        );
        jest.spyOn(processor, 'initialize').mockResolvedValue(undefined);
        jest.spyOn(processor, 'initializeWidget').mockResolvedValue(undefined);
        jest.spyOn(processor, 'addPaymentButton').mockReturnValue(button);
        jest.spyOn(processor, 'signOut').mockResolvedValue(undefined);
        jest.spyOn(processor, 'showPaymentSheet').mockResolvedValue(getCardDataResponse());
        jest.spyOn(processor, 'setExternalCheckoutForm').mockResolvedValue(undefined);
        jest.spyOn(processor, 'handleCoupons').mockResolvedValue({
            newOfferInfo: {
                offers: [{ description: 'Coupon description', redemptionCode: 'code' }],
            },
        });

        strategy = new GooglePayCustomerStrategy(paymentIntegrationService, processor);

        options = {
            methodId: 'googlepayworldpayaccess',
            googlepayworldpayaccess: {
                container: CONTAINER_ID,
                onClick: jest.fn(),
                onError: jest.fn(),
            },
        };
    });

    describe('#initialize', () => {
        it('should initialize the strategy', async () => {
            const initialize = strategy.initialize(options);
            const initializeWidgetMock = jest.spyOn(processor, 'initializeWidget');

            await expect(initialize).resolves.toBeUndefined();
            expect(initializeWidgetMock).not.toHaveBeenCalled();
        });

        it('should call loadPaymentMethod', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockImplementation(() => {
                throw new Error();
            });

            jest.spyOn(paymentIntegrationService, 'loadPaymentMethod').mockResolvedValueOnce({
                ...paymentIntegrationService.getState(),
                getPaymentMethodOrThrow: jest.fn().mockReturnValue(getGeneric()),
            });

            await strategy.initialize(options);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                'googlepayworldpayaccess',
            );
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

        it('should fail silently if Google Pay is not supported', async () => {
            jest.spyOn(processor, 'initialize').mockRejectedValue(
                new Error('Google Pay is not supported'),
            );

            await strategy.initialize(options);

            expect(processor.addPaymentButton).not.toHaveBeenCalled();
        });

        it('should add payment button', async () => {
            await strategy.initialize(options);

            expect(processor.addPaymentButton).toHaveBeenCalledWith(CONTAINER_ID, {
                buttonColor: 'default',
                buttonType: 'plain',
                onClick: expect.any(Function),
            });
        });

        it('should add payment button once', async () => {
            await strategy.initialize(options);
            await strategy.initialize(options);

            expect(processor.addPaymentButton).toHaveBeenCalledTimes(1);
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
        });
    });

    describe('#initialize with WebView', () => {
        it('should call setIsWebViewExperimentOn with true when initializationData has it enabled', async () => {
            const paymentMethod = getGeneric();

            paymentMethod.initializationData = {
                ...paymentMethod.initializationData!,
                isWebViewExperimentOn: true,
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
            const paymentMethod = getGeneric();

            paymentMethod.initializationData = {
                ...paymentMethod.initializationData!,
                isWebViewExperimentOn: false,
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
            const paymentMethod = getGeneric();

            paymentMethod.initializationData = {
                ...paymentMethod.initializationData!,
                isWebViewExperimentOn: undefined,
            };

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(paymentMethod);

            jest.spyOn(processor, 'setIsWebViewExperimentOn');

            await strategy.initialize(options);

            expect(processor.setIsWebViewExperimentOn).toHaveBeenCalledWith(false);
        });

        it('should call setIsWebViewExperimentOn before initialize', async () => {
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

        it('should forward filterAvailableShippingOptions to the processor', async () => {
            const filterAvailableShippingOptions = jest.fn();

            jest.spyOn(processor, 'setFilterAvailableShippingOptions');

            await strategy.initialize({
                ...options,
                googlepayworldpayaccess: {
                    ...options.googlepayworldpayaccess,
                    container: CONTAINER_ID,
                    filterAvailableShippingOptions,
                },
            });

            expect(processor.setFilterAvailableShippingOptions).toHaveBeenCalledWith(
                filterAvailableShippingOptions,
            );
        });

        it('should forward undefined to the processor when no filter is provided', async () => {
            jest.spyOn(processor, 'setFilterAvailableShippingOptions');

            await strategy.initialize(options);

            expect(processor.setFilterAvailableShippingOptions).toHaveBeenCalledWith(undefined);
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

    describe('#signIn', () => {
        it('should not signIn programmatically', async () => {
            const signIn = strategy.signIn();

            await expect(signIn).rejects.toThrow(NotImplementedError);
        });
    });

    describe('#signOut', () => {
        it('should signOut', async () => {
            const signOut = strategy.signOut();

            await expect(signOut).resolves.toBeUndefined();
        });
    });

    describe('#executePaymentMethodCheckout', () => {
        it('runs continue callback automatically on execute payment method checkout', async () => {
            const continueWithCheckoutCallback = jest.fn();

            await strategy.executePaymentMethodCheckout({
                continueWithCheckoutCallback,
            });

            expect(continueWithCheckoutCallback).toHaveBeenCalled();
        });
    });

    describe('#deinitialize', () => {
        it('should deinitialize the strategy', async () => {
            const deinitialize = strategy.deinitialize();

            await expect(deinitialize).resolves.toBeUndefined();
        });

        it('should remove payment button', async () => {
            await strategy.initialize(options);
            await strategy.deinitialize();

            expect(button.remove).toHaveBeenCalled();
        });
    });

    describe('#handleClick', () => {
        const mockFn = jest.fn();
        const internalError = new Error('internal error');

        const createInitializeWidgetMock = (error?: unknown) =>
            jest.spyOn(processor, 'initializeWidget').mockImplementation(
                error
                    ? () => {
                          throw error;
                      }
                    : undefined,
            );

        beforeEach(() => {
            jest.spyOn(processor, 'addPaymentButton').mockImplementation(
                (
                    _: string,
                    buttonOptions: Omit<GooglePayButtonOptions, 'allowedPaymentMethods'>,
                ) => {
                    button.onclick = async (event) => {
                        try {
                            await buttonOptions.onClick(event);
                        } catch (e) {
                            mockFn(e);
                        }
                    };

                    return button;
                },
            );
        });

        afterEach(() => {
            jest.clearAllMocks();
        });

        it('triggers onClick callback on wallet button click', async () => {
            const initializeWidgetMock = createInitializeWidgetMock();

            await strategy.initialize(options);

            button.click();

            await new Promise((resolve) => process.nextTick(resolve));

            expect(options.googlepayworldpayaccess?.onClick).toHaveBeenCalled();
            expect(initializeWidgetMock).toHaveBeenCalledTimes(1);
        });

        it('throw an error on wallet button click', async () => {
            const rejectedInitializeWidgetMock = createInitializeWidgetMock(internalError);

            await strategy.initialize(options);

            button.click();

            await new Promise((resolve) => process.nextTick(resolve));

            expect(rejectedInitializeWidgetMock).toHaveBeenCalledTimes(1);
            expect(mockFn).toHaveBeenCalledWith(internalError);
        });

        it('passes the original payment error to the onError callback when the order is placed from the Google Pay modal', async () => {
            const paymentError = new Error('The payment failed. Please try again.');
            const onError = jest.fn();
            const paymentStrategy = {
                payWithSheetResponse: jest.fn().mockRejectedValue(paymentError),
            } as unknown as GooglePayPaymentStrategy;

            strategy = new GooglePayCustomerStrategy(
                paymentIntegrationService,
                processor,
                paymentStrategy,
            );

            await strategy.initialize({
                ...options,
                googlepayworldpayaccess: {
                    container: CONTAINER_ID,
                    onError,
                    payImmediately: true,
                },
            });

            button.click();

            await new Promise((resolve) => process.nextTick(resolve));

            expect(onError).toHaveBeenCalledWith(paymentError);
        });

        it('triggers onError callback on wallet button click', async () => {
            const rejectedInitializeWidgetMock = createInitializeWidgetMock(internalError);

            await strategy.initialize(options);

            button.click();

            await new Promise((resolve) => process.nextTick(resolve));

            expect(rejectedInitializeWidgetMock).toHaveBeenCalledTimes(1);
            expect(options.googlepayworldpayaccess?.onError).toHaveBeenCalled();
        });

        it('throw a canceled error on wallet button click', async () => {
            const googlePayErrorObject: GooglePayErrorObject = {
                statusCode: 'CANCELED',
                statusMessage: 'Canceled',
            };

            const rejectedInitializeWidgetMock = createInitializeWidgetMock(googlePayErrorObject);

            await strategy.initialize(options);

            button.click();

            await new Promise((resolve) => process.nextTick(resolve));

            expect(rejectedInitializeWidgetMock).toHaveBeenCalledTimes(1);
            expect(mockFn.mock.calls[0][0]).toBeInstanceOf(PaymentMethodCancelledError);
        });

        describe('#getGooglePayClientOptions', () => {
            let mockReturnedPaymentDataChangedValue: NewTransactionInfo | undefined;

            const consignment = getConsignment();
            const expectedSippingOptions = [
                {
                    id: consignment.availableShippingOptions![0].id,
                    label: consignment.availableShippingOptions![0].description,
                    description: '$0.00',
                },
            ];
            const availableGPayShippingOptions = {
                defaultSelectedOptionId: consignment.selectedShippingOption?.id,
                shippingOptions: expectedSippingOptions,
            };

            beforeEach(() => {
                const initializeMock = createInitializeImplementationMock(
                    eventEmitter,
                    CallbackTriggerType.INITIALIZE,
                    (res) => {
                        mockReturnedPaymentDataChangedValue = res || undefined;
                    },
                );

                jest.spyOn(processor, 'initialize').mockImplementation(initializeMock);

                jest.spyOn(processor, 'showPaymentSheet').mockImplementation(() => {
                    eventEmitter.emit('onPaymentDataChanged');

                    return Promise.resolve(getCardDataResponse());
                });

                jest.spyOn(processor, 'getCallbackTriggers').mockReturnValue({
                    availableTriggers: [
                        CallbackTriggerType.INITIALIZE,
                        CallbackTriggerType.SHIPPING_ADDRESS,
                        CallbackTriggerType.SHIPPING_OPTION,
                        CallbackTriggerType.OFFER,
                    ],
                    initializationTrigger: [CallbackTriggerType.INITIALIZE],
                    addressChangeTriggers: [
                        CallbackTriggerType.INITIALIZE,
                        CallbackTriggerType.SHIPPING_ADDRESS,
                    ],
                    shippingOptionsChangeTriggers: [CallbackTriggerType.SHIPPING_OPTION],
                    offerChangeTriggers: [CallbackTriggerType.OFFER],
                });
            });

            it('should load checkout via onPaymentDataChanged callback', async () => {
                await strategy.initialize(options);

                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.loadCheckout).toHaveBeenCalled();
            });

            it('should return updated transactionInfo without shipping data', async () => {
                jest.spyOn(processor, 'getCallbackTriggers').mockReturnValue({
                    availableTriggers: [CallbackTriggerType.INITIALIZE],
                    addressChangeTriggers: [],
                    shippingOptionsChangeTriggers: [],
                    offerChangeTriggers: [],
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
                });
            });

            it('should not return updated transactionInfo if callback not supported', async () => {
                jest.spyOn(processor, 'getCallbackTriggers').mockReturnValue({
                    availableTriggers: [],
                    addressChangeTriggers: [],
                    shippingOptionsChangeTriggers: [],
                    offerChangeTriggers: [],
                });

                await strategy.initialize(options);

                button.click();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(mockReturnedPaymentDataChangedValue).toBeUndefined();
            });

            it('should return updated transactionInfo with available shipping options', async () => {
                jest.spyOn(processor, 'handleShippingAddressChange').mockResolvedValue(
                    availableGPayShippingOptions,
                );

                const handleShippingOptionChangeMock = jest.spyOn(
                    processor,
                    'handleShippingOptionChange',
                );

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
                    newShippingOptionParameters: availableGPayShippingOptions,
                });
                expect(handleShippingOptionChangeMock).not.toHaveBeenCalled();
            });

            it('should update selected shipping option', async () => {
                const initializeMock = createInitializeImplementationMock(
                    eventEmitter,
                    CallbackTriggerType.SHIPPING_OPTION,
                    (res) => {
                        if (res) {
                            mockReturnedPaymentDataChangedValue = res;
                        }
                    },
                );

                jest.spyOn(processor, 'initialize').mockImplementation(initializeMock);
                jest.spyOn(processor, 'handleShippingAddressChange').mockResolvedValue(
                    Promise.resolve(availableGPayShippingOptions),
                );

                const handleShippingOptionChangeMock = jest.spyOn(
                    processor,
                    'handleShippingOptionChange',
                );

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
                expect(handleShippingOptionChangeMock).toHaveBeenCalledWith(
                    consignment.selectedShippingOption?.id,
                );
            });
        });

        describe('Coupons', () => {
            let mockReturnedPaymentDataChangedValue: NewTransactionInfo | undefined;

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
        });
    });
});
