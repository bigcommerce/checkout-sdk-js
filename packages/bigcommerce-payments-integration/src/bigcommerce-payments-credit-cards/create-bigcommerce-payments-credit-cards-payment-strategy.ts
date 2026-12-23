import {
    PaymentStrategyFactory,
    toResolvableModule,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { createPayPalIntegrationService } from '@bigcommerce/checkout-sdk/paypal-utils';

import BigCommercePaymentsCreditCardsPaymentStrategy from './bigcommerce-payments-credit-cards-payment-strategy';

const createBigCommercePaymentsCreditCardsPaymentStrategy: PaymentStrategyFactory<
    BigCommercePaymentsCreditCardsPaymentStrategy
> = (paymentIntegrationService) =>
    new BigCommercePaymentsCreditCardsPaymentStrategy(
        paymentIntegrationService,
        createPayPalIntegrationService(paymentIntegrationService),
    );

export default toResolvableModule(createBigCommercePaymentsCreditCardsPaymentStrategy, [
    { id: 'bigcommerce_payments_creditcards' },
]);
