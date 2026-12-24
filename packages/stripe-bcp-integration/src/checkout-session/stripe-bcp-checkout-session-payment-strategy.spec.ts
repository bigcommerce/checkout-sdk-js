import { createScriptLoader } from '@bigcommerce/script-loader';
import { noop } from 'lodash';

import {
    BillingAddress,
    InvalidArgumentError,
    NotInitializedError,
    OrderFinalizationNotRequiredError,
    PaymentInitializeOptions,
    PaymentIntegrationService,
    PaymentMethodFailedError,
    RequestError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    getBillingAddress,
    getCart,
    getErrorPaymentResponseBody,
    getResponse,
    getShippingAddress,
    PaymentIntegrationServiceMock,
} from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';
import {
    getStripeCheckoutInstanceMock,
    getStripeCheckoutSessionActionsMock,
    getStripeIntegrationServiceMock,
    getStripeJsMock,
    StripeCheckoutSession,
    StripeCheckoutSessionPaymentStatus,
    StripeClient,
    StripeEventMock,
    StripeIntegrationService,
    StripeJsVersion,
    StripeLoadActionsResultType,
    StripePaymentMethodType,
    StripeScriptLoader,
    StripeStringConstants,
} from '@bigcommerce/checkout-sdk/stripe-utils';

import { WithStripeBCPPaymentInitializeOptions } from '../stripe-bcp-initialize-options';
import {
    getStripeBCPInitializeOptionsMock,
    getStripeBCPMock,
    getStripeBCPOrderRequestBodyMock,
} from '../stripe-bcp.mock';

import StripeBCPCheckoutSessionPaymentStrategy from './stripe-bcp-checkout-session-payment-strategy';

describe('StripeBCPCheckoutSessionPaymentStrategy', () => {
    let stripeBCPCheckoutSessionPaymentStrategy: StripeBCPCheckoutSessionPaymentStrategy;
    let paymentIntegrationService: PaymentIntegrationService;
    let stripeScriptLoader: StripeScriptLoader;
    let stripeIntegrationService: StripeIntegrationService;
    let stripeOptions: PaymentInitializeOptions & WithStripeBCPPaymentInitializeOptions;
    let stripeJsMock: StripeClient;

    const methodId = 'checkout_session';
    const gatewayId = 'sbcpayments';

    beforeEach(() => {
        const scriptLoader = createScriptLoader();

        paymentIntegrationService = new PaymentIntegrationServiceMock();
        stripeScriptLoader = new StripeScriptLoader(scriptLoader);
        stripeIntegrationService = getStripeIntegrationServiceMock();
        stripeBCPCheckoutSessionPaymentStrategy = new StripeBCPCheckoutSessionPaymentStrategy(
            paymentIntegrationService,
            stripeScriptLoader,
            stripeIntegrationService,
        );

        stripeOptions = getStripeBCPInitializeOptionsMock();
        stripeJsMock = getStripeJsMock();

        jest.spyOn(stripeScriptLoader, 'getStripeClient').mockImplementation(
            jest.fn(() => Promise.resolve(stripeJsMock)),
        );
        jest.spyOn(paymentIntegrationService, 'loadPaymentMethod').mockResolvedValue(
            paymentIntegrationService.getState(),
        );
        jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethodOrThrow').mockReturnValue(
            getStripeBCPMock(),
        );
        jest.spyOn(paymentIntegrationService.getState(), 'getCartLocale').mockReturnValue('en');
        jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
            Promise.resolve(stripeJsMock.initCheckout({ clientSecret: 'clientSecret' })),
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('#initialize', () => {
        it('throws error if no stripe initialization options', async () => {
            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.initialize({
                    ...stripeOptions,
                    sbcpayments: undefined,
                }),
            ).rejects.toThrow(NotInitializedError);
        });

        it('throws error if no container id in stripe options', async () => {
            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.initialize({
                    ...stripeOptions,
                    sbcpayments: {
                        ...stripeOptions.sbcpayments,
                        render: jest.fn(),
                        containerId: '',
                    },
                }),
            ).rejects.toThrow(NotInitializedError);
        });

        it('throws error if no gatewayId option', async () => {
            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.initialize({
                    ...stripeOptions,
                    gatewayId: undefined,
                }),
            ).rejects.toThrow(NotInitializedError);
        });

        it('throws error if payment method does not like stripe payment method', async () => {
            const stripePaymentMethod = getStripeBCPMock();
            const onErrorMock = jest.fn();

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...stripePaymentMethod,
                initializationData: undefined,
            });

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    containerId: 'containerId',
                    render: jest.fn(),
                    onError: onErrorMock,
                },
            });

            expect(onErrorMock).toHaveBeenCalled();
        });

        it('throws error if payment method does not have clientToken', async () => {
            const stripePaymentMethod = getStripeBCPMock();
            const onErrorMock = jest.fn();

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...stripePaymentMethod,
                clientToken: undefined,
            });

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    containerId: 'containerId',
                    render: jest.fn(),
                    onError: onErrorMock,
                },
            });

            expect(onErrorMock).toHaveBeenCalled();
        });

        it('throws error if stripe payment element not created', async () => {
            const onErrorMock = jest.fn();
            const renderMock = jest.fn();
            const togglePreloaderMock = jest.fn();

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    createPaymentElement: jest.fn().mockReturnValue(null),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    containerId: 'containerId',
                    render: renderMock,
                    onError: onErrorMock,
                    togglePreloader: togglePreloaderMock,
                },
            });

            expect(onErrorMock).toHaveBeenCalled();
            expect(stripeIntegrationService.mountElement).not.toHaveBeenCalled();
        });

        it('should initialize', async () => {
            const onErrorMock = jest.fn();
            const renderMock = jest.fn();
            const togglePreloaderMock = jest.fn();

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    containerId: 'containerId',
                    render: renderMock,
                    onError: onErrorMock,
                    togglePreloader: togglePreloaderMock,
                },
            });

            expect(stripeScriptLoader.getStripeCheckout).toHaveBeenCalled();
            expect(onErrorMock).not.toHaveBeenCalled();
            expect(togglePreloaderMock).toHaveBeenCalled();
            expect(stripeScriptLoader.getStripeClient).toHaveBeenCalled();
            expect(stripeIntegrationService.mountElement).toHaveBeenCalled();
        });

        it('does not trigger stripe checkout session server update on initialize', async () => {
            const runServerUpdateMock = jest.fn(async (update: () => Promise<unknown>) => {
                await update();

                return { type: StripeLoadActionsResultType.SUCCESS };
            });

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                runServerUpdate: runServerUpdateMock,
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            expect(runServerUpdateMock).not.toHaveBeenCalled();
        });

        it('should call render when payment element ready event fires', async () => {
            const renderMock = jest.fn();

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    ...stripeOptions.sbcpayments,
                    containerId: 'containerId',
                    render: renderMock,
                },
            });

            expect(renderMock).toHaveBeenCalled();
        });

        it('Throws error if no stripe actions loaded', async () => {
            const onErrorMock = jest.fn();
            const renderMock = jest.fn();
            const togglePreloaderMock = jest.fn();

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.ERROR,
                            error: { message: 'stripe actions error' },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    ...stripeOptions.sbcpayments,
                    containerId: 'containerId',
                    render: renderMock,
                    onError: onErrorMock,
                    togglePreloader: togglePreloaderMock,
                },
            });

            expect(onErrorMock).toHaveBeenCalled();
        });

        it('initialize accordion close handled', async () => {
            const onErrorMock = jest.fn();
            const collapseMock = jest.fn();
            const createMock = jest.fn().mockImplementation(() => ({
                mount: jest.fn(),
                unmount: jest.fn(),
                on: jest.fn((_, callback) => callback(StripeEventMock)),
                update: jest.fn(),
                destroy: jest.fn(),
                collapse: collapseMock,
            }));

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    getPaymentElement: createMock,
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    containerId: 'containerId',
                    render: jest.fn(),
                    onError: onErrorMock,
                    handleClosePaymentMethod: jest.fn().mockImplementation((callback) => {
                        callback();
                    }),
                },
            });

            expect(onErrorMock).not.toHaveBeenCalled();
            expect(collapseMock).toHaveBeenCalled();
        });

        it('should not collapse accordion if element not initialized', async () => {
            const onErrorMock = jest.fn();
            const collapseMock = jest.fn();

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    containerId: 'containerId',
                    render: jest.fn(),
                    onError: onErrorMock,
                    handleClosePaymentMethod: jest.fn().mockImplementation((callback) => {
                        callback();
                    }),
                },
            });

            expect(onErrorMock).not.toHaveBeenCalled();
            expect(collapseMock).not.toHaveBeenCalled();
        });

        it('loads stripe js only once per initialization', async () => {
            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            expect(stripeScriptLoader.getStripeClient).toHaveBeenCalledTimes(1);
            expect(stripeScriptLoader.getStripeClient).toHaveBeenCalledWith(
                getStripeBCPMock().initializationData,
                'en',
                StripeJsVersion.CLOVER,
            );
        });

        it('should enable Link by initialization data option', async () => {
            const createMock = jest.fn().mockImplementation(() => ({
                mount: jest.fn(),
                unmount: jest.fn(),
                on: jest.fn((_, callback) => callback(StripeEventMock)),
                update: jest.fn(),
                destroy: jest.fn(),
            }));
            const stripePaymentMethod = getStripeBCPMock();

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    createPaymentElement: createMock,
                }),
            );

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...stripePaymentMethod,
                initializationData: {
                    ...stripePaymentMethod.initializationData,
                    enableLink: true,
                },
            });

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            expect(createMock).toHaveBeenCalledWith({
                fields: {
                    billingDetails: {
                        email: StripeStringConstants.NEVER,
                        name: StripeStringConstants.NEVER,
                        address: StripeStringConstants.NEVER,
                    },
                },
                wallets: {
                    applePay: StripeStringConstants.NEVER,
                    googlePay: StripeStringConstants.NEVER,
                    link: StripeStringConstants.AUTO,
                },
                layout: {
                    type: 'accordion',
                    defaultCollapsed: false,
                    radios: true,
                    spacedAccordionItems: false,
                    visibleAccordionItemsCount: 0,
                },
            });
        });

        it('should Disable Link by initialization data option', async () => {
            const createMock = jest.fn().mockImplementation(() => ({
                mount: jest.fn(),
                unmount: jest.fn(),
                on: jest.fn((_, callback) => callback(StripeEventMock)),
                update: jest.fn(),
                destroy: jest.fn(),
            }));
            const stripePaymentMethod = getStripeBCPMock();

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    createPaymentElement: createMock,
                }),
            );

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...stripePaymentMethod,
                initializationData: {
                    ...stripePaymentMethod.initializationData,
                    enableLink: false,
                },
            });

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            expect(createMock).toHaveBeenCalledWith({
                fields: {
                    billingDetails: {
                        email: StripeStringConstants.NEVER,
                        name: StripeStringConstants.NEVER,
                        address: StripeStringConstants.NEVER,
                    },
                },
                wallets: {
                    applePay: StripeStringConstants.NEVER,
                    googlePay: StripeStringConstants.NEVER,
                    link: StripeStringConstants.NEVER,
                },
                layout: {
                    type: 'accordion',
                    defaultCollapsed: false,
                    radios: true,
                    spacedAccordionItems: false,
                    visibleAccordionItemsCount: 0,
                },
            });
        });

        describe('stripe email updating', () => {
            let updateEmailMock: jest.Mock;
            let getSessionMock: jest.Mock;

            beforeEach(() => {
                paymentIntegrationService = new PaymentIntegrationServiceMock();
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getBillingAddress',
                ).mockReturnValue({ email: 'test@bigcommerce.com' } as BillingAddress);
            });

            const mockStripeCheckout = (stripeCheckoutSession?: StripeCheckoutSession) => {
                updateEmailMock = jest.fn();
                getSessionMock = jest.fn(() => Promise.resolve(stripeCheckoutSession));

                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        loadActions: () =>
                            Promise.resolve({
                                type: StripeLoadActionsResultType.SUCCESS,
                                actions: {
                                    ...getStripeCheckoutSessionActionsMock(),
                                    updateEmail: updateEmailMock,
                                    getSession: getSessionMock,
                                },
                            }),
                    }),
                );
            };

            it('should update email if checkout session is not set', async () => {
                mockStripeCheckout({} as StripeCheckoutSession);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(stripeIntegrationService.mountElement).toHaveBeenCalled();
                expect(getSessionMock).toHaveBeenCalled();
                expect(updateEmailMock).toHaveBeenCalledWith('test@bigcommerce.com');
            });

            it('should update email if checkout session email is not set and billing address is not set', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getBillingAddress',
                ).mockReturnValue(undefined);
                mockStripeCheckout({ email: '' } as StripeCheckoutSession);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(stripeIntegrationService.mountElement).toHaveBeenCalled();
                expect(getSessionMock).toHaveBeenCalled();
                expect(updateEmailMock).toHaveBeenCalledWith('');
            });

            it('should not update email if checkout session email is set', async () => {
                mockStripeCheckout({ email: 'test@stripe.com' } as StripeCheckoutSession);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(updateEmailMock).not.toHaveBeenCalled();
            });
        });

        describe('stripe shipping address updating', () => {
            let updateShippingAddressMock: jest.Mock;

            const mockStripeCheckoutWithShipping = () => {
                updateShippingAddressMock = jest.fn();

                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        loadActions: () =>
                            Promise.resolve({
                                type: StripeLoadActionsResultType.SUCCESS,
                                actions: {
                                    ...getStripeCheckoutSessionActionsMock(),
                                    updateShippingAddress: updateShippingAddressMock,
                                },
                            }),
                    }),
                );
            };

            it('should update shipping address on Stripe side from checkout state', async () => {
                const shippingAddress = getShippingAddress();

                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getShippingAddress',
                ).mockReturnValue(shippingAddress);
                mockStripeCheckoutWithShipping();

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(updateShippingAddressMock).toHaveBeenCalledWith({
                    name: `${shippingAddress.firstName} ${shippingAddress.lastName}`,
                    address: {
                        city: shippingAddress.city,
                        country: shippingAddress.countryCode,
                        postal_code: shippingAddress.postalCode,
                        line1: shippingAddress.address1,
                        line2: shippingAddress.address2,
                        state: shippingAddress.stateOrProvinceCode,
                    },
                });
            });

            it('should not update shipping address when the BE owns shipping details (migrateLinkButtonToCheckoutSession)', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getShippingAddress',
                ).mockReturnValue(getShippingAddress());
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue({
                    ...getStripeBCPMock(),
                    initializationData: {
                        ...getStripeBCPMock().initializationData,
                        migrateLinkButtonToCheckoutSession: true,
                    },
                });
                mockStripeCheckoutWithShipping();

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(updateShippingAddressMock).not.toHaveBeenCalled();
            });

            it('should not update shipping address if shipping address is not available', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getShippingAddress',
                ).mockReturnValue(undefined);
                mockStripeCheckoutWithShipping();

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(updateShippingAddressMock).not.toHaveBeenCalled();
            });
        });

        describe('stripe billing address updating', () => {
            let updateBillingAddressMock: jest.Mock;

            const mockStripeCheckoutWithBilling = () => {
                updateBillingAddressMock = jest.fn();

                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        loadActions: () =>
                            Promise.resolve({
                                type: StripeLoadActionsResultType.SUCCESS,
                                actions: {
                                    ...getStripeCheckoutSessionActionsMock(),
                                    updateBillingAddress: updateBillingAddressMock,
                                },
                            }),
                    }),
                );
            };

            it('should update billing address on Stripe side from checkout state', async () => {
                const billingAddress = getBillingAddress();

                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getBillingAddress',
                ).mockReturnValue(billingAddress);
                mockStripeCheckoutWithBilling();

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(updateBillingAddressMock).toHaveBeenCalledWith({
                    name: `${billingAddress.firstName} ${billingAddress.lastName}`,
                    address: {
                        city: billingAddress.city,
                        country: billingAddress.countryCode,
                        postal_code: billingAddress.postalCode,
                        line1: billingAddress.address1,
                        line2: billingAddress.address2,
                        state: billingAddress.stateOrProvinceCode,
                    },
                });
            });

            it('should not update billing address if billing address is not available', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getBillingAddress',
                ).mockReturnValue(undefined);
                mockStripeCheckoutWithBilling();

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(updateBillingAddressMock).not.toHaveBeenCalled();
            });
        });

        describe('adaptive pricing', () => {
            const mockPaymentMethodWithAdaptivePricing = (adaptivePricingEnabled: boolean) => {
                const stripePaymentMethod = getStripeBCPMock();

                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue({
                    ...stripePaymentMethod,
                    initializationData: {
                        ...stripePaymentMethod.initializationData,
                        adaptivePricingEnabled,
                    },
                });
            };

            const mockStripeCheckoutWithCurrencySelector = (onMock: jest.Mock = jest.fn()) => {
                const currencySelectorMountMock = jest.fn();
                const currencySelectorElement = {
                    mount: currencySelectorMountMock,
                    unmount: jest.fn(),
                    on: onMock,
                    update: jest.fn(),
                    destroy: jest.fn(),
                    collapse: jest.fn(),
                };

                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        createCurrencySelectorElement: jest.fn(() => currencySelectorElement),
                    }),
                );

                return { currencySelectorMountMock, currencySelectorElement };
            };

            it('should pass adaptivePricing allowed true when adaptivePricingEnabled is true', async () => {
                mockPaymentMethodWithAdaptivePricing(true);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(stripeScriptLoader.getStripeCheckout).toHaveBeenCalledWith(
                    expect.anything(),
                    expect.objectContaining({
                        adaptivePricing: { allowed: true },
                    }),
                );
            });

            it('should pass adaptivePricing allowed false when adaptivePricingEnabled is not set', async () => {
                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(stripeScriptLoader.getStripeCheckout).toHaveBeenCalledWith(
                    expect.anything(),
                    expect.objectContaining({
                        adaptivePricing: { allowed: false },
                    }),
                );
            });

            it('should call onError when adaptivePricingEnabled is true but currencySelectorContainerId is not provided', async () => {
                const onErrorMock = jest.fn();

                mockPaymentMethodWithAdaptivePricing(true);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                    ...stripeOptions,
                    sbcpayments: {
                        containerId: 'containerId',
                        render: jest.fn(),
                        onError: onErrorMock,
                    },
                });

                expect(onErrorMock).toHaveBeenCalledWith(expect.any(NotInitializedError));
            });

            it('should mount currency selector element when adaptivePricingEnabled is true', async () => {
                mockPaymentMethodWithAdaptivePricing(true);

                const { currencySelectorMountMock } = mockStripeCheckoutWithCurrencySelector();

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(currencySelectorMountMock).toHaveBeenCalledWith(
                    `#currencySelectorContainerId`,
                );
            });

            it('should not mount currency selector element when adaptivePricingEnabled is false', async () => {
                mockPaymentMethodWithAdaptivePricing(false);

                const { currencySelectorMountMock } = mockStripeCheckoutWithCurrencySelector();

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(currencySelectorMountMock).not.toHaveBeenCalled();
            });

            it('should not mount currency selector element when adaptivePricingEnabled is not set', async () => {
                const { currencySelectorMountMock } = mockStripeCheckoutWithCurrencySelector();

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(currencySelectorMountMock).not.toHaveBeenCalled();
            });

            it('should call updatePaymentProviderCustomer when currency changes to a different currency', async () => {
                const currencyEvent = {
                    complete: false,
                    elementType: 'currencySelector',
                    empty: false,
                    value: { currency: 'EUR' },
                };

                mockPaymentMethodWithAdaptivePricing(true);
                mockStripeCheckoutWithCurrencySelector(
                    jest.fn((_, callback) => callback(currencyEvent)),
                );

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(
                    paymentIntegrationService.updatePaymentProviderCustomer,
                ).toHaveBeenCalledWith({
                    isCustomerCurrencySelected: true,
                    customerCurrency: 'eur',
                });
            });

            it('should set isCustomerCurrencySelected to false when currency matches cart currency', async () => {
                const currencyEvent = {
                    complete: false,
                    elementType: 'currencySelector',
                    empty: false,
                    value: { currency: 'USD' },
                };

                mockPaymentMethodWithAdaptivePricing(true);
                mockStripeCheckoutWithCurrencySelector(
                    jest.fn((_, callback) => callback(currencyEvent)),
                );

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(
                    paymentIntegrationService.updatePaymentProviderCustomer,
                ).toHaveBeenCalledWith({
                    isCustomerCurrencySelected: false,
                    customerCurrency: 'usd',
                });
            });

            it('should not call updatePaymentProviderCustomer when event value has no currency', async () => {
                mockPaymentMethodWithAdaptivePricing(true);
                mockStripeCheckoutWithCurrencySelector(
                    jest.fn((_, callback) => callback(StripeEventMock)),
                );

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(
                    paymentIntegrationService.updatePaymentProviderCustomer,
                ).not.toHaveBeenCalled();
            });

            it('should not call updatePaymentProviderCustomer when event has no value', async () => {
                const noValueEvent = {
                    complete: false,
                    elementType: 'currencySelector',
                    empty: true,
                };

                mockPaymentMethodWithAdaptivePricing(true);
                mockStripeCheckoutWithCurrencySelector(
                    jest.fn((_, callback) => callback(noValueEvent)),
                );

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(
                    paymentIntegrationService.updatePaymentProviderCustomer,
                ).not.toHaveBeenCalled();
            });

            it('should not mount currency selector when element creation returns null', async () => {
                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        getCurrencySelectorElement: jest.fn().mockReturnValue(null),
                        createCurrencySelectorElement: jest.fn().mockReturnValue(null),
                    }),
                );

                mockPaymentMethodWithAdaptivePricing(true);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(
                    paymentIntegrationService.updatePaymentProviderCustomer,
                ).not.toHaveBeenCalled();
            });

            it('should call render after currency change updates the payment provider customer', async () => {
                const renderMock = jest.fn();
                const currencyEvent = {
                    complete: false,
                    elementType: 'currencySelector',
                    empty: false,
                    value: { currency: 'EUR' },
                };
                let currencyChangeHandled: Promise<unknown> | undefined;

                mockPaymentMethodWithAdaptivePricing(true);
                mockStripeCheckoutWithCurrencySelector(
                    jest.fn((_, callback) => {
                        currencyChangeHandled = callback(currencyEvent);
                    }),
                );

                await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                    ...stripeOptions,
                    sbcpayments: {
                        ...stripeOptions.sbcpayments,
                        containerId: `${gatewayId}-${methodId}-component-field`,
                        render: renderMock,
                    },
                });
                await currencyChangeHandled;

                expect(
                    paymentIntegrationService.updatePaymentProviderCustomer,
                ).toHaveBeenCalledWith({
                    isCustomerCurrencySelected: true,
                    customerCurrency: 'eur',
                });
                // One render fires for payment element READY, the second one
                // re-displays the place order button.
                expect(renderMock).toHaveBeenCalledTimes(2);
            });

            it('should not call render for currency change when event has no currency value', async () => {
                const renderMock = jest.fn();
                let currencyChangeHandled: Promise<unknown> | undefined;

                mockPaymentMethodWithAdaptivePricing(true);
                mockStripeCheckoutWithCurrencySelector(
                    jest.fn((_, callback) => {
                        currencyChangeHandled = callback(StripeEventMock);
                    }),
                );

                await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                    ...stripeOptions,
                    sbcpayments: {
                        ...stripeOptions.sbcpayments,
                        containerId: `${gatewayId}-${methodId}-component-field`,
                        render: renderMock,
                    },
                });
                await currencyChangeHandled;

                expect(
                    paymentIntegrationService.updatePaymentProviderCustomer,
                ).not.toHaveBeenCalled();
                // Only the payment element READY render fires; the currency
                // change handler short-circuits before reaching render.
                expect(renderMock).toHaveBeenCalledTimes(1);
            });
        });
    });

    describe('#finalize()', () => {
        it('throws an error to inform that order finalization is not required', async () => {
            await expect(stripeBCPCheckoutSessionPaymentStrategy.finalize()).rejects.toBeInstanceOf(
                OrderFinalizationNotRequiredError,
            );
        });
    });

    describe('#getSelectedSubMethodId()', () => {
        it('returns undefined before any payment method has been selected', () => {
            expect(
                stripeBCPCheckoutSessionPaymentStrategy.getSelectedSubMethodId(),
            ).toBeUndefined();
        });
    });

    describe('#deinitialize()', () => {
        let unmountMock: jest.Mock;
        let destroyMock: jest.Mock;
        let getElementMock: jest.Mock;

        beforeEach(() => {
            unmountMock = jest.fn();
            destroyMock = jest.fn();
            getElementMock = jest.fn().mockImplementation(() => ({
                mount: jest.fn(),
                unmount: unmountMock,
                on: jest.fn((_, callback) => callback(StripeEventMock)),
                update: jest.fn(),
                destroy: destroyMock,
                collapse: jest.fn(),
            }));
        });

        it('deinitializes stripe payment strategy', async () => {
            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    getPaymentElement: getElementMock,
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(
                getStripeBCPInitializeOptionsMock(),
            );
            await stripeBCPCheckoutSessionPaymentStrategy.deinitialize();

            expect(unmountMock).toHaveBeenCalled();
            expect(destroyMock).toHaveBeenCalled();
        });

        it('deinitializes currency selector element', async () => {
            const currencySelectorUnmountMock = jest.fn();
            const currencySelectorDestroyMock = jest.fn();

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    getPaymentElement: getElementMock,
                    getCurrencySelectorElement: jest.fn().mockReturnValue({
                        mount: jest.fn(),
                        unmount: currencySelectorUnmountMock,
                        on: jest.fn(),
                        update: jest.fn(),
                        destroy: currencySelectorDestroyMock,
                        collapse: jest.fn(),
                    }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(
                getStripeBCPInitializeOptionsMock(),
            );
            await stripeBCPCheckoutSessionPaymentStrategy.deinitialize();

            expect(unmountMock).toHaveBeenCalled();
            expect(destroyMock).toHaveBeenCalled();
            expect(currencySelectorUnmountMock).toHaveBeenCalled();
            expect(currencySelectorDestroyMock).toHaveBeenCalled();
        });
    });

    describe('#execute()', () => {
        it('throw error if stripe client not initialized', async () => {
            await expect(stripeBCPCheckoutSessionPaymentStrategy.execute({})).rejects.toThrow(
                NotInitializedError,
            );
        });

        it('throw error if there are no gateway id', async () => {
            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute({
                    payment: {
                        methodId: '',
                        gatewayId: '',
                    },
                }),
            ).rejects.toThrow(InvalidArgumentError);
        });

        it('throw error if there are no method id', async () => {
            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute({
                    payment: {
                        gatewayId,
                        methodId: '',
                    },
                }),
            ).rejects.toThrow(InvalidArgumentError);
        });

        it('applies store credit via stripe integration service', async () => {
            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.execute({
                ...getStripeBCPOrderRequestBodyMock(methodId),
                useStoreCredit: true,
            });

            expect(stripeIntegrationService.applyStoreCreditIfNeeded).toHaveBeenCalledWith(true);
            expect(paymentIntegrationService.submitOrder).toHaveBeenCalledWith(
                expect.objectContaining({ useStoreCredit: true }),
                undefined,
            );
        });

        it('calls applyStoreCreditIfNeeded with undefined when useStoreCredit is not provided', async () => {
            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(stripeIntegrationService.applyStoreCreditIfNeeded).toHaveBeenCalledWith(
                undefined,
            );
        });

        it('throws error if stripe checkout session server update fails', async () => {
            const runServerUpdateMock = jest.fn().mockResolvedValue({
                type: StripeLoadActionsResultType.ERROR,
                error: { message: 'stripe server update error' },
            });

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                runServerUpdate: runServerUpdateMock,
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                ),
            ).rejects.toThrow(PaymentMethodFailedError);

            expect(paymentIntegrationService.submitOrder).not.toHaveBeenCalled();
        });

        it('throws not initialized error on execute if initialization failed', async () => {
            const onErrorMock = jest.fn();

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.ERROR,
                            error: { message: 'stripe checkout actions error' },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    ...stripeOptions.sbcpayments,
                    containerId: 'containerId',
                    render: jest.fn(),
                    onError: onErrorMock,
                },
            });

            expect(onErrorMock).toHaveBeenCalledWith(expect.any(PaymentMethodFailedError));

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                ),
            ).rejects.toThrow(NotInitializedError);

            expect(paymentIntegrationService.submitOrder).not.toHaveBeenCalled();
        });

        describe('stripe elements validation', () => {
            const mockStripeCheckoutActions = (
                actions: Partial<ReturnType<typeof getStripeCheckoutSessionActionsMock>>,
            ) => {
                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        loadActions: () =>
                            Promise.resolve({
                                type: StripeLoadActionsResultType.SUCCESS,
                                actions: {
                                    ...getStripeCheckoutSessionActionsMock(),
                                    ...actions,
                                },
                            }),
                    }),
                );
            };

            const getValidElementsMock = () =>
                jest.fn().mockResolvedValue({
                    type: StripeLoadActionsResultType.SUCCESS,
                    session: {} as StripeCheckoutSession,
                });

            const getInvalidElementsMock = () =>
                jest.fn().mockResolvedValue({
                    type: StripeLoadActionsResultType.ERROR,
                    error: {
                        code: 'validation_error',
                        message: 'Your card number is incomplete.',
                        validation_errors: [{ elementType: 'payment' }],
                    },
                });

            it('validates stripe elements before creating an order', async () => {
                const validateElements = getValidElementsMock();

                mockStripeCheckoutActions({ validateElements });

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(validateElements).toHaveBeenCalledTimes(1);
                expect(validateElements.mock.invocationCallOrder[0]).toBeLessThan(
                    (paymentIntegrationService.submitOrder as jest.Mock).mock
                        .invocationCallOrder[0],
                );
            });

            it('throws stripe validation message for invalid elements', async () => {
                mockStripeCheckoutActions({ validateElements: getInvalidElementsMock() });

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toThrow('Your card number is incomplete.');
            });

            it('does not create an order for invalid elements', async () => {
                mockStripeCheckoutActions({ validateElements: getInvalidElementsMock() });

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toThrow(PaymentMethodFailedError);

                expect(paymentIntegrationService.submitOrder).not.toHaveBeenCalled();
                expect(paymentIntegrationService.submitPayment).not.toHaveBeenCalled();
            });

            it('does not update the stripe checkout session for invalid elements', async () => {
                const runServerUpdate = jest.fn();

                mockStripeCheckoutActions({
                    validateElements: getInvalidElementsMock(),
                    runServerUpdate,
                });

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toThrow(PaymentMethodFailedError);

                expect(runServerUpdate).not.toHaveBeenCalled();
            });
        });

        describe('skipUnchangedCheckoutSessionUpdate', () => {
            const configRequest = [gatewayId, { params: { method: methodId } }];

            it('updates checkout session data if the checkout state changed', async () => {
                jest.spyOn(
                    stripeIntegrationService,
                    'shouldSkipCheckoutStateUpdate',
                ).mockReturnValue(false);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                    ...configRequest,
                );
            });

            it('skips checkout session data update if the checkout state is unchanged', async () => {
                jest.spyOn(
                    stripeIntegrationService,
                    'shouldSkipCheckoutStateUpdate',
                ).mockReturnValue(true);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
                expect(paymentIntegrationService.submitOrder).toHaveBeenCalled();
            });

            it('caches checkout state versions on initialize and clears them on deinitialize', async () => {
                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                expect(stripeIntegrationService.cacheCheckoutStateVersions).toHaveBeenCalled();

                await stripeBCPCheckoutSessionPaymentStrategy.deinitialize();

                expect(stripeIntegrationService.clearCheckoutStateVersions).toHaveBeenCalled();
            });
        });

        it('execute without additional actions with selected method in accordion', async () => {
            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.applyStoreCredit).not.toHaveBeenCalled();
            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(gatewayId, {
                params: { method: methodId },
            });
            expect(paymentIntegrationService.submitOrder).toHaveBeenCalled();
            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                        credit_card_token: {
                            token: 'clientToken',
                        },
                        confirm: false,
                        method: undefined,
                        vault_payment_instrument: false,
                    },
                },
            });
        });

        it('prefers live stripe checkout session id over clientToken on first submitPayment', async () => {
            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                getSession: jest.fn(() =>
                                    Promise.resolve({
                                        id: 'cs_live_session_id',
                                    } as StripeCheckoutSession),
                                ),
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                expect.objectContaining({
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            credit_card_token: { token: 'cs_live_session_id' },
                        }),
                    },
                }),
            );
        });

        it('reads clientToken from fresh state after loadPaymentMethod runs', async () => {
            const staleMethod = { ...getStripeBCPMock(), clientToken: 'stale_token' };
            const freshMethod = { ...getStripeBCPMock(), clientToken: 'fresh_token' };

            const getPaymentMethodSpy = jest
                .spyOn(paymentIntegrationService.getState(), 'getPaymentMethodOrThrow')
                .mockReturnValue(staleMethod);

            jest.spyOn(paymentIntegrationService, 'loadPaymentMethod').mockImplementation(() => {
                getPaymentMethodSpy.mockReturnValue(freshMethod);

                return Promise.resolve(paymentIntegrationService.getState());
            });

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                getSession: jest.fn(() =>
                                    Promise.resolve({ id: '' } as StripeCheckoutSession),
                                ),
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                expect.objectContaining({
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            credit_card_token: { token: 'fresh_token' },
                        }),
                    },
                }),
            );
        });

        it('execute with selected payment method id without ui handled', async () => {
            const eventMock = {
                ...StripeEventMock,
                collapsed: false,
            };
            const createMock = jest.fn().mockImplementation(() => ({
                mount: jest.fn(),
                unmount: jest.fn(),
                on: jest.fn((_, callback) => callback(eventMock)),
                update: jest.fn(),
                destroy: jest.fn(),
            }));

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    createPaymentElement: jest.fn(() => createMock()),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    render: jest.fn(),
                    containerId: 'containerId',
                    currencySelectorContainerId: 'currencySelectorContainerId',
                },
            });
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                        credit_card_token: {
                            token: 'clientToken',
                        },
                        confirm: false,
                        method: 'card',
                        vault_payment_instrument: false,
                    },
                },
            });
        });

        it('execute with selected payment method id', async () => {
            const eventMock = {
                ...StripeEventMock,
                collapsed: false,
            };
            const createMock = jest.fn().mockImplementation(() => ({
                mount: jest.fn(),
                unmount: jest.fn(),
                on: jest.fn((_, callback) => callback(eventMock)),
                update: jest.fn(),
                destroy: jest.fn(),
            }));
            const paymentMethodSelectMock = jest.fn();

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    createPaymentElement: jest.fn(() => createMock()),
                }),
            );

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(getStripeBCPMock(methodId));

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                methodId,
                sbcpayments: {
                    ...stripeOptions.sbcpayments,
                    render: jest.fn(),
                    containerId: 'containerId',
                    paymentMethodSelect: paymentMethodSelectMock,
                },
            });
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                        credit_card_token: {
                            token: 'clientToken',
                        },
                        confirm: false,
                        method: 'card',
                        vault_payment_instrument: false,
                    },
                },
            });
            expect(paymentMethodSelectMock).toHaveBeenCalledWith(`${gatewayId}-${methodId}`);
        });

        it('tracks the selected sub method type without exposing it via paymentMethodSelect', async () => {
            const eventMock = {
                ...StripeEventMock,
                collapsed: false,
                value: {
                    type: StripePaymentMethodType.ACH,
                },
            };
            const createMock = jest.fn().mockImplementation(() => ({
                mount: jest.fn(),
                unmount: jest.fn(),
                on: jest.fn((_, callback) => callback(eventMock)),
                update: jest.fn(),
                destroy: jest.fn(),
            }));
            const paymentMethodSelectMock = jest.fn();

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    createPaymentElement: jest.fn(() => createMock()),
                }),
            );

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(getStripeBCPMock(methodId));

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                methodId,
                sbcpayments: {
                    ...stripeOptions.sbcpayments,
                    render: jest.fn(),
                    containerId: 'containerId',
                    paymentMethodSelect: paymentMethodSelectMock,
                },
            });
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentMethodSelectMock).toHaveBeenCalledWith(`${gatewayId}-${methodId}`);
            expect(stripeBCPCheckoutSessionPaymentStrategy.getSelectedSubMethodId()).toBe(
                StripePaymentMethodType.ACH,
            );
        });

        it('does not change selected payment method id if accordion collapsed', async () => {
            const eventMock = {
                ...StripeEventMock,
                collapsed: true,
            };
            const createMock = jest.fn().mockImplementation(() => ({
                mount: jest.fn(),
                unmount: jest.fn(),
                on: jest.fn((_, callback) => callback(eventMock)),
                update: jest.fn(),
                destroy: jest.fn(),
            }));

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    createPaymentElement: jest.fn(() => createMock()),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize({
                ...stripeOptions,
                sbcpayments: {
                    render: jest.fn(),
                    containerId: 'containerId',
                },
            });
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                        credit_card_token: {
                            token: 'clientToken',
                        },
                        confirm: false,
                        method: undefined,
                        vault_payment_instrument: false,
                    },
                },
            });
        });

        it('execute without additional actions without client token', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(getStripeBCPMock());

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...getStripeBCPMock(),
                clientToken: undefined,
            });

            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: 'b20deef40f9699e48671bbc3fef6ca44dc80e3c7',
                        credit_card_token: {
                            token: '',
                        },
                        confirm: false,
                        method: undefined,
                        vault_payment_instrument: false,
                    },
                },
            });
        });

        it('payment payload without cart', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getCart').mockReturnValue(undefined);

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: '',
                        credit_card_token: {
                            token: 'clientToken',
                        },
                        confirm: false,
                        method: undefined,
                        vault_payment_instrument: false,
                    },
                },
            });
        });

        it('payment payload without cart ID', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getCart').mockReturnValue({
                ...getCart(),
                id: '',
            });

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: '',
                        credit_card_token: {
                            token: 'clientToken',
                        },
                        confirm: false,
                        method: undefined,
                        vault_payment_instrument: false,
                    },
                },
            });
        });
    });

    describe('#execute, with additional action', () => {
        let errorResponse: RequestError;
        let confirmPaymentMock: jest.Mock;

        const mockFirstPaymentRequest = (payload: unknown) => {
            jest.spyOn(paymentIntegrationService, 'submitPayment').mockReturnValueOnce(
                Promise.reject(payload),
            );
        };

        beforeEach(() => {
            jest.spyOn(stripeIntegrationService, 'isAdditionalActionError').mockReturnValue(true);
            jest.spyOn(stripeIntegrationService, 'isPaymentCompleted').mockReturnValue(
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

            confirmPaymentMock = jest.fn();

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                confirm: confirmPaymentMock,
                            },
                        }),
                }),
            );
        });

        it('throws not request error', async () => {
            mockFirstPaymentRequest(new Error('Not request'));

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                ),
            ).rejects.toThrow(Error);
        });

        it('throws not additional action error', async () => {
            mockFirstPaymentRequest(errorResponse);
            jest.spyOn(stripeIntegrationService, 'isAdditionalActionError').mockReturnValue(false);

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                ),
            ).rejects.toThrow(Error);
        });

        describe('shipping address re-sync in the checkout session', () => {
            let getSessionMock: jest.Mock;
            let updateShippingAddressMock: jest.Mock;
            let runServerUpdateMock: jest.Mock;
            let originalGetCart: (() => ReturnType<typeof getCart> | undefined) | undefined;
            let originalGetShippingAddress:
                | (() => ReturnType<typeof getShippingAddress> | undefined)
                | undefined;

            const cartWithShipping = () => {
                const cart = getCart();

                return {
                    ...cart,
                    lineItems: {
                        ...cart.lineItems,
                        physicalItems: cart.lineItems.physicalItems.map((item) => ({
                            ...item,
                            isShippingRequired: true,
                        })),
                    },
                };
            };

            const cartWithoutShipping = () => {
                const cart = getCart();

                return {
                    ...cart,
                    lineItems: {
                        ...cart.lineItems,
                        physicalItems: [],
                        customItems: [],
                    },
                };
            };

            const mockPaymentMethod = (migrateLinkButtonToCheckoutSession?: boolean) => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue({
                    ...getStripeBCPMock(),
                    initializationData: {
                        ...getStripeBCPMock().initializationData,
                        migrateLinkButtonToCheckoutSession,
                    },
                });
            };

            const mockStripeCheckout = (
                sessionShippingAddress?: unknown,
                serverUpdateResult: { type: StripeLoadActionsResultType; error?: unknown } = {
                    type: StripeLoadActionsResultType.SUCCESS,
                },
            ) => {
                getSessionMock = jest
                    .fn()
                    .mockResolvedValue({ shippingAddress: sessionShippingAddress });
                updateShippingAddressMock = jest.fn();
                runServerUpdateMock = jest.fn(async (update: () => Promise<unknown>) => {
                    await update();

                    return serverUpdateResult;
                });
                confirmPaymentMock = jest.fn().mockResolvedValue({
                    session: {
                        id: 'paymentIntentId',
                        status: {
                            paymentStatus: StripeCheckoutSessionPaymentStatus.UnPaid,
                        },
                    },
                });

                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        loadActions: () =>
                            Promise.resolve({
                                type: StripeLoadActionsResultType.SUCCESS,
                                actions: {
                                    ...getStripeCheckoutSessionActionsMock(),
                                    confirm: confirmPaymentMock,
                                    getSession: getSessionMock,
                                    updateShippingAddress: updateShippingAddressMock,
                                    runServerUpdate: runServerUpdateMock,
                                },
                            }),
                    }),
                );
            };

            const executeWithAdditionalAction = async () => {
                mockFirstPaymentRequest(errorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                // INFO: ignore calls made while initializing, we care only about the second request flow
                (paymentIntegrationService.loadPaymentMethod as jest.Mock).mockClear();
                runServerUpdateMock.mockClear();
                updateShippingAddressMock.mockClear();

                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );
            };

            beforeEach(() => {
                const state = paymentIntegrationService.getState();

                originalGetCart = jest.spyOn(state, 'getCart').getMockImplementation();
                originalGetShippingAddress = jest
                    .spyOn(state, 'getShippingAddress')
                    .getMockImplementation();

                // INFO: skip the regular pre-pay BE update to isolate the shipping address re-sync
                jest.spyOn(
                    stripeIntegrationService,
                    'shouldSkipCheckoutStateUpdate',
                ).mockReturnValue(true);
                mockPaymentMethod(true);
                jest.spyOn(paymentIntegrationService.getState(), 'getCart').mockReturnValue(
                    cartWithShipping(),
                );
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getShippingAddress',
                ).mockReturnValue(getShippingAddress());
            });

            afterEach(() => {
                const state = paymentIntegrationService.getState();

                jest.spyOn(state, 'getCart').mockImplementation(originalGetCart);
                jest.spyOn(state, 'getShippingAddress').mockImplementation(
                    originalGetShippingAddress,
                );
            });

            it('triggers an additional BE session update before Stripe confirmation when the session has no shipping address', async () => {
                mockStripeCheckout(undefined);

                await executeWithAdditionalAction();

                expect(runServerUpdateMock).toHaveBeenCalledTimes(1);
                expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalledWith(
                    gatewayId,
                    { params: { method: methodId } },
                );
                expect(
                    (paymentIntegrationService.loadPaymentMethod as jest.Mock).mock
                        .invocationCallOrder[0],
                ).toBeLessThan(confirmPaymentMock.mock.invocationCallOrder[0]);
            });

            it('does not update the shipping address from the FE side', async () => {
                mockStripeCheckout(undefined);

                await executeWithAdditionalAction();

                expect(updateShippingAddressMock).not.toHaveBeenCalled();
            });

            it('does not trigger the BE session update when the session already has a shipping address', async () => {
                mockStripeCheckout({ name: 'Test Tester' });

                await executeWithAdditionalAction();

                expect(runServerUpdateMock).not.toHaveBeenCalled();
                expect(paymentIntegrationService.loadPaymentMethod).not.toHaveBeenCalled();
                expect(confirmPaymentMock).toHaveBeenCalled();
            });

            it('does nothing when migrateLinkButtonToCheckoutSession is disabled', async () => {
                mockPaymentMethod(false);
                mockStripeCheckout(undefined);

                await executeWithAdditionalAction();

                expect(runServerUpdateMock).not.toHaveBeenCalled();
                expect(confirmPaymentMock).toHaveBeenCalled();
            });

            it('does nothing when migrateLinkButtonToCheckoutSession is not provided', async () => {
                mockPaymentMethod(undefined);
                mockStripeCheckout(undefined);

                await executeWithAdditionalAction();

                expect(runServerUpdateMock).not.toHaveBeenCalled();
            });

            it('does nothing when the cart does not require shipping', async () => {
                jest.spyOn(paymentIntegrationService.getState(), 'getCart').mockReturnValue(
                    cartWithoutShipping(),
                );
                mockStripeCheckout(undefined);

                await executeWithAdditionalAction();

                expect(runServerUpdateMock).not.toHaveBeenCalled();
            });

            it('does nothing when there is no shipping address in the checkout state', async () => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getShippingAddress',
                ).mockReturnValue(undefined);
                mockStripeCheckout(undefined);

                await executeWithAdditionalAction();

                expect(runServerUpdateMock).not.toHaveBeenCalled();
            });

            it('proceeds with Stripe confirmation when the BE session update returns an error', async () => {
                mockStripeCheckout(undefined, {
                    type: StripeLoadActionsResultType.ERROR,
                    error: { message: 'update failed' },
                });

                await executeWithAdditionalAction();

                expect(runServerUpdateMock).toHaveBeenCalledTimes(1);
                expect(confirmPaymentMock).toHaveBeenCalled();
                expect(updateShippingAddressMock).not.toHaveBeenCalled();
            });

            it('proceeds with Stripe confirmation when the BE session update throws', async () => {
                mockStripeCheckout(undefined);
                mockFirstPaymentRequest(errorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                (paymentIntegrationService.loadPaymentMethod as jest.Mock).mockRejectedValue(
                    new Error('config request failed'),
                );

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).resolves.not.toThrow();

                expect(confirmPaymentMock).toHaveBeenCalled();
            });
        });

        describe('session expired error', () => {
            let sessionExpiredErrorResponse: RequestError;
            let initializeSpy: jest.SpyInstance;
            let deinitializeSpy: jest.SpyInstance;

            beforeEach(() => {
                sessionExpiredErrorResponse = new RequestError(
                    getResponse({
                        ...getErrorPaymentResponseBody(),
                        errors: [{ code: 'authorization_expired' }],
                        status: 'error',
                    }),
                );

                jest.spyOn(stripeIntegrationService, 'isAdditionalActionError').mockReturnValue(
                    false,
                );
                jest.spyOn(stripeIntegrationService, 'isSessionExpiredError').mockReturnValue(true);

                initializeSpy = jest.spyOn(stripeBCPCheckoutSessionPaymentStrategy, 'initialize');
                deinitializeSpy = jest.spyOn(
                    stripeBCPCheckoutSessionPaymentStrategy,
                    'deinitialize',
                );
            });

            it('rethrows the original error when session is expired', async () => {
                mockFirstPaymentRequest(sessionExpiredErrorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toBe(sessionExpiredErrorResponse);
            });

            it('triggers a background reinitialization (deinitialize then initialize) on session expiry', async () => {
                mockFirstPaymentRequest(sessionExpiredErrorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                initializeSpy.mockClear();
                deinitializeSpy.mockClear();

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toBe(sessionExpiredErrorResponse);

                // Background reinit is fire-and-forget — flush microtasks before asserting.
                await new Promise((resolve) => setTimeout(resolve, 0));

                expect(deinitializeSpy).toHaveBeenCalledTimes(1);
                expect(initializeSpy).toHaveBeenCalledTimes(1);
                expect(deinitializeSpy.mock.invocationCallOrder[0]).toBeLessThan(
                    initializeSpy.mock.invocationCallOrder[0],
                );
            });

            it('passes the cached stripe options (cloned) and current gateway/method ids on reinitialization', async () => {
                mockFirstPaymentRequest(sessionExpiredErrorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                initializeSpy.mockClear();

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toBe(sessionExpiredErrorResponse);

                await new Promise((resolve) => setTimeout(resolve, 0));

                expect(initializeSpy).toHaveBeenCalledWith({
                    gatewayId,
                    methodId,
                    sbcpayments: stripeOptions.sbcpayments,
                });

                // Verify the sbcpayments is cloned, not the same reference as what was captured during initial init.
                const reinitArgs = initializeSpy.mock.calls[0][0];

                expect(reinitArgs.sbcpayments).not.toBe(stripeOptions.sbcpayments);
            });

            it('does not invoke session-expired branch when error is not a RequestError', async () => {
                mockFirstPaymentRequest(new Error('not a request error'));

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                initializeSpy.mockClear();
                deinitializeSpy.mockClear();

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toThrow('not a request error');

                await new Promise((resolve) => setTimeout(resolve, 0));

                expect(deinitializeSpy).not.toHaveBeenCalled();
                expect(initializeSpy).not.toHaveBeenCalled();
            });
        });

        it('throws not initialized error', async () => {
            jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementationOnce(() => {
                stripeBCPCheckoutSessionPaymentStrategy.deinitialize();

                return Promise.reject(errorResponse);
            });

            confirmPaymentMock = jest.fn().mockRejectedValue(new Error('stripe error'));

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                confirm: confirmPaymentMock,
                            },
                        }),
                }),
            );

            jest.spyOn(stripeScriptLoader, 'getStripeClient').mockImplementation(
                jest.fn(() => Promise.resolve(stripeJsMock)),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                ),
            ).rejects.toThrow(NotInitializedError);

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(1);
            expect(confirmPaymentMock).not.toHaveBeenCalled();
        });

        it('throw stripe error', async () => {
            const stripeGenericErrorMock = {
                type: 'cancelation_error',
                message: 'throw stripe error',
            };

            mockFirstPaymentRequest(errorResponse);
            confirmPaymentMock = jest.fn().mockResolvedValue({
                error: stripeGenericErrorMock,
            });

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                confirm: confirmPaymentMock,
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                ),
            ).rejects.toThrow('throw stripe error');
        });

        it('throw error if confirmation crashed', async () => {
            mockFirstPaymentRequest(errorResponse);
            confirmPaymentMock = jest
                .fn()
                .mockReturnValue(Promise.reject(new Error('stripe confirmation error')));

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                confirm: confirmPaymentMock,
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                ),
            ).rejects.toThrow('stripe confirmation error');
        });

        it('throw generic stripe error if no checkout session in response', async () => {
            mockFirstPaymentRequest(errorResponse);
            confirmPaymentMock = jest.fn().mockResolvedValue({});

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                confirm: confirmPaymentMock,
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(getStripeBCPOrderRequestBodyMock()),
            ).rejects.toThrow(PaymentMethodFailedError);
        });

        it('submit second payment request after stripe confirmation', async () => {
            mockFirstPaymentRequest(errorResponse);
            confirmPaymentMock = jest.fn().mockResolvedValue({
                session: {
                    id: 'checkoutSessionId',
                },
            });

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                confirm: confirmPaymentMock,
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
            expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(1, {
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: '',
                        credit_card_token: {
                            token: 'clientToken',
                        },
                        confirm: false,
                        method: undefined,
                        vault_payment_instrument: false,
                    },
                },
            });
            expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(2, {
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: '',
                        credit_card_token: {
                            token: 'checkoutSessionId',
                        },
                        confirm: false,
                        method: undefined,
                        vault_payment_instrument: false,
                    },
                },
            });
        });

        it('submit second payment request with token from submitPayment response error body if checkout session ID not exists', async () => {
            mockFirstPaymentRequest(errorResponse);
            confirmPaymentMock = jest.fn().mockResolvedValue({
                session: {
                    id: '',
                },
            });

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                confirm: confirmPaymentMock,
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
            await stripeBCPCheckoutSessionPaymentStrategy.execute(
                getStripeBCPOrderRequestBodyMock(methodId),
            );

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
            expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(1, {
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: '',
                        credit_card_token: {
                            token: 'clientToken',
                        },
                        confirm: false,
                        method: undefined,
                        vault_payment_instrument: false,
                    },
                },
            });
            expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(2, {
                methodId,
                paymentData: {
                    formattedPayload: {
                        cart_id: '',
                        credit_card_token: {
                            token: 'token',
                        },
                        confirm: false,
                        method: undefined,
                        vault_payment_instrument: false,
                    },
                },
            });
        });

        it('throws error on second submitPayment request', async () => {
            mockFirstPaymentRequest(errorResponse);
            mockFirstPaymentRequest(new Error('second submitPayment error'));
            confirmPaymentMock = jest.fn().mockResolvedValue({
                session: {
                    id: 'paymentIntentId',
                    status: {
                        paymentStatus: StripeCheckoutSessionPaymentStatus.UnPaid,
                    },
                },
            });

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                confirm: confirmPaymentMock,
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                ),
            ).rejects.toThrow('second submitPayment error');

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
        });

        it('throws error on second submitPayment request but order already paid on the stripe side', async () => {
            mockFirstPaymentRequest(errorResponse);
            mockFirstPaymentRequest(new Error('second submitPayment error'));
            confirmPaymentMock = jest.fn().mockResolvedValue({
                session: {
                    id: 'paymentIntentId',
                    status: {
                        paymentStatus: StripeCheckoutSessionPaymentStatus.Paid,
                    },
                },
            });

            jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                Promise.resolve({
                    ...getStripeCheckoutInstanceMock(),
                    loadActions: () =>
                        Promise.resolve({
                            type: StripeLoadActionsResultType.SUCCESS,
                            actions: {
                                ...getStripeCheckoutSessionActionsMock(),
                                confirm: confirmPaymentMock,
                            },
                        }),
                }),
            );

            await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

            await expect(
                stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                ),
            ).rejects.toThrow(PaymentMethodFailedError);

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
            expect(
                stripeIntegrationService.throwPaymentConfirmationProceedMessage,
            ).toHaveBeenCalled();
        });

        describe('sendSecondPaymentRequestOnStripeError', () => {
            const mockPaymentMethodWithFlag = (sendSecondPaymentRequestOnStripeError: boolean) => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue({
                    ...getStripeBCPMock(),
                    initializationData: {
                        ...getStripeBCPMock().initializationData,
                        sendSecondPaymentRequestOnStripeError,
                    },
                });
            };

            const mockStripeCheckoutWithConfirm = (confirmFn: jest.Mock) => {
                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        loadActions: () =>
                            Promise.resolve({
                                type: StripeLoadActionsResultType.SUCCESS,
                                actions: {
                                    ...getStripeCheckoutSessionActionsMock(),
                                    confirm: confirmFn,
                                },
                            }),
                    }),
                );
            };

            it('completes successfully when second submitPayment with client_side_error returns success after stripe error', async () => {
                const stripeErrorMock = { message: 'Your card was declined' };

                mockPaymentMethodWithFlag(true);
                mockFirstPaymentRequest(errorResponse);
                confirmPaymentMock = jest.fn().mockResolvedValue({ error: stripeErrorMock });
                mockStripeCheckoutWithConfirm(confirmPaymentMock);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).resolves.not.toThrow();

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(
                    2,
                    expect.objectContaining({
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                client_side_error: true,
                            }),
                        }),
                    }),
                );
            });

            it('throws PaymentMethodFailedError with stripe decline message even when second submitPayment with client_side_error fails', async () => {
                const stripeErrorMock = { message: 'Your card was declined' };

                mockPaymentMethodWithFlag(true);
                mockFirstPaymentRequest(errorResponse);
                mockFirstPaymentRequest(new Error('second payment failed'));
                confirmPaymentMock = jest.fn().mockResolvedValue({ error: stripeErrorMock });
                mockStripeCheckoutWithConfirm(confirmPaymentMock);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toThrow('Your card was declined');

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(
                    2,
                    expect.objectContaining({
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                client_side_error: true,
                            }),
                        }),
                    }),
                );
            });

            it('does not send second submitPayment when flag is false and stripe returns error', async () => {
                const stripeErrorMock = { message: 'Your card was declined' };

                mockPaymentMethodWithFlag(false);
                mockFirstPaymentRequest(errorResponse);
                confirmPaymentMock = jest.fn().mockResolvedValue({ error: stripeErrorMock });
                mockStripeCheckoutWithConfirm(confirmPaymentMock);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toThrow(PaymentMethodFailedError);

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(1);
            });

            it('completes successfully when second submitPayment with client_side_error returns success after confirmation returns no session', async () => {
                mockPaymentMethodWithFlag(true);
                mockFirstPaymentRequest(errorResponse);
                confirmPaymentMock = jest.fn().mockResolvedValue({});
                mockStripeCheckoutWithConfirm(confirmPaymentMock);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).resolves.not.toThrow();

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(
                    2,
                    expect.objectContaining({
                        paymentData: expect.objectContaining({
                            formattedPayload: expect.objectContaining({
                                client_side_error: true,
                            }),
                        }),
                    }),
                );
            });
        });

        describe('asyncPaymentValidation', () => {
            const mockPaymentMethodWithFlag = (asyncPaymentValidation: boolean) => {
                jest.spyOn(
                    paymentIntegrationService.getState(),
                    'getPaymentMethodOrThrow',
                ).mockReturnValue({
                    ...getStripeBCPMock(),
                    initializationData: {
                        ...getStripeBCPMock().initializationData,
                        asyncPaymentValidation,
                    },
                });
            };

            const mockStripeCheckoutWithConfirm = (confirmFn: jest.Mock) => {
                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        loadActions: () =>
                            Promise.resolve({
                                type: StripeLoadActionsResultType.SUCCESS,
                                actions: {
                                    ...getStripeCheckoutSessionActionsMock(),
                                    confirm: confirmFn,
                                },
                            }),
                    }),
                );
            };

            it('resolves without waiting for the second submitPayment response when flag is true', async () => {
                mockPaymentMethodWithFlag(true);
                mockFirstPaymentRequest(errorResponse);
                jest.spyOn(paymentIntegrationService, 'submitPayment').mockReturnValueOnce(
                    new Promise<never>(noop),
                );
                confirmPaymentMock = jest.fn().mockResolvedValue({
                    session: {
                        id: 'paymentIntentId',
                        status: {
                            paymentStatus: StripeCheckoutSessionPaymentStatus.UnPaid,
                        },
                    },
                });
                mockStripeCheckoutWithConfirm(confirmPaymentMock);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).resolves.not.toThrow();

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
            });

            it('resolves and ignores error when second submitPayment fails and order already paid on the stripe side', async () => {
                mockPaymentMethodWithFlag(true);
                mockFirstPaymentRequest(errorResponse);
                mockFirstPaymentRequest(new Error('second submitPayment error'));
                confirmPaymentMock = jest.fn().mockResolvedValue({
                    session: {
                        id: 'paymentIntentId',
                        status: {
                            paymentStatus: StripeCheckoutSessionPaymentStatus.Paid,
                        },
                    },
                });
                mockStripeCheckoutWithConfirm(confirmPaymentMock);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).resolves.not.toThrow();

                await new Promise((resolve) => process.nextTick(resolve));

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
                expect(
                    stripeIntegrationService.throwPaymentConfirmationProceedMessage,
                ).not.toHaveBeenCalled();
            });

            it('waits for the second submitPayment response when flag is false', async () => {
                mockPaymentMethodWithFlag(false);
                mockFirstPaymentRequest(errorResponse);
                mockFirstPaymentRequest(new Error('second submitPayment error'));
                confirmPaymentMock = jest.fn().mockResolvedValue({
                    session: {
                        id: 'paymentIntentId',
                        status: {
                            paymentStatus: StripeCheckoutSessionPaymentStatus.UnPaid,
                        },
                    },
                });
                mockStripeCheckoutWithConfirm(confirmPaymentMock);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);

                await expect(
                    stripeBCPCheckoutSessionPaymentStrategy.execute(
                        getStripeBCPOrderRequestBodyMock(methodId),
                    ),
                ).rejects.toThrow('second submitPayment error');

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledTimes(2);
            });
        });

        describe('vaulting via selected payment method', () => {
            const setupStripeCheckoutWithEvent = (
                eventValue:
                    | { type: StripePaymentMethodType | string; savePaymentMethod?: boolean }
                    | undefined,
            ) => {
                const elementMock = {
                    mount: jest.fn(),
                    unmount: jest.fn(),
                    on:
                        eventValue === undefined
                            ? jest.fn()
                            : jest.fn((_, callback) =>
                                  callback({
                                      ...StripeEventMock,
                                      collapsed: false,
                                      value: eventValue,
                                  }),
                              ),
                    update: jest.fn(),
                    destroy: jest.fn(),
                    collapse: jest.fn(),
                };

                const confirmFn = jest.fn().mockResolvedValue({
                    session: {
                        id: 'checkoutSessionId',
                        status: {
                            paymentStatus: StripeCheckoutSessionPaymentStatus.UnPaid,
                        },
                    },
                });

                jest.spyOn(stripeScriptLoader, 'getStripeCheckout').mockReturnValue(
                    Promise.resolve({
                        ...getStripeCheckoutInstanceMock(),
                        createPaymentElement: jest.fn(() => elementMock),
                        loadActions: () =>
                            Promise.resolve({
                                type: StripeLoadActionsResultType.SUCCESS,
                                actions: {
                                    ...getStripeCheckoutSessionActionsMock(),
                                    confirm: confirmFn,
                                },
                            }),
                    }),
                );
            };

            it('vaults instrument when savePaymentMethod is true on second payment request', async () => {
                setupStripeCheckoutWithEvent({
                    type: StripePaymentMethodType.CreditCard,
                    savePaymentMethod: true,
                });
                mockFirstPaymentRequest(errorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(2, {
                    methodId,
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            vault_payment_instrument: true,
                        }),
                    },
                });
            });

            it('does not vault instrument when savePaymentMethod is false', async () => {
                setupStripeCheckoutWithEvent({
                    type: StripePaymentMethodType.CreditCard,
                    savePaymentMethod: false,
                });
                mockFirstPaymentRequest(errorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(2, {
                    methodId,
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            vault_payment_instrument: false,
                        }),
                    },
                });
            });

            it('does not vault instrument when savePaymentMethod is undefined', async () => {
                setupStripeCheckoutWithEvent({
                    type: StripePaymentMethodType.CreditCard,
                });
                mockFirstPaymentRequest(errorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(2, {
                    methodId,
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            vault_payment_instrument: false,
                        }),
                    },
                });
            });

            it('does not vault instrument when no payment method has been selected', async () => {
                setupStripeCheckoutWithEvent(undefined);
                mockFirstPaymentRequest(errorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(2, {
                    methodId,
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            method: undefined,
                            vault_payment_instrument: false,
                        }),
                    },
                });
            });

            it('does not vault instrument on first payment request even when savePaymentMethod is true', async () => {
                setupStripeCheckoutWithEvent({
                    type: StripePaymentMethodType.CreditCard,
                    savePaymentMethod: true,
                });

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                    methodId,
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            vault_payment_instrument: false,
                        }),
                    },
                });
            });

            it('uses tokenized_ach payload when ACH is selected and savePaymentMethod is true on second payment request', async () => {
                setupStripeCheckoutWithEvent({
                    type: StripePaymentMethodType.ACH,
                    savePaymentMethod: true,
                });
                mockFirstPaymentRequest(errorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(2, {
                    methodId,
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            tokenized_ach: { token: 'checkoutSessionId' },
                            vault_payment_instrument: true,
                        }),
                    },
                });
            });

            it('uses credit_card_token payload when ACH is selected but savePaymentMethod is false', async () => {
                setupStripeCheckoutWithEvent({
                    type: StripePaymentMethodType.ACH,
                    savePaymentMethod: false,
                });
                mockFirstPaymentRequest(errorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(2, {
                    methodId,
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            credit_card_token: { token: 'checkoutSessionId' },
                            vault_payment_instrument: false,
                        }),
                    },
                });
            });

            it('uses credit_card_token payload when card is selected and savePaymentMethod is true', async () => {
                setupStripeCheckoutWithEvent({
                    type: StripePaymentMethodType.CreditCard,
                    savePaymentMethod: true,
                });
                mockFirstPaymentRequest(errorResponse);

                await stripeBCPCheckoutSessionPaymentStrategy.initialize(stripeOptions);
                await stripeBCPCheckoutSessionPaymentStrategy.execute(
                    getStripeBCPOrderRequestBodyMock(methodId),
                );

                expect(paymentIntegrationService.submitPayment).toHaveBeenNthCalledWith(2, {
                    methodId,
                    paymentData: {
                        formattedPayload: expect.objectContaining({
                            credit_card_token: { token: 'checkoutSessionId' },
                            vault_payment_instrument: true,
                        }),
                    },
                });
            });
        });
    });
});
