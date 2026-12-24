import { PaymentMethod } from '@bigcommerce/checkout-sdk/payment-integration-api';

// The APMs have their own ids (oxxo, ratepay...) and are recognized by their gateway
export default function isBigCommercePaymentsMethod({
    id,
    gateway,
}: Pick<PaymentMethod, 'id' | 'gateway'>): boolean {
    return [id, gateway].some((value) => value?.startsWith('bigcommerce_payments'));
}
