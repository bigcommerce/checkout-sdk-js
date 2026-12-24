import { getScriptLoader } from '@bigcommerce/script-loader';

import {
    PaymentStrategyFactory,
    toResolvableModule,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    StripeIntegrationService,
    StripeScriptLoader,
} from '@bigcommerce/checkout-sdk/stripe-utils';

import StripeBCPCheckoutSessionPaymentStrategy from './stripe-bcp-checkout-session-payment-strategy';

const createStripeBCPCheckoutSessionPaymentStrategy: PaymentStrategyFactory<
    StripeBCPCheckoutSessionPaymentStrategy
> = (paymentIntegrationService) => {
    const stripeScriptLoader = new StripeScriptLoader(getScriptLoader());

    return new StripeBCPCheckoutSessionPaymentStrategy(
        paymentIntegrationService,
        stripeScriptLoader,
        new StripeIntegrationService(paymentIntegrationService, stripeScriptLoader),
    );
};

export default toResolvableModule(createStripeBCPCheckoutSessionPaymentStrategy, [
    { gateway: 'sbcpayments', id: 'checkout_session' },
]);
