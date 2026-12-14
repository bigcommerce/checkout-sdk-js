import {
    InvalidArgumentError,
    OrderFinalizationNotRequiredError,
    OrderRequestBody,
    PaymentArgumentInvalidError,
    PaymentIntegrationService,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    getOrderRequestBody,
    PaymentIntegrationServiceMock,
} from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import BigCommercePaymentsInvoicesPaymentInitializeOptions from './bigcommerce-payments-invoices-payment-initialize-options';
import BigCommercePaymentsInvoicesPaymentStrategy, {
    PO_NUMBER_MAX_LENGTH,
} from './bigcommerce-payments-invoices-payment-strategy';

describe('BigCommercePaymentsInvoicesPaymentStrategy', () => {
    let paymentIntegrationService: PaymentIntegrationService;
    let strategy: BigCommercePaymentsInvoicesPaymentStrategy;

    const defaultMethodId = 'bigcommerce_payments_invoices';

    const getPayload = (): OrderRequestBody => ({
        ...getOrderRequestBody(),
        payment: { methodId: defaultMethodId },
    });

    const initializeWithPoNumber = (
        getPoNumber?: BigCommercePaymentsInvoicesPaymentInitializeOptions['getPoNumber'],
    ) =>
        strategy.initialize({
            methodId: defaultMethodId,
            bigcommerce_payments_invoices: { getPoNumber },
        });

    const getSubmitPaymentPayload = (formattedPayload: Record<string, string>) => ({
        methodId: defaultMethodId,
        paymentData: {
            formattedPayload,
        },
    });

    beforeEach(() => {
        paymentIntegrationService = new PaymentIntegrationServiceMock();

        strategy = new BigCommercePaymentsInvoicesPaymentStrategy(paymentIntegrationService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('creates an instance of the BigCommercePayments Invoices payment strategy', () => {
        expect(strategy).toBeInstanceOf(BigCommercePaymentsInvoicesPaymentStrategy);
    });

    describe('#initialize()', () => {
        it('initializes the strategy successfully', async () => {
            const result = await strategy.initialize();

            expect(result).toBeUndefined();
        });

        it('does not read the purchase order number on initialization', async () => {
            const getPoNumber = jest.fn(() => 'PO-123');

            await initializeWithPoNumber(getPoNumber);

            expect(getPoNumber).not.toHaveBeenCalled();
        });
    });

    describe('#execute()', () => {
        it('throws an error if payload.payment is not provided', async () => {
            await expect(
                strategy.execute({ ...getOrderRequestBody(), payment: undefined }),
            ).rejects.toBeInstanceOf(PaymentArgumentInvalidError);
        });

        it('throws an error if payload.payment.methodId is not provided', async () => {
            const payload = {
                ...getOrderRequestBody(),
                payment: { methodId: undefined },
            } as unknown as OrderRequestBody;

            await expect(strategy.execute(payload)).rejects.toBeInstanceOf(
                PaymentArgumentInvalidError,
            );
        });

        it('submits order with provided data', async () => {
            const payload = getPayload();
            const { payment, ...order } = payload;

            await strategy.execute(payload);

            expect(paymentIntegrationService.submitOrder).toHaveBeenCalledWith(order, undefined);
        });

        it('submits payment with empty formatted payload if strategy is not initialized', async () => {
            await strategy.execute(getPayload());

            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                getSubmitPaymentPayload({}),
            );
        });

        describe('purchase order number', () => {
            it('submits payment with empty formatted payload if getPoNumber is not provided', async () => {
                await strategy.initialize({
                    methodId: defaultMethodId,
                    bigcommerce_payments_invoices: {},
                });
                await strategy.execute(getPayload());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    getSubmitPaymentPayload({}),
                );
            });

            it('submits purchase order number as reference', async () => {
                await initializeWithPoNumber(() => 'PO-123');
                await strategy.execute(getPayload());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    getSubmitPaymentPayload({ reference: 'PO-123' }),
                );
            });

            it('trims purchase order number before submitting', async () => {
                await initializeWithPoNumber(() => '  PO-123  ');
                await strategy.execute(getPayload());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    getSubmitPaymentPayload({ reference: 'PO-123' }),
                );
            });

            it.each([
                ['undefined', undefined],
                ['empty', ''],
                ['whitespace only', '   '],
            ])('omits reference if purchase order number is %s', async (_, poNumber) => {
                await initializeWithPoNumber(() => poNumber);
                await strategy.execute(getPayload());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    getSubmitPaymentPayload({}),
                );
            });

            it.each([
                ['null', null],
                ['a number', 12345],
                ['an object', { value: 'PO-123' }],
            ])(
                'omits reference if getPoNumber returns %s instead of a string',
                async (_, poNumber) => {
                    await initializeWithPoNumber((() => poNumber) as unknown as () => string);
                    await strategy.execute(getPayload());

                    expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                        getSubmitPaymentPayload({}),
                    );
                },
            );

            it('reads purchase order number on execution', async () => {
                let poNumber = 'PO-OLD';

                await initializeWithPoNumber(() => poNumber);

                poNumber = 'PO-NEW';

                await strategy.execute(getPayload());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    getSubmitPaymentPayload({ reference: 'PO-NEW' }),
                );
            });

            it('submits purchase order number of maximum allowed length', async () => {
                const poNumber = 'A'.repeat(PO_NUMBER_MAX_LENGTH);

                await initializeWithPoNumber(() => poNumber);
                await strategy.execute(getPayload());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    getSubmitPaymentPayload({ reference: poNumber }),
                );
            });

            it('validates length after trimming', async () => {
                const poNumber = 'A'.repeat(PO_NUMBER_MAX_LENGTH);

                await initializeWithPoNumber(() => `  ${poNumber}  `);
                await strategy.execute(getPayload());

                expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                    getSubmitPaymentPayload({ reference: poNumber }),
                );
            });

            it('throws an error and does not submit order if purchase order number is too long', async () => {
                await initializeWithPoNumber(() => 'A'.repeat(PO_NUMBER_MAX_LENGTH + 1));

                const executePromise = strategy.execute(getPayload());

                await expect(executePromise).rejects.toBeInstanceOf(InvalidArgumentError);
                await expect(executePromise).rejects.toThrow(
                    `The purchase order number must be at most ${PO_NUMBER_MAX_LENGTH} characters.`,
                );

                expect(paymentIntegrationService.submitOrder).not.toHaveBeenCalled();
                expect(paymentIntegrationService.submitPayment).not.toHaveBeenCalled();
            });
        });
    });

    describe('#finalize()', () => {
        it('throws error to inform that order finalization is not required', async () => {
            await expect(strategy.finalize()).rejects.toThrow(OrderFinalizationNotRequiredError);
        });
    });

    describe('#deinitialize()', () => {
        it('deinitializes strategy', async () => {
            const result = await strategy.deinitialize();

            expect(result).toBeUndefined();
        });

        it('does not submit purchase order number after deinitialization', async () => {
            const getPoNumber = jest.fn(() => 'PO-123');

            await initializeWithPoNumber(getPoNumber);
            await strategy.deinitialize();
            await strategy.execute(getPayload());

            expect(getPoNumber).not.toHaveBeenCalled();
            expect(paymentIntegrationService.submitPayment).toHaveBeenCalledWith(
                getSubmitPaymentPayload({}),
            );
        });
    });
});
