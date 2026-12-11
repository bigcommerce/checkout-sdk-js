import { createFormPoster } from '@bigcommerce/form-poster';
import { createRequestSender } from '@bigcommerce/request-sender';

import {
    CheckoutButtonStrategyFactory,
    toResolvableModule,
} from '@bigcommerce/checkout-sdk/payment-integration-api';

import GooglePayGateway from '../../gateways/google-pay-gateway';
import GooglePayButtonStrategy from '../../google-pay-button-strategy';
import GooglePayPaymentProcessor from '../../google-pay-payment-processor';
import createGooglePayScriptLoader from '../create-google-pay-script-loader';
import createGooglePayAdyenV2PaymentStrategy from '../payment/create-google-pay-adyenv2-payment-strategy';

const createGooglePayAdyenV2ButtonStrategy: CheckoutButtonStrategyFactory<
    GooglePayButtonStrategy
> = (paymentIntegrationService) => {
    const requestSender = createRequestSender();

    return new GooglePayButtonStrategy(
        paymentIntegrationService,
        new GooglePayPaymentProcessor(
            createGooglePayScriptLoader(),
            new GooglePayGateway('adyen', paymentIntegrationService),
            requestSender,
            createFormPoster(),
        ),
        createGooglePayAdyenV2PaymentStrategy(paymentIntegrationService),
    );
};

export default toResolvableModule(createGooglePayAdyenV2ButtonStrategy, [
    { id: 'googlepayadyenv2' },
]);
