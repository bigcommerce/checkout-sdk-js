import { createFormPoster } from '@bigcommerce/form-poster';
import { createRequestSender } from '@bigcommerce/request-sender';
import { getScriptLoader } from '@bigcommerce/script-loader';

import {
    CustomerStrategyFactory,
    toResolvableModule,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PayPalCommerceSdk } from '@bigcommerce/checkout-sdk/paypal-commerce-utils';

import createGooglePayScriptLoader from '../factories/create-google-pay-script-loader';
import GooglePayCustomerStrategy from '../google-pay-customer-strategy';
import GooglePayPaymentProcessor from '../google-pay-payment-processor';

import createGooglePayPayPalCommercePaymentStrategy from './create-google-pay-paypal-commerce-payment-strategy';
import GooglePayPaypalCommerceGateway from './google-pay-paypal-commerce-gateway';

const createGooglePayPayPalCommerceCustomerStrategy: CustomerStrategyFactory<
    GooglePayCustomerStrategy
> = (paymentIntegrationService) => {
    return new GooglePayCustomerStrategy(
        paymentIntegrationService,
        new GooglePayPaymentProcessor(
            createGooglePayScriptLoader(),
            new GooglePayPaypalCommerceGateway(
                paymentIntegrationService,
                new PayPalCommerceSdk(getScriptLoader()),
            ),
            createRequestSender(),
            createFormPoster(),
        ),
        createGooglePayPayPalCommercePaymentStrategy(paymentIntegrationService),
    );
};

export default toResolvableModule(createGooglePayPayPalCommerceCustomerStrategy, [
    { id: 'googlepaypaypalcommerce' },
]);
