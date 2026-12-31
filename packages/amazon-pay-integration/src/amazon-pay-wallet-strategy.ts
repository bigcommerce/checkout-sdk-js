import {
    AmazonPayV2ButtonColor,
    AmazonPayV2CheckoutSessionConfig,
    AmazonPayV2InitializeOptions,
    AmazonPayV2LedgerCurrency,
    AmazonPayV2NewButtonParams,
    AmazonPayV2PaymentProcessor,
    AmazonPayV2PayOptions,
    AmazonPayV2Placement,
} from '@bigcommerce/checkout-sdk/amazon-pay-utils';
import {
    CheckoutButtonInitializeOptions,
    CheckoutButtonStrategy,
    InvalidArgumentError,
    PaymentMethod,
    PaymentMethodFailedError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { WalletButtonIntegrationService } from '@bigcommerce/checkout-sdk/wallet-button-integration';

import AmazonPayWalletInitializeOptions, {
    WithAmazonPayWalletInitializeOptions,
} from './amazon-pay-wallet-initialize-options';

const CHECKOUT_SESSION_ID_PARAM = 'amazonCheckoutSessionId';
const AMAZON_PAY_PROVIDER = 'amazonpay';
const AMAZON_PAY_PAYMENT_METHOD_ID = 'amazonpay.amazonpay';

export default class AmazonPayWalletStrategy implements CheckoutButtonStrategy {
    // Every rendered button gets its own processor: the processor keeps only the last rendered
    // button, so one shared instance would bind the checkout of every button to the last one.
    private renderedButtons: Array<{
        containerId: string;
        processor: AmazonPayV2PaymentProcessor;
    }> = [];

    // The wallet initializer initializes all matching containers at once. The first call takes the
    // checkout session id from the URL, so the others must wait for the same redirect result.
    private returnFlow?: Promise<boolean>;

    private hiddenContainers = new Map<string, string>();

    // Grows on every teardown, so an initialization that was waiting for the SDK or for the
    // redirect can tell that the strategy was deinitialized meanwhile and must not render.
    private generation = 0;

    constructor(
        private createAmazonPayV2PaymentProcessor: () => AmazonPayV2PaymentProcessor,
        private walletButtonIntegrationService: WalletButtonIntegrationService,
    ) {}

    async initialize(
        options: CheckoutButtonInitializeOptions & WithAmazonPayWalletInitializeOptions,
    ): Promise<void> {
        const { amazonpayamazonpay, containerId, methodId } = options;

        if (!methodId) {
            throw new InvalidArgumentError(
                'Unable to initialize payment because "options.methodId" argument is not provided.',
            );
        }

        if (!containerId) {
            throw new InvalidArgumentError(
                'Unable to initialize payment because "options.containerId" argument is not provided.',
            );
        }

        if (!amazonpayamazonpay) {
            throw new InvalidArgumentError(
                'Unable to initialize payment because "options.amazonpayamazonpay" argument is not provided.',
            );
        }

        let paymentMethod: PaymentMethod<AmazonPayV2InitializeOptions>;

        try {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            paymentMethod = JSON.parse(atob(amazonpayamazonpay.initializationData));
        } catch {
            throw new InvalidArgumentError("Failed to parse payment method 'initializationData'.");
        }

        // Remember the current teardown counter to detect `deinitialize()` during the awaits below.
        const generation = this.generation;
        const checkoutSessionId = this.consumeReturnedCheckoutSessionId();

        // Amazon sends the shopper back to the cart page with the checkout session after the
        // review. The button must not be rendered again, the shopper continues to checkout.
        if (checkoutSessionId) {
            this.returnFlow = this.continueToCheckout(
                amazonpayamazonpay.cartId,
                checkoutSessionId,
            ).finally(() => {
                this.returnFlow = undefined;
            });
        }

        if (this.returnFlow && (await this.returnFlow)) {
            return;
        }

        if (generation !== this.generation) {
            return;
        }

        const buttonConfig = this.getButtonConfig(amazonpayamazonpay, paymentMethod);

        // Without a merchant id, a ledger currency or the signed config the button could not
        // start a checkout, so it is not rendered at all.
        if (!buttonConfig) {
            this.removeElement(containerId);

            return;
        }

        this.restoreElement(containerId);

        const processor = this.createAmazonPayV2PaymentProcessor();

        await processor.initialize(paymentMethod);

        if (generation !== this.generation) {
            await processor.deinitialize();

            return;
        }

        processor.createButton(containerId, buttonConfig.buttonParams);
        processor.prepareCheckout(buttonConfig.signedConfig);

        this.renderedButtons.push({ containerId, processor });
    }

    async deinitialize(): Promise<void> {
        const renderedButtons = this.renderedButtons;

        this.generation += 1;

        this.renderedButtons = [];

        [...this.hiddenContainers.keys()].forEach((containerId) =>
            this.restoreElement(containerId),
        );

        await Promise.all(
            renderedButtons.map(({ containerId, processor }) => {
                // The processor removes only its own wrapper, not the button rendered by the
                // Amazon Pay SDK into the container of the host page.
                this.clearElement(containerId);

                return processor.deinitialize();
            }),
        );
    }

    /**
     * Reads the checkout session id from the page URL and removes it, so that going back or
     * restoring the page from the bfcache does not start the redirect again.
     */
    private consumeReturnedCheckoutSessionId(): string | undefined {
        const url = new URL(window.location.href);
        const checkoutSessionId = url.searchParams.get(CHECKOUT_SESSION_ID_PARAM);

        if (!checkoutSessionId) {
            return undefined;
        }

        url.searchParams.delete(CHECKOUT_SESSION_ID_PARAM);
        window.history.replaceState(
            window.history.state,
            '',
            `${url.pathname}${url.search}${url.hash}`,
        );

        return checkoutSessionId;
    }

    /**
     * Sends the shopper to checkout, where the checkout session is resolved on the server.
     * Resolves to `false` when that is not possible, so the caller renders the button again
     * and the shopper can retry.
     */
    private async continueToCheckout(cartId: string, checkoutSessionId: string): Promise<boolean> {
        try {
            const response = await this.walletButtonIntegrationService.getRedirectToCheckoutUrl({
                cartEntityId: cartId,
                paymentWalletData: {
                    providerId: AMAZON_PAY_PAYMENT_METHOD_ID,
                    providerOrderId: checkoutSessionId,
                },
                queryParams: [
                    { key: 'action', value: 'set_external_checkout' },
                    { key: 'provider', value: AMAZON_PAY_PROVIDER },
                    { key: CHECKOUT_SESSION_ID_PARAM, value: checkoutSessionId },
                ],
            });

            const externalCheckoutUrl = response.body.redirectUrls?.externalCheckoutUrl;

            if (!externalCheckoutUrl) {
                throw new PaymentMethodFailedError(
                    'Unable to continue to checkout because the checkout redirect URL is missing.',
                );
            }

            window.location.assign(externalCheckoutUrl);

            return true;
        } catch (error) {
            // eslint-disable-next-line no-console
            console.error('Amazon Pay: unable to continue to checkout', error);

            return false;
        }
    }

    private getButtonConfig(
        amazonpay: AmazonPayWalletInitializeOptions,
        paymentMethod: PaymentMethod<AmazonPayV2InitializeOptions>,
    ):
        | {
              buttonParams: AmazonPayV2NewButtonParams;
              signedConfig: Required<AmazonPayV2CheckoutSessionConfig>;
          }
        | undefined {
        const { config, initializationData } = paymentMethod;
        const merchantId = config?.merchantId;
        // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
        const cartCurrency = amazonpay.currency.code as AmazonPayV2LedgerCurrency;
        const ledgerCurrency = initializationData?.ledgerCurrency || cartCurrency;
        const signedConfig = this.getRequiredCheckoutSessionConfig(initializationData);

        if (!merchantId || !ledgerCurrency || !signedConfig) {
            return undefined;
        }

        const publicKeyId = initializationData?.publicKeyId ?? '';
        const isEnvironmentSpecific = /^(SANDBOX|LIVE)/.test(publicKeyId);

        return {
            signedConfig,
            buttonParams: {
                merchantId,
                ledgerCurrency,
                checkoutLanguage: initializationData?.checkoutLanguage,
                productType: AmazonPayV2PayOptions.PayAndShip,
                placement: AmazonPayV2Placement.Cart,
                buttonColor: amazonpay.buttonColor ?? AmazonPayV2ButtonColor.Gold,
                // Amazon Pay ignores `sandbox` when `publicKeyId` carries an env prefix.
                ...(isEnvironmentSpecific
                    ? { publicKeyId }
                    : { sandbox: Boolean(config?.testMode) }),
                // The estimated amount is in the currency of the cart, not of the ledger.
                ...(amazonpay.estimatedAmount &&
                    cartCurrency && {
                        estimatedOrderAmount: {
                            amount: amazonpay.estimatedAmount,
                            currencyCode: cartCurrency,
                        },
                    }),
            },
        };
    }

    private getRequiredCheckoutSessionConfig(
        initializationData?: AmazonPayV2InitializeOptions,
    ): Required<AmazonPayV2CheckoutSessionConfig> | undefined {
        const config = initializationData?.createCheckoutSessionConfig;

        if (!config?.payloadJSON || !config.signature || !initializationData?.publicKeyId) {
            return undefined;
        }

        return {
            payloadJSON: config.payloadJSON,
            signature: config.signature,
            publicKeyId: initializationData.publicKeyId,
        };
    }

    private clearElement(elementId: string): void {
        const element = document.getElementById(elementId);

        while (element?.firstChild) {
            element.removeChild(element.firstChild);
        }
    }

    private removeElement(elementId: string): void {
        const element = document.getElementById(elementId);

        if (element) {
            if (!this.hiddenContainers.has(elementId)) {
                this.hiddenContainers.set(elementId, element.style.display);
            }

            element.style.display = 'none';
        }
    }

    private restoreElement(elementId: string): void {
        const display = this.hiddenContainers.get(elementId);

        if (display === undefined) {
            return;
        }

        this.hiddenContainers.delete(elementId);

        const element = document.getElementById(elementId);

        if (element) {
            element.style.display = display;
        }
    }
}
