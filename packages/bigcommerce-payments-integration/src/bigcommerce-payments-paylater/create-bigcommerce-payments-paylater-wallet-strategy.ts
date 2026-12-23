import { toResolvableModule } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaypalCommerceWalletService } from '@bigcommerce/checkout-sdk/paypal-utils';
import { WalletPaymentButtonStrategyFactory } from '@bigcommerce/checkout-sdk/wallet-button-integration';

import createBigCommercePaymentsWalletScriptLoader from '../create-bigcommerce-payments-wallet-script-loader';

import BigCommercePaymentsPayLaterWalletStrategy from './bigcommerce-payments-paylater-wallet-strategy';

const createBigCommercePaymentsPayLaterWalletStrategy: WalletPaymentButtonStrategyFactory<
    BigCommercePaymentsPayLaterWalletStrategy
> = (walletButtonIntegrationService) =>
    new BigCommercePaymentsPayLaterWalletStrategy(
        new PaypalCommerceWalletService(
            walletButtonIntegrationService,
            createBigCommercePaymentsWalletScriptLoader(),
            'BigcommercePaymentWalletIntentData',
        ),
    );

export default toResolvableModule(createBigCommercePaymentsPayLaterWalletStrategy, [
    { id: 'bigcommerce_paymentspaypalcredit' },
]);
