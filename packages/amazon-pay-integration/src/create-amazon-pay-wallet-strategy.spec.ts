import {
    createWalletButtonIntegrationService,
    WalletButtonIntegrationService,
} from '@bigcommerce/checkout-sdk/wallet-button-integration';

import AmazonPayWalletStrategy from './amazon-pay-wallet-strategy';
import createAmazonPayWalletStrategy from './create-amazon-pay-wallet-strategy';

describe('createAmazonPayWalletStrategy', () => {
    let walletButtonIntegrationService: WalletButtonIntegrationService;

    beforeEach(() => {
        walletButtonIntegrationService = createWalletButtonIntegrationService('/graphql');
    });

    it('creates an instance of AmazonPayWalletStrategy', () => {
        const strategy = createAmazonPayWalletStrategy(walletButtonIntegrationService);

        expect(strategy).toBeInstanceOf(AmazonPayWalletStrategy);
    });

    it('is resolved by the amazonpayamazonpay method id', () => {
        expect(createAmazonPayWalletStrategy.resolveIds).toEqual([{ id: 'amazonpayamazonpay' }]);
    });
});
