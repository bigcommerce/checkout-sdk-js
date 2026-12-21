export default function isBigCommercePaymentsMethod(methodId: string): boolean {
    return methodId.startsWith('bigcommerce_payments');
}
