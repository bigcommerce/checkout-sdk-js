export interface HostedFormManualOrderInvoiceOptions {
    netTerms?: string;
    reference?: string;
}

export default interface HostedFormManualOrderData {
    paymentMethodId: string;
    paymentSessionToken: string;
    token?: string;
    invoiceOptions?: HostedFormManualOrderInvoiceOptions;
}
