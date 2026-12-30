import {
    PaymentStrategyFactory,
    toResolvableModule,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { createPayPalIntegrationService } from '@bigcommerce/checkout-sdk/paypal-utils';
import { LoadingIndicator } from '@bigcommerce/checkout-sdk/ui';

import BigCommercePaymentsVenmoPaymentStrategy from './bigcommerce-payments-venmo-payment-strategy';

const createBigCommercePaymentsVenmoPaymentStrategy: PaymentStrategyFactory<
    BigCommercePaymentsVenmoPaymentStrategy
> = (paymentIntegrationService) =>
    new BigCommercePaymentsVenmoPaymentStrategy(
        paymentIntegrationService,
        createPayPalIntegrationService(paymentIntegrationService),
        new LoadingIndicator({ styles: { backgroundColor: 'black' } }),
    );

export default toResolvableModule(createBigCommercePaymentsVenmoPaymentStrategy, [
    { id: 'bigcommerce_payments_venmo' },
]);
