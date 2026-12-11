/**
 * A set of options that are required to initialize the BigCommercePayments Invoices payment
 * method.
 *
 * ```js
 * service.initializePayment({
 *     methodId: 'bigcommerce_payments_invoices',
 *     bigcommerce_payments_invoices: {
 *         getPoNumber: () => document.getElementById('po-number').value,
 *     },
 * });
 * ```
 */
export default interface BigCommercePaymentsInvoicesPaymentInitializeOptions {
    /**
     * A callback that returns the purchase order number the shopper entered, if any.
     * It is read when the order is submitted. The value is sent to PayPal as the invoice
     * reference number. It is optional and limited to 120 characters.
     */
    getPoNumber?: () => string | undefined;
}

export interface WithBigCommercePaymentsInvoicesPaymentInitializeOptions {
    bigcommerce_payments_invoices?: BigCommercePaymentsInvoicesPaymentInitializeOptions;
}
