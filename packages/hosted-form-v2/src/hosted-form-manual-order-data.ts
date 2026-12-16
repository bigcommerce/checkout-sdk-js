export interface HostedFormManualOrderInvoiceOptions {
    netTerms?: string;
    reference?: string;
}

interface DefaultManualOrderData {
    paymentMethodId: string;
    paymentSessionToken: string;
    token?: string;
}

interface InvoiceManualOrderData extends DefaultManualOrderData {
    invoiceOptions?: HostedFormManualOrderInvoiceOptions;
}

type HostedFormManualOrderData = DefaultManualOrderData | InvoiceManualOrderData;

export default HostedFormManualOrderData;
