import {
    PaymentStrategyFactory,
    toResolvableModule,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    createPayPalIntegrationService,
    LOADING_INDICATOR_STYLES,
} from '@bigcommerce/checkout-sdk/paypal-utils';
import { LoadingIndicator } from '@bigcommerce/checkout-sdk/ui';

import BigCommercePaymentsRatePayPaymentStrategy from './bigcommerce-payments-ratepay-payment-strategy';

const createBigCommercePaymentsRatePayPaymentStrategy: PaymentStrategyFactory<
    BigCommercePaymentsRatePayPaymentStrategy
> = (paymentIntegrationService) =>
    new BigCommercePaymentsRatePayPaymentStrategy(
        paymentIntegrationService,
        createPayPalIntegrationService(paymentIntegrationService),
        new LoadingIndicator({
            containerStyles: { ...LOADING_INDICATOR_STYLES, position: 'fixed' },
        }),
    );

export default toResolvableModule(createBigCommercePaymentsRatePayPaymentStrategy, [
    { gateway: 'bigcommerce_payments_apms', id: 'ratepay' },
]);
