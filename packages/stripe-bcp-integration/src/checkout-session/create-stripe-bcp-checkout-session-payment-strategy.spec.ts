import { PaymentIntegrationService } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentIntegrationServiceMock } from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import createStripeBCPCheckoutSessionPaymentStrategy from './create-stripe-bcp-checkout-session-payment-strategy';
import StripeBCPCheckoutSessionPaymentStrategy from './stripe-bcp-checkout-session-payment-strategy';

describe('createStripeBCPCheckoutSessionPaymentStrategy', () => {
    let paymentIntegrationService: PaymentIntegrationService;

    beforeEach(() => {
        paymentIntegrationService = new PaymentIntegrationServiceMock();
    });

    it('create Stripe Checkout Session payment strategy', () => {
        const strategy = createStripeBCPCheckoutSessionPaymentStrategy(paymentIntegrationService);

        expect(strategy).toBeInstanceOf(StripeBCPCheckoutSessionPaymentStrategy);
    });
});
