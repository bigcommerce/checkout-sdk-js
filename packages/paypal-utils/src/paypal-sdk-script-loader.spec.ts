import { createScriptLoader, ScriptLoader } from '@bigcommerce/script-loader';

import {
    MissingDataError,
    PaymentMethod,
    PaymentMethodClientUnavailableError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';

import {
    getPayPalAcceleratedCheckoutPaymentMethod,
    getPayPalFastlaneSdk,
    getPayPalSDKMock,
} from './mocks';
import PayPalSdkScriptLoader from './paypal-sdk-script-loader';
import {
    PayPalApmSdk,
    PayPalFastlaneSdk,
    PayPalGooglePaySdk,
    PayPalHostWindow,
    PayPalMessagesSdk,
    PayPalSDK,
} from './paypal-types';

describe('PayPalSdkLoader', () => {
    let loader: ScriptLoader;
    let paymentMethod: PaymentMethod;
    let paypalFastlaneSdk: PayPalFastlaneSdk;
    let paypalSdk: PayPalSDK;
    let subject: PayPalSdkScriptLoader;
    let mockAPMPaymentMethod: PaymentMethod;

    const paypalMessagesSdk: PayPalMessagesSdk = {
        Messages: jest.fn(),
    };

    const paypalApmsSdk: PayPalApmSdk = {
        Buttons: jest.fn(),
        PaymentFields: jest.fn(),
    };

    const payPalGooglePaySdk: PayPalGooglePaySdk = {
        Googlepay: jest.fn(),
    };
    const bigCommercePaymentsGooglePaySdk: PayPalGooglePaySdk = {
        Googlepay: jest.fn(),
    };

    const sessionId = '8a232bf4-d9ba-4621-a1a9-ed8f685f92d1';
    const expectedSessionId = sessionId.replace(/-/g, '');

    beforeEach(() => {
        loader = createScriptLoader();
        paymentMethod = getPayPalAcceleratedCheckoutPaymentMethod();
        mockAPMPaymentMethod = {
            ...paymentMethod,
            id: 'oxxo',
            initializationData: {
                ...paymentMethod.initializationData,
                enabledAlternativePaymentMethods: ['oxxo'],
                availableAlternativePaymentMethods: ['oxxo'],
            },
        };
        paypalFastlaneSdk = getPayPalFastlaneSdk();
        paypalSdk = getPayPalSDKMock();
        subject = new PayPalSdkScriptLoader(loader);

        jest.spyOn(loader, 'loadScript').mockImplementation(() => {
            (window as PayPalHostWindow).paypal = paypalSdk;
            (window as PayPalHostWindow).bigCommercePaymentsPayPalSDK = paypalSdk;
            (window as PayPalHostWindow).paypalFastlaneSdk = paypalFastlaneSdk;
            (window as PayPalHostWindow).paypalMessages = paypalMessagesSdk;
            (window as PayPalHostWindow).paypalApms = paypalApmsSdk;
            (window as PayPalHostWindow).paypalGooglePay = payPalGooglePaySdk;
            (window as PayPalHostWindow).bigCommercePaymentsGooglePay =
                bigCommercePaymentsGooglePaySdk;

            return Promise.resolve();
        });
    });

    afterEach(() => {
        (window as PayPalHostWindow).paypal = undefined;
        (window as PayPalHostWindow).bigCommercePaymentsPayPalSDK = undefined;
        (window as PayPalHostWindow).paypalFastlaneSdk = undefined;
        (window as PayPalHostWindow).paypalMessages = undefined;
        (window as PayPalHostWindow).paypalApms = undefined;
        (window as PayPalHostWindow).paypalGooglePay = undefined;
        (window as PayPalHostWindow).bigCommercePaymentsGooglePay = undefined;
        (window as PayPalHostWindow).bigCommercePaymentsFastlaneSdk = undefined;
        (window as PayPalHostWindow).bigCommercePaymentsFastlane = undefined;
        (window as PayPalHostWindow).bigCommercePaymentsApms = undefined;

        jest.clearAllMocks();
    });

    describe('#getPayPalSDK()', () => {
        it('throws an error if initializationData is missing', async () => {
            const paymentMethodProp = {
                ...paymentMethod,
                initializationData: undefined,
            };

            try {
                await subject.getPayPalSDK(paymentMethodProp, 'USD', 'en-US');
            } catch (error) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('throws an error if clientId is not defined in payment method while getting configuration for PayPal Sdk', async () => {
            const mockPaymentMethod = {
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    clientId: undefined,
                },
            };

            try {
                await subject.getPayPalSDK(mockPaymentMethod, 'USD', 'en-US');
            } catch (error: unknown) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('loads PayPalSDK with default configuration', async () => {
            await subject.getPayPalSDK(paymentMethod, 'USD', 'en-US');

            expect(loader.loadScript).toHaveBeenCalledWith(
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=true&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal%2Ccard-fields&currency=USD&intent=capture&locale=en_US',
                {
                    async: true,
                    attributes: {
                        'data-partner-attribution-id':
                            paymentMethod.initializationData.attributionId,
                        'data-client-token': paymentMethod.clientToken,
                    },
                },
            );
        });

        it('loads PayPalSDK script every time if force load flag is provided', async () => {
            const paypalCommerceCreditPaymentMethod = {
                ...paymentMethod,
                id: 'paypalcommercecreditcard',
            };

            await subject.getPayPalSDK(paymentMethod, 'USD', 'en-US');
            await subject.getPayPalSDK(
                paypalCommerceCreditPaymentMethod,
                'USD',
                'en-US',
                false,
                true,
            );

            expect(loader.loadScript).toHaveBeenCalledTimes(2);
        });

        it('loads PayPalSDK script with EUR currency', async () => {
            await subject.getPayPalSDK(paymentMethod, 'EUR', 'en-US');

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=true&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal%2Ccard-fields&currency=EUR&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('loads PayPalCommerce script with disabled card funding', async () => {
            await subject.getPayPalSDK(paymentMethod, 'USD', 'en-US');

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=true&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal%2Ccard-fields&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('loads PayPalCommerce script with disabled credit funding', async () => {
            const paymentMethodProp = {
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    isPayPalCreditAvailable: false,
                },
            };

            await subject.getPayPalSDK(paymentMethodProp, 'USD', 'en-US');

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=true&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal%2Ccard-fields&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('loads PayPalCommerce script with enabled Venmo funding', async () => {
            const paymentMethodProp = {
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    isVenmoEnabled: true,
                },
            };

            await subject.getPayPalSDK(paymentMethodProp, 'USD', 'en-US');

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&enable-funding=venmo&disable-funding=card%2Ccredit%2Cpaylater&commit=true&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal%2Ccard-fields&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('loads PayPalCommerce script with enabled several APMs', async () => {
            const paymentMethodProp = {
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    availableAlternativePaymentMethods: [
                        'bancontact',
                        'giropay',
                        'ideal',
                        'mybank',
                        'sofort',
                        'sepa',
                    ],
                    enabledAlternativePaymentMethods: ['bancontact', 'giropay', 'ideal'],
                },
            };

            await subject.getPayPalSDK(paymentMethodProp, 'USD', 'en-US');

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&enable-funding=bancontact%2Cgiropay%2Cideal&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo%2Cmybank%2Csofort%2Csepa&commit=true&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal%2Ccard-fields&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('loads PayPalSDK script with commit flag as true', async () => {
            await subject.getPayPalSDK(paymentMethod, 'USD', 'en-US', true);

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=true&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal%2Ccard-fields&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('filters afterpay and klarna from disable-funding APMs', async () => {
            const paymentMethodProp = {
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    availableAlternativePaymentMethods: ['bancontact', 'afterpay', 'klarna'],
                    enabledAlternativePaymentMethods: ['bancontact'],
                },
            };

            await subject.getPayPalSDK(paymentMethodProp, 'USD', 'en-US');

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&enable-funding=bancontact&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=true&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal%2Ccard-fields&currency=USD&intent=capture&locale=en_US';

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, expect.any(Object));
        });

        it('loads PayPalSDK script with commit flag as false', async () => {
            await subject.getPayPalSDK(paymentMethod, 'USD', 'en-US', false);

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=false&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('successfully loads PayPalSDK script with commit flag as false if Skip Checkout feature off', async () => {
            const paymentMethodMock = {
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    isHostedFormEnabled: false,
                },
            };

            await subject.getPayPalSDK(paymentMethodMock, 'USD', 'en-US', false);

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=false&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('successfully enables all provided funding sources if methodId equals paypalcommercecreditcards', async () => {
            const paymentMethodMock = {
                ...paymentMethod,
                id: 'paypalcommercecreditcards',
                initializationData: {
                    ...paymentMethod.initializationData,
                    isHostedCheckoutEnabled: false,
                    isVenmoEnabled: true,
                    isPayPalCreditAvailable: true,
                    availableAlternativePaymentMethods: [],
                    enabledAlternativePaymentMethods: [],
                },
            };

            await subject.getPayPalSDK(paymentMethodMock, 'USD', 'en-US', false);

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&enable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=false&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('successfully enables all provided funding sources if methodId equals bigcommerce_payments_creditcards', async () => {
            const paymentMethodMock = {
                ...paymentMethod,
                id: 'bigcommerce_payments_creditcards',
                initializationData: {
                    ...paymentMethod.initializationData,
                    isHostedCheckoutEnabled: false,
                    isVenmoEnabled: true,
                    isPayPalCreditAvailable: true,
                    availableAlternativePaymentMethods: [],
                    enabledAlternativePaymentMethods: [],
                },
            };

            await subject.getPayPalSDK(paymentMethodMock, 'USD', 'en-US', false);

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&enable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=false&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
                'data-namespace': 'bigCommercePaymentsPayPalSDK',
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('successfully loads paypal sdk with dev configuration', async () => {
            const paymentMethodMock = {
                ...paymentMethod,
                id: 'paypalcommerce',
                initializationData: {
                    ...paymentMethod.initializationData,
                    buyerCountry: 'UA',
                    isDeveloperModeApplicable: true,
                },
            };

            await subject.getPayPalSDK(paymentMethodMock, 'USD', 'en-US', false);

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=false&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal&currency=USD&intent=capture&buyer-country=UA&locale=en_US';
            const paypalSdkAttributes = {
                'data-client-token': paymentMethod.clientToken,
                'data-partner-attribution-id': paymentMethod.initializationData.attributionId,
            };

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('successfully loads paypal sdk without nil values in configuration', async () => {
            const paymentMethodMock = {
                ...paymentMethod,
                clientToken: '',
                id: 'paypalcommerce',
                initializationData: {
                    ...paymentMethod.initializationData,
                    attributionId: '',
                    merchantId: null,
                },
            };

            await subject.getPayPalSDK(paymentMethodMock, 'USD', 'en-US', false);

            const paypalSdkScriptSrc =
                'https://www.paypal.com/sdk/js?client-id=abc&disable-funding=card%2Ccredit%2Cpaylater%2Cvenmo&commit=false&components=buttons%2Chosted-fields%2Cpayment-fields%2Clegal&currency=USD&intent=capture&locale=en_US';
            const paypalSdkAttributes = {};

            expect(loader.loadScript).toHaveBeenCalledWith(paypalSdkScriptSrc, {
                async: true,
                attributes: paypalSdkAttributes,
            });
        });

        it('returns PayPal Sdk', async () => {
            const result = await subject.getPayPalSDK(paymentMethod, 'USD', 'en-US');

            expect(result).toEqual(paypalSdk);
        });

        it('throw error if unable to load Paypal script', async () => {
            const expectedError = new PaymentMethodClientUnavailableError();

            jest.spyOn(loader, 'loadScript').mockImplementation(() => {
                throw expectedError;
            });

            try {
                await subject.getPayPalSDK(paymentMethod, 'USD', 'en-US');
            } catch (error) {
                expect(error).toEqual(expectedError);
            }
        });

        describe('when the shopper switches currency', () => {
            const hostWindow: PayPalHostWindow = window;
            let bigCommercePaymentsMethod: PaymentMethod;

            beforeEach(() => {
                bigCommercePaymentsMethod = { ...paymentMethod, id: 'bigcommerce_payments' };
            });

            // Loaded SDKs are recorded across tests by URL: each test uses currencies no other test loads
            const mockSdkPerCurrency = (sdks: Record<string, PayPalSDK>, isCached = false) => {
                const loadedSrcs = new Set<string>();

                jest.spyOn(loader, 'loadScript').mockImplementation((src: string) => {
                    // Like the script loader: a URL loaded before is not run again
                    if (!isCached || !loadedSrcs.has(src)) {
                        loadedSrcs.add(src);

                        const currency = new URL(src).searchParams.get('currency') || '';

                        hostWindow.paypal = sdks[currency];
                        hostWindow.bigCommercePaymentsPayPalSDK = sdks[currency];
                    }

                    return Promise.resolve();
                });
            };

            it('loads the BigCommerce Payments SDK again in the new currency', async () => {
                const audSdk = getPayPalSDKMock();
                const cadSdk = getPayPalSDKMock();

                mockSdkPerCurrency({ AUD: audSdk, CAD: cadSdk });

                expect(await subject.getPayPalSDK(bigCommercePaymentsMethod, 'AUD', 'en-US')).toBe(
                    audSdk,
                );
                expect(await subject.getPayPalSDK(bigCommercePaymentsMethod, 'CAD', 'en-US')).toBe(
                    cadSdk,
                );
                expect(loader.loadScript).toHaveBeenCalledTimes(2);
            });

            it('keeps the BigCommerce Payments SDK loaded for the same currency', async () => {
                mockSdkPerCurrency({ JPY: getPayPalSDKMock() });

                await subject.getPayPalSDK(bigCommercePaymentsMethod, 'JPY', 'en-US');
                await subject.getPayPalSDK(bigCommercePaymentsMethod, 'JPY', 'en-US');

                expect(loader.loadScript).toHaveBeenCalledTimes(1);
            });

            it('switches back to the BigCommerce Payments SDK of a currency loaded before', async () => {
                const mxnSdk = getPayPalSDKMock();
                const brlSdk = getPayPalSDKMock();

                mockSdkPerCurrency({ MXN: mxnSdk, BRL: brlSdk }, true);

                await subject.getPayPalSDK(bigCommercePaymentsMethod, 'MXN', 'en-US');
                await subject.getPayPalSDK(bigCommercePaymentsMethod, 'BRL', 'en-US');

                expect(await subject.getPayPalSDK(bigCommercePaymentsMethod, 'MXN', 'en-US')).toBe(
                    mxnSdk,
                );
                expect(hostWindow.bigCommercePaymentsPayPalSDK).toBe(mxnSdk);
            });

            it('does not load the PayPal Commerce SDK again for another currency', async () => {
                const nzdSdk = getPayPalSDKMock();

                mockSdkPerCurrency({ NZD: nzdSdk, SGD: getPayPalSDKMock() });

                await subject.getPayPalSDK(paymentMethod, 'NZD', 'en-US');

                expect(await subject.getPayPalSDK(paymentMethod, 'SGD', 'en-US')).toBe(nzdSdk);
                expect(loader.loadScript).toHaveBeenCalledTimes(1);
            });
        });
    });

    describe('#getPayPalFastlaneSdk()', () => {
        it('throws an error if clientId is not defined in payment method while getting configuration for PayPal Sdk', async () => {
            const mockPaymentMethod = {
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    clientId: undefined,
                },
            };

            try {
                await subject.getPayPalFastlaneSdk(mockPaymentMethod, 'USD', sessionId, 'en-US');
            } catch (error: unknown) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('loads PayPal Fastlane sdk script', async () => {
            await subject.getPayPalFastlaneSdk(paymentMethod, 'USD', sessionId, 'en-US');

            expect(loader.loadScript).toHaveBeenCalledWith(
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&commit=true&components=fastlane%2Cbuttons%2Cpayment-fields%2Chosted-fields%2Cthree-domain-secure&currency=USD&locale=en_US&intent=capture',
                {
                    async: true,
                    attributes: {
                        'data-client-metadata-id': expectedSessionId,
                        'data-namespace': 'paypalFastlaneSdk',
                        'data-partner-attribution-id': '1123JLKJASD12',
                        'data-sdk-client-token': 'asdcvY7XFSQasd',
                    },
                },
            );
        });

        // TODO: remove this test when A/B testing will be finished
        it('loads PayPal Fastlane Sdk script with connectClientToken for paypalcommercecreditcards method', async () => {
            const mockPaymentMethod = {
                ...paymentMethod,
                methodId: 'paypalcommercecreditcards',
                initializationData: {
                    ...paymentMethod.initializationData,
                    clientToken: undefined,
                    connectClientToken: 'connectClientToken123',
                },
            };

            await subject.getPayPalFastlaneSdk(mockPaymentMethod, 'USD', sessionId, 'en-US');

            expect(loader.loadScript).toHaveBeenCalledWith(
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&commit=true&components=fastlane%2Cbuttons%2Cpayment-fields%2Chosted-fields%2Cthree-domain-secure&currency=USD&locale=en_US&intent=capture',
                {
                    async: true,
                    attributes: {
                        'data-client-metadata-id': expectedSessionId,
                        'data-namespace': 'paypalFastlaneSdk',
                        'data-partner-attribution-id': '1123JLKJASD12',
                        'data-sdk-client-token': 'asdcvY7XFSQasd',
                    },
                },
            );
        });

        it('throws an error if there was an issue with loading PayPal Fastlane Sdk', async () => {
            jest.spyOn(loader, 'loadScript').mockImplementation(jest.fn());

            try {
                await subject.getPayPalFastlaneSdk(paymentMethod, 'USD', sessionId, 'en-US');
            } catch (error: unknown) {
                expect(error).toBeInstanceOf(PaymentMethodClientUnavailableError);
            }
        });

        it('returns PayPal Fastlane Sdk', async () => {
            const result = await subject.getPayPalFastlaneSdk(
                paymentMethod,
                'USD',
                sessionId,
                'en-US',
            );

            expect(result).toEqual(paypalFastlaneSdk);
        });
    });

    describe('#getPayLaterMessages()', () => {
        it('throws an error if clientId is not defined in payment method while getting configuration for PayPal Sdk', async () => {
            const mockPaymentMethod = {
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    clientId: undefined,
                },
            };

            try {
                await subject.getPayPalMessages(mockPaymentMethod, 'USD', 'en-US');
            } catch (error: unknown) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('loads PayLater Messages sdk script', async () => {
            await subject.getPayPalMessages(paymentMethod, 'USD', 'en-US');

            expect(loader.loadScript).toHaveBeenCalledWith(
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&components=messages&currency=USD&locale=en_US',
                {
                    async: true,
                    attributes: {
                        'data-namespace': 'paypalMessages',
                        'data-partner-attribution-id': '1123JLKJASD12',
                    },
                },
            );
        });

        it('throws an error if there was an issue with loading paylater messages sdk', async () => {
            jest.spyOn(loader, 'loadScript').mockImplementation(jest.fn());

            try {
                await subject.getPayPalMessages(paymentMethod, 'USD', 'en-US');
            } catch (error: unknown) {
                expect(error).toBeInstanceOf(PaymentMethodClientUnavailableError);
            }
        });

        it('returns PayPal Messages Sdk', async () => {
            const result = await subject.getPayPalMessages(paymentMethod, 'USD', 'en-US');

            expect(result).toEqual(paypalMessagesSdk);
        });
    });

    describe('#getPayPalGooglePaySdk()', () => {
        it('throws an error if clientId is not defined in payment method while getting configuration for PayPal Sdk', async () => {
            const mockPaymentMethod = {
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    clientId: undefined,
                },
            };

            try {
                await subject.getPayPalGooglePaySdk(mockPaymentMethod, 'USD', 'en-US');
            } catch (error: unknown) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('loads PayPal Google Pay sdk script', async () => {
            await subject.getPayPalGooglePaySdk(paymentMethod, 'USD', 'en-US');

            expect(loader.loadScript).toHaveBeenCalledWith(
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&commit=true&components=googlepay&currency=USD&intent=capture&locale=en_US',
                {
                    async: true,
                    attributes: {
                        'data-namespace': 'paypalGooglePay',
                        'data-client-token': 'asdcvY7XFSQasd',
                        'data-partner-attribution-id': '1123JLKJASD12',
                    },
                },
            );
        });

        it('loads BigCommerce Payments Google Pay in its own namespace', async () => {
            const bigCommercePaymentsMethod = {
                ...paymentMethod,
                id: 'bigcommerce_paymentsgooglepay',
            };

            const result = await subject.getPayPalGooglePaySdk(
                bigCommercePaymentsMethod,
                'USD',
                undefined,
            );

            expect(result).toBe(bigCommercePaymentsGooglePaySdk);
            expect(loader.loadScript).toHaveBeenCalledWith(
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&commit=true&components=googlepay&currency=USD&intent=capture',
                {
                    async: true,
                    attributes: {
                        'data-namespace': 'bigCommercePaymentsGooglePay',
                        'data-client-token': 'asdcvY7XFSQasd',
                        'data-partner-attribution-id': '1123JLKJASD12',
                    },
                },
            );
        });

        it('throws an error if there was an issue with loading paypal google pay sdk', async () => {
            jest.spyOn(loader, 'loadScript').mockImplementation(jest.fn());

            try {
                await subject.getPayPalGooglePaySdk(paymentMethod, 'USD', 'en-US');
            } catch (error: unknown) {
                expect(error).toBeInstanceOf(PaymentMethodClientUnavailableError);
            }
        });

        it('returns PayPal Google Pay Sdk', async () => {
            const result = await subject.getPayPalGooglePaySdk(paymentMethod, 'USD', 'en-US');

            expect(result).toEqual(payPalGooglePaySdk);
        });

        it('does not load Google Pay Sdk if already exist', async () => {
            await subject.getPayPalGooglePaySdk(paymentMethod, 'USD', 'en-US');
            await subject.getPayPalGooglePaySdk(paymentMethod, 'USD', 'en-US');

            expect(loader.loadScript).toHaveBeenCalledTimes(1);
        });

        it('reload Google Pay Sdk', async () => {
            await subject.getPayPalGooglePaySdk(paymentMethod, 'USD', 'en-US');
            await subject.getPayPalGooglePaySdk(paymentMethod, 'USD', 'en-US', false, true);

            expect(loader.loadScript).toHaveBeenCalledTimes(2);
        });
    });

    describe('#getPayPalApmsSdk()', () => {
        it('throws an error if clientId is not defined in payment method while getting configuration for PayPal Sdk', async () => {
            try {
                await subject.getPayPalApmsSdk(
                    {
                        ...mockAPMPaymentMethod,
                        initializationData: {
                            ...mockAPMPaymentMethod.initializationData,
                            clientId: undefined,
                        },
                    },
                    'USD',
                    'en-US',
                );
            } catch (error: unknown) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('loads APMs sdk script', async () => {
            await subject.getPayPalApmsSdk(mockAPMPaymentMethod, 'USD', 'en-US');

            expect(loader.loadScript).toHaveBeenCalledWith(
                'https://www.paypal.com/sdk/js?client-id=abc&merchant-id=JTS4DY7XFSQZE&enable-funding=oxxo&commit=true&components=buttons%2Cpayment-fields&currency=USD&intent=capture&locale=en_US',
                {
                    async: true,
                    attributes: {
                        'data-namespace': 'paypalApms',
                        'data-partner-attribution-id': '1123JLKJASD12',
                    },
                },
            );
        });

        it('throws an error if there was an issue with loading APMs sdk', async () => {
            jest.spyOn(loader, 'loadScript').mockImplementation(jest.fn());

            try {
                await subject.getPayPalApmsSdk(mockAPMPaymentMethod, 'USD', 'en-US');
            } catch (error: unknown) {
                expect(error).toBeInstanceOf(PaymentMethodClientUnavailableError);
            }
        });

        it('returns PayPal APMs Sdk', async () => {
            const result = await subject.getPayPalApmsSdk(paymentMethod, 'USD', 'en-US');

            expect(result).toEqual(paypalApmsSdk);
        });
    });

    describe('#getClientMetadataId()', () => {
        const hostWindow: PayPalHostWindow = window;

        let cardsMethod: PaymentMethod;
        let clientId = 0;

        const loadCards = (clientMetadataId?: string, currency = 'USD') =>
            subject.getPayPalSDK(cardsMethod, currency, undefined, true, true, {
                clientMetadataId,
                cartCurrencyCode: 'USD',
            });

        beforeEach(() => {
            // SDKs are recorded by url for the whole page, so each test has urls of its own
            clientId += 1;
            cardsMethod = {
                ...paymentMethod,
                id: 'bigcommerce_payments_creditcards',
                initializationData: {
                    ...paymentMethod.initializationData,
                    clientId: `cards${clientId}`,
                },
            };

            // As the real script loader does, runs the script of each url only once
            const scripts: Record<string, Promise<void>> = {};

            jest.spyOn(loader, 'loadScript').mockImplementation((url: string) => {
                scripts[url] ??= Promise.resolve().then(() => {
                    hostWindow.bigCommercePaymentsPayPalSDK = getPayPalSDKMock();
                });

                return scripts[url];
            });
        });

        it('sends the client metadata id with the script', async () => {
            await loadCards('cartA');

            expect(loader.loadScript).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    attributes: expect.objectContaining({ 'data-client-metadata-id': 'cartA' }),
                }),
            );
        });

        it('returns the client metadata id of the script that created the sdk', async () => {
            const cardsSdk = await loadCards('cartA');

            expect(subject.getClientMetadataId(cardsSdk)).toBe('cartA');
        });

        it('returns it for another loader instance', async () => {
            const cardsSdk = await loadCards('cartA');

            expect(new PayPalSdkScriptLoader(loader).getClientMetadataId(cardsSdk)).toBe('cartA');
        });

        it('keeps the first client metadata id when the sdk is reloaded for another cart', async () => {
            const cardsSdk = await loadCards('cartA');

            expect(await loadCards('cartB')).toBe(cardsSdk);
            expect(subject.getClientMetadataId(cardsSdk)).toBe('cartA');
        });

        it('keeps the first client metadata id when the loads overlap', async () => {
            const [cardsSdk, sameSdk] = await Promise.all([loadCards('cartA'), loadCards('cartB')]);

            expect(sameSdk).toBe(cardsSdk);
            expect(subject.getClientMetadataId(cardsSdk)).toBe('cartA');
        });

        it('returns undefined for an sdk that was loaded without it', async () => {
            const cardsSdk = await loadCards();

            await loadCards('cartA');

            expect(subject.getClientMetadataId(cardsSdk)).toBeUndefined();
        });

        it('returns undefined for an sdk that another loader put on the page', async () => {
            const externalSdk = getPayPalSDKMock();

            hostWindow.bigCommercePaymentsPayPalSDK = externalSdk;
            jest.spyOn(loader, 'loadScript').mockResolvedValue(undefined);

            expect(await loadCards('cartA')).toBe(externalSdk);
            expect(subject.getClientMetadataId(externalSdk)).toBeUndefined();
        });

        it('keeps the client metadata id of each sdk when the shopper switches the currency', async () => {
            const externalSdk = getPayPalSDKMock();

            hostWindow.bigCommercePaymentsPayPalSDK = externalSdk;

            const plnSdk = await loadCards('cartA', 'PLN');

            // The url of the external sdk was already loaded, so its script doesn't run again
            jest.spyOn(loader, 'loadScript').mockResolvedValue(undefined);

            expect(await loadCards('cartA')).toBe(externalSdk);
            expect(subject.getClientMetadataId(externalSdk)).toBeUndefined();
            expect(await loadCards('cartB', 'PLN')).toBe(plnSdk);
            expect(subject.getClientMetadataId(plnSdk)).toBe('cartA');
        });
    });

    describe('BigCommerce Payments SDKs in the currency the shopper pays in', () => {
        const hostWindow: PayPalHostWindow = window;
        let bcpMethod: PaymentMethod;
        let fastlaneMethod: PaymentMethod;
        let apmMethod: PaymentMethod;
        let clientId = 0;

        // As the real script loader does, runs the script of each url only once
        const mockScriptLoads = () => {
            const loadedUrls = new Set<string>();

            jest.spyOn(loader, 'loadScript').mockImplementation((url, options) => {
                if (!loadedUrls.has(url)) {
                    loadedUrls.add(url);

                    const namespace = options?.attributes?.['data-namespace'] || '';
                    const sdks: Record<string, object> = {
                        bigCommercePaymentsPayPalSDK: getPayPalSDKMock(),
                        bigCommercePaymentsFastlaneSdk: getPayPalFastlaneSdk(),
                        bigCommercePaymentsApms: { Buttons: jest.fn(), PaymentFields: jest.fn() },
                    };

                    Object.assign(window, { [namespace]: sdks[namespace] });
                }

                return Promise.resolve();
            });
        };

        beforeEach(() => {
            // SDKs are recorded by url for the whole page, so each test has urls of its own
            clientId += 1;

            const initializationData = {
                ...paymentMethod.initializationData,
                clientId: `client${clientId}`,
            };

            bcpMethod = { ...paymentMethod, id: 'bigcommerce_payments', initializationData };
            fastlaneMethod = { ...bcpMethod, id: 'bigcommerce_payments_fastlane' };
            apmMethod = {
                ...bcpMethod,
                id: 'oxxo',
                gateway: 'bigcommerce_payments_apms',
            };

            mockScriptLoads();
        });

        it('loads the fastlane sdk of BigCommerce Payments', async () => {
            await subject.getPayPalFastlaneSdk(fastlaneMethod, 'USD', sessionId, undefined);

            expect(loader.loadScript).toHaveBeenCalledWith(
                `https://www.paypal.com/sdk/js?client-id=client${clientId}&merchant-id=JTS4DY7XFSQZE&commit=true&components=fastlane%2Cthree-domain-secure&currency=USD&intent=capture`,
                {
                    async: true,
                    attributes: {
                        'data-client-metadata-id': expectedSessionId,
                        'data-namespace': 'bigCommercePaymentsFastlaneSdk',
                        'data-partner-attribution-id': '1123JLKJASD12',
                        'data-sdk-client-token': 'asdcvY7XFSQasd',
                    },
                },
            );
        });

        it.each<[string, (currency: string) => Promise<object>]>([
            [
                'paypal',
                (currency) => subject.getPayPalSDK(bcpMethod, currency, undefined, true, false),
            ],
            [
                'fastlane',
                (currency) =>
                    subject.getPayPalFastlaneSdk(fastlaneMethod, currency, sessionId, undefined),
            ],
            ['APMs', (currency) => subject.getPayPalApmsSdk(apmMethod, currency, undefined)],
        ])('loads the %s sdk once for each currency and switches back', async (_, load) => {
            const usdSdk = await load('USD');

            expect(await load('USD')).toBe(usdSdk);
            expect(loader.loadScript).toHaveBeenCalledTimes(1);

            const plnSdk = await load('PLN');

            expect(plnSdk).not.toBe(usdSdk);
            expect(await load('USD')).toBe(usdSdk);
            expect(await load('PLN')).toBe(plnSdk);
        });

        it.each<[string, (currency: string) => Promise<object>]>([
            ['paypal', (currency) => subject.getPayPalSDK(bcpMethod, currency, undefined)],
            [
                'fastlane',
                (currency) =>
                    subject.getPayPalFastlaneSdk(fastlaneMethod, currency, sessionId, undefined),
            ],
            ['APMs', (currency) => subject.getPayPalApmsSdk(apmMethod, currency, undefined)],
        ])('throws instead of using the %s sdk of the previous currency', async (_, load) => {
            await load('USD');

            jest.spyOn(loader, 'loadScript').mockResolvedValue(undefined);

            await expect(load('PLN')).rejects.toBeInstanceOf(PaymentMethodClientUnavailableError);
        });

        describe('when the customer step loaded the sdk with the BigCommerce Payments loader', () => {
            const loadInCurrency = (currency: string) =>
                subject.getPayPalSDK(bcpMethod, currency, undefined, true, false, {
                    cartCurrencyCode: 'USD',
                });

            it('uses it in the cart currency', async () => {
                const customerStepSdk = getPayPalSDKMock();

                hostWindow.bigCommercePaymentsPayPalSDK = customerStepSdk;

                expect(await loadInCurrency('USD')).toBe(customerStepSdk);
                expect(loader.loadScript).not.toHaveBeenCalled();
            });

            it('loads the sdk in the shopper currency', async () => {
                const customerStepSdk = getPayPalSDKMock();

                hostWindow.bigCommercePaymentsPayPalSDK = customerStepSdk;

                expect(await loadInCurrency('PLN')).not.toBe(customerStepSdk);
                expect(loader.loadScript).toHaveBeenCalledTimes(1);
            });

            it('switches back to it when its url was already loaded', async () => {
                const customerStepSdk = getPayPalSDKMock();

                hostWindow.bigCommercePaymentsPayPalSDK = customerStepSdk;

                await loadInCurrency('PLN');

                jest.spyOn(loader, 'loadScript').mockResolvedValue(undefined);

                expect(await loadInCurrency('USD')).toBe(customerStepSdk);
                expect(hostWindow.bigCommercePaymentsPayPalSDK).toBe(customerStepSdk);
            });
        });

        describe('fastlane instance', () => {
            const loadInCurrency = (currency: string) =>
                subject.getPayPalFastlaneSdk(fastlaneMethod, currency, sessionId, undefined, 'USD');

            beforeEach(async () => {
                hostWindow.bigCommercePaymentsFastlaneSdk = paypalFastlaneSdk;
                hostWindow.bigCommercePaymentsFastlane = await paypalFastlaneSdk.Fastlane();
            });

            it('is kept with the sdk the customer step loaded', async () => {
                const paypalFastlane = hostWindow.bigCommercePaymentsFastlane;

                expect(await loadInCurrency('USD')).toBe(paypalFastlaneSdk);
                expect(hostWindow.bigCommercePaymentsFastlane).toBe(paypalFastlane);
            });

            it('is dropped when the sdk of another currency is loaded', async () => {
                await loadInCurrency('PLN');

                expect(hostWindow.bigCommercePaymentsFastlane).toBeUndefined();
            });
        });
    });
});
