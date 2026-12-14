import {
    MissingDataError,
    NotInitializedError,
    PaymentInitializeOptions,
    PaymentIntegrationService,
    PaymentMethodCancelledError,
    PaymentMethodFailedError,
    StoreConfig,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    getBillingAddress,
    getCart,
    getCheckout,
    getConfig,
    getShippingAddress,
    PaymentIntegrationServiceMock,
} from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import {
    StripeCheckoutSessionActions,
    StripeClient,
    StripeElement,
    StripeElements,
    StripeError,
    StripeLoadActionsResultType,
    StripePaymentMethodType,
} from './stripe';
import StripePaymentInitializeOptions from './stripe-initialize-options';
import StripeIntegrationService from './stripe-integration-service';
import StripeScriptLoader from './stripe-script-loader';
import {
    getStripeInitializeOptionsMock,
    getStripeJsMock,
    getStripeMock,
    WithStripePaymentInitializeOptions,
} from './stripe.mock';

describe('StripeIntegrationService', () => {
    let paymentIntegrationService: PaymentIntegrationService;
    let stripeIntegrationService: StripeIntegrationService;
    let initializeOptions: PaymentInitializeOptions & WithStripePaymentInitializeOptions;
    let stripeupeMock: StripePaymentInitializeOptions;
    let stripeUPEJsMock: StripeClient;
    const gatewayId = 'stripeupe';
    const methodId = StripePaymentMethodType.OCS;
    const testColor = '#123456';
    const style = {
        labelText: testColor,
        fieldText: testColor,
        fieldPlaceholderText: testColor,
        fieldErrorText: testColor,
        fieldBackground: testColor,
        fieldInnerShadow: testColor,
        fieldBorder: testColor,
    };
    let stripeElementsMock: StripeElements;
    let stripeElementMock: StripeElement;
    let stripeScriptLoader: StripeScriptLoader;

    beforeEach(() => {
        initializeOptions = getStripeInitializeOptionsMock(StripePaymentMethodType.OCS, style);

        if (!initializeOptions.stripeupe) {
            initializeOptions.stripeupe = {
                containerId: 'container',
                render: jest.fn(),
            };
        }

        stripeScriptLoader = {
            updateStripeElements: jest.fn(),
        } as unknown as StripeScriptLoader;
        paymentIntegrationService = new PaymentIntegrationServiceMock();
        stripeIntegrationService = new StripeIntegrationService(
            paymentIntegrationService,
            stripeScriptLoader,
        );
        stripeupeMock = {
            containerId: 'container',
            render: jest.fn(),
        };

        stripeElementMock = {
            mount: jest.fn(),
            destroy: jest.fn(),
            unmount: jest.fn(),
            on: jest.fn(),
            update: jest.fn(),
            collapse: jest.fn(),
        };

        stripeElementsMock = {
            create: jest.fn(),
            getElement: jest.fn(() => stripeElementMock),
            update: jest.fn(),
            fetchUpdates: jest.fn(),
            submit: jest.fn(() => Promise.resolve({})),
        };
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('#mountElement', () => {
        it('should mount stripe element', () => {
            jest.spyOn(document, 'getElementById').mockReturnValue(document.createElement('div'));

            stripeIntegrationService.mountElement(stripeElementMock, stripeupeMock.containerId);

            expect(stripeElementMock.mount).toHaveBeenCalledWith(`#${stripeupeMock.containerId}`);
        });

        it('should not mount stripe element if container is not found', () => {
            jest.spyOn(document, 'getElementById').mockReturnValue(null);

            stripeIntegrationService.mountElement(stripeElementMock, stripeupeMock.containerId);

            expect(stripeElementMock.mount).not.toHaveBeenCalled();
        });
    });

    describe('#mapAppearanceVariables', () => {
        it('should map appearance variables', () => {
            expect(stripeIntegrationService.mapAppearanceVariables(style)).toEqual({
                colorPrimary: testColor,
                colorBackground: testColor,
                colorText: testColor,
                colorDanger: testColor,
                colorTextSecondary: testColor,
                colorTextPlaceholder: testColor,
                colorIcon: testColor,
            });
        });
    });

    describe('#mapInputAppearanceRules', () => {
        it('should map appearance variables', () => {
            expect(stripeIntegrationService.mapInputAppearanceRules(style)).toEqual({
                borderColor: testColor,
                color: testColor,
                boxShadow: testColor,
            });
        });
    });

    describe('#throwStripeError', () => {
        it('throws non stripe error', () => {
            try {
                stripeIntegrationService.throwStripeError(new Error('error message'));
            } catch (error) {
                expect(error).toBeInstanceOf(PaymentMethodFailedError);
            }
        });

        it('throws stripe displayable error', () => {
            try {
                stripeIntegrationService.throwStripeError({
                    type: 'invalid_request_error',
                    message: 'error message',
                });
            } catch (error) {
                expect(error).toBeInstanceOf(Error);
                expect((error as Error).message).toBe('error message');
            }
        });

        it('throws stripe cancellation error', () => {
            try {
                stripeIntegrationService.throwStripeError({
                    type: 'non_displayable_type',
                    message: 'error message',
                    payment_intent: {
                        last_payment_error: {
                            message: 'PaymentIntent was canceled.',
                        },
                    },
                });
            } catch (error) {
                expect(error).toBeInstanceOf(PaymentMethodCancelledError);
            }
        });
    });

    describe('#throwDisplayableStripeError', () => {
        it('should throw displayable stripe error', () => {
            try {
                stripeIntegrationService.throwDisplayableStripeError({
                    type: 'invalid_request_error',
                    message: 'error message',
                } as StripeError);
            } catch (error) {
                expect(error).toBeInstanceOf(Error);
                expect((error as Error).message).toBe('error message');
            }
        });

        it('should not throw if it is not stripe error', () => {
            let err;

            try {
                stripeIntegrationService.throwDisplayableStripeError({
                    type: 'any_other_code',
                    message: 'error message',
                } as StripeError);
            } catch (error) {
                err = error;
            } finally {
                expect(err).toBeUndefined();
            }
        });
    });

    describe('#throwPaymentConfirmationProceedMessage', () => {
        it('throw default error', () => {
            try {
                stripeIntegrationService.throwPaymentConfirmationProceedMessage();
            } catch (error) {
                expect(error).toBeInstanceOf(PaymentMethodFailedError);
            }
        });
    });

    describe('#isCancellationError', () => {
        it('should return true if error is cancellation error', () => {
            expect(
                stripeIntegrationService.isCancellationError({
                    type: 'invalid_request_error',
                    message: 'error message',
                    payment_intent: {
                        last_payment_error: {
                            message: 'PaymentIntent was canceled.',
                        },
                    },
                } as StripeError),
            ).toBe(true);
        });

        it('should return false if error is undefined', () => {
            expect(stripeIntegrationService.isCancellationError(undefined)).toBe(false);
        });

        it('should return false if error does not contain last payment error', () => {
            expect(
                stripeIntegrationService.isCancellationError({
                    type: 'invalid_request_error',
                    message: 'error message',
                    payment_intent: {},
                } as StripeError),
            ).toBe(false);
        });

        it('should return false if error in not cancellation error', () => {
            expect(
                stripeIntegrationService.isCancellationError({
                    type: 'invalid_request_error',
                    message: 'error message',
                    payment_intent: {
                        last_payment_error: {
                            message: 'PaymentIntent was finished.',
                        },
                    },
                } as StripeError),
            ).toBe(false);
        });
    });

    describe('#isPaymentCompleted', () => {
        const setConfirmationExperiment = (enabled = true) => {
            const storeConfig: StoreConfig = {
                ...getConfig().storeConfig,
                checkoutSettings: {
                    ...getConfig().storeConfig.checkoutSettings,
                    features: {
                        'PI-626.Block_unnecessary_payment_confirmation_for_StripeUPE': enabled,
                    },
                },
            };

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getStoreConfigOrThrow',
            ).mockReturnValue(storeConfig);
        };

        beforeEach(() => {
            setConfirmationExperiment(true);
            stripeUPEJsMock = {
                ...getStripeJsMock(),
                retrievePaymentIntent: jest.fn().mockResolvedValue({
                    paymentIntent: {
                        status: 'succeeded',
                    },
                }),
            };

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue(getStripeMock(StripePaymentMethodType.CreditCard));
        });

        it('returns true if payment intent already completed', async () => {
            expect(
                await stripeIntegrationService.isPaymentCompleted(
                    StripePaymentMethodType.CreditCard,
                    stripeUPEJsMock,
                ),
            ).toBe(true);
        });

        it('returns false if no client token provided', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...getStripeMock(StripePaymentMethodType.CreditCard),
                clientToken: undefined,
            });

            expect(
                await stripeIntegrationService.isPaymentCompleted(
                    StripePaymentMethodType.CreditCard,
                    stripeUPEJsMock,
                ),
            ).toBe(false);
        });

        it('returns false if no stripe client', async () => {
            expect(
                await stripeIntegrationService.isPaymentCompleted(
                    StripePaymentMethodType.CreditCard,
                    undefined,
                ),
            ).toBe(false);
        });

        it('returns false if experiment disabled', async () => {
            setConfirmationExperiment(false);

            expect(
                await stripeIntegrationService.isPaymentCompleted(
                    StripePaymentMethodType.CreditCard,
                    stripeUPEJsMock,
                ),
            ).toBe(false);
        });

        it('returns false if no payment intent retrieved', async () => {
            stripeUPEJsMock = {
                ...getStripeJsMock(),
                retrievePaymentIntent: jest.fn().mockResolvedValue({
                    paymentIntent: undefined,
                }),
            };

            expect(
                await stripeIntegrationService.isPaymentCompleted(
                    StripePaymentMethodType.CreditCard,
                    stripeUPEJsMock,
                ),
            ).toBe(false);
        });

        it('returns false if payment status not succeed', async () => {
            stripeUPEJsMock = {
                ...getStripeJsMock(),
                retrievePaymentIntent: jest.fn().mockResolvedValue({
                    paymentIntent: {
                        status: 'failed',
                    },
                }),
            };

            expect(
                await stripeIntegrationService.isPaymentCompleted(
                    StripePaymentMethodType.CreditCard,
                    stripeUPEJsMock,
                ),
            ).toBe(false);
        });
    });

    describe('#isPaymentCompletedByToken', () => {
        const setConfirmationExperiment = (enabled = true) => {
            const storeConfig: StoreConfig = {
                ...getConfig().storeConfig,
                checkoutSettings: {
                    ...getConfig().storeConfig.checkoutSettings,
                    features: {
                        'PI-626.Block_unnecessary_payment_confirmation_for_StripeUPE': enabled,
                    },
                },
            };

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getStoreConfigOrThrow',
            ).mockReturnValue(storeConfig);
        };

        beforeEach(() => {
            setConfirmationExperiment(true);
            stripeUPEJsMock = {
                ...getStripeJsMock(),
                retrievePaymentIntent: jest.fn().mockResolvedValue({
                    paymentIntent: {
                        status: 'succeeded',
                    },
                }),
            };
        });

        it('returns true if payment intent already completed', async () => {
            expect(
                await stripeIntegrationService.isPaymentCompletedByToken('token', stripeUPEJsMock),
            ).toBe(true);

            expect(stripeUPEJsMock.retrievePaymentIntent).toHaveBeenCalledWith('token');
        });

        it('returns false if no token provided', async () => {
            expect(
                await stripeIntegrationService.isPaymentCompletedByToken(
                    undefined,
                    stripeUPEJsMock,
                ),
            ).toBe(false);
        });

        it('returns false if no stripe client', async () => {
            expect(
                await stripeIntegrationService.isPaymentCompletedByToken('token', undefined),
            ).toBe(false);
        });

        it('returns false if experiment disabled', async () => {
            setConfirmationExperiment(false);

            expect(
                await stripeIntegrationService.isPaymentCompletedByToken('token', stripeUPEJsMock),
            ).toBe(false);
        });

        it('returns false if no payment intent retrieved', async () => {
            stripeUPEJsMock = {
                ...getStripeJsMock(),
                retrievePaymentIntent: jest.fn().mockResolvedValue({
                    paymentIntent: undefined,
                }),
            };

            expect(
                await stripeIntegrationService.isPaymentCompletedByToken('token', stripeUPEJsMock),
            ).toBe(false);
        });

        it('returns false if payment status not succeed', async () => {
            stripeUPEJsMock = {
                ...getStripeJsMock(),
                retrievePaymentIntent: jest.fn().mockResolvedValue({
                    paymentIntent: {
                        status: 'failed',
                    },
                }),
            };

            expect(
                await stripeIntegrationService.isPaymentCompletedByToken('token', stripeUPEJsMock),
            ).toBe(false);
        });
    });

    describe('#mapStripePaymentData', () => {
        beforeEach(() => {
            jest.spyOn(paymentIntegrationService.getState(), 'getBillingAddress').mockReturnValue(
                getBillingAddress(),
            );
        });

        it('throws error if stipe elements does not initialized', () => {
            try {
                stripeIntegrationService.mapStripePaymentData(undefined);
            } catch (error) {
                expect(error).toBeInstanceOf(NotInitializedError);
            }
        });

        it('throws error if billing address not defined', () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getBillingAddress').mockReturnValue(
                undefined,
            );

            try {
                stripeIntegrationService.mapStripePaymentData(stripeElementsMock);
            } catch (error) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('throws error if email not defined', () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getBillingAddress').mockReturnValue({
                ...getBillingAddress(),
                email: undefined,
            });

            try {
                stripeIntegrationService.mapStripePaymentData(stripeElementsMock);
            } catch (error) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('throws error if firstName not defined', () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getBillingAddress').mockReturnValue({
                ...getBillingAddress(),
                firstName: '',
            });

            try {
                stripeIntegrationService.mapStripePaymentData(stripeElementsMock);
            } catch (error) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('throws error if lastName not defined', () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getBillingAddress').mockReturnValue({
                ...getBillingAddress(),
                lastName: '',
            });

            try {
                stripeIntegrationService.mapStripePaymentData(stripeElementsMock);
            } catch (error) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('returns mapped payment data', () => {
            expect(
                stripeIntegrationService.mapStripePaymentData(stripeElementsMock, 'redirect.url'),
            ).toEqual({
                elements: stripeElementsMock,
                redirect: 'if_required',
                confirmParams: {
                    payment_method_data: {
                        billing_details: {
                            email: 'test@bigcommerce.com',
                            address: {
                                city: 'Some City',
                                country: 'US',
                                line1: '12345 Testing Way',
                                line2: '',
                                postal_code: '95555',
                                state: 'CA',
                            },
                            name: 'Test Tester',
                        },
                    },
                    return_url: 'redirect.url',
                },
            });
        });

        it('returns mapped payment data with allow_redisplay: always', () => {
            expect(
                stripeIntegrationService.mapStripePaymentData(
                    stripeElementsMock,
                    'redirect.url',
                    true,
                ),
            ).toEqual({
                elements: stripeElementsMock,
                redirect: 'if_required',
                confirmParams: {
                    payment_method_data: {
                        allow_redisplay: 'always',
                        billing_details: {
                            email: 'test@bigcommerce.com',
                            address: {
                                city: 'Some City',
                                country: 'US',
                                line1: '12345 Testing Way',
                                line2: '',
                                postal_code: '95555',
                                state: 'CA',
                            },
                            name: 'Test Tester',
                        },
                    },
                    return_url: 'redirect.url',
                },
            });
        });

        it('returns mapped payment data without allow_redisplay: always', () => {
            expect(
                stripeIntegrationService.mapStripePaymentData(
                    stripeElementsMock,
                    'redirect.url',
                    false,
                ),
            ).toEqual({
                elements: stripeElementsMock,
                redirect: 'if_required',
                confirmParams: {
                    payment_method_data: {
                        billing_details: {
                            email: 'test@bigcommerce.com',
                            address: {
                                city: 'Some City',
                                country: 'US',
                                line1: '12345 Testing Way',
                                line2: '',
                                postal_code: '95555',
                                state: 'CA',
                            },
                            name: 'Test Tester',
                        },
                    },
                    return_url: 'redirect.url',
                },
            });
        });
    });

    describe('#isAdditionalActionError', () => {
        it('should return true if error is additional action error', () => {
            expect(
                stripeIntegrationService.isAdditionalActionError([
                    { code: 'additional_action_required' },
                ]),
            ).toBe(true);
        });

        it('should return false if error is not additional action error', () => {
            expect(stripeIntegrationService.isAdditionalActionError([])).toBe(false);
        });
    });

    describe('#isSessionExpiredError', () => {
        it('should return true if any error has the authorization_expired code', () => {
            expect(
                stripeIntegrationService.isSessionExpiredError([{ code: 'authorization_expired' }]),
            ).toBe(true);
        });

        it('should return true when authorization_expired is mixed with other codes', () => {
            expect(
                stripeIntegrationService.isSessionExpiredError([
                    { code: 'something_else' },
                    { code: 'authorization_expired' },
                ]),
            ).toBe(true);
        });

        it('should return false when no error matches the authorization_expired code', () => {
            expect(
                stripeIntegrationService.isSessionExpiredError([
                    { code: 'additional_action_required' },
                ]),
            ).toBe(false);
        });

        it('should return false for an empty errors array', () => {
            expect(stripeIntegrationService.isSessionExpiredError([])).toBe(false);
        });
    });

    describe('#isRedirectAction', () => {
        it('should return true if additional action is redirect action', () => {
            expect(
                stripeIntegrationService.isRedirectAction({
                    type: 'redirect_to_url',
                    data: { redirect_url: 'url' },
                }),
            ).toBe(true);
        });

        it('should return false if additional action is not redirect action', () => {
            expect(
                stripeIntegrationService.isRedirectAction({
                    type: 'additional_action_requires_payment_method',
                    data: { token: 'token' },
                }),
            ).toBe(false);
        });
    });

    describe('#isOnPageAdditionalAction', () => {
        it('should return true if additional action is on page action', () => {
            expect(
                stripeIntegrationService.isOnPageAdditionalAction({
                    type: 'additional_action_requires_payment_method',
                    data: { token: 'token' },
                }),
            ).toBe(true);
        });

        it('should return false if additional action is not on page action', () => {
            expect(
                stripeIntegrationService.isOnPageAdditionalAction({
                    type: 'redirect_to_url',
                    data: { redirect_url: 'url' },
                }),
            ).toBe(false);
        });
    });

    describe('#updateStripePaymentIntent', () => {
        beforeEach(() => {
            const state = paymentIntegrationService.getState();

            jest.spyOn(paymentIntegrationService, 'loadPaymentMethod').mockResolvedValue(state);
            jest.spyOn(state, 'getPaymentMethodOrThrow').mockReturnValue(getStripeMock());
        });

        it('should trigger payment intent update', async () => {
            await stripeIntegrationService.updateStripePaymentIntent(gatewayId, methodId);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalled();
            expect(stripeScriptLoader.updateStripeElements).toHaveBeenCalled();
        });

        it('should not update Stripe Payment Element if no client token provided', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...getStripeMock(),
                clientToken: undefined,
            });

            await stripeIntegrationService.updateStripePaymentIntent(gatewayId, methodId);

            expect(paymentIntegrationService.loadPaymentMethod).toHaveBeenCalled();
            expect(stripeScriptLoader.updateStripeElements).not.toHaveBeenCalled();
        });
    });

    describe('#applyStoreCreditIfNeeded', () => {
        it('applies store credit when useStoreCredit is true and store credit is not applied', async () => {
            await stripeIntegrationService.applyStoreCreditIfNeeded(true);

            expect(paymentIntegrationService.applyStoreCredit).toHaveBeenCalledWith(true);
        });

        it('removes store credit when useStoreCredit is false and store credit is applied', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getCheckoutOrThrow',
            ).mockReturnValueOnce({
                ...getCheckout(),
                isStoreCreditApplied: true,
            });

            await stripeIntegrationService.applyStoreCreditIfNeeded(false);

            expect(paymentIntegrationService.applyStoreCredit).toHaveBeenCalledWith(false);
        });

        it('does not apply store credit when useStoreCredit matches checkout state', async () => {
            jest.spyOn(
                paymentIntegrationService.getState(),
                'getCheckoutOrThrow',
            ).mockReturnValueOnce({
                ...getCheckout(),
                isStoreCreditApplied: true,
            });

            await stripeIntegrationService.applyStoreCreditIfNeeded(true);

            expect(paymentIntegrationService.applyStoreCredit).not.toHaveBeenCalled();
        });

        it('does not apply store credit when useStoreCredit is not provided', async () => {
            await stripeIntegrationService.applyStoreCreditIfNeeded();

            expect(paymentIntegrationService.applyStoreCredit).not.toHaveBeenCalled();
        });
    });

    describe('#selectCheckoutSessionShippingOption', () => {
        const selectedShippingOption = { id: 'opt-2', description: ' Express ' };
        const getActions = (overrides = {}) =>
            ({
                getSession: jest.fn().mockResolvedValue({
                    shippingOptions: [
                        { id: 'rate-1', amount: 500, displayName: 'Standard' },
                        { id: 'rate-2', amount: 1500, displayName: 'Express' },
                    ],
                }),
                updateShippingOption: jest
                    .fn()
                    .mockResolvedValue({ type: StripeLoadActionsResultType.SUCCESS }),
                ...overrides,
            } as unknown as StripeCheckoutSessionActions);

        beforeEach(() => {
            jest.spyOn(paymentIntegrationService.getState(), 'getConsignments').mockReturnValue([
                { selectedShippingOption } as any,
            ]);
        });

        it('applies the rate matching the selected shipping option display name', async () => {
            const actions = getActions();

            await stripeIntegrationService.selectCheckoutSessionShippingOption(actions);

            expect(actions.updateShippingOption).toHaveBeenCalledWith('rate-2');
        });

        it('matches the rate when the description exceeds 100 characters', async () => {
            const longDescription = 'A'.repeat(120);

            jest.spyOn(paymentIntegrationService.getState(), 'getConsignments').mockReturnValue([
                { selectedShippingOption: { id: 'opt-3', description: longDescription } } as any,
            ]);

            const actions = getActions({
                getSession: jest.fn().mockResolvedValue({
                    shippingOptions: [
                        { id: 'rate-1', amount: 500, displayName: 'Standard' },
                        { id: 'rate-long', amount: 700, displayName: `${'A'.repeat(97)}...` },
                    ],
                }),
            });

            await stripeIntegrationService.selectCheckoutSessionShippingOption(actions);

            expect(actions.updateShippingOption).toHaveBeenCalledWith('rate-long');
        });

        it('skips the update when the cart does not require shipping', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getCartOrThrow').mockReturnValueOnce({
                ...getCart(),
                lineItems: { ...getCart().lineItems, physicalItems: [], customItems: [] },
            });

            const actions = getActions();

            await stripeIntegrationService.selectCheckoutSessionShippingOption(actions);

            expect(actions.getSession).not.toHaveBeenCalled();
            expect(actions.updateShippingOption).not.toHaveBeenCalled();
        });

        it('skips the update when no shipping option is selected', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getConsignments').mockReturnValue([
                {} as any,
            ]);

            const actions = getActions();

            await stripeIntegrationService.selectCheckoutSessionShippingOption(actions);

            expect(actions.updateShippingOption).not.toHaveBeenCalled();
        });

        it('throws when the selected rate is not found in the session', async () => {
            const actions = getActions({
                getSession: jest.fn().mockResolvedValue({
                    shippingOptions: [{ id: 'rate-1', amount: 500, displayName: 'Standard' }],
                }),
            });

            await expect(
                stripeIntegrationService.selectCheckoutSessionShippingOption(actions),
            ).rejects.toThrow(PaymentMethodFailedError);
            expect(actions.updateShippingOption).not.toHaveBeenCalled();
        });

        it('throws the Stripe error message when the update fails', async () => {
            const actions = getActions({
                updateShippingOption: jest.fn().mockResolvedValue({
                    type: StripeLoadActionsResultType.ERROR,
                    error: { message: 'rate failed' },
                }),
            });

            await expect(
                stripeIntegrationService.selectCheckoutSessionShippingOption(actions),
            ).rejects.toThrow('rate failed');
        });

        it('throws when the update fails without an error object', async () => {
            const actions = getActions({
                updateShippingOption: jest
                    .fn()
                    .mockResolvedValue({ type: StripeLoadActionsResultType.ERROR }),
            });

            await expect(
                stripeIntegrationService.selectCheckoutSessionShippingOption(actions),
            ).rejects.toThrow(PaymentMethodFailedError);
        });
    });

    describe('#mapStripeAddress', () => {
        it('should map address fields to Stripe format', () => {
            const address = getShippingAddress();

            expect(stripeIntegrationService.mapStripeAddress(address)).toEqual({
                city: 'Some City',
                country: 'US',
                postal_code: '95555',
                line1: '12345 Testing Way',
                line2: '',
                state: 'CA',
            });
        });

        it('should omit state if stateOrProvinceCode is empty', () => {
            const address = {
                ...getShippingAddress(),
                stateOrProvinceCode: '',
            };

            const result = stripeIntegrationService.mapStripeAddress(address);

            expect(result).not.toHaveProperty('state');
        });

        it('should throw MissingDataError if address is undefined', () => {
            expect(() => stripeIntegrationService.mapStripeAddress(undefined)).toThrow(
                MissingDataError,
            );
        });
    });

    describe('#getShopperFullName', () => {
        it('should return full name from address', () => {
            const address = getShippingAddress();

            expect(stripeIntegrationService.getShopperFullName(address)).toBe('Test Tester');
        });

        it('should return first name only if last name is empty', () => {
            const address = { ...getShippingAddress(), lastName: '' };

            expect(stripeIntegrationService.getShopperFullName(address)).toBe('Test');
        });

        it('should return last name only if first name is empty', () => {
            const address = { ...getShippingAddress(), firstName: '' };

            expect(stripeIntegrationService.getShopperFullName(address)).toBe('Tester');
        });

        it('should return empty string if address is undefined', () => {
            expect(stripeIntegrationService.getShopperFullName(undefined)).toBe('');
        });
    });

    describe('#verifyCheckoutSpamProtection', () => {
        it('runs spam protection when shouldExecuteSpamCheck is true', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getCheckoutOrThrow').mockReturnValue({
                ...getCheckout(),
                shouldExecuteSpamCheck: true,
            });

            await stripeIntegrationService.verifyCheckoutSpamProtection();

            expect(paymentIntegrationService.verifyCheckoutSpamProtection).toHaveBeenCalledTimes(1);
        });

        it('skips spam protection when shouldExecuteSpamCheck is false', async () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getCheckoutOrThrow').mockReturnValue({
                ...getCheckout(),
                shouldExecuteSpamCheck: false,
            });

            await stripeIntegrationService.verifyCheckoutSpamProtection();

            expect(paymentIntegrationService.verifyCheckoutSpamProtection).not.toHaveBeenCalled();
        });
    });

    describe('#shouldSkipCheckoutStateUpdate', () => {
        const methodId = 'checkout_session';
        const gatewayId = 'stripeocs';

        function mockSkipUnchangedCheckoutSessionUpdate(enabled: boolean) {
            const paymentMethod = getStripeMock();

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getPaymentMethodOrThrow',
            ).mockReturnValue({
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    skipUnchangedCheckoutSessionUpdate: enabled,
                },
            });
        }

        it('returns false if the flag is disabled', () => {
            mockSkipUnchangedCheckoutSessionUpdate(false);
            stripeIntegrationService.cacheCheckoutStateVersions();

            expect(
                stripeIntegrationService.shouldSkipCheckoutStateUpdate(methodId, gatewayId),
            ).toBe(false);
        });

        it('returns true if cart and checkout versions are unchanged', () => {
            mockSkipUnchangedCheckoutSessionUpdate(true);
            stripeIntegrationService.cacheCheckoutStateVersions();

            expect(
                stripeIntegrationService.shouldSkipCheckoutStateUpdate(methodId, gatewayId),
            ).toBe(true);
        });

        it('returns false if the cart version changed', () => {
            mockSkipUnchangedCheckoutSessionUpdate(true);
            stripeIntegrationService.cacheCheckoutStateVersions();

            jest.spyOn(paymentIntegrationService.getState(), 'getCart').mockReturnValue({
                ...getCart(),
                version: getCart().version + 1,
            });

            expect(
                stripeIntegrationService.shouldSkipCheckoutStateUpdate(methodId, gatewayId),
            ).toBe(false);
        });

        it('returns false if the checkout version changed', () => {
            mockSkipUnchangedCheckoutSessionUpdate(true);
            stripeIntegrationService.cacheCheckoutStateVersions();

            jest.spyOn(paymentIntegrationService.getState(), 'getCheckout').mockReturnValue({
                ...getCheckout(),
                version: getCheckout().version + 1,
            });

            expect(
                stripeIntegrationService.shouldSkipCheckoutStateUpdate(methodId, gatewayId),
            ).toBe(false);
        });

        it('returns false if cached versions were cleared', () => {
            mockSkipUnchangedCheckoutSessionUpdate(true);
            stripeIntegrationService.cacheCheckoutStateVersions();
            stripeIntegrationService.clearCheckoutStateVersions();

            expect(
                stripeIntegrationService.shouldSkipCheckoutStateUpdate(methodId, gatewayId),
            ).toBe(false);
        });
    });
});
