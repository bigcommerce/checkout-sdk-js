import { PaymentIntegrationService } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaymentIntegrationServiceMock } from '@bigcommerce/checkout-sdk/payment-integrations-test-utils';

import createStripeBCPLinkButtonStrategy from './create-stripe-bcp-link-button-strategy';
import StripeBCPLinkButtonStrategy from './stripe-bcp-link-button-strategy';

describe('createStripeBCPLinkButtonStrategy', () => {
    let paymentIntegrationService: PaymentIntegrationService;

    beforeEach(() => {
        paymentIntegrationService = new PaymentIntegrationServiceMock();
    });

    it('create stripe Link v2 button strategy', () => {
        const strategy = createStripeBCPLinkButtonStrategy(paymentIntegrationService);

        expect(strategy).toBeInstanceOf(StripeBCPLinkButtonStrategy);
    });
});
