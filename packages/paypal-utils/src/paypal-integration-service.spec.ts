import { createFormPoster, FormPoster } from '@bigcommerce/form-poster';
import { createRequestSender, RequestSender } from '@bigcommerce/request-sender';
import { getScriptLoader } from '@bigcommerce/script-loader';

import {
    BuyNowCartCreationError,
    Cart,
    Consignment,
    MissingDataError,
    PaymentIntegrationService,
    PaymentMethod,
    PaymentMethodClientUnavailableError,
    RequestError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    getBuyNowCart,
    getBuyNowCartRequestBody,
    getCart,
    getConfig,
    getConsignment,
    getShippingOption,
    PaymentIntegrationServiceMock,
} from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import {
    getBillingAddressFromOrderDetails,
    getPayPalOrderDetails,
    getPayPalPaymentMethod,
    getPayPalSDKMock,
    getShippingAddressFromOrderDetails,
} from './mocks';
import PayPalIntegrationService from './paypal-integration-service';
import PayPalRequestSender from './paypal-request-sender';
import PayPalSdkLoader from './paypal-sdk-script-loader';
import {
    PayPalOrderStatus,
    PayPalSDK,
    StyleButtonColor,
    StyleButtonLabel,
    StyleButtonShape,
} from './paypal-types';

describe('PayPalIntegrationService', () => {
    let buyNowCart: Cart;
    let cart: Cart;
    let consignments: Consignment[];
    let formPoster: FormPoster;
    let requestSender: RequestSender;
    let subject: PayPalIntegrationService;
    let paymentIntegrationService: PaymentIntegrationService;
    let paymentMethod: PaymentMethod;
    let paypalRequestSender: PayPalRequestSender;
    let paypalSdkLoader: PayPalSdkLoader;
    let paypalSdk: PayPalSDK;

    const defaultMethodId = 'paypalcommerce';
    const defaultGatewayId = 'paypalcommercealternativemethods';
    const mockedOrderId = 'order123';

    beforeEach(() => {
        buyNowCart = getBuyNowCart();
        cart = getCart();
        consignments = [getConsignment()];

        paymentMethod = getPayPalPaymentMethod();
        paypalSdk = getPayPalSDKMock();

        formPoster = createFormPoster();
        requestSender = createRequestSender();
        paymentIntegrationService = new PaymentIntegrationServiceMock();
        paypalRequestSender = new PayPalRequestSender(requestSender);
        paypalSdkLoader = new PayPalSdkLoader(getScriptLoader());

        subject = new PayPalIntegrationService(
            formPoster,
            paymentIntegrationService,
            paypalRequestSender,
            paypalSdkLoader,
        );

        const state = paymentIntegrationService.getState();

        jest.spyOn(state, 'getPaymentMethodOrThrow').mockReturnValue(paymentMethod);
        jest.spyOn(state, 'getCart').mockReturnValue(cart);
        jest.spyOn(state, 'getCartOrThrow').mockReturnValue(cart);
        jest.spyOn(state, 'getConsignmentsOrThrow').mockReturnValue(consignments);
        jest.spyOn(state, 'getLocale').mockReturnValue('en-US');

        jest.spyOn(paypalSdkLoader, 'getPayPalSDK').mockResolvedValue(paypalSdk);
    });

    it('creates an instance of the PayPalCommerceIntegrationService class', () => {
        expect(subject).toBeInstanceOf(PayPalIntegrationService);
    });

    describe('#loadPayPalSdk', () => {
        it('loads paypal sdk', async () => {
            const output = await subject.loadPayPalSdk(defaultMethodId, undefined, false, false);

            expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                paymentMethod,
                cart.currency.code,
                'en-US',
                false,
                false,
                { clientMetadataId: undefined, cartCurrencyCode: cart.currency.code },
            );
            expect(output).toBe(paypalSdk);
        });

        it('loads paypal sdk with provided currency code', async () => {
            const providedCurrencyCode = 'UAH';
            const output = await subject.loadPayPalSdk(
                defaultMethodId,
                providedCurrencyCode,
                false,
                false,
            );

            expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                paymentMethod,
                providedCurrencyCode,
                'en-US',
                false,
                false,
                { clientMetadataId: undefined, cartCurrencyCode: cart.currency.code },
            );
            expect(output).toBe(paypalSdk);
        });

        describe('with the client metadata id', () => {
            const clientMetadataIdFeature = 'PAYPAL-7233.bcp_card_client_metadata_id';

            const mockClientMetadataIdExperiment = (isEnabled: boolean) => {
                const { storeConfig } = getConfig();

                jest.spyOn(paymentIntegrationService.getState(), 'getStoreConfig').mockReturnValue({
                    ...storeConfig,
                    checkoutSettings: {
                        ...storeConfig.checkoutSettings,
                        features: { [clientMetadataIdFeature]: isEnabled },
                    },
                });
            };

            const getSdkLoadArguments = (clientMetadataId?: string) => [
                paymentMethod,
                cart.currency.code,
                'en-US',
                true,
                true,
                { clientMetadataId, cartCurrencyCode: cart.currency.code },
            ];

            beforeEach(() => {
                mockClientMetadataIdExperiment(true);

                jest.spyOn(paypalRequestSender, 'createOrder').mockResolvedValue({
                    orderId: mockedOrderId,
                    approveUrl: 'url.com',
                });
            });

            it('loads paypal sdk with the cart id as the client metadata id', async () => {
                await subject.loadPayPalSdk(defaultMethodId, undefined, true, true, {
                    withClientMetadataId: true,
                });

                expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                    ...getSdkLoadArguments(cart.id.replace(/-/g, '')),
                );
            });

            it('loads paypal sdk without it when the caller does not opt in', async () => {
                await subject.loadPayPalSdk(defaultMethodId, undefined, true, true);

                expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                    ...getSdkLoadArguments(undefined),
                );
            });

            it('loads paypal sdk without it when the experiment is disabled', async () => {
                mockClientMetadataIdExperiment(false);

                await subject.loadPayPalSdk(defaultMethodId, undefined, true, true, {
                    withClientMetadataId: true,
                });

                expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                    ...getSdkLoadArguments(undefined),
                );
            });

            it('creates card fields orders with the id the loaded sdk carries', async () => {
                jest.spyOn(paypalSdkLoader, 'getClientMetadataId').mockReturnValue(
                    'previousCartId',
                );

                await subject.loadPayPalSdk(defaultMethodId, undefined, true, true, {
                    withClientMetadataId: true,
                });
                await subject.createOrderCardFields(defaultMethodId);

                expect(paypalSdkLoader.getClientMetadataId).toHaveBeenCalledWith(paypalSdk);
                expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(defaultMethodId, {
                    cartId: cart.id,
                    metadataId: 'previousCartId',
                });
            });

            it('creates card fields orders without it when the caller does not opt in', async () => {
                await subject.loadPayPalSdk(defaultMethodId, undefined, true, true);
                await subject.createOrderCardFields(defaultMethodId);

                expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(defaultMethodId, {
                    cartId: cart.id,
                });
            });
        });
    });

    describe('#loadPayPalSdk with a shopper currency offer', () => {
        const getMethodWithOffer = (id: string, isSelected: boolean): PaymentMethod => ({
            ...paymentMethod,
            id,
            initializationData: {
                ...paymentMethod.initializationData,
                shopperCurrencyOffer: {
                    currency: 'EUR',
                    exchangeRate: '0.92',
                    fxId: 'fx-id',
                    expiryTime: '2026-12-22T00:00:00Z',
                    countryCode: 'DE',
                    isSelected,
                    hasShopperChoice: true,
                },
            },
        });

        const mockPaymentMethod = (method: PaymentMethod) =>
            jest
                .spyOn(paymentIntegrationService.getState(), 'getPaymentMethodOrThrow')
                .mockReturnValue(method);

        it('loads the sdk in the shopper currency for a BigCommerce Payments method', async () => {
            const method = getMethodWithOffer('bigcommerce_payments_paylater', true);

            mockPaymentMethod(method);

            await subject.loadPayPalSdk('bigcommerce_payments_paylater');

            expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                method,
                'EUR',
                'en-US',
                undefined,
                undefined,
                { clientMetadataId: undefined, cartCurrencyCode: cart.currency.code },
            );
        });

        it('loads the sdk in the cart currency when the shopper currency is not selected', async () => {
            const method = getMethodWithOffer('bigcommerce_payments', false);

            mockPaymentMethod(method);

            await subject.loadPayPalSdk('bigcommerce_payments');

            expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                method,
                cart.currency.code,
                'en-US',
                undefined,
                undefined,
                { clientMetadataId: undefined, cartCurrencyCode: cart.currency.code },
            );
        });

        it('ignores a shopper currency offer for a PayPal Commerce method', async () => {
            const method = getMethodWithOffer(defaultMethodId, true);

            mockPaymentMethod(method);

            await subject.loadPayPalSdk(defaultMethodId);

            expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                method,
                cart.currency.code,
                'en-US',
                undefined,
                undefined,
                { clientMetadataId: undefined, cartCurrencyCode: cart.currency.code },
            );
        });

        it('loads the sdk in the provided currency over the shopper currency', async () => {
            const method = getMethodWithOffer('bigcommerce_payments', true);

            mockPaymentMethod(method);

            await subject.loadPayPalSdk('bigcommerce_payments', 'GBP');

            expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                method,
                'GBP',
                'en-US',
                undefined,
                undefined,
                { clientMetadataId: undefined, cartCurrencyCode: cart.currency.code },
            );
        });
    });

    describe('#getPayPalSdkOrThrow', () => {
        it('returns paypal sdk if it was loaded earlier', async () => {
            await subject.loadPayPalSdk(defaultMethodId, undefined, false);

            const output = subject.getPayPalSdkOrThrow();

            expect(output).toBe(paypalSdk);
        });

        it('throws an error if paypal sdk is not defined', () => {
            try {
                subject.getPayPalSdkOrThrow();
            } catch (error) {
                expect(error).toBeInstanceOf(PaymentMethodClientUnavailableError);
            }
        });
    });

    describe('#createBuyNowCartOrThrow', () => {
        it('throws an error there is no cart request body by calling callback from buyNowInitializeOptions', async () => {
            const buyNowInitializeOptionsMock = {
                getBuyNowCartRequestBody: jest.fn(),
            };

            try {
                await subject.createBuyNowCartOrThrow(buyNowInitializeOptionsMock);
            } catch (error) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('successfully creates buy now cart', async () => {
            jest.spyOn(paymentIntegrationService, 'createBuyNowCart').mockResolvedValue(buyNowCart);

            const output = await subject.createBuyNowCartOrThrow({
                getBuyNowCartRequestBody,
            });

            expect(output).toBe(buyNowCart);
        });

        it('throws an error if there is something went wrong during buy now cart creation process', async () => {
            jest.spyOn(paymentIntegrationService, 'createBuyNowCart').mockImplementation(() =>
                Promise.reject(new Error()),
            );

            try {
                await subject.createBuyNowCartOrThrow({
                    getBuyNowCartRequestBody,
                });
            } catch (error) {
                expect(error).toBeInstanceOf(BuyNowCartCreationError);
            }
        });
    });

    describe('#createOrder', () => {
        it('successfully creates paypal order', async () => {
            jest.spyOn(paypalRequestSender, 'createOrder').mockResolvedValue({
                orderId: mockedOrderId,
                approveUrl: 'url.com',
            });

            const output = await subject.createOrder(defaultMethodId);

            expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(defaultMethodId, {
                cartId: cart.id,
            });
            expect(output).toBe(mockedOrderId);
        });

        it('successfully creates paypal order with provided instrument data', async () => {
            jest.spyOn(paypalRequestSender, 'createOrder').mockResolvedValue({
                orderId: mockedOrderId,
                approveUrl: 'url.com',
            });

            const vaultedInstrumentData = { instrumentId: 'vaultedInstrumentIdMock' };

            const output = await subject.createOrder(defaultMethodId, vaultedInstrumentData);

            expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(defaultMethodId, {
                cartId: cart.id,
                instrumentId: vaultedInstrumentData.instrumentId,
            });
            expect(output).toBe(mockedOrderId);
        });
    });

    describe('#createOrderCardFields', () => {
        const providerId = 'bigcommerce_payments_creditcardscheckout';
        const cardMethodId = 'bigcommerce_payments_creditcards';
        const payPalMethodId = 'bigcommerce_payments';
        const shopperCurrencyOffer = {
            currency: 'PLN',
            exchangeRate: '3.65',
            fxId: 'fx-pln',
            expiryTime: '2026-12-25T00:00:00Z',
            countryCode: 'PL',
            isSelected: true,
            hasShopperChoice: true,
        };
        const payPalOffer = { ...shopperCurrencyOffer, fxId: 'fx-paypal' };

        const getMethod = (
            id: string,
            offerData: { shopperCurrencyOffer?: typeof shopperCurrencyOffer | null },
        ): PaymentMethod => ({
            ...paymentMethod,
            id,
            initializationData: { ...paymentMethod.initializationData, ...offerData },
        });

        const mockPaymentMethods = (...methods: PaymentMethod[]) => {
            jest.spyOn(paymentIntegrationService.getState(), 'getPaymentMethod').mockImplementation(
                (methodId: string) => methods.find(({ id }) => id === methodId),
            );
        };

        beforeEach(() => {
            jest.spyOn(paypalRequestSender, 'createOrder').mockResolvedValue({
                orderId: mockedOrderId,
                approveUrl: 'url.com',
            });
        });

        it('sends the currency and the fx id of the selected offer', async () => {
            mockPaymentMethods(
                getMethod(payPalMethodId, { shopperCurrencyOffer: payPalOffer }),
                getMethod(cardMethodId, { shopperCurrencyOffer }),
            );

            const output = await subject.createOrderCardFields(providerId);

            expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(providerId, {
                cartId: cart.id,
                presentmentCurrency: 'PLN',
                fxId: 'fx-pln',
            });
            expect(output).toEqual({ orderId: mockedOrderId });
        });

        it.each([
            ['the offer is not selected', { ...shopperCurrencyOffer, isSelected: false }],
            ['there is no offer', null],
        ])('sends the cart currency without the fx id when %s', async (_, offer) => {
            mockPaymentMethods(
                getMethod(payPalMethodId, { shopperCurrencyOffer: payPalOffer }),
                getMethod(cardMethodId, { shopperCurrencyOffer: offer }),
            );

            await subject.createOrderCardFields(providerId);

            expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(providerId, {
                cartId: cart.id,
                presentmentCurrency: cart.currency.code,
            });
        });

        it('sends no currency when the method has no offer key', async () => {
            mockPaymentMethods(getMethod(payPalMethodId, {}), getMethod(cardMethodId, {}));

            await subject.createOrderCardFields(providerId);

            expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(providerId, {
                cartId: cart.id,
            });
        });

        it('takes the offer from the PayPal method when the card method has no initialization data', async () => {
            mockPaymentMethods(getMethod(payPalMethodId, { shopperCurrencyOffer: payPalOffer }), {
                ...paymentMethod,
                id: cardMethodId,
                initializationData: undefined,
            });

            await subject.createOrderCardFields(providerId);

            expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(providerId, {
                cartId: cart.id,
                presentmentCurrency: 'PLN',
                fxId: 'fx-paypal',
            });
        });

        it('sends no currency for a PayPal Commerce method', async () => {
            const payPalCommerceProviderId = 'paypalcommercecreditcardscheckout';

            mockPaymentMethods(
                getMethod(payPalMethodId, { shopperCurrencyOffer: payPalOffer }),
                getMethod('paypalcommercecreditcards', { shopperCurrencyOffer }),
            );

            await subject.createOrderCardFields(payPalCommerceProviderId);

            expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(payPalCommerceProviderId, {
                cartId: cart.id,
            });
        });
    });

    describe('#updateOrder', () => {
        it('successfully updates order', async () => {
            jest.spyOn(paypalRequestSender, 'updateOrder').mockResolvedValue({
                statusCode: 200,
            });

            await subject.updateOrder('paypalcommerce', 'paypalcommerce', 123);

            expect(paypalRequestSender.updateOrder).toHaveBeenCalledWith('paypalcommerce', {
                availableShippingOptions: consignments[0].availableShippingOptions,
                cartId: cart.id,
                selectedShippingOption: consignments[0].selectedShippingOption,
                methodId: 'paypalcommerce',
                orderId: 123,
            });
        });

        it('throws an error if something went wrong during order update process', async () => {
            jest.spyOn(paypalRequestSender, 'updateOrder').mockImplementation(() =>
                Promise.reject(new Error()),
            );

            try {
                await subject.updateOrder('paypalcommerce');
            } catch (error) {
                expect(error).toBeInstanceOf(RequestError);
            }
        });
    });

    describe('#getOrderStatus', () => {
        it('successfully updates order', async () => {
            jest.spyOn(paypalRequestSender, 'getOrderStatus').mockResolvedValue({
                status: PayPalOrderStatus.Approved,
            });

            await subject.getOrderStatus();

            expect(paypalRequestSender.getOrderStatus).toHaveBeenCalled();
        });

        it('calls getOrderStatus with proper data', async () => {
            jest.spyOn(paypalRequestSender, 'getOrderStatus').mockResolvedValue({
                status: PayPalOrderStatus.Approved,
            });

            await subject.getOrderStatus('paypalcommercealternativemethods', {
                params: { useMetaData: true },
            });

            expect(paypalRequestSender.getOrderStatus).toHaveBeenCalledWith(
                'paypalcommercealternativemethods',
                {
                    params: {
                        useMetaData: true,
                    },
                },
            );
        });

        it('throws an error if something went wrong during requesting order status', async () => {
            jest.spyOn(paypalRequestSender, 'getOrderStatus').mockImplementation(() =>
                Promise.reject(new Error()),
            );

            try {
                await subject.getOrderStatus();
            } catch (error) {
                expect(error).toBeInstanceOf(RequestError);
            }
        });
    });

    describe('#tokenizePayment', () => {
        beforeEach(() => {
            jest.spyOn(formPoster, 'postForm').mockImplementation(jest.fn);
        });

        it('throws an error if order id is not provided', () => {
            try {
                subject.tokenizePayment(defaultMethodId);
            } catch (error) {
                expect(error).toBeInstanceOf(MissingDataError);
            }
        });

        it('successfully posts the form data', () => {
            subject.tokenizePayment(defaultMethodId, mockedOrderId);

            expect(formPoster.postForm).toHaveBeenCalledWith('/checkout.php', {
                payment_type: 'paypal',
                action: 'set_external_checkout',
                provider: defaultMethodId,
                order_id: mockedOrderId,
            });
        });

        it('successfully posts the form data with buy now cart id', () => {
            jest.spyOn(paymentIntegrationService.getState(), 'getCartOrThrow').mockReturnValue(
                buyNowCart,
            );

            subject.tokenizePayment(defaultMethodId, mockedOrderId);

            expect(formPoster.postForm).toHaveBeenCalledWith('/checkout.php', {
                payment_type: 'paypal',
                action: 'set_external_checkout',
                provider: defaultMethodId,
                order_id: mockedOrderId,
                cart_id: buyNowCart.id,
            });
        });
    });

    describe('#submitPayment', () => {
        it('successfully submits payment', async () => {
            jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementation(jest.fn());

            const paymentDataMock = {
                formattedPayload: {
                    vault_payment_instrument: null,
                    set_as_default_stored_instrument: null,
                    device_info: null,
                    method_id: defaultMethodId,
                    paypal_account: {
                        order_id: mockedOrderId,
                    },
                },
            };

            await subject.submitPayment(defaultMethodId, mockedOrderId);

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId: defaultMethodId,
                paymentData: paymentDataMock,
            });
        });

        it('successfully submits payment with provided gateway', async () => {
            jest.spyOn(paymentIntegrationService, 'submitPayment').mockImplementation(jest.fn());

            const paymentDataMock = {
                formattedPayload: {
                    vault_payment_instrument: null,
                    set_as_default_stored_instrument: null,
                    device_info: null,
                    method_id: defaultMethodId,
                    paypal_account: {
                        order_id: mockedOrderId,
                    },
                },
            };

            await subject.submitPayment(defaultMethodId, mockedOrderId, defaultGatewayId);

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith({
                methodId: defaultMethodId,
                paymentData: paymentDataMock,
                gatewayId: defaultGatewayId,
            });
        });
    });

    describe('#getShippingOptionOrThrow', () => {
        it('returns selected shipping option', () => {
            const consignment = getConsignment();

            jest.spyOn(
                paymentIntegrationService.getState(),
                'getConsignmentsOrThrow',
            ).mockReturnValue([consignment]);

            const output = subject.getShippingOptionOrThrow(consignment.selectedShippingOption?.id);

            expect(output).toStrictEqual(consignment.selectedShippingOption || {});
        });

        it('returns recommended shipping option if there is no selected ones', () => {
            const recommendedShippingOption = {
                ...getShippingOption(),
                isRecommended: true,
            };

            const consignment = {
                ...getConsignment(),
                availableShippingOptions: [recommendedShippingOption],
                selectedShippingOption: {
                    additionalDescription: 'string',
                    description: 'string',
                    id: 'string',
                    isRecommended: true,
                    imageUrl: 'string',
                    cost: 12,
                    transitTime: 'string',
                    type: 'string',
                },
            };

            const updatedConsignment = {
                ...consignment,
                selectedShippingOption: recommendedShippingOption,
            };

            jest.spyOn(paymentIntegrationService.getState(), 'getConsignmentsOrThrow')
                .mockReturnValueOnce([consignment])
                .mockReturnValue([updatedConsignment]);

            const output = subject.getShippingOptionOrThrow();

            expect(output).toBe(recommendedShippingOption);
        });

        it('returns first available shipping option if there is no recommended or selected options', () => {
            const firstShippingOption = {
                ...getShippingOption(),
                id: '1',
            };

            const secondShippingOption = {
                ...getShippingOption(),
                id: '2',
            };

            const consignment = {
                ...getConsignment(),
                availableShippingOptions: [firstShippingOption, secondShippingOption],
                selectedShippingOption: {
                    additionalDescription: 'string',
                    description: 'string',
                    id: '111',
                    isRecommended: true,
                    imageUrl: 'string',
                    cost: 12,
                    transitTime: 'string',
                    type: 'string',
                },
            };

            const updatedConsignment = {
                ...consignment,
                selectedShippingOption: firstShippingOption,
            };

            jest.spyOn(paymentIntegrationService.getState(), 'getConsignmentsOrThrow')
                .mockReturnValueOnce([consignment])
                .mockReturnValue([updatedConsignment]);

            const output = subject.getShippingOptionOrThrow();

            expect(output).toBe(firstShippingOption);
        });
    });

    describe('#getAddress', () => {
        it('successfully returns valid address', () => {
            const paypalOrderDetails = getPayPalOrderDetails();
            const address = {
                firstName: paypalOrderDetails.payer.name.given_name,
                lastName: paypalOrderDetails.payer.name.surname,
                email: paypalOrderDetails.payer.email_address,
                phone: '',
                company: '',
                address1: paypalOrderDetails.payer.address.address_line_1,
                address2: '',
                city: paypalOrderDetails.payer.address.admin_area_2,
                countryCode: paypalOrderDetails.payer.address.country_code,
                postalCode: paypalOrderDetails.payer.address.postal_code,
                stateOrProvince: '',
                stateOrProvinceCode: paypalOrderDetails.payer.address.admin_area_1,
                customFields: [],
            };

            const output = subject.getAddress(address);

            expect(output).toStrictEqual({
                firstName: paypalOrderDetails.payer.name.given_name,
                lastName: paypalOrderDetails.payer.name.surname,
                email: paypalOrderDetails.payer.email_address,
                phone: '',
                company: '',
                address1: paypalOrderDetails.payer.address.address_line_1,
                address2: '',
                city: paypalOrderDetails.payer.address.admin_area_2,
                countryCode: paypalOrderDetails.payer.address.country_code,
                postalCode: paypalOrderDetails.payer.address.postal_code,
                stateOrProvince: '',
                stateOrProvinceCode: paypalOrderDetails.payer.address.admin_area_1,
                customFields: [],
            });
        });

        it('successfully returns valid address with phone number filled in', () => {
            const paypalOrderDetails = getPayPalOrderDetails();
            const address = {
                firstName: paypalOrderDetails.payer.name.given_name,
                lastName: paypalOrderDetails.payer.name.surname,
                email: paypalOrderDetails.payer.email_address,
                phone: '555',
                company: '',
                address1: paypalOrderDetails.payer.address.address_line_1,
                address2: '',
                city: paypalOrderDetails.payer.address.admin_area_2,
                countryCode: paypalOrderDetails.payer.address.country_code,
                postalCode: paypalOrderDetails.payer.address.postal_code,
                stateOrProvince: '',
                stateOrProvinceCode: paypalOrderDetails.payer.address.admin_area_1,
                customFields: [],
            };

            const output = subject.getAddress(address);

            expect(output).toStrictEqual({
                firstName: paypalOrderDetails.payer.name.given_name,
                lastName: paypalOrderDetails.payer.name.surname,
                email: paypalOrderDetails.payer.email_address,
                phone: '555',
                company: '',
                address1: paypalOrderDetails.payer.address.address_line_1,
                address2: '',
                city: paypalOrderDetails.payer.address.admin_area_2,
                countryCode: paypalOrderDetails.payer.address.country_code,
                postalCode: paypalOrderDetails.payer.address.postal_code,
                stateOrProvince: '',
                stateOrProvinceCode: paypalOrderDetails.payer.address.admin_area_1,
                customFields: [],
            });
        });
    });

    describe('#getBillingAddressFromOrderDetails', () => {
        it('successfully returns valid billing address from the orderDetails data', () => {
            const paypalOrderDetails = getPayPalOrderDetails();

            const output = subject.getBillingAddressFromOrderDetails(paypalOrderDetails);

            expect(output).toStrictEqual(getBillingAddressFromOrderDetails());
        });

        it('successfully returns empty string in phone number', () => {
            const paypalOrderDetails = {
                ...getPayPalOrderDetails(),
                payer: {
                    ...getPayPalOrderDetails().payer,
                    phone: {
                        phone_number: {
                            national_number: '',
                        },
                    },
                },
            };

            const output = subject.getBillingAddressFromOrderDetails(paypalOrderDetails);

            expect(output.phone).toBe('');
        });

        it('successfully returns correct phone number', () => {
            const paypalOrderDetails = {
                ...getPayPalOrderDetails(),
                payer: {
                    ...getPayPalOrderDetails().payer,
                    phone: {
                        phone_number: {
                            national_number: '555333',
                        },
                    },
                },
            };

            const output = subject.getBillingAddressFromOrderDetails(paypalOrderDetails);

            expect(output.phone).toBe('555333');
        });
    });

    describe('#getShippingAddressFromOrderDetails', () => {
        it('successfully returns valid shipping address from the orderDetails data', () => {
            const paypalOrderDetails = getPayPalOrderDetails();

            const output = subject.getShippingAddressFromOrderDetails(paypalOrderDetails);

            expect(output).toStrictEqual(getShippingAddressFromOrderDetails());
        });
    });

    describe('#getValidButtonStyle', () => {
        it('returns valid button style', () => {
            const stylesMock = {
                color: StyleButtonColor.silver,
                height: 55,
                shape: StyleButtonShape.rect,
            };

            const expects = {
                ...stylesMock,
            };

            expect(subject.getValidButtonStyle(stylesMock)).toEqual(expects);
        });

        it('returns button style without shape if shape is not valid', () => {
            const stylesMock = {
                color: StyleButtonColor.silver,
                height: 55,
                shape: 'ellipse' as StyleButtonShape,
            };

            const expects = {
                ...stylesMock,
                shape: undefined,
            };

            expect(subject.getValidButtonStyle(stylesMock)).toEqual(expects);
        });

        it('returns button style without color if color is not valid', () => {
            const stylesMock = {
                color: 'red' as StyleButtonColor,
                height: 55,
            };

            const expects = {
                ...stylesMock,
                color: undefined,
            };

            expect(subject.getValidButtonStyle(stylesMock)).toEqual(expects);
        });

        it('returns button style without label if label is not valid', () => {
            const stylesMock = {
                height: 55,
                label: 'label' as StyleButtonLabel,
            };

            const expects = {
                ...stylesMock,
                label: undefined,
            };

            expect(subject.getValidButtonStyle(stylesMock)).toEqual(expects);
        });

        it('returns styles with updated height if height value is bigger than expected', () => {
            const stylesMock = {
                color: StyleButtonColor.silver,
                height: 110,
                shape: StyleButtonShape.rect,
            };

            const expects = {
                ...stylesMock,
                height: 55,
            };

            expect(subject.getValidButtonStyle(stylesMock)).toEqual(expects);
        });

        it('returns styles with updated height if height value is less than expected', () => {
            const stylesMock = {
                color: StyleButtonColor.silver,
                height: 10,
                shape: StyleButtonShape.rect,
            };

            const expects = {
                ...stylesMock,
                height: 25,
            };

            expect(subject.getValidButtonStyle(stylesMock)).toEqual(expects);
        });

        it('returns styles with default height if height value not provided', () => {
            const stylesMock = {
                color: StyleButtonColor.silver,
                height: undefined,
                shape: StyleButtonShape.rect,
            };

            const expects = {
                ...stylesMock,
                height: 40,
            };

            expect(subject.getValidButtonStyle(stylesMock)).toEqual(expects);
        });
    });

    describe('#removeElement', () => {
        it('removed element from dom', () => {
            const paypalCommerceButtonContainerId = 'paypalCommerceButtonContainer';

            const paypalButtonElement = document.createElement('div');

            paypalButtonElement.id = paypalCommerceButtonContainerId;

            document.body.appendChild(paypalButtonElement);

            const element = document.getElementById(paypalCommerceButtonContainerId);

            expect(element).toBeDefined();

            subject.removeElement(paypalCommerceButtonContainerId);

            const computedStyle = getComputedStyle(element as Element);

            expect(computedStyle.getPropertyValue('display')).toBe('none');
        });
    });
});
