import { getScriptLoader } from '@bigcommerce/script-loader';

import {
    CustomerStrategyFactory,
    toResolvableModule,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    StripeIntegrationService,
    StripeScriptLoader,
} from '@bigcommerce/checkout-sdk/stripe-utils';
import { DEFAULT_CONTAINER_STYLES, LoadingIndicator } from '@bigcommerce/checkout-sdk/ui';

import StripeBCPLinkCustomerStrategy from './stripe-bcp-link-customer-strategy';

const createStripeBCPLinkCustomerStrategy: CustomerStrategyFactory<
    StripeBCPLinkCustomerStrategy
> = (paymentIntegrationService) => {
    const stripeScriptLoader = new StripeScriptLoader(getScriptLoader());
    const loadingIndicator = new LoadingIndicator({
        containerStyles: DEFAULT_CONTAINER_STYLES,
    });

    return new StripeBCPLinkCustomerStrategy(
        paymentIntegrationService,
        stripeScriptLoader,
        new StripeIntegrationService(paymentIntegrationService, stripeScriptLoader),
        loadingIndicator,
    );
};

export default toResolvableModule(createStripeBCPLinkCustomerStrategy, [{ id: 'sbcpayments' }]);
