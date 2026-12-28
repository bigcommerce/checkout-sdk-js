import { getScriptLoader } from '@bigcommerce/script-loader';

import { PaymentMethod } from '@bigcommerce/checkout-sdk/payment-integration-api';

import BigCommercePaymentsScriptLoader from './bigcommerce-payments-script-loader';
import { BigCommercePaymentsHostWindow, PayPalSDK } from './bigcommerce-payments-types';
import createBigCommercePaymentsWalletScriptLoader from './create-bigcommerce-payments-wallet-script-loader';
import { getBigCommercePaymentsPaymentMethod, getPayPalSDKMock } from './mocks';

describe('createBigCommercePaymentsWalletScriptLoader', () => {
    const hostWindow: BigCommercePaymentsHostWindow = window;
    let paymentMethod: PaymentMethod;
    let loadedSrcs: Set<string>;
    let createdSdks: PayPalSDK[];

    beforeEach(() => {
        paymentMethod = getBigCommercePaymentsPaymentMethod();
        loadedSrcs = new Set();
        createdSdks = [];

        // Like the script loader: a URL loaded before is not run again
        jest.spyOn(getScriptLoader(), 'loadScript').mockImplementation((src: string) => {
            if (!loadedSrcs.has(src)) {
                const sdk = getPayPalSDKMock();

                loadedSrcs.add(src);
                createdSdks.push(sdk);
                hostWindow.bigCommercePaymentsPayPalSDK = sdk;
            }

            return Promise.resolve();
        });
    });

    afterEach(() => {
        hostWindow.bigCommercePaymentsPayPalSDK = undefined;

        jest.restoreAllMocks();
    });

    it('passes the arguments to the BigCommerce Payments loader in its order', async () => {
        const sdk = getPayPalSDKMock();
        const getPayPalSDK = jest
            .spyOn(BigCommercePaymentsScriptLoader.prototype, 'getPayPalSDK')
            .mockResolvedValue(sdk);

        const output = await createBigCommercePaymentsWalletScriptLoader().getPayPalSDK(
            paymentMethod,
            'USD',
            'fr-CA',
            false,
            true,
        );

        expect(getPayPalSDK).toHaveBeenCalledWith(
            paymentMethod,
            'USD',
            false,
            true,
            undefined,
            'fr-CA',
        );
        expect(output).toBe(sdk);
    });

    // Loaded SDKs are recorded across tests by URL: each test uses currencies no other test loads
    describe('when a wallet button is on the same page as another BigCommerce Payments button', () => {
        it('shares the SDK of the same currency, whichever button loads it first', async () => {
            const walletLoader = createBigCommercePaymentsWalletScriptLoader();
            const buttonLoader = new BigCommercePaymentsScriptLoader(getScriptLoader());

            const walletSdk = await walletLoader.getPayPalSDK(
                paymentMethod,
                'AUD',
                undefined,
                false,
            );

            expect(await buttonLoader.getPayPalSDK(paymentMethod, 'AUD', false)).toBe(walletSdk);

            const buttonSdk = await buttonLoader.getPayPalSDK(paymentMethod, 'CAD', false);

            expect(await walletLoader.getPayPalSDK(paymentMethod, 'CAD', undefined, false)).toBe(
                buttonSdk,
            );
            expect(createdSdks).toEqual([walletSdk, buttonSdk]);
        });

        it('gives each button the SDK of its own currency', async () => {
            const walletLoader = createBigCommercePaymentsWalletScriptLoader();
            const buttonLoader = new BigCommercePaymentsScriptLoader(getScriptLoader());

            const walletSdk = await walletLoader.getPayPalSDK(
                paymentMethod,
                'NZD',
                undefined,
                false,
            );
            const buttonSdk = await buttonLoader.getPayPalSDK(paymentMethod, 'SGD', false);

            expect(buttonSdk).not.toBe(walletSdk);
            expect(await walletLoader.getPayPalSDK(paymentMethod, 'NZD', undefined, false)).toBe(
                walletSdk,
            );
        });
    });
});
