import { toResolvableModule } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaypalCommerceWalletService } from '@bigcommerce/checkout-sdk/paypal-utils';
import { WalletPaymentButtonStrategyFactory } from '@bigcommerce/checkout-sdk/wallet-button-integration';

import createBigCommercePaymentsWalletScriptLoader from '../create-bigcommerce-payments-wallet-script-loader';

import BigCommercePaymentsWalletStrategy from './bigcommerce-payments-wallet-strategy';

const createBigCommercePaymentsWalletStrategy: WalletPaymentButtonStrategyFactory<
    BigCommercePaymentsWalletStrategy
> = (walletButtonIntegrationService) =>
    new BigCommercePaymentsWalletStrategy(
        new PaypalCommerceWalletService(
            walletButtonIntegrationService,
            createBigCommercePaymentsWalletScriptLoader(),
            'BigcommercePaymentWalletIntentData',
        ),
    );

export default toResolvableModule(createBigCommercePaymentsWalletStrategy, [
    { id: 'bigcommerce_paymentspaypal' },
]);
