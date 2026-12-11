import { PaymentIntegrationService } from '@bigcommerce/checkout-sdk/payment-integration-api';

export function hasBillingEmail(paymentIntegrationService: PaymentIntegrationService): boolean {
    return !!paymentIntegrationService.getState().getBillingAddress()?.email;
}

export async function signOutGuest(
    paymentIntegrationService: PaymentIntegrationService,
): Promise<void> {
    if (paymentIntegrationService.getState().getCustomer()?.isGuest) {
        await paymentIntegrationService.signOutCustomer();
    }
}
