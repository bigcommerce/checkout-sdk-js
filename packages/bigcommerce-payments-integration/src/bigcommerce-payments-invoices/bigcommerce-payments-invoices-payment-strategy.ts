import {
    InvalidArgumentError,
    OrderFinalizationNotRequiredError,
    OrderRequestBody,
    Payment,
    PaymentArgumentInvalidError,
    PaymentInitializeOptions,
    PaymentIntegrationService,
    PaymentRequestOptions,
    PaymentStrategy,
} from '@bigcommerce/checkout-sdk/payment-integration-api';

import BigCommercePaymentsInvoicesPaymentInitializeOptions, {
    WithBigCommercePaymentsInvoicesPaymentInitializeOptions,
} from './bigcommerce-payments-invoices-payment-initialize-options';

export const PO_NUMBER_MAX_LENGTH = 120;

export default class BigCommercePaymentsInvoicesPaymentStrategy implements PaymentStrategy {
    private getPoNumber?: BigCommercePaymentsInvoicesPaymentInitializeOptions['getPoNumber'];

    constructor(private paymentIntegrationService: PaymentIntegrationService) {}

    async initialize(
        options?: PaymentInitializeOptions &
            WithBigCommercePaymentsInvoicesPaymentInitializeOptions,
    ): Promise<void> {
        this.getPoNumber = options?.bigcommerce_payments_invoices?.getPoNumber;

        return Promise.resolve();
    }

    async execute(payload: OrderRequestBody, options?: PaymentRequestOptions): Promise<void> {
        const { payment, ...order } = payload;
        const { methodId } = payment || {};

        if (!payment || !methodId) {
            throw new PaymentArgumentInvalidError(['payment']);
        }

        const poNumber = this.getValidPoNumber();

        const submitPaymentPayload: Payment = {
            methodId,
            paymentData: {
                formattedPayload: poNumber ? { reference: poNumber } : {},
            },
        };

        await this.paymentIntegrationService.submitOrder(order, options);
        await this.paymentIntegrationService.submitPayment(submitPaymentPayload);
    }

    finalize(): Promise<void> {
        return Promise.reject(new OrderFinalizationNotRequiredError());
    }

    deinitialize(): Promise<void> {
        this.getPoNumber = undefined;

        return Promise.resolve();
    }

    private getValidPoNumber(): string | undefined {
        const rawPoNumber: unknown = this.getPoNumber?.();
        const poNumber = typeof rawPoNumber === 'string' ? rawPoNumber.trim() : undefined;

        if (poNumber && poNumber.length > PO_NUMBER_MAX_LENGTH) {
            throw new InvalidArgumentError(
                `The purchase order number must be at most ${PO_NUMBER_MAX_LENGTH} characters.`,
            );
        }

        return poNumber;
    }
}
