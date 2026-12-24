import { PaymentIntegrationService } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentIntegrationServiceMock } from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import createStripeBCPLinkCustomerStrategy from './create-stripe-bcp-link-customer-strategy';
import StripeBCPLinkCustomerStrategy from './stripe-bcp-link-customer-strategy';

describe('createStripeBCPLinkCustomerStrategy', () => {
    let paymentIntegrationService: PaymentIntegrationService;

    beforeEach(() => {
        paymentIntegrationService = new PaymentIntegrationServiceMock();
    });

    it('create stripe Link v2 customer strategy', () => {
        const strategy = createStripeBCPLinkCustomerStrategy(paymentIntegrationService);

        expect(strategy).toBeInstanceOf(StripeBCPLinkCustomerStrategy);
    });
});
