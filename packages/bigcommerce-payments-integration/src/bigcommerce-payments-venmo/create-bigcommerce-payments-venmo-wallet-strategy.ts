import { toResolvableModule } from '@bigcommerce/checkout-sdk/payment-integration-api';
import { PaypalCommerceWalletService } from '@bigcommerce/checkout-sdk/paypal-utils';
import { WalletPaymentButtonStrategyFactory } from '@bigcommerce/checkout-sdk/wallet-button-integration';

import createBigCommercePaymentsWalletScriptLoader from '../create-bigcommerce-payments-wallet-script-loader';

import BigCommercePaymentsVenmoWalletStrategy from './bigcommerce-payments-venmo-wallet-strategy';

const createBigCommercePaymentsVenmoWalletStrategy: WalletPaymentButtonStrategyFactory<
    BigCommercePaymentsVenmoWalletStrategy
> = (walletButtonIntegrationService) =>
    new BigCommercePaymentsVenmoWalletStrategy(
        new PaypalCommerceWalletService(
            walletButtonIntegrationService,
            createBigCommercePaymentsWalletScriptLoader(),
            'BigcommercePaymentWalletIntentData',
        ),
    );

export default toResolvableModule(createBigCommercePaymentsVenmoWalletStrategy, [
    { id: 'bigcommerce_paymentsvenmo' },
]);
