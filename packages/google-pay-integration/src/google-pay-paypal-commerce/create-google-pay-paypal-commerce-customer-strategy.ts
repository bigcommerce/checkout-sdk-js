import { createFormPoster } from '@bigcommerce/form-poster';
import { createRequestSender } from '@bigcommerce/request-sender';
import { getScriptLoader } from '@bigcommerce/script-loader';

import {
    CustomerStrategyFactory,
    toResolvableModule,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PayPalCommerceSdk } from '@bigcommerce/checkout-sdk/paypal-commerce-utils';

import createGooglePayScriptLoader from '../factories/create-google-pay-script-loader';
import GooglePayPaymentProcessor from '../google-pay-payment-processor';

import GooglePayPaypalCommerceCustomerStrategy from './google-pay-paypal-commerce-customer-strategy';
import GooglePayPaypalCommerceGateway from './google-pay-paypal-commerce-gateway';

const createGooglePayPayPalCommerceCustomerStrategy: CustomerStrategyFactory<
    GooglePayPaypalCommerceCustomerStrategy
> = (paymentIntegrationService) => {
    const payPalCommerceSdk = new PayPalCommerceSdk(getScriptLoader());

    return new GooglePayPaypalCommerceCustomerStrategy(
        paymentIntegrationService,
        new GooglePayPaymentProcessor(
            createGooglePayScriptLoader(),
            new GooglePayPaypalCommerceGateway(paymentIntegrationService, payPalCommerceSdk),
            createRequestSender(),
            createFormPoster(),
        ),
        payPalCommerceSdk,
        createRequestSender(),
    );
};

export default toResolvableModule(createGooglePayPayPalCommerceCustomerStrategy, [
    { id: 'googlepaypaypalcommerce' },
]);
