import { ScriptLoader } from '@bigcommerce/script-loader';

import {
    MissingDataError,
    MissingDataErrorType,
    PaymentMethod,
    PaymentMethodClientUnavailableError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';

import { PayPalSdkNamespace } from './paypal-constants';
import {
    FundingType,
    PayPalApmSdk,
    PayPalFastlaneSdk,
    PayPalGooglePayInitializationData,
    PayPalGooglePaySdk,
    PayPalHostWindow,
    PayPalInitializationData,
    PayPalMessagesSdk,
    PayPalSDK,
    PayPalSdkComponents,
    PayPalSdkConfig,
} from './paypal-types';
import {
    getPayPalSdkModule,
    isBigCommercePaymentsMethod,
    transformLocaleToPayPalFormat,
} from './utils';

/**
 * The BigCommerce Payments SDKs that are loaded again when the shopper changes the currency they pay in
 */
type BigCommercePaymentsSdkNamespace =
    | PayPalSdkNamespace.BigCommercePaymentsPayPalSDK
    | PayPalSdkNamespace.BigCommercePaymentsFastlaneSdk
    | PayPalSdkNamespace.BigCommercePaymentsApms;

type BigCommercePaymentsSdk = NonNullable<PayPalHostWindow[BigCommercePaymentsSdkNamespace]>;

export interface PayPalSdkLoadOptions {
    clientMetadataId?: string;
    // The currency of an SDK loaded outside of this loader, see recordExternalBigCommercePaymentsSdk
    cartCurrencyCode?: string;
}

export default class PayPalSdkScriptLoader {
    // Set by the load whose script created the SDK; a repeat load of a cached URL doesn't re-run the script.
    private static clientMetadataIds = new WeakMap<PayPalSDK, string | undefined>();

    // The script loader doesn't run a URL it loaded before, so these records keep the currency
    // of each BigCommerce Payments SDK and the SDK each URL created.
    // Static, because each strategy has its own loader instance.
    private static sdkCurrencies = new WeakMap<object, string>();
    private static sdkByScriptSrc = new Map<string, BigCommercePaymentsSdk>();
    private static externalSdkByCurrency = new Map<string, BigCommercePaymentsSdk>();

    private window: PayPalHostWindow;

    constructor(private scriptLoader: ScriptLoader) {
        this.window = window;
    }

    async getPayPalSDK(
        paymentMethod: PaymentMethod<PayPalInitializationData>,
        currencyCode: string,
        storeLanguage: string | undefined,
        initializesOnCheckoutPage?: boolean,
        forceLoad?: boolean,
        { clientMetadataId, cartCurrencyCode = currencyCode }: PayPalSdkLoadOptions = {},
    ): Promise<PayPalSDK> {
        const getConfig = () =>
            this.getPayPalSdkScriptConfigOrThrow(
                paymentMethod,
                currencyCode,
                storeLanguage,
                initializesOnCheckoutPage,
                clientMetadataId,
            );

        if (isBigCommercePaymentsMethod(paymentMethod)) {
            const { clientMetadataIds } = PayPalSdkScriptLoader;
            const sdkBeforeLoad = getPayPalSdkModule(
                PayPalSdkNamespace.BigCommercePaymentsPayPalSDK,
            );

            // An SDK that is not recorded was loaded outside of this loader, without the id
            if (sdkBeforeLoad && !clientMetadataIds.has(sdkBeforeLoad)) {
                clientMetadataIds.set(sdkBeforeLoad, undefined);
            }

            const bigCommercePaymentsSdk = await this.loadBigCommercePaymentsSdk(
                PayPalSdkNamespace.BigCommercePaymentsPayPalSDK,
                currencyCode,
                cartCurrencyCode,
                getConfig,
                forceLoad,
            );

            if (!clientMetadataIds.has(bigCommercePaymentsSdk)) {
                clientMetadataIds.set(bigCommercePaymentsSdk, clientMetadataId);
            }

            return bigCommercePaymentsSdk;
        }

        if (!getPayPalSdkModule(PayPalSdkNamespace.PayPal) || forceLoad) {
            await this.loadPayPalSdk(getConfig());
        }

        const paypalSdk = getPayPalSdkModule(PayPalSdkNamespace.PayPal);

        if (!paypalSdk) {
            throw new PaymentMethodClientUnavailableError();
        }

        return paypalSdk;
    }

    getClientMetadataId(paypalSdk: PayPalSDK): string | undefined {
        return PayPalSdkScriptLoader.clientMetadataIds.get(paypalSdk);
    }

    async getPayPalFastlaneSdk(
        paymentMethod: PaymentMethod<PayPalInitializationData>,
        currencyCode: string,
        sessionId: string,
        storeLanguage: string | undefined,
        cartCurrencyCode: string = currencyCode,
    ): Promise<PayPalFastlaneSdk> {
        if (isBigCommercePaymentsMethod(paymentMethod)) {
            const sdkBeforeLoad = this.window.bigCommercePaymentsFastlaneSdk;
            const paypalFastlaneSdk = await this.loadBigCommercePaymentsSdk(
                PayPalSdkNamespace.BigCommercePaymentsFastlaneSdk,
                currencyCode,
                cartCurrencyCode,
                () =>
                    this.getPayPalFastlaneSdkConfiguration(
                        paymentMethod,
                        currencyCode,
                        sessionId,
                        storeLanguage,
                    ),
            );

            // The Fastlane instance of the previous SDK can not be used with the new one
            if (paypalFastlaneSdk !== sdkBeforeLoad) {
                this.window.bigCommercePaymentsFastlane = undefined;
            }

            return paypalFastlaneSdk;
        }

        if (!this.window.paypalFastlaneSdk) {
            const config = this.getPayPalFastlaneSdkConfiguration(
                paymentMethod,
                currencyCode,
                sessionId,
                storeLanguage,
            );

            await this.loadPayPalSdk(config);

            if (!this.window.paypalFastlaneSdk) {
                throw new PaymentMethodClientUnavailableError();
            }
        }

        return this.window.paypalFastlaneSdk;
    }

    async getPayPalGooglePaySdk(
        paymentMethod: PaymentMethod<PayPalGooglePayInitializationData>,
        currencyCode: string,
        storeLanguage: string | undefined,
        initializesOnCheckoutPage?: boolean,
        forceLoad?: boolean,
    ): Promise<PayPalGooglePaySdk> {
        const namespace = isBigCommercePaymentsMethod(paymentMethod)
            ? PayPalSdkNamespace.BigCommercePaymentsGooglePay
            : PayPalSdkNamespace.PayPalGooglePay;

        if (!getPayPalSdkModule(namespace) || forceLoad) {
            const paypalSdkScriptConfig = this.getPayPalGooglePaySdkScriptConfigOrThrow(
                paymentMethod,
                currencyCode,
                storeLanguage,
                namespace,
                initializesOnCheckoutPage,
            );

            await this.loadPayPalSdk(paypalSdkScriptConfig);
        }

        const paypalGooglePaySdk = getPayPalSdkModule(namespace);

        if (!paypalGooglePaySdk) {
            throw new PaymentMethodClientUnavailableError();
        }

        return paypalGooglePaySdk;
    }

    async getPayPalApmsSdk(
        paymentMethod: PaymentMethod<PayPalInitializationData>,
        currencyCode: string,
        storeLanguage: string | undefined,
    ): Promise<PayPalApmSdk> {
        if (isBigCommercePaymentsMethod(paymentMethod)) {
            return this.loadBigCommercePaymentsSdk(
                PayPalSdkNamespace.BigCommercePaymentsApms,
                currencyCode,
                currencyCode,
                () => this.getPayPalApmSdkConfiguration(paymentMethod, currencyCode, storeLanguage),
            );
        }

        if (!this.window.paypalApms) {
            const config = this.getPayPalApmSdkConfiguration(
                paymentMethod,
                currencyCode,
                storeLanguage,
            );

            await this.loadPayPalSdk(config);

            if (!this.window.paypalApms) {
                throw new PaymentMethodClientUnavailableError();
            }
        }

        return this.window.paypalApms;
    }

    async getPayPalMessages(
        paymentMethod: PaymentMethod<PayPalInitializationData>,
        currencyCode: string,
        storeLanguage: string | undefined,
    ): Promise<PayPalMessagesSdk> {
        if (!this.window.paypalMessages) {
            const paypalSdkMessagesConfig = this.getPayPalSdkMessagesConfiguration(
                paymentMethod,
                currencyCode,
                storeLanguage,
            );

            await this.loadPayPalSdk(paypalSdkMessagesConfig);
        }

        if (!this.window.paypalMessages) {
            throw new PaymentMethodClientUnavailableError();
        }

        return this.window.paypalMessages;
    }

    /**
     *
     * Loads a BigCommerce Payments SDK when there is none in the requested currency on the page,
     * or switches back to the one loaded before
     *
     */
    private async loadBigCommercePaymentsSdk<K extends BigCommercePaymentsSdkNamespace>(
        namespace: K,
        currencyCode: string,
        cartCurrencyCode: string,
        getConfig: () => PayPalSdkConfig,
        forceLoad?: boolean,
    ): Promise<NonNullable<PayPalHostWindow[K]>> {
        this.recordExternalBigCommercePaymentsSdk(namespace, cartCurrencyCode);

        if (forceLoad || this.shouldLoadBigCommercePaymentsSdk(namespace, currencyCode)) {
            const sdkBeforeLoad = getPayPalSdkModule(namespace);
            const scriptSrc = await this.loadPayPalSdk(getConfig());

            this.settleLoadedBigCommercePaymentsSdk(
                namespace,
                scriptSrc,
                sdkBeforeLoad,
                currencyCode,
            );
        }

        const paypalSdk = getPayPalSdkModule(namespace);

        if (!paypalSdk) {
            throw new PaymentMethodClientUnavailableError();
        }

        return paypalSdk;
    }

    /**
     *
     * An SDK that is not recorded was put on the page by the loaders of the BigCommerce Payments packages
     * (the customer and the shipping steps), which always load it in the cart currency
     *
     */
    private recordExternalBigCommercePaymentsSdk(
        namespace: BigCommercePaymentsSdkNamespace,
        cartCurrencyCode: string,
    ): void {
        const { sdkCurrencies, externalSdkByCurrency } = PayPalSdkScriptLoader;
        const sdkOnPage = getPayPalSdkModule(namespace);

        if (sdkOnPage && !sdkCurrencies.has(sdkOnPage)) {
            sdkCurrencies.set(sdkOnPage, cartCurrencyCode);
            externalSdkByCurrency.set(
                this.getExternalSdkKey(namespace, cartCurrencyCode),
                sdkOnPage,
            );
        }
    }

    private shouldLoadBigCommercePaymentsSdk(
        namespace: BigCommercePaymentsSdkNamespace,
        currencyCode: string,
    ): boolean {
        const sdkOnPage = getPayPalSdkModule(namespace);

        return !sdkOnPage || PayPalSdkScriptLoader.sdkCurrencies.get(sdkOnPage) !== currencyCode;
    }

    /**
     *
     * Called right after a script load: leaves the SDK this load should use on the page and records
     * which URL created it and in which currency
     *
     */
    private settleLoadedBigCommercePaymentsSdk(
        namespace: BigCommercePaymentsSdkNamespace,
        scriptSrc: string,
        sdkBeforeLoad: object | undefined,
        currencyCode: string,
    ): void {
        const { sdkCurrencies, sdkByScriptSrc, externalSdkByCurrency } = PayPalSdkScriptLoader;
        const sdkOnPage = getPayPalSdkModule(namespace);
        // Loads can overlap, so an SDK that replaced the earlier one is not always this load's.
        // The load resolves right after its script runs: an SDK no load has recorded yet
        // is the one this script created. A recorded one was put there by an overlapping load.
        const isCreatedByThisLoad =
            !!sdkOnPage && sdkOnPage !== sdkBeforeLoad && !sdkCurrencies.has(sdkOnPage);

        if (isCreatedByThisLoad) {
            sdkByScriptSrc.set(scriptSrc, sdkOnPage);
            sdkCurrencies.set(sdkOnPage, currencyCode);

            return;
        }

        // A URL loaded before is not run again: switch back to the SDK it created
        const sdkLoadedBefore =
            sdkByScriptSrc.get(scriptSrc) ||
            externalSdkByCurrency.get(this.getExternalSdkKey(namespace, currencyCode));

        if (sdkLoadedBefore) {
            Object.assign(this.window, { [namespace]: sdkLoadedBefore });
        } else if (sdkOnPage && sdkCurrencies.get(sdkOnPage) !== currencyCode) {
            // The script created nothing, and the SDK on the page is in another currency: don't hand it back
            throw new PaymentMethodClientUnavailableError();
        }
    }

    private getExternalSdkKey(
        namespace: BigCommercePaymentsSdkNamespace,
        currencyCode: string,
    ): string {
        return `${namespace}:${currencyCode}`;
    }

    /**
     *
     *  loadPayPalSdk is a paypal sdk script loader
     *  which loads paypal sdk based on provided configuration
     *
     */
    private async loadPayPalSdk({ options, attributes }: PayPalSdkConfig): Promise<string> {
        const scriptOptions = this.transformConfig<PayPalSdkConfig['options']>(options);
        const scriptAttributes = this.transformConfig<PayPalSdkConfig['attributes']>(attributes);

        const paypalSdkUrl = 'https://www.paypal.com/sdk/js';
        const scriptQuery = new URLSearchParams(scriptOptions).toString();
        const scriptSrc = `${paypalSdkUrl}?${scriptQuery}`;

        await this.scriptLoader.loadScript(scriptSrc, {
            async: true,
            attributes: scriptAttributes,
        });

        return scriptSrc;
    }

    /**
     *
     * Configurations section
     *
     */
    private getPayPalSdkScriptConfigOrThrow(
        paymentMethod: PaymentMethod<PayPalInitializationData>,
        currencyCode: string,
        storeLanguage: string | undefined,
        initializesOnCheckoutPage = true,
        clientMetadataId?: string,
    ): PayPalSdkConfig {
        const { id, clientToken, initializationData } = paymentMethod;

        if (!initializationData || !initializationData.clientId) {
            throw new MissingDataError(MissingDataErrorType.MissingPaymentMethod);
        }

        const {
            intent,
            clientId,
            merchantId,
            buyerCountry,
            attributionId,
            isVenmoEnabled,
            isHostedCheckoutEnabled,
            isPayPalCreditAvailable,
            isDeveloperModeApplicable,
            // eslint-disable-next-line @typescript-eslint/no-useless-default-assignment
            availableAlternativePaymentMethods = [],
            // eslint-disable-next-line @typescript-eslint/no-useless-default-assignment
            enabledAlternativePaymentMethods = [],
            isGooglePayEnabled,
        } = initializationData;

        const commit = isHostedCheckoutEnabled || initializesOnCheckoutPage;

        const shouldEnableCard =
            id === 'paypalcommercecreditcards' || id === 'bigcommerce_payments_creditcards';
        const enableCardFunding = shouldEnableCard ? ['card'] : [];
        const disableCardFunding = !shouldEnableCard ? ['card'] : [];

        const enableCreditFunding = isPayPalCreditAvailable ? ['credit', 'paylater'] : [];
        const disableCreditFunding = !isPayPalCreditAvailable ? ['credit', 'paylater'] : [];

        const enableVenmoFunding = isVenmoEnabled ? ['venmo'] : [];
        const disableVenmoFunding = !isVenmoEnabled ? ['venmo'] : [];
        const disableAPMsFunding = availableAlternativePaymentMethods.filter(
            (apm: string) => !enabledAlternativePaymentMethods.includes(apm),
        );
        const googlePayComponent: PayPalSdkComponents = isGooglePayEnabled ? ['googlepay'] : [];
        const cardFieldsComponent: PayPalSdkComponents = initializesOnCheckoutPage
            ? ['card-fields']
            : [];
        const disableFunding: FundingType = this.filterFundingOptions([
            ...disableCardFunding,
            ...disableCreditFunding,
            ...disableVenmoFunding,
            ...disableAPMsFunding,
        ]);
        const enableFunding: FundingType = this.filterFundingOptions([
            ...enableCardFunding,
            ...enableCreditFunding,
            ...enableVenmoFunding,
            ...enabledAlternativePaymentMethods,
        ]);

        const locale = transformLocaleToPayPalFormat(storeLanguage);

        return {
            options: {
                'client-id': clientId,
                'merchant-id': merchantId,
                'enable-funding': enableFunding.length > 0 ? enableFunding : undefined,
                'disable-funding': disableFunding.length > 0 ? disableFunding : undefined,
                commit,
                components: [
                    'buttons',
                    'hosted-fields',
                    'payment-fields',
                    'legal',
                    ...googlePayComponent,
                    ...cardFieldsComponent,
                ],
                currency: currencyCode,
                intent,
                ...(isDeveloperModeApplicable && { 'buyer-country': buyerCountry }),
                ...(locale && { locale }),
            },
            attributes: {
                'data-partner-attribution-id': attributionId,
                'data-client-token': clientToken,
                ...(clientMetadataId && { 'data-client-metadata-id': clientMetadataId }),
                ...(isBigCommercePaymentsMethod(paymentMethod) && {
                    'data-namespace': PayPalSdkNamespace.BigCommercePaymentsPayPalSDK,
                }),
            },
        };
    }

    private getPayPalFastlaneSdkConfiguration(
        paymentMethod: PaymentMethod<PayPalInitializationData>,
        currencyCode: string,
        sessionId: string,
        storeLanguage: string | undefined,
    ): PayPalSdkConfig {
        const { clientToken, initializationData } = paymentMethod;

        if (!initializationData || !initializationData.clientId) {
            throw new MissingDataError(MissingDataErrorType.MissingPaymentMethod);
        }

        const { intent, clientId, merchantId, attributionId } = initializationData;
        const isBigCommercePayments = isBigCommercePaymentsMethod(paymentMethod);

        const locale = transformLocaleToPayPalFormat(storeLanguage);

        return {
            options: {
                'client-id': clientId,
                'merchant-id': merchantId,
                commit: true,
                components: isBigCommercePayments
                    ? ['fastlane', 'three-domain-secure']
                    : [
                          'fastlane',
                          'buttons',
                          'payment-fields',
                          'hosted-fields',
                          'three-domain-secure',
                      ],
                currency: currencyCode,
                ...(locale && { locale }),
                intent,
            },
            attributes: {
                'data-client-metadata-id': sessionId.replace(/-/g, ''),
                'data-namespace': isBigCommercePayments
                    ? PayPalSdkNamespace.BigCommercePaymentsFastlaneSdk
                    : PayPalSdkNamespace.PayPalFastlaneSdk,
                'data-partner-attribution-id': attributionId,
                'data-sdk-client-token': clientToken,
            },
        };
    }

    private getPayPalGooglePaySdkScriptConfigOrThrow(
        paymentMethod: PaymentMethod<PayPalGooglePayInitializationData>,
        currencyCode: string,
        storeLanguage: string | undefined,
        namespace:
            | PayPalSdkNamespace.PayPalGooglePay
            | PayPalSdkNamespace.BigCommercePaymentsGooglePay,
        initializesOnCheckoutPage = true,
    ): PayPalSdkConfig {
        const { clientToken, initializationData } = paymentMethod;

        if (!initializationData || !initializationData.clientId) {
            throw new MissingDataError(MissingDataErrorType.MissingPaymentMethod);
        }

        const {
            intent,
            clientId,
            merchantId,
            buyerCountry,
            attributionId,
            isHostedCheckoutEnabled,
            isDeveloperModeApplicable,
        } = initializationData;

        const commit = isHostedCheckoutEnabled || initializesOnCheckoutPage;

        const locale = transformLocaleToPayPalFormat(storeLanguage);

        return {
            options: {
                'client-id': clientId,
                'merchant-id': merchantId,
                commit,
                components: ['googlepay'],
                currency: currencyCode,
                intent,
                ...(isDeveloperModeApplicable && { 'buyer-country': buyerCountry }),
                ...(locale && { locale }),
            },
            attributes: {
                'data-partner-attribution-id': attributionId,
                'data-client-token': clientToken,
                'data-namespace': namespace,
            },
        };
    }

    private getPayPalApmSdkConfiguration(
        paymentMethod: PaymentMethod<PayPalInitializationData>,
        currencyCode: string,
        storeLanguage: string | undefined,
    ): PayPalSdkConfig {
        const { initializationData } = paymentMethod;

        if (!initializationData || !initializationData.clientId) {
            throw new MissingDataError(MissingDataErrorType.MissingPaymentMethod);
        }

        const {
            intent,
            clientId,
            merchantId,
            buyerCountry,
            attributionId,
            isDeveloperModeApplicable,
            // eslint-disable-next-line @typescript-eslint/no-useless-default-assignment
            availableAlternativePaymentMethods = [],
            // eslint-disable-next-line @typescript-eslint/no-useless-default-assignment
            enabledAlternativePaymentMethods = [],
        } = initializationData;

        const enableAPMsFunding = this.filterFundingOptions(enabledAlternativePaymentMethods);
        const disableAPMsFunding = this.filterFundingOptions(
            availableAlternativePaymentMethods.filter(
                (apm: string) => !enabledAlternativePaymentMethods.includes(apm),
            ),
        );

        const locale = transformLocaleToPayPalFormat(storeLanguage);

        return {
            options: {
                'client-id': clientId,
                'merchant-id': merchantId,
                'enable-funding': enableAPMsFunding.length > 0 ? enableAPMsFunding : undefined,
                'disable-funding': disableAPMsFunding.length > 0 ? disableAPMsFunding : undefined,
                commit: true,
                components: ['buttons', 'payment-fields'],
                currency: currencyCode,
                intent,
                ...(isDeveloperModeApplicable && { 'buyer-country': buyerCountry }),
                ...(locale && { locale }),
            },
            attributes: {
                'data-partner-attribution-id': attributionId,
                'data-namespace': isBigCommercePaymentsMethod(paymentMethod)
                    ? PayPalSdkNamespace.BigCommercePaymentsApms
                    : PayPalSdkNamespace.PayPalApms,
            },
        };
    }

    private getPayPalSdkMessagesConfiguration(
        paymentMethod: PaymentMethod<PayPalInitializationData>,
        currencyCode: string,
        storeLanguage: string | undefined,
    ): PayPalSdkConfig {
        const { initializationData } = paymentMethod;

        if (!initializationData || !initializationData.clientId) {
            throw new MissingDataError(MissingDataErrorType.MissingPaymentMethod);
        }

        const { clientId, merchantId, attributionId, isDeveloperModeApplicable, buyerCountry } =
            initializationData;

        const locale = transformLocaleToPayPalFormat(storeLanguage);

        return {
            options: {
                'client-id': clientId,
                'merchant-id': merchantId,
                components: ['messages'],
                currency: currencyCode,
                ...(isDeveloperModeApplicable && { 'buyer-country': buyerCountry }),
                ...(locale && { locale }),
            },
            attributes: {
                'data-namespace': PayPalSdkNamespace.PayPalMessages,
                'data-partner-attribution-id': attributionId,
            },
        };
    }

    /**
     *
     * Utils methods
     *
     */
    private filterFundingOptions(fundingOptions: FundingType | undefined): FundingType {
        const unsupportedFundingTypes = ['klarna', 'afterpay'];

        if (!fundingOptions) {
            return [];
        }

        return fundingOptions.filter(
            (fundingOption) => !unsupportedFundingTypes.includes(fundingOption),
        );
    }

    private transformConfig<T extends Record<string, unknown>>(config: T): Record<string, string> {
        let transformedConfig = {};

        const keys = Object.keys(config) as Array<keyof T>;

        keys.forEach((key) => {
            const value = config[key];

            if (
                value === undefined ||
                value === null ||
                value === '' ||
                (Array.isArray(value) && value.length === 0)
            ) {
                return;
            }

            transformedConfig = {
                ...transformedConfig,
                [key]: Array.isArray(value) ? value.join(',') : value,
            };
        });

        return transformedConfig;
    }
}
