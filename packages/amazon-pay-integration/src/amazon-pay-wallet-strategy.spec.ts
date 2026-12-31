import {
    AmazonPayV2ButtonColor,
    AmazonPayV2LedgerCurrency,
    AmazonPayV2PaymentProcessor,
} from '@bigcommerce/checkout-sdk/amazon-pay-utils';
import {
    CheckoutButtonInitializeOptions,
    InvalidArgumentError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { WalletButtonIntegrationService } from '@bigcommerce/checkout-sdk/wallet-button-integration';

import { WithAmazonPayWalletInitializeOptions } from './amazon-pay-wallet-initialize-options';
import AmazonPayWalletStrategy from './amazon-pay-wallet-strategy';

describe('AmazonPayWalletStrategy', () => {
    let strategy: AmazonPayWalletStrategy;
    let processor: jest.Mocked<AmazonPayV2PaymentProcessor>;
    let createProcessor: jest.Mock<AmazonPayV2PaymentProcessor, []>;
    let walletButtonIntegrationService: jest.Mocked<WalletButtonIntegrationService>;

    const externalCheckoutUrl =
        'https://store.example.com/checkout.php?action=set_external_checkout';

    const setLocation = (url: string) => {
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: { href: url, assign: jest.fn() },
        });
    };

    const defaultContainerId = 'amazon-pay-wallet-button';
    const defaultMethodId = 'amazonpayamazonpay';
    const defaultCartId = 'abc123';

    const signedConfig = {
        payloadJSON: '{"webCheckoutDetails":{}}',
        signature: 'signature',
        publicKeyId: 'SANDBOX-PUBLIC-KEY',
    };

    // A serialized PaymentMethod<AmazonPayV2InitializeOptions> as the host page would hand
    // it to the headless button (Base64-encoded, no checkout session required).
    // initializationData.createCheckoutSessionConfig is the server-signed payload sourced
    // upstream from paymentWalletWithInitializationData.
    const paymentMethod = {
        id: 'amazonpay.amazonpay',
        config: { merchantId: 'MERCHANT_ID', testMode: true },
        initializationData: {
            ledgerCurrency: AmazonPayV2LedgerCurrency.USD,
            region: 'us',
            publicKeyId: 'SANDBOX-PUBLIC-KEY',
            createCheckoutSessionConfig: signedConfig,
        },
    };

    const initializationOptions: CheckoutButtonInitializeOptions &
        WithAmazonPayWalletInitializeOptions = {
        methodId: defaultMethodId,
        containerId: defaultContainerId,
        amazonpayamazonpay: {
            cartId: defaultCartId,
            currency: { code: 'USD' },
            initializationData: btoa(JSON.stringify(paymentMethod)),
            estimatedAmount: '100',
            buttonColor: AmazonPayV2ButtonColor.Gold,
        },
    };

    beforeEach(() => {
        processor = {
            initialize: jest.fn().mockResolvedValue(undefined),
            createButton: jest.fn(),
            prepareCheckout: jest.fn(),
            deinitialize: jest.fn().mockResolvedValue(undefined),
        } as unknown as jest.Mocked<AmazonPayV2PaymentProcessor>;

        walletButtonIntegrationService = {
            getRedirectToCheckoutUrl: jest
                .fn()
                .mockResolvedValue({ body: { redirectUrls: { externalCheckoutUrl } } }),
        } as unknown as jest.Mocked<WalletButtonIntegrationService>;

        setLocation('https://store.example.com/cart');

        jest.spyOn(window.history, 'replaceState').mockImplementation(() => undefined);

        createProcessor = jest.fn(() => processor);

        strategy = new AmazonPayWalletStrategy(createProcessor, walletButtonIntegrationService);
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it('throws when methodId is not provided', async () => {
        const options = {
            ...initializationOptions,
            methodId: undefined,
        } as unknown as CheckoutButtonInitializeOptions & WithAmazonPayWalletInitializeOptions;

        await expect(strategy.initialize(options)).rejects.toEqual(
            new InvalidArgumentError(
                'Unable to initialize payment because "options.methodId" argument is not provided.',
            ),
        );
    });

    it('throws when containerId is not provided', async () => {
        const options = {
            ...initializationOptions,
            containerId: undefined,
        } as unknown as CheckoutButtonInitializeOptions & WithAmazonPayWalletInitializeOptions;

        await expect(strategy.initialize(options)).rejects.toEqual(
            new InvalidArgumentError(
                'Unable to initialize payment because "options.containerId" argument is not provided.',
            ),
        );
    });

    it('throws when payment method initializationData cannot be parsed', async () => {
        const options = {
            ...initializationOptions,
            amazonpayamazonpay: {
                ...initializationOptions.amazonpayamazonpay!,
                initializationData: '%%%invalid-base64%%%',
            },
        };

        await expect(strategy.initialize(options)).rejects.toEqual(
            new InvalidArgumentError("Failed to parse payment method 'initializationData'."),
        );
    });

    it('loads the SDK and renders the button without a checkout session', async () => {
        await strategy.initialize(initializationOptions);

        expect(processor.initialize).toHaveBeenCalled();
        expect(processor.createButton).toHaveBeenCalledWith(
            defaultContainerId,
            expect.objectContaining({
                merchantId: 'MERCHANT_ID',
                ledgerCurrency: AmazonPayV2LedgerCurrency.USD,
                placement: 'Cart',
                publicKeyId: 'SANDBOX-PUBLIC-KEY',
                estimatedOrderAmount: { amount: '100', currencyCode: 'USD' },
            }),
        );
    });

    it('binds the decoupled checkout initiation with the signed config', async () => {
        await strategy.initialize(initializationOptions);

        expect(processor.prepareCheckout).toHaveBeenCalledWith(signedConfig);
    });

    const getOptionsWith = (
        method: Record<string, unknown>,
        amazonpayOverrides: Record<string, unknown> = {},
    ): CheckoutButtonInitializeOptions & WithAmazonPayWalletInitializeOptions => ({
        ...initializationOptions,
        amazonpayamazonpay: {
            ...initializationOptions.amazonpayamazonpay!,
            initializationData: btoa(JSON.stringify(method)),
            ...amazonpayOverrides,
        },
    });

    it('throws when the amazonpayamazonpay options are not provided', async () => {
        const options = {
            ...initializationOptions,
            amazonpayamazonpay: undefined,
        };

        await expect(strategy.initialize(options)).rejects.toEqual(
            new InvalidArgumentError(
                'Unable to initialize payment because "options.amazonpayamazonpay" argument is not provided.',
            ),
        );
    });

    it('uses the sandbox flag when the public key id has no environment prefix', async () => {
        await strategy.initialize(
            getOptionsWith({
                ...paymentMethod,
                initializationData: { ...paymentMethod.initializationData, publicKeyId: 'KEY' },
            }),
        );

        const buttonParams = processor.createButton.mock.calls[0][1];

        expect(buttonParams).toEqual(expect.objectContaining({ sandbox: true }));
        expect(buttonParams).not.toHaveProperty('publicKeyId');
    });

    it('does not use the sandbox flag when test mode is off', async () => {
        await strategy.initialize(
            getOptionsWith({
                ...paymentMethod,
                config: { merchantId: 'MERCHANT_ID', testMode: false },
                initializationData: { ...paymentMethod.initializationData, publicKeyId: 'KEY' },
            }),
        );

        expect(processor.createButton).toHaveBeenCalledWith(
            defaultContainerId,
            expect.objectContaining({ sandbox: false }),
        );
    });

    it('uses the public key id when it has an environment prefix', async () => {
        await strategy.initialize(
            getOptionsWith({
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    publicKeyId: 'LIVE-PUBLIC-KEY',
                },
            }),
        );

        const buttonParams = processor.createButton.mock.calls[0][1];

        expect(buttonParams).toEqual(expect.objectContaining({ publicKeyId: 'LIVE-PUBLIC-KEY' }));
        expect(buttonParams).not.toHaveProperty('sandbox');
    });

    it('falls back to the cart currency when the ledger currency is not provided', async () => {
        await strategy.initialize(
            getOptionsWith(
                {
                    ...paymentMethod,
                    initializationData: {
                        ...paymentMethod.initializationData,
                        ledgerCurrency: undefined,
                    },
                },
                { currency: { code: 'GBP' } },
            ),
        );

        expect(processor.createButton).toHaveBeenCalledWith(
            defaultContainerId,
            expect.objectContaining({
                ledgerCurrency: 'GBP',
                estimatedOrderAmount: { amount: '100', currencyCode: 'GBP' },
            }),
        );
    });

    it('renders the gold button by default', async () => {
        await strategy.initialize(getOptionsWith(paymentMethod, { buttonColor: undefined }));

        expect(processor.createButton).toHaveBeenCalledWith(
            defaultContainerId,
            expect.objectContaining({ buttonColor: AmazonPayV2ButtonColor.Gold }),
        );
    });

    it('does not send the estimated order amount when it is not provided', async () => {
        await strategy.initialize(getOptionsWith(paymentMethod, { estimatedAmount: undefined }));

        expect(processor.createButton.mock.calls[0][1]).not.toHaveProperty('estimatedOrderAmount');
    });

    it.each(['payloadJSON', 'signature', 'publicKeyId'])(
        'hides the button when %s of the signed config is missing',
        async (missingField) => {
            const container = document.createElement('div');

            container.id = defaultContainerId;
            document.body.appendChild(container);

            await strategy.initialize(
                getOptionsWith({
                    ...paymentMethod,
                    initializationData: {
                        ...paymentMethod.initializationData,
                        publicKeyId:
                            missingField === 'publicKeyId' ? undefined : 'SANDBOX-PUBLIC-KEY',
                        createCheckoutSessionConfig: {
                            ...signedConfig,
                            [missingField]: undefined,
                        },
                    },
                }),
            );

            expect(processor.initialize).not.toHaveBeenCalled();
            expect(processor.createButton).not.toHaveBeenCalled();
            expect(container.style.display).toBe('none');

            document.body.removeChild(container);
        },
    );

    it('hides the button when the signed config is not provided', async () => {
        await strategy.initialize(
            getOptionsWith({
                ...paymentMethod,
                initializationData: {
                    ...paymentMethod.initializationData,
                    createCheckoutSessionConfig: undefined,
                },
            }),
        );

        expect(processor.createButton).not.toHaveBeenCalled();
        expect(processor.prepareCheckout).not.toHaveBeenCalled();
    });

    it('labels the estimated amount with the cart currency, not the ledger currency', async () => {
        await strategy.initialize(getOptionsWith(paymentMethod, { currency: { code: 'GBP' } }));

        expect(processor.createButton).toHaveBeenCalledWith(
            defaultContainerId,
            expect.objectContaining({
                ledgerCurrency: AmazonPayV2LedgerCurrency.USD,
                estimatedOrderAmount: { amount: '100', currencyCode: 'GBP' },
            }),
        );
    });

    it('creates a processor for every rendered button', async () => {
        const secondProcessor = {
            initialize: jest.fn().mockResolvedValue(undefined),
            createButton: jest.fn(),
            prepareCheckout: jest.fn(),
            deinitialize: jest.fn().mockResolvedValue(undefined),
        } as unknown as jest.Mocked<AmazonPayV2PaymentProcessor>;

        createProcessor.mockReturnValueOnce(processor).mockReturnValueOnce(secondProcessor);

        await strategy.initialize(initializationOptions);
        await strategy.initialize({ ...initializationOptions, containerId: 'second-container' });

        expect(createProcessor).toHaveBeenCalledTimes(2);
        expect(processor.createButton).toHaveBeenCalledWith(defaultContainerId, expect.anything());
        expect(secondProcessor.createButton).toHaveBeenCalledWith(
            'second-container',
            expect.anything(),
        );
        expect(processor.prepareCheckout).toHaveBeenCalledTimes(1);
        expect(secondProcessor.prepareCheckout).toHaveBeenCalledTimes(1);
    });

    it('hides the button when the ledger currency cannot be determined', async () => {
        const container = document.createElement('div');

        container.id = defaultContainerId;
        document.body.appendChild(container);

        await strategy.initialize(
            getOptionsWith(
                {
                    ...paymentMethod,
                    initializationData: {
                        ...paymentMethod.initializationData,
                        ledgerCurrency: undefined,
                    },
                },
                { currency: { code: '' } },
            ),
        );

        expect(processor.createButton).not.toHaveBeenCalled();
        expect(container.style.display).toBe('none');

        document.body.removeChild(container);
    });

    it('does not fail when the container to hide does not exist', async () => {
        await expect(
            strategy.initialize(getOptionsWith({ config: {}, initializationData: {} })),
        ).resolves.toBeUndefined();

        expect(processor.createButton).not.toHaveBeenCalled();
    });

    it('hides the button when required payment method data is missing', async () => {
        const container = document.createElement('div');

        container.id = defaultContainerId;
        document.body.appendChild(container);

        const options = {
            ...initializationOptions,
            amazonpayamazonpay: {
                ...initializationOptions.amazonpayamazonpay!,
                initializationData: btoa(JSON.stringify({ config: {}, initializationData: {} })),
            },
        };

        await strategy.initialize(options);

        expect(processor.createButton).not.toHaveBeenCalled();
        expect(container.style.display).toBe('none');

        document.body.removeChild(container);
    });

    it('does not continue to checkout when the URL has no checkout session id', async () => {
        await strategy.initialize(initializationOptions);

        expect(walletButtonIntegrationService.getRedirectToCheckoutUrl).not.toHaveBeenCalled();
        expect(window.history.replaceState).not.toHaveBeenCalled();
        expect(window.location.assign).not.toHaveBeenCalled();
    });

    describe('when the shopper returns from Amazon', () => {
        beforeEach(() => {
            setLocation(
                'https://store.example.com/cart?foo=bar&amazonCheckoutSessionId=session-1#top',
            );
        });

        it('goes to checkout with the checkout session id', async () => {
            await strategy.initialize(initializationOptions);

            expect(walletButtonIntegrationService.getRedirectToCheckoutUrl).toHaveBeenCalledWith({
                cartEntityId: defaultCartId,
                paymentWalletData: {
                    providerId: 'amazonpay.amazonpay',
                    providerOrderId: 'session-1',
                },
                queryParams: [
                    { key: 'action', value: 'set_external_checkout' },
                    { key: 'provider', value: 'amazonpay' },
                    { key: 'amazonCheckoutSessionId', value: 'session-1' },
                ],
            });
            expect(window.location.assign).toHaveBeenCalledWith(externalCheckoutUrl);
        });

        it('does not render the button', async () => {
            await strategy.initialize(initializationOptions);

            expect(processor.initialize).not.toHaveBeenCalled();
            expect(processor.createButton).not.toHaveBeenCalled();
        });

        it('removes the checkout session id from the URL and keeps the rest', async () => {
            await strategy.initialize(initializationOptions);

            expect(window.history.replaceState).toHaveBeenCalledWith(
                window.history.state,
                '',
                '/cart?foo=bar#top',
            );
        });

        it('renders the button again when the redirect URL is missing', async () => {
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            walletButtonIntegrationService.getRedirectToCheckoutUrl.mockResolvedValue({
                body: { redirectUrls: null },
            } as Awaited<ReturnType<WalletButtonIntegrationService['getRedirectToCheckoutUrl']>>);

            await strategy.initialize(initializationOptions);

            expect(window.location.assign).not.toHaveBeenCalled();
            expect(consoleError).toHaveBeenCalled();
            expect(processor.createButton).toHaveBeenCalled();
        });

        describe('with several containers', () => {
            const secondContainerId = 'second-container';
            let resolveRedirect: (value: unknown) => void;

            type RedirectResponse = Awaited<
                ReturnType<WalletButtonIntegrationService['getRedirectToCheckoutUrl']>
            >;

            const initializeAll = () =>
                Promise.all([
                    strategy.initialize(initializationOptions),
                    strategy.initialize({
                        ...initializationOptions,
                        containerId: secondContainerId,
                    }),
                ]);

            beforeEach(() => {
                // The first call removes the checkout session id from the URL, as in a browser.
                jest.spyOn(window.history, 'replaceState').mockImplementation(
                    (_state, _title, url) => {
                        setLocation(`https://store.example.com${String(url)}`);
                    },
                );

                walletButtonIntegrationService.getRedirectToCheckoutUrl.mockReturnValue(
                    new Promise<RedirectResponse>((resolve) => {
                        resolveRedirect = resolve as (value: unknown) => void;
                    }),
                );
            });

            it('renders none of the buttons while the redirect is pending and after it succeeds', async () => {
                const initialization = initializeAll();

                await Promise.resolve();

                expect(processor.createButton).not.toHaveBeenCalled();

                resolveRedirect({ body: { redirectUrls: { externalCheckoutUrl } } });

                await initialization;

                expect(
                    walletButtonIntegrationService.getRedirectToCheckoutUrl,
                ).toHaveBeenCalledTimes(1);
                expect(processor.createButton).not.toHaveBeenCalled();
                expect(window.location.assign).toHaveBeenCalledTimes(1);
            });

            it('renders every button after the redirect fails', async () => {
                jest.spyOn(console, 'error').mockImplementation(() => undefined);

                const initialization = initializeAll();

                resolveRedirect({ body: { redirectUrls: null } });

                await initialization;

                expect(processor.createButton).toHaveBeenCalledTimes(2);
            });

            it('renders the button on a later initialization once the redirect is over', async () => {
                const initialization = initializeAll();

                resolveRedirect({ body: { redirectUrls: { externalCheckoutUrl } } });

                await initialization;
                await strategy.initialize(initializationOptions);

                expect(processor.createButton).toHaveBeenCalledTimes(1);
            });
        });

        it('renders the button again when the redirect request fails', async () => {
            jest.spyOn(console, 'error').mockImplementation(() => undefined);
            walletButtonIntegrationService.getRedirectToCheckoutUrl.mockRejectedValue(
                new Error('request failed'),
            );

            await strategy.initialize(initializationOptions);

            expect(window.location.assign).not.toHaveBeenCalled();
            expect(processor.createButton).toHaveBeenCalled();
        });
    });

    describe('hidden container', () => {
        const hiddenOptions = () =>
            getOptionsWith({
                config: {},
                initializationData: {},
            });
        let container: HTMLDivElement;

        beforeEach(() => {
            container = document.createElement('div');
            container.id = defaultContainerId;
            container.style.display = 'flex';
            document.body.appendChild(container);
        });

        afterEach(() => {
            document.body.removeChild(container);
        });

        it('is shown again when a later initialization has a valid configuration', async () => {
            await strategy.initialize(hiddenOptions());

            expect(container.style.display).toBe('none');

            await strategy.initialize(initializationOptions);

            expect(container.style.display).toBe('flex');
            expect(processor.createButton).toHaveBeenCalledTimes(1);
        });

        it('gets its original display back on deinitialize', async () => {
            await strategy.initialize(hiddenOptions());
            await strategy.deinitialize();

            expect(container.style.display).toBe('flex');
        });
    });

    describe('when deinitialized during initialization', () => {
        it('does not render the button and disposes the processor while the SDK is loading', async () => {
            let finishLoading!: () => void;

            processor.initialize.mockReturnValue(
                new Promise<void>((resolve) => {
                    finishLoading = resolve;
                }),
            );

            const initialization = strategy.initialize(initializationOptions);

            await strategy.deinitialize();

            finishLoading();
            await initialization;

            expect(processor.createButton).not.toHaveBeenCalled();
            expect(processor.prepareCheckout).not.toHaveBeenCalled();
            expect(processor.deinitialize).toHaveBeenCalledTimes(1);
        });

        it('does not render the button when the redirect fails after the teardown', async () => {
            jest.spyOn(console, 'error').mockImplementation(() => undefined);
            setLocation(
                'https://store.example.com/cart?foo=bar&amazonCheckoutSessionId=session-1#top',
            );

            let failRedirect!: () => void;

            walletButtonIntegrationService.getRedirectToCheckoutUrl.mockReturnValue(
                new Promise((_resolve, reject) => {
                    failRedirect = () => reject(new Error('request failed'));
                }),
            );

            const initialization = strategy.initialize(initializationOptions);

            await strategy.deinitialize();

            failRedirect();
            await initialization;

            expect(processor.initialize).not.toHaveBeenCalled();
            expect(processor.createButton).not.toHaveBeenCalled();
        });

        it('renders the button on an initialization that starts after the teardown', async () => {
            await strategy.deinitialize();
            await strategy.initialize(initializationOptions);

            expect(processor.createButton).toHaveBeenCalledTimes(1);
        });
    });

    describe('#deinitialize()', () => {
        it('deinitializes the processor of every rendered button', async () => {
            await strategy.initialize(initializationOptions);
            await strategy.deinitialize();

            expect(processor.deinitialize).toHaveBeenCalledTimes(1);
        });

        it('removes the button rendered into the container of the host page', async () => {
            const container = document.createElement('div');

            container.id = defaultContainerId;
            container.appendChild(document.createElement('button'));
            document.body.appendChild(container);

            await strategy.initialize(initializationOptions);
            await strategy.deinitialize();

            expect(container.childNodes).toHaveLength(0);

            document.body.removeChild(container);
        });

        it('does nothing when no button was rendered', async () => {
            await expect(strategy.deinitialize()).resolves.toBeUndefined();

            expect(processor.deinitialize).not.toHaveBeenCalled();
        });

        it('does not deinitialize the same button twice', async () => {
            await strategy.initialize(initializationOptions);
            await strategy.deinitialize();
            await strategy.deinitialize();

            expect(processor.deinitialize).toHaveBeenCalledTimes(1);
        });
    });
});
