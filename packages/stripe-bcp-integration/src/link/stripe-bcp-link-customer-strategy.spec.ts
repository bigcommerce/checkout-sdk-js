import { EventEmitter } from 'events';

import {
    InvalidArgumentError,
    MissingDataError,
    MissingDataErrorType,
    NotInitializedError,
    PaymentIntegrationService,
    PaymentMethodCancelledError,
    RequestError,
    ShippingOption,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    getCart,
    getErrorPaymentResponseBody,
    getResponse,
    PaymentIntegrationServiceMock,
} from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';
import {
    getStripeCheckoutInstanceMock,
    getStripeCheckoutSessionActionsMock,
    getStripeIntegrationServiceMock,
    StripeCheckoutInstance,
    StripeCheckoutSessionActions,
    StripeCheckoutShippingChangeResultType,
    StripeClient,
    StripeElement,
    StripeElementEvent,
    StripeElements,
    StripeIntegrationService,
    StripeJsVersion,
    StripeLoadActionsResultType,
    StripeScriptLoader,
    StripeStringConstants,
} from '@bigcommerce/checkout-sdk/stripe-utils';
import { LoadingIndicator } from '@bigcommerce/checkout-sdk/ui';

import { getStripeBCPMock } from '../stripe-bcp.mock';

import { stripeAllowedShippingOptionsLength } from './constants';
import StripeBCPLinkCustomerStrategy from './stripe-bcp-link-customer-strategy';

import clearAllMocks = jest.clearAllMocks;

describe('StripeBCPLinkCustomerStrategy', () => {
    let strategy: StripeBCPLinkCustomerStrategy;
    let paymentIntegrationService: PaymentIntegrationService;
    let scriptLoader: jest.Mocked<StripeScriptLoader>;
    let stripeClient: jest.Mocked<StripeClient>;
    let elements: jest.Mocked<StripeElements>;
    let element: jest.Mocked<StripeElement>;
    let stripeEventEmitter: EventEmitter;
    let stripeIntegrationService: StripeIntegrationService;
    let loadingIndicator: LoadingIndicator;
    const stripePaymentMethod = getStripeBCPMock('optimized_checkout');
    const checkoutSessionGatewayMock = {
        ...getStripeBCPMock('checkout_session'),
        initializationData: {
            ...getStripeBCPMock().initializationData,
            checkoutSessionEnabled: true,
        },
    };
    const throwOnGatewayMethod = (methodId: string) => {
        if (methodId === 'sbcpayments') {
            throw new MissingDataError(MissingDataErrorType.MissingPaymentMethod);
        }
    };

    const isLoading = jest.fn();
    let confirmPaymentMock: jest.Mock;
    const mockStripeAddress = {
        billingDetails: {
            name: 'John Doe',
            email: 'test@mail.com',
            phone: '1234',
            address: {
                line1: 'line',
                city: 'Miami',
                country: 'United States',
                state: 'FL',
                postal_code: '091-22',
            },
        },
        shippingAddress: {
            name: 'John Doe',
            address: {
                line1: 'line',
                city: 'Miami',
                country: 'United States',
                state: 'FL',
                postal_code: '091-22',
            },
        },
    };
    const expressCheckoutOptionsMock = {
        allowedShippingCountries: ['AU', 'US', 'JP'],
        shippingAddressRequired: true,
        shippingRates: [{ id: '_', amount: 0, displayName: 'Pending rates' }],
        billingAddressRequired: true,
        emailRequired: true,
        phoneNumberRequired: true,
        paymentMethods: {
            link: StripeStringConstants.AUTO,
            applePay: StripeStringConstants.NEVER,
            googlePay: StripeStringConstants.NEVER,
            amazonPay: StripeStringConstants.NEVER,
            paypal: StripeStringConstants.NEVER,
            klarna: StripeStringConstants.NEVER,
        },
        buttonHeight: 40,
    };
    const initialiseOptions = {
        methodId: 'sbcpayments',
        sbcpayments: {
            container: 'checkout-button',
            methodId: 'optimized_checkout',
            gatewayId: 'sbcpayments',
            loadingContainerId: 'loadingContainerId',
            isLoading,
        },
    };

    beforeEach(() => {
        stripeIntegrationService = getStripeIntegrationServiceMock();
        stripeEventEmitter = new EventEmitter();
        paymentIntegrationService = new PaymentIntegrationServiceMock();
        confirmPaymentMock = jest.fn();
        loadingIndicator = new LoadingIndicator();

        element = {
            mount: jest.fn(),
            on: jest.fn((eventName, callback) => {
                stripeEventEmitter.on(eventName, (event: unknown) => {
                    const result = callback(event);

                    if (result && typeof (result as Promise<unknown>).catch === 'function') {
                        (result as Promise<unknown>).catch(() => undefined);
                    }

                    return result;
                });
            }),
        } as any;

        elements = {
            create: jest.fn().mockReturnValue(element),
            update: jest.fn().mockReturnValue(element),
        } as any;

        stripeClient = {
            ...getStripeBCPMock(),
            elements: jest.fn().mockReturnValue(elements),
            confirmPayment: confirmPaymentMock,
        } as any;

        scriptLoader = {
            getStripeClient: jest.fn().mockResolvedValue(stripeClient),
        } as any;

        jest.spyOn(paymentIntegrationService, 'updateShippingAddress').mockReturnValue(
            Promise.resolve(paymentIntegrationService.getState()),
        );
        jest.spyOn(paymentIntegrationService, 'loadPaymentMethod').mockResolvedValue(
            paymentIntegrationService.getState(),
        );
        jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethodOrThrow').mockReturnValue(
            stripePaymentMethod,
        );
        jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockReturnValue(
            undefined,
        );
        jest.spyOn(paymentIntegrationService.getState(), 'getCartLocale').mockReturnValue('en');
        jest.spyOn(stripeIntegrationService, 'isPaymentCompletedByToken').mockReturnValue(
            Promise.resolve(false),
        );

        jest.spyOn(loadingIndicator, 'show').mockReturnValue();

        const container = document.createElement('div');

        container.id = initialiseOptions.sbcpayments.container;
        document.body.appendChild(container);

        strategy = new StripeBCPLinkCustomerStrategy(
            paymentIntegrationService,
            scriptLoader,
            stripeIntegrationService,
            loadingIndicator,
        );
    });

    afterEach(() => {
        document.getElementById(initialiseOptions.sbcpayments.container)?.remove();
        jest.clearAllMocks();
    });

    describe('#initialize()', () => {
        beforeEach(async () => {
            await strategy.initialize(initialiseOptions);
        });

        it('throws if no options are provided', async () => {
            await expect(strategy.initialize(undefined as any)).rejects.toThrow(
                InvalidArgumentError,
            );
        });

        it('throws if sbcpayments option is missing', async () => {
            await expect(
                strategy.initialize({ methodId: 'card', sbcpayments: undefined } as any),
            ).rejects.toThrow(InvalidArgumentError);
        });

        it('throws if stripePublishableKey option is missing', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...getStripeBCPMock(),
                initializationData: {
                    ...getStripeBCPMock().initializationData,
                    stripePublishableKey: undefined,
                },
            });

            await expect(strategy.initialize(initialiseOptions)).rejects.toThrow(MissingDataError);
        });

        it('throws if required sbcpayments fields are missing', async () => {
            await expect(
                strategy.initialize({
                    methodId: 'card',
                    sbcpayments: {
                        container: '',
                    },
                } as any),
            ).rejects.toThrow(NotInitializedError);
        });

        it('loads Stripe client and mounts element successfully with captureMethod: automatic', async () => {
            stripePaymentMethod.initializationData.captureMethod = 'automatic';
            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                'sbcpayments',
                {
                    params: { method: 'optimized_checkout' },
                },
            );
            expect(scriptLoader.getStripeClient).toHaveBeenCalledWith(
                {
                    ...stripePaymentMethod.initializationData,
                    captureMethod: 'automatic',
                },
                'en',
                StripeJsVersion.CLOVER,
            );
            expect(elements.create).toHaveBeenCalledWith(
                'expressCheckout',
                expressCheckoutOptionsMock,
            );
            expect(stripeClient.elements).toHaveBeenCalledWith({
                amount: 19000,
                currency: 'usd',
                captureMethod: 'automatic',
                mode: 'payment',
            });
            expect(element.mount).toHaveBeenCalledWith('#checkout-button');
        });

        it('loads Stripe client and mounts element successfully with captureMethod: manual', async () => {
            stripePaymentMethod.initializationData.captureMethod = 'manual';
            await strategy.initialize(initialiseOptions);

            expect(scriptLoader.getStripeClient).toHaveBeenCalledWith(
                {
                    ...stripePaymentMethod.initializationData,
                    captureMethod: 'manual',
                },
                'en',
                StripeJsVersion.CLOVER,
            );
            expect(elements.create).toHaveBeenCalledWith(
                'expressCheckout',
                expressCheckoutOptionsMock,
            );
            expect(stripeClient.elements).toHaveBeenCalledWith({
                amount: 19000,
                currency: 'usd',
                captureMethod: 'manual',
                mode: 'payment',
            });
            expect(element.mount).toHaveBeenCalledWith('#checkout-button');
        });

        it('passes onBehalfOf to Stripe Elements when onBehalfOf is provided in initialization data', async () => {
            stripePaymentMethod.initializationData.onBehalfOf = 'acct_sbcp_merchant';

            try {
                await strategy.initialize(initialiseOptions);

                expect(stripeClient.elements).toHaveBeenCalledWith(
                    expect.objectContaining({
                        mode: 'payment',
                        onBehalfOf: 'acct_sbcp_merchant',
                    }),
                );
            } finally {
                delete stripePaymentMethod.initializationData.onBehalfOf;
            }
        });

        it('does not pass onBehalfOf to Stripe Elements when onBehalfOf is empty', async () => {
            stripePaymentMethod.initializationData.onBehalfOf = '';

            try {
                await strategy.initialize(initialiseOptions);

                expect(stripeClient.elements).toHaveBeenCalledWith(
                    expect.not.objectContaining({ onBehalfOf: expect.anything() }),
                );
            } finally {
                delete stripePaymentMethod.initializationData.onBehalfOf;
            }
        });
    });

    describe('payment method loading', () => {
        it('does not load payment method if checkout_session method is already loaded', async () => {
            const cachedPaymentMethod = getStripeBCPMock('checkout_session');

            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId) => (methodId === 'checkout_session' ? cachedPaymentMethod : undefined),
            );

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
            expect(scriptLoader.getStripeClient).toHaveBeenCalledWith(
                cachedPaymentMethod.initializationData,
                'en',
                StripeJsVersion.CLOVER,
            );
        });

        it('initializes from the already loaded stripe method when the generic gateway method is no longer in state', async () => {
            const cachedPaymentMethod = getStripeBCPMock('checkout_session');

            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId) => (methodId === 'checkout_session' ? cachedPaymentMethod : undefined),
            );
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockImplementation(() => {
                throw new MissingDataError(MissingDataErrorType.MissingPaymentMethod);
            });

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
            expect(element.mount).toHaveBeenCalledWith('#checkout-button');
        });

        it('does not load payment method if optimized_checkout method is already loaded', async () => {
            const cachedPaymentMethod = getStripeBCPMock('optimized_checkout');

            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId) => (methodId === 'optimized_checkout' ? cachedPaymentMethod : undefined),
            );

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
            expect(scriptLoader.getStripeClient).toHaveBeenCalledWith(
                cachedPaymentMethod.initializationData,
                'en',
                StripeJsVersion.CLOVER,
            );
        });

        it('loads checkout_session payment method if checkout session is enabled and no stripe method is loaded yet', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(checkoutSessionGatewayMock);

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledTimes(1);
            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                'sbcpayments',
                {
                    params: { method: 'checkout_session' },
                },
            );
        });

        it('loads optimized_checkout payment method if checkout session is disabled and no stripe method is loaded yet', async () => {
            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledTimes(1);
            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                'sbcpayments',
                {
                    params: { method: 'optimized_checkout' },
                },
            );
        });

        it('reuses the resolved method id when the gateway payment method is no longer in the state', async () => {
            await strategy.initialize(initialiseOptions);

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockImplementation((methodId) => {
                throwOnGatewayMethod(methodId);

                return stripePaymentMethod;
            });

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledTimes(2);
            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenNthCalledWith(
                2,
                'sbcpayments',
                { params: { method: 'optimized_checkout' } },
            );
            expect(element.mount).toHaveBeenCalledWith('#checkout-button');
        });

        it('reuses the id of the already loaded stripe method when the state no longer has any stripe method', async () => {
            const cachedPaymentMethod = getStripeBCPMock('checkout_session');

            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId) => (methodId === 'checkout_session' ? cachedPaymentMethod : undefined),
            );

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();

            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockReturnValue(
                undefined,
            );
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockImplementation((methodId) => {
                throwOnGatewayMethod(methodId);

                return cachedPaymentMethod;
            });

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledTimes(1);
            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                'sbcpayments',
                {
                    params: { method: 'checkout_session' },
                },
            );
            expect(element.mount).toHaveBeenCalledWith('#checkout-button');
        });

        it('reuses the resolved checkout_session method id when the gateway payment method is no longer in the state', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(checkoutSessionGatewayMock);

            await strategy.initialize(initialiseOptions);

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockImplementation((methodId) => {
                throwOnGatewayMethod(methodId);

                return checkoutSessionGatewayMock;
            });

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledTimes(2);
            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenNthCalledWith(
                2,
                'sbcpayments',
                { params: { method: 'checkout_session' } },
            );
            expect(element.mount).toHaveBeenCalledWith('#checkout-button');
        });

        it('throws if the gateway payment method is not in the state and no method id has been resolved yet', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockImplementation(() => {
                throw new MissingDataError(MissingDataErrorType.MissingPaymentMethod);
            });

            await expect(strategy.initialize(initialiseOptions)).rejects.toThrow(MissingDataError);

            expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
        });

        it('submits payment with the id of the already loaded payment method', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId) =>
                    methodId === 'checkout_session'
                        ? getStripeBCPMock('checkout_session')
                        : undefined,
            );

            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
            await new Promise((resolve) => process.nextTick(resolve));

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                expect.objectContaining({ methodId: 'checkout_session' }),
            );
        });
    });

    describe('Stripe Link V2 Element mounting', () => {
        beforeEach(async () => {
            await strategy.initialize(initialiseOptions);
        });

        it('calls mountExpressCheckoutElement during initialize()', () => {
            expect(elements.create).toHaveBeenCalledWith(
                'expressCheckout',
                expressCheckoutOptionsMock,
            );
            expect(element.mount).toHaveBeenCalledWith('#checkout-button');
        });
    });

    describe('Stripe Link V2 Element mounting when the container is gone', () => {
        it('skips mounting without throwing when the container is removed before initialization completes', async () => {
            jest.spyOn(paymentIntegrationService, 'loadShippingCountries').mockImplementationOnce(
                () => {
                    document.getElementById(initialiseOptions.sbcpayments.container)?.remove();

                    return Promise.resolve(paymentIntegrationService.getState());
                },
            );

            await expect(strategy.initialize(initialiseOptions)).resolves.toBeUndefined();

            expect(element.mount).not.toHaveBeenCalled();
            expect(element.on).not.toHaveBeenCalled();
        });
    });

    describe('onReady', () => {
        it('calls onReady callback when the element is ready', async () => {
            const onReady = jest.fn();

            await strategy.initialize({
                ...initialiseOptions,
                sbcpayments: { ...initialiseOptions.sbcpayments, onReady },
            });

            expect(onReady).not.toHaveBeenCalled();

            stripeEventEmitter.emit(StripeElementEvent.READY);

            expect(onReady).toHaveBeenCalledTimes(1);
        });

        it('does not fail when onReady is not provided', async () => {
            await strategy.initialize(initialiseOptions);

            expect(() => stripeEventEmitter.emit(StripeElementEvent.READY)).not.toThrow();
        });
    });

    describe('Stripe Events', () => {
        const stripeEvent = jest.fn();

        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('initialise all events', async () => {
            await strategy.initialize(initialiseOptions);

            expect(element.on).toHaveBeenCalledWith(
                StripeElementEvent.SHIPPING_ADDRESS_CHANGE,
                expect.any(Function),
            );
            expect(element.on).toHaveBeenCalledWith(
                StripeElementEvent.SHIPPING_RATE_CHANGE,
                expect.any(Function),
            );
            expect(element.on).toHaveBeenCalledWith(
                StripeElementEvent.CONFIRM,
                expect.any(Function),
            );
            expect(element.on).toHaveBeenCalledWith(
                StripeElementEvent.CANCEL,
                expect.any(Function),
            );
        });

        it('calls onShippingAddressChange callback if event was triggered', async () => {
            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: 'London',
                    country: 'UK',
                    postal_code: '091-22',
                    state: 'CA',
                },
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(paymentIntegrationService.updateShippingAddress).toHaveBeenCalled();
            expect(paymentIntegrationService.loadShippingCountries).toHaveBeenCalled();
            expect(stripeEvent).toHaveBeenCalledWith({
                shippingRates: [
                    {
                        amount: 0,
                        displayName: 'Flat Rate',
                        id: '0:61d4bb52f746477e1d4fb411221318c3',
                    },
                ],
            });
        });

        it('resolves onShippingAddressChange with unfiltered shipping rates if filterAvailableShippingOptions fails', async () => {
            const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

            await strategy.initialize({
                ...initialiseOptions,
                sbcpayments: {
                    ...initialiseOptions.sbcpayments,
                    filterAvailableShippingOptions: jest
                        .fn()
                        .mockRejectedValue(new Error('filter failed')),
                },
            });

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: 'London',
                    country: 'UK',
                    postal_code: '091-22',
                    state: 'CA',
                },
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(stripeEvent).toHaveBeenCalledWith({
                shippingRates: [
                    {
                        amount: 0,
                        displayName: 'Flat Rate',
                        id: '0:61d4bb52f746477e1d4fb411221318c3',
                    },
                ],
            });
            expect(consoleErrorSpy).toHaveBeenCalledWith(
                'Failed to filter available shipping options:',
                expect.any(Error),
            );

            consoleErrorSpy.mockRestore();
        });

        it('calls onShippingAddressChange callback with empty address', async () => {
            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: '',
                    country: '',
                    postal_code: '',
                    state: '',
                },
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(paymentIntegrationService.updateShippingAddress).toHaveBeenCalled();
            expect(paymentIntegrationService.loadShippingCountries).toHaveBeenCalled();
        });

        it('calls onShippingAddressChange callback with no address', async () => {
            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: undefined,
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(paymentIntegrationService.updateShippingAddress).toHaveBeenCalled();
        });

        it('reject onShippingAddressChange with empty shippingRates', async () => {
            const stripeEventRejectMock = jest.fn();

            jest.spyOn(paymentIntegrationService, 'getState').mockReturnValue({
                ...paymentIntegrationService.getState(),
                getConsignments: jest.fn().mockReturnValue(undefined),
            });

            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: 'London',
                    country: 'UK',
                    postal_code: '091-22',
                    state: 'CA',
                },
                resolve: stripeEvent,
                reject: stripeEventRejectMock,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(stripeEvent).not.toHaveBeenCalled();
            expect(stripeEventRejectMock).toHaveBeenCalled();
        });

        it('reject onShippingAddressChange with empty shippingRates if there is no availableShippingOptions', async () => {
            const stripeEventRejectMock = jest.fn();

            jest.spyOn(paymentIntegrationService, 'getState').mockReturnValue({
                ...paymentIntegrationService.getState(),
                getConsignments: jest
                    .fn()
                    .mockReturnValue([{ availableShippingOptions: undefined }]),
            });

            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: 'London',
                    country: 'UK',
                    postal_code: '091-22',
                    state: 'CA',
                },
                resolve: stripeEvent,
                reject: stripeEventRejectMock,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(stripeEvent).not.toHaveBeenCalled();
            expect(stripeEventRejectMock).toHaveBeenCalled();
        });

        it('resolve onShippingAddressChange with selectedId', async () => {
            jest.spyOn(paymentIntegrationService, 'getState').mockReturnValue({
                ...paymentIntegrationService.getState(),
                getConsignments: jest.fn().mockReturnValue([
                    {
                        availableShippingOptions: [
                            {
                                id: 1,
                                description: 'description',
                                cost: 1000,
                            },
                            {
                                id: 2,
                                description: 'description2',
                                cost: 2000,
                            },
                        ],
                        selectedShippingOption: {
                            id: 2,
                            description: 'description2',
                            cost: 2000,
                        },
                    },
                ]),
            });

            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: 'London',
                    country: 'UK',
                    postal_code: '091-22',
                    state: 'CA',
                },
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(stripeEvent).toHaveBeenCalledWith({
                shippingRates: [
                    {
                        amount: 200000,
                        displayName: 'description2',
                        id: 2,
                    },
                    {
                        amount: 100000,
                        displayName: 'description',
                        id: 1,
                    },
                ],
            });
        });

        it('re-selects the first available option if filterAvailableShippingOptions removes the selected one', async () => {
            jest.spyOn(paymentIntegrationService, 'getState').mockReturnValue({
                ...paymentIntegrationService.getState(),
                getConsignments: jest.fn().mockReturnValue([
                    {
                        availableShippingOptions: [
                            {
                                id: 1,
                                description: 'description',
                                cost: 1000,
                            },
                            {
                                id: 2,
                                description: 'description2',
                                cost: 2000,
                            },
                        ],
                        selectedShippingOption: {
                            id: 2,
                            description: 'description2',
                            cost: 2000,
                        },
                    },
                ]),
            });

            await strategy.initialize({
                ...initialiseOptions,
                sbcpayments: {
                    ...initialiseOptions.sbcpayments,
                    filterAvailableShippingOptions: (shippingOptions: ShippingOption[]) =>
                        Promise.resolve(shippingOptions.slice(0, 1)),
                },
            });

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: 'London',
                    country: 'UK',
                    postal_code: '091-22',
                    state: 'CA',
                },
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(paymentIntegrationService.selectShippingOption).toHaveBeenCalledWith(1);
            expect(stripeEvent).toHaveBeenCalledWith({
                shippingRates: [
                    {
                        amount: 100000,
                        displayName: 'description',
                        id: 1,
                    },
                ],
            });
        });

        it('resolves onShippingAddressChange with options filtered by filterAvailableShippingOptions', async () => {
            const availableShippingOptions = [
                {
                    id: 1,
                    description: 'description',
                    cost: 1000,
                },
                {
                    id: 2,
                    description: 'description2',
                    cost: 2000,
                },
                {
                    id: 3,
                    description: 'description3',
                    cost: 3000,
                },
            ];
            const filterAvailableShippingOptions = jest.fn((shippingOptions: ShippingOption[]) =>
                Promise.resolve(shippingOptions.slice(0, 2)),
            );

            jest.spyOn(paymentIntegrationService, 'getState').mockReturnValue({
                ...paymentIntegrationService.getState(),
                getConsignments: jest.fn().mockReturnValue([
                    {
                        availableShippingOptions,
                        selectedShippingOption: {
                            id: 2,
                            description: 'description2',
                            cost: 2000,
                        },
                    },
                ]),
            });

            await strategy.initialize({
                ...initialiseOptions,
                sbcpayments: {
                    ...initialiseOptions.sbcpayments,
                    filterAvailableShippingOptions,
                },
            });

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: 'London',
                    country: 'UK',
                    postal_code: '091-22',
                    state: 'CA',
                },
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(filterAvailableShippingOptions).toHaveBeenCalledWith(availableShippingOptions);
            expect(paymentIntegrationService.selectShippingOption).not.toHaveBeenCalled();
            expect(stripeEvent).toHaveBeenCalledWith({
                shippingRates: [
                    {
                        amount: 200000,
                        displayName: 'description2',
                        id: 2,
                    },
                    {
                        amount: 100000,
                        displayName: 'description',
                        id: 1,
                    },
                ],
            });
        });

        it('limits shippingRates to a maximum of 9 items', async () => {
            const shippingOptions = Array.from(
                { length: stripeAllowedShippingOptionsLength + 2 },
                (_, i) => ({
                    id: `option-${i + 1}`,
                    description: `Shipping Option ${i + 1}`,
                    cost: (i + 1) * 100,
                }),
            );

            jest.spyOn(paymentIntegrationService, 'getState').mockReturnValue({
                ...paymentIntegrationService.getState(),
                getConsignments: jest.fn().mockReturnValue([
                    {
                        availableShippingOptions: shippingOptions,
                        selectedShippingOption: undefined,
                    },
                ]),
            });

            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: 'London',
                    country: 'UK',
                    postal_code: '091-22',
                    state: 'CA',
                },
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            const resolvedArgs = stripeEvent.mock.calls[0][0];

            expect(resolvedArgs.shippingRates).toHaveLength(stripeAllowedShippingOptionsLength);
        });

        it('resolve onShippingAddressChange with recommended shipping option', async () => {
            jest.spyOn(paymentIntegrationService, 'getState').mockReturnValue({
                ...paymentIntegrationService.getState(),
                getConsignments: jest.fn().mockReturnValue([
                    {
                        availableShippingOptions: [
                            {
                                id: 1,
                                description: 'description',
                                cost: 1000,
                            },
                            {
                                id: 2,
                                description: 'description2',
                                cost: 2000,
                                isRecommended: true,
                            },
                        ],
                        selectedShippingOption: undefined,
                    },
                ]),
            });

            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                address: {
                    city: 'London',
                    country: 'UK',
                    postal_code: '091-22',
                    state: 'CA',
                },
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(stripeEvent).toHaveBeenCalledWith({
                shippingRates: [
                    {
                        amount: 200000,
                        displayName: 'description2',
                        id: 2,
                    },
                    {
                        amount: 100000,
                        displayName: 'description',
                        id: 1,
                    },
                ],
            });
        });

        it('calls onShippingRateChange callback if event was triggered', async () => {
            await strategy.initialize(initialiseOptions);

            stripeEventEmitter.emit(StripeElementEvent.SHIPPING_RATE_CHANGE, {
                shippingRate: {
                    id: '123',
                },
                resolve: stripeEvent,
            });
            await new Promise((resolve) => process.nextTick(resolve));

            expect(paymentIntegrationService.selectShippingOption).toHaveBeenCalled();
            expect(stripeEvent).toHaveBeenCalledWith({});
        });

        it('calls onCancel callback if event was triggered', async () => {
            await strategy.initialize(initialiseOptions);

            try {
                stripeEventEmitter.emit(StripeElementEvent.CANCEL, {
                    resolve: stripeEvent,
                });
                await new Promise((resolve) => process.nextTick(resolve));
            } catch (error) {
                expect(error).toBeInstanceOf(PaymentMethodCancelledError);
            }
        });

        it('initialise all events correctly if there is no physical items', async () => {
            const cartMock = getCart();

            cartMock.lineItems.physicalItems = [];
            jest.spyOn(paymentIntegrationService, 'getState').mockReturnValue({
                ...paymentIntegrationService.getState(),
                getCartOrThrow: jest.fn().mockReturnValue(cartMock),
            });

            await strategy.initialize(initialiseOptions);

            expect(element.on).not.toHaveBeenCalledWith(
                StripeElementEvent.SHIPPING_ADDRESS_CHANGE,
                expect.any(Function),
            );
            expect(element.on).not.toHaveBeenCalledWith(
                StripeElementEvent.SHIPPING_RATE_CHANGE,
                expect.any(Function),
            );
            expect(element.on).toHaveBeenCalledWith(
                StripeElementEvent.CONFIRM,
                expect.any(Function),
            );
            expect(element.on).toHaveBeenCalledWith(
                StripeElementEvent.CANCEL,
                expect.any(Function),
            );
        });

        describe('#onConfirm', () => {
            let errorResponse: RequestError;
            let confirmPaymentMock: jest.Mock;
            let retrievePaymentIntentMock: jest.Mock;

            const mockFirstPaymentRequest = (payload: unknown) => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockReturnValueOnce(
                    Promise.reject(payload),
                );
            };

            beforeEach(() => {
                delete (window as any).location;
                (window as any).location = {
                    ...window.location,
                    replace: jest.fn(),
                };
                jest.spyOn(stripeIntegrationService, 'isAdditionalActionError').mockReturnValue(
                    true,
                );
                jest.spyOn(stripeIntegrationService, 'isPaymentCompletedByToken').mockReturnValue(
                    Promise.resolve(false),
                );
                errorResponse = new RequestError(
                    getResponse({
                        ...getErrorPaymentResponseBody(),
                        errors: [{ code: 'additional_action_required' }],
                        additional_action_required: {
                            type: 'additional_action_requires_payment_method',
                            data: {
                                redirect_url: 'https://redirect-url.com',
                                token: 'token',
                            },
                        },
                        status: 'error',
                    }),
                );
                confirmPaymentMock = jest.fn().mockResolvedValue({
                    paymentIntent: {
                        id: 'paymentIntentId',
                    },
                });
                retrievePaymentIntentMock = jest.fn();
                stripeClient = {
                    ...stripeClient,
                    confirmPayment: confirmPaymentMock,
                    retrievePaymentIntent: retrievePaymentIntentMock,
                };

                jest.spyOn(scriptLoader, 'getStripeClient').mockImplementation(
                    jest.fn(() => Promise.resolve(stripeClient)),
                );
                jest.spyOn(paymentIntegrationService, 'getState').mockReturnValue({
                    ...paymentIntegrationService.getState(),
                    getCartOrThrow: jest.fn().mockReturnValue(getCart()),
                });
            });

            afterEach(() => {
                clearAllMocks();
            });

            it('verifies spam protection before updating addresses on confirm', async () => {
                const verifySpamMock = jest
                    .spyOn(stripeIntegrationService, 'verifyCheckoutSpamProtection')
                    .mockResolvedValue();

                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                await new Promise((resolve) => process.nextTick(resolve));

                expect(verifySpamMock).toHaveBeenCalledTimes(1);
                expect(verifySpamMock.mock.invocationCallOrder[0]).toBeLessThan(
                    (paymentIntegrationService.updateBillingAddress as jest.Mock).mock
                        .invocationCallOrder[0],
                );
                expect(verifySpamMock.mock.invocationCallOrder[0]).toBeLessThan(
                    (paymentIntegrationService.submitOrder as jest.Mock).mock
                        .invocationCallOrder[0],
                );
            });

            it('does not submit order if spam protection rejects', async () => {
                jest.spyOn(
                    stripeIntegrationService,
                    'verifyCheckoutSpamProtection',
                ).mockRejectedValue(new Error('spam check failed'));

                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.updateBillingAddress).not.toHaveBeenCalled();
                expect(paymentIntegrationService.submitOrder).not.toHaveBeenCalled();
            });

            it('updates addresses when onConfirm callback event triggered', async () => {
                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.updateBillingAddress).toHaveBeenCalledWith({
                    address1: 'line',
                    address2: '',
                    city: 'Miami',
                    company: '',
                    countryCode: 'United States',
                    customFields: [],
                    email: 'test@mail.com',
                    firstName: 'John',
                    lastName: 'Doe',
                    phone: '1234',
                    postalCode: '091-22',
                    stateOrProvince: 'FL',
                    stateOrProvinceCode: 'FL',
                });
                expect(paymentIntegrationService.updateShippingAddress).toHaveBeenCalledWith({
                    address1: 'line',
                    address2: '',
                    city: 'Miami',
                    company: '',
                    countryCode: 'United States',
                    customFields: [],
                    firstName: 'John',
                    lastName: 'Doe',
                    phone: '1234',
                    postalCode: '091-22',
                    stateOrProvince: 'FL',
                    stateOrProvinceCode: 'FL',
                });
            });

            it('updates addresses with empty obejct when onConfirm callback event triggered', async () => {
                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, {
                    billingDetails: {
                        // name: '',
                        email: '',
                        phone: '',
                        address: {
                            // line1: '',
                            // city: '',
                            // country: '',
                            // state: '',
                            // postal_code: '',
                        },
                    },
                    shippingAddress: {
                        // name: '',
                        address: {
                            // line1: '',
                            // city: '',
                            // country: '',
                            // state: '',
                            // postal_code: '',
                        },
                    },
                });
                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.updateBillingAddress).toHaveBeenCalledWith({
                    address1: '',
                    address2: '',
                    city: '',
                    company: '',
                    countryCode: '',
                    customFields: [],
                    email: '',
                    firstName: '',
                    lastName: '',
                    phone: '',
                    postalCode: '',
                    stateOrProvince: '',
                    stateOrProvinceCode: '',
                });
                expect(paymentIntegrationService.updateShippingAddress).toHaveBeenCalledWith({
                    address1: '',
                    address2: '',
                    city: '',
                    company: '',
                    countryCode: '',
                    customFields: [],
                    firstName: '',
                    lastName: '',
                    phone: '',
                    postalCode: '',
                    stateOrProvince: '',
                    stateOrProvinceCode: '',
                });
            });

            it('submit second payment request after stripe confirmation', async () => {
                mockFirstPaymentRequest(errorResponse);
                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                    methodId: 'optimized_checkout',
                    paymentData: {
                        formattedPayload: {
                            cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                            confirm: false,
                            method: 'link',
                        },
                    },
                });
                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                    methodId: 'optimized_checkout',
                    paymentData: {
                        formattedPayload: {
                            cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                            credit_card_token: {
                                token: 'paymentIntentId',
                            },
                            confirm: false,
                            method: 'link',
                        },
                    },
                });
            });

            it('submit second payment request after stripe confirmation with enabled checkout session module', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue({
                    ...getStripeBCPMock('checkout_session'),
                    initializationData: {
                        ...getStripeBCPMock().initializationData,
                        checkoutSessionEnabled: true,
                    },
                });

                mockFirstPaymentRequest(errorResponse);
                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                    'sbcpayments',
                    {
                        params: { method: 'checkout_session' },
                    },
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                    methodId: 'checkout_session',
                    paymentData: {
                        formattedPayload: {
                            cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                            confirm: false,
                            method: 'link',
                        },
                    },
                });
                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                    methodId: 'checkout_session',
                    paymentData: {
                        formattedPayload: {
                            cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                            credit_card_token: {
                                token: 'paymentIntentId',
                            },
                            confirm: false,
                            method: 'link',
                        },
                    },
                });
            });

            it('skips stripe confirmation and uses retrieved payment intent if payment is already completed', async () => {
                jest.spyOn(stripeIntegrationService, 'isPaymentCompletedByToken').mockReturnValue(
                    Promise.resolve(true),
                );
                retrievePaymentIntentMock.mockResolvedValue({
                    paymentIntent: {
                        id: 'paymentIntentId',
                    },
                });

                mockFirstPaymentRequest(errorResponse);
                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                await new Promise((resolve) => process.nextTick(resolve));

                expect(stripeIntegrationService.isPaymentCompletedByToken).toHaveBeenCalledWith(
                    'token',
                    stripeClient,
                );
                expect(confirmPaymentMock).not.toHaveBeenCalled();
                expect(retrievePaymentIntentMock).toHaveBeenCalledWith('token');
                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                    methodId: 'optimized_checkout',
                    paymentData: {
                        formattedPayload: {
                            cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                            credit_card_token: {
                                token: 'paymentIntentId',
                            },
                            confirm: false,
                            method: 'link',
                        },
                    },
                });
            });

            it('doesn"t submit an order if there is empty event object', async () => {
                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, {});
                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(0);
            });

            it('throws not request error', async () => {
                mockFirstPaymentRequest(new Error('Not request'));
                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(1);
            });

            it('throws not additional action error', async () => {
                mockFirstPaymentRequest(errorResponse);
                jest.spyOn(stripeIntegrationService, 'isAdditionalActionError').mockReturnValue(
                    false,
                );

                await strategy.initialize(initialiseOptions);

                stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(1);
            });

            describe('#toggleLoadingIndicator', () => {
                beforeEach(() => {
                    jest.spyOn(loadingIndicator, 'show').mockReturnValue(undefined);
                    jest.spyOn(loadingIndicator, 'hide').mockReturnValue(undefined);
                    jest.spyOn(paymentIntegrationService, 'submitPayment').mockReturnValue(
                        Promise.reject(errorResponse),
                    );
                });

                it('shows loading indicator on confirm callback', async () => {
                    await strategy.initialize(initialiseOptions);

                    stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                    await new Promise((resolve) => process.nextTick(resolve));

                    expect(loadingIndicator.show).toHaveBeenCalled();
                });

                it('hides loading indicator when error occurs', async () => {
                    await strategy.initialize(initialiseOptions);

                    try {
                        stripeEventEmitter.emit(StripeElementEvent.CONFIRM, mockStripeAddress);
                        await new Promise((_resolve, reject) => process.nextTick(reject));
                    } catch {
                        expect(loadingIndicator.hide).toHaveBeenCalled();
                    }
                });
            });
        });
    });

    describe('Checkout Session experiment', () => {
        const checkoutSessionMethod = {
            ...checkoutSessionGatewayMock,
            initializationData: {
                ...checkoutSessionGatewayMock.initializationData,
                migrateLinkButtonToCheckoutSession: true,
            },
            clientToken: 'cs_test_123',
        };
        const shippingOptions = [
            { id: 'opt-1', description: 'Standard ', cost: 5 },
            { id: 'opt-2', description: 'Express', cost: 15 },
        ];
        let stripeCheckout: StripeCheckoutInstance;
        let stripeActions: StripeCheckoutSessionActions;

        const mockConsignments = () =>
            jest.spyOn(paymentIntegrationService.getState(), 'getConsignments').mockReturnValue([
                {
                    availableShippingOptions: shippingOptions,
                    selectedShippingOption: shippingOptions[1],
                },
            ] as any);

        beforeEach(() => {
            stripeCheckout = getStripeCheckoutInstanceMock();
            stripeActions = getStripeCheckoutSessionActionsMock();

            jest.spyOn(stripeCheckout, 'createExpressCheckoutElement').mockReturnValue(
                element as any,
            );
            jest.spyOn(stripeCheckout, 'loadActions').mockResolvedValue({
                actions: stripeActions,
            } as any);
            (scriptLoader as any).getStripeCheckout = jest.fn().mockResolvedValue(stripeCheckout);

            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId: string) =>
                    methodId === 'checkout_session' ? checkoutSessionMethod : undefined,
            );
            mockConsignments();
        });

        it('mounts the Checkout Session express checkout element when the experiment is on', async () => {
            await strategy.initialize(initialiseOptions);

            expect(scriptLoader.getStripeCheckout).toHaveBeenCalledWith(
                stripeClient,
                expect.objectContaining({ clientSecret: 'cs_test_123' }),
            );
            expect(stripeCheckout.createExpressCheckoutElement).toHaveBeenCalled();
            expect(element.mount).toHaveBeenCalledWith('#checkout-button');
            expect(stripeClient.elements).not.toHaveBeenCalled();
        });

        it('falls back to the PaymentIntent path when the experiment is off', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId: string) =>
                    methodId === 'checkout_session'
                        ? {
                              ...checkoutSessionMethod,
                              initializationData: {
                                  ...checkoutSessionMethod.initializationData,
                                  migrateLinkButtonToCheckoutSession: false,
                              },
                          }
                        : undefined,
            );

            await strategy.initialize(initialiseOptions);

            expect(scriptLoader.getStripeCheckout).not.toHaveBeenCalled();
            expect(stripeClient.elements).toHaveBeenCalled();
        });

        it('reloads the checkout_session method when the loaded one has no token', async () => {
            const methodWithoutToken = { ...checkoutSessionMethod, clientToken: undefined };

            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId: string) =>
                    methodId === 'checkout_session' ? methodWithoutToken : undefined,
            );
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(checkoutSessionMethod);

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                'sbcpayments',
                {
                    params: { method: 'checkout_session' },
                },
            );
        });

        it('does not reload the checkout_session method when it has a token', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId: string) =>
                    methodId === 'checkout_session' ? checkoutSessionMethod : undefined,
            );

            await strategy.initialize(initialiseOptions);

            expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
        });

        it('falls back to the PaymentIntent path when only the optimized_checkout method is in state', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId: string) =>
                    methodId === 'optimized_checkout'
                        ? {
                              ...checkoutSessionMethod,
                              id: 'optimized_checkout',
                              clientToken: 'pi_test_secret_123',
                          }
                        : undefined,
            );

            await strategy.initialize(initialiseOptions);

            expect(scriptLoader.getStripeCheckout).not.toHaveBeenCalled();
            expect(stripeClient.elements).toHaveBeenCalled();
        });

        it('falls back to the PaymentIntent path when the experiment value is missing', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId: string) =>
                    methodId === 'checkout_session'
                        ? {
                              ...checkoutSessionMethod,
                              initializationData: {
                                  ...checkoutSessionMethod.initializationData,
                                  migrateLinkButtonToCheckoutSession: undefined,
                              },
                          }
                        : undefined,
            );

            await strategy.initialize(initialiseOptions);

            expect(scriptLoader.getStripeCheckout).not.toHaveBeenCalled();
            expect(stripeClient.elements).toHaveBeenCalled();
        });

        it('falls back to the PaymentIntent path when the token is a PaymentIntent client secret', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId: string) =>
                    methodId === 'checkout_session'
                        ? { ...checkoutSessionMethod, clientToken: 'pi_3UgUI3_secret_abc' }
                        : undefined,
            );

            await strategy.initialize(initialiseOptions);

            expect(scriptLoader.getStripeCheckout).not.toHaveBeenCalled();
            expect(stripeClient.elements).toHaveBeenCalled();
        });

        describe('shipping events', () => {
            const address = { city: 'Miami', state: 'FL', postal_code: '091-22', country: 'US' };

            beforeEach(async () => {
                await strategy.initialize(initialiseOptions);
            });

            beforeEach(() => {
                jest.spyOn(stripeActions, 'getSession').mockResolvedValue({
                    shippingOptions: [
                        { id: 'fresh-standard-id', displayName: 'Standard' },
                        { id: 'fresh-express-id', displayName: 'Express' },
                    ],
                } as any);
            });

            const emit = (eventName: StripeElementEvent, event: unknown) => {
                const [, handler] = (element.on as jest.Mock).mock.calls.find(
                    ([name]) => name === eventName,
                );

                return handler(event);
            };

            it('accepts the shipping address and syncs the session when rates are available', async () => {
                const runServerUpdate = jest.fn(async (update: () => Promise<unknown>) => {
                    await update();

                    return { type: StripeLoadActionsResultType.SUCCESS };
                });

                const result = await emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                    address,
                    runServerUpdate,
                });

                expect(paymentIntegrationService.updateShippingAddress).toHaveBeenCalled();
                expect(runServerUpdate).toHaveBeenCalled();
                expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                    'sbcpayments',
                    { params: { method: 'checkout_session' } },
                );
                expect(result).toEqual({ type: StripeCheckoutShippingChangeResultType.ACCEPT });
            });

            it('accepts the shipping address when the session update resolves with no value', async () => {
                const runServerUpdate = jest.fn().mockResolvedValue(undefined);

                const result = await emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                    address,
                    runServerUpdate,
                });

                expect(result).toEqual({ type: StripeCheckoutShippingChangeResultType.ACCEPT });
            });

            it('rejects the shipping address when the session update fails', async () => {
                const runServerUpdate = jest.fn().mockResolvedValue({
                    type: StripeLoadActionsResultType.ERROR,
                });

                const result = await emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                    address,
                    runServerUpdate,
                });

                expect(runServerUpdate).toHaveBeenCalled();
                expect(result).toEqual({ type: StripeCheckoutShippingChangeResultType.REJECT });
            });

            it('rejects the shipping address when there are no shipping options', async () => {
                jest.spyOn(paymentIntegrationService.getState(), 'getConsignments').mockReturnValue(
                    [{ availableShippingOptions: [] }] as any,
                );

                const runServerUpdate = jest.fn();

                const result = await emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                    address,
                    runServerUpdate,
                });

                expect(runServerUpdate).not.toHaveBeenCalled();
                expect(result).toEqual({ type: StripeCheckoutShippingChangeResultType.REJECT });
            });

            it('matches the selected rate to a BC option by display name and accepts without a server update', async () => {
                jest.useFakeTimers();

                const runServerUpdate = jest.fn();

                const result = await emit(StripeElementEvent.SHIPPING_RATE_CHANGE, {
                    rate: { id: 'stripe-rate', amount: 500, displayName: 'Standard' },
                    runServerUpdate,
                });

                expect(paymentIntegrationService.selectShippingOption).toHaveBeenCalledWith(
                    'opt-1',
                );
                expect(runServerUpdate).not.toHaveBeenCalled();
                expect(result).toEqual({ type: StripeCheckoutShippingChangeResultType.ACCEPT });

                jest.useRealTimers();
            });

            const flushTimers = async () => new Promise((resolve) => setTimeout(resolve, 5));

            const rateChange = {
                rate: { id: 'stripe-rate', amount: 500, displayName: 'Standard' },
                runServerUpdate: jest.fn(),
            };

            it('applies the clicked rate to the session by name after the handler resolves', async () => {
                await emit(StripeElementEvent.SHIPPING_RATE_CHANGE, rateChange);

                expect(stripeActions.updateShippingOption).not.toHaveBeenCalled();

                await flushTimers();

                expect(stripeActions.updateShippingOption).toHaveBeenCalledWith(
                    'fresh-standard-id',
                );
            });

            it('drops a queued rate update when the strategy is deinitialized', async () => {
                await emit(StripeElementEvent.SHIPPING_RATE_CHANGE, rateChange);
                await strategy.deinitialize();
                await flushTimers();

                expect(stripeActions.updateShippingOption).not.toHaveBeenCalled();
            });

            it('does not touch the session when the rate is missing from it', async () => {
                await emit(StripeElementEvent.SHIPPING_RATE_CHANGE, {
                    ...rateChange,
                    rate: { id: 'x', amount: 500, displayName: 'Missing' },
                });
                await flushTimers();

                expect(stripeActions.updateShippingOption).not.toHaveBeenCalled();
            });

            it('applies consecutive rate changes one after another, last one wins', async () => {
                let releaseFirst: () => void = () => undefined;

                (stripeActions.updateShippingOption as jest.Mock).mockImplementationOnce(
                    async () => new Promise<void>((resolve) => (releaseFirst = resolve)),
                );

                await emit(StripeElementEvent.SHIPPING_RATE_CHANGE, rateChange);
                await emit(StripeElementEvent.SHIPPING_RATE_CHANGE, {
                    ...rateChange,
                    rate: { id: 'y', amount: 900, displayName: 'Express' },
                });
                await flushTimers();

                expect(stripeActions.updateShippingOption).toHaveBeenCalledTimes(1);
                expect(stripeActions.updateShippingOption).toHaveBeenLastCalledWith(
                    'fresh-standard-id',
                );

                releaseFirst();
                await flushTimers();

                expect(stripeActions.updateShippingOption).toHaveBeenCalledTimes(2);
                expect(stripeActions.updateShippingOption).toHaveBeenLastCalledWith(
                    'fresh-express-id',
                );
            });

            it('waits for the pending rate update before updating the shipping address', async () => {
                let releaseUpdate: () => void = () => undefined;

                (stripeActions.updateShippingOption as jest.Mock).mockImplementationOnce(
                    async () => new Promise<void>((resolve) => (releaseUpdate = resolve)),
                );

                await emit(StripeElementEvent.SHIPPING_RATE_CHANGE, rateChange);
                await flushTimers();

                const addressChange = emit(StripeElementEvent.SHIPPING_ADDRESS_CHANGE, {
                    address,
                    runServerUpdate: jest.fn(),
                });

                await flushTimers();

                expect(paymentIntegrationService.updateShippingAddress).not.toHaveBeenCalled();

                releaseUpdate();
                await addressChange;

                expect(paymentIntegrationService.updateShippingAddress).toHaveBeenCalled();
            });

            it('rejects the rate change when no BC option matches the display name', async () => {
                const result = await emit(StripeElementEvent.SHIPPING_RATE_CHANGE, {
                    rate: { id: 'x', amount: 1, displayName: 'Unknown' },
                    runServerUpdate: jest.fn(),
                });

                expect(paymentIntegrationService.selectShippingOption).not.toHaveBeenCalled();
                expect(result).toEqual({ type: StripeCheckoutShippingChangeResultType.REJECT });
            });
        });

        describe('confirm', () => {
            const sessionWithRates = {
                id: 'cs_test_123',
                shippingOptions: [
                    { id: 'rate-1', amount: '500', displayName: 'Standard' },
                    { id: 'rate-2', amount: '1500', displayName: 'Express' },
                ],
            };

            const confirm = () => {
                const [, handler] = (element.on as jest.Mock).mock.calls.find(
                    ([name]) => name === StripeElementEvent.CONFIRM,
                );

                return handler(mockStripeAddress);
            };

            beforeEach(async () => {
                jest.spyOn(paymentIntegrationService, 'submitOrder')
                    .mockReset()
                    .mockResolvedValue(undefined as any);
                jest.spyOn(paymentIntegrationService, 'submitPayment')
                    .mockReset()
                    .mockResolvedValue(undefined as any);
                jest.spyOn(stripeIntegrationService, 'isAdditionalActionError').mockReturnValue(
                    false,
                );
                jest.spyOn(stripeActions, 'getSession').mockResolvedValue(sessionWithRates as any);

                delete (window as any).location;
                (window as any).location = {
                    ...window.location,
                    replace: jest.fn(),
                };

                await strategy.initialize(initialiseOptions);
            });

            it('applies the selected shipping rate to the session before submitting the order', async () => {
                await confirm();

                expect(stripeActions.runServerUpdate).toHaveBeenCalled();
                expect(
                    stripeIntegrationService.selectCheckoutSessionShippingOption,
                ).toHaveBeenCalledWith(stripeActions);
                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    expect.objectContaining({
                        paymentData: {
                            formattedPayload: expect.objectContaining({
                                credit_card_token: { token: 'cs_test_123' },
                            }),
                        },
                    }),
                );
                expect(
                    (stripeIntegrationService.selectCheckoutSessionShippingOption as jest.Mock).mock
                        .invocationCallOrder[0],
                ).toBeLessThan(
                    (paymentIntegrationService.submitOrder as jest.Mock).mock
                        .invocationCallOrder[0],
                );
            });

            it('completes the checkout when the payment succeeds without an additional action', async () => {
                await confirm();

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(1);
                expect(stripeActions.confirm).not.toHaveBeenCalled();
                expect(window.location.replace).toHaveBeenCalledWith('/order-confirmation');
            });

            it('does not complete the checkout twice when an additional action is required', async () => {
                jest.spyOn(stripeIntegrationService, 'isAdditionalActionError').mockReturnValue(
                    true,
                );
                jest.spyOn(paymentIntegrationService, 'submitPayment')
                    .mockRejectedValueOnce({
                        body: {
                            errors: [{ code: 'additional_action_required' }],
                            additional_action_required: {
                                data: { redirect_url: 'https://redirect.test' },
                            },
                        },
                    })
                    .mockResolvedValueOnce(undefined as any);
                jest.spyOn(stripeActions, 'confirm').mockResolvedValue({
                    type: StripeLoadActionsResultType.SUCCESS,
                    session: { id: 'cs_confirmed' },
                } as any);

                await confirm();

                expect(window.location.replace).toHaveBeenCalledTimes(1);
            });

            it('does not complete the checkout when the payment fails', async () => {
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockRejectedValueOnce(
                    new Error('payment failed'),
                );

                await expect(confirm()).rejects.toThrow('payment failed');

                expect(window.location.replace).not.toHaveBeenCalled();
            });

            it('does not use the PaymentIntent confirm flow', async () => {
                await confirm();

                expect(stripeClient.confirmPayment).not.toHaveBeenCalled();
            });

            it('confirms through the Checkout Session actions when additional action is required', async () => {
                const additionalActionError = {
                    body: {
                        errors: [{ code: 'additional_action_required' }],
                        additional_action_required: {
                            data: { redirect_url: 'https://redirect.test' },
                        },
                    },
                };

                jest.spyOn(stripeIntegrationService, 'isAdditionalActionError').mockReturnValue(
                    true,
                );
                jest.spyOn(paymentIntegrationService, 'submitPayment')
                    .mockRejectedValueOnce(additionalActionError)
                    .mockResolvedValueOnce(undefined as any);
                jest.spyOn(stripeActions, 'confirm').mockResolvedValue({
                    type: StripeLoadActionsResultType.SUCCESS,
                    session: { id: 'cs_confirmed' },
                } as any);

                await confirm();

                expect(stripeActions.confirm).toHaveBeenCalledWith({
                    expressCheckoutConfirmEvent: mockStripeAddress,
                    redirect: StripeStringConstants.IF_REQUIRED,
                    returnUrl: 'https://redirect.test',
                });
                expect(stripeClient.confirmPayment).not.toHaveBeenCalled();
                expect(paymentIntegrationService.submitPayment).toHaveBeenLastCalledWith(
                    expect.objectContaining({
                        paymentData: {
                            formattedPayload: expect.objectContaining({
                                credit_card_token: { token: 'cs_confirmed' },
                            }),
                        },
                    }),
                );
            });

            it('throws when Checkout Session confirmation fails', async () => {
                jest.spyOn(stripeIntegrationService, 'isAdditionalActionError').mockReturnValue(
                    true,
                );
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockRejectedValueOnce({
                    body: {
                        errors: [{ code: 'additional_action_required' }],
                        additional_action_required: { data: { redirect_url: 'x' } },
                    },
                });
                jest.spyOn(stripeActions, 'confirm').mockResolvedValue({
                    type: StripeLoadActionsResultType.ERROR,
                    error: { message: '3ds failed' },
                });

                await expect(confirm()).rejects.toThrow('3ds failed');
            });
        });
    });

    it('#signIn', async () => {
        await expect(strategy.signIn()).resolves.toBeUndefined();
    });

    it('#signOut', async () => {
        await expect(strategy.signOut()).resolves.toBeUndefined();
    });

    it('#executePaymentMethodCheckout', async () => {
        await expect(strategy.executePaymentMethodCheckout()).resolves.toBeUndefined();
    });

    it('#deinitialize', async () => {
        await expect(strategy.deinitialize()).resolves.toBeUndefined();
    });
});
