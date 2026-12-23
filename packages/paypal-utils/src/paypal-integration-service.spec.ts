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
                undefined,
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
                undefined,
            );
            expect(output).toBe(paypalSdk);
        });
    });

    describe('client metadata id', () => {
        const cartId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
        const clientMetadataId = 'a1b2c3d4e5f67890abcdef1234567890';
        const experiment = 'PAYPAL-7233.bcp_card_client_metadata_id';

        const mockExperiment = (isEnabled: boolean) => {
            const state = paymentIntegrationService.getState();

            jest.spyOn(state, 'getCart').mockReturnValue({ ...cart, id: cartId });
            jest.spyOn(state, 'getStoreConfig').mockReturnValue({
                checkoutSettings: { features: { [experiment]: isEnabled } },
            } as ReturnType<typeof state.getStoreConfig>);
        };

        beforeEach(() => {
            jest.spyOn(paypalRequestSender, 'createOrder').mockResolvedValue({
                orderId: mockedOrderId,
            });
        });

        it('requests a client metadata id built from the cart id when the experiment is on', async () => {
            mockExperiment(true);
            jest.spyOn(paypalSdkLoader, 'getClientMetadataId').mockReturnValue(clientMetadataId);

            await subject.loadPayPalSdk(defaultMethodId, undefined, true, true, {
                withClientMetadataId: true,
            });

            expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                paymentMethod,
                cart.currency.code,
                'en-US',
                true,
                true,
                clientMetadataId,
            );
        });

        it('does not request a client metadata id when the experiment is off', async () => {
            mockExperiment(false);

            await subject.loadPayPalSdk(defaultMethodId, undefined, true, true, {
                withClientMetadataId: true,
            });

            expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                paymentMethod,
                cart.currency.code,
                'en-US',
                true,
                true,
                undefined,
            );
        });

        it('does not request a client metadata id unless the caller asks for it', async () => {
            mockExperiment(true);

            await subject.loadPayPalSdk(defaultMethodId, undefined, true, true);

            expect(paypalSdkLoader.getPayPalSDK).toHaveBeenCalledWith(
                paymentMethod,
                cart.currency.code,
                'en-US',
                true,
                true,
                undefined,
            );
        });

        it('sends the client metadata id of the loaded sdk when creating a card fields order', async () => {
            mockExperiment(true);
            jest.spyOn(paypalSdkLoader, 'getClientMetadataId').mockReturnValue(
                'id-of-earlier-loaded-sdk',
            );

            await subject.loadPayPalSdk(defaultMethodId, undefined, true, true, {
                withClientMetadataId: true,
            });
            await subject.createOrderCardFields('bigcommerce_payments_creditcardscheckout');

            expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(
                'bigcommerce_payments_creditcardscheckout',
                { cartId: cart.id, metadataId: 'id-of-earlier-loaded-sdk' },
            );
        });

        it('does not send a metadata id when creating a card fields order without it', async () => {
            await subject.loadPayPalSdk(defaultMethodId, undefined, true, true);
            await subject.createOrderCardFields('bigcommerce_payments_creditcardscheckout');

            expect(paypalRequestSender.createOrder).toHaveBeenCalledWith(
                'bigcommerce_payments_creditcardscheckout',
                { cartId: cart.id },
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
