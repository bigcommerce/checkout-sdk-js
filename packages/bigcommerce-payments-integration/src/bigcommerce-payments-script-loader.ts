import { ScriptLoader } from '@bigcommerce/script-loader';

import {
    MissingDataError,
    MissingDataErrorType,
    PaymentMethod,
    PaymentMethodClientUnavailableError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import { transformLocaleToPayPalFormat } from '@bigcommerce/checkout-sdk/paypal-utils';

import {
    BigCommercePaymentsHostWindow,
    BigCommercePaymentsInitializationData,
    BigCommercePaymentsScriptParams,
    ComponentsScriptType,
    FundingType,
    PayPalSDK,
} from './bigcommerce-payments-types';

export default class BigCommercePaymentsScriptLoader {
    // Set by the load whose script created the SDK; a repeat load of a cached URL doesn't re-run the script.
    private static clientMetadataIds = new WeakMap<PayPalSDK, string | undefined>();

    // The SDK charges in the currency it was loaded with, and a shopper can switch currency at checkout.
    // The script loader caches scripts by URL, so a URL it loaded before is not run again, even on a
    // forced load: keep the SDK each URL created to switch back to it.
    private static sdkCurrencies = new WeakMap<PayPalSDK, string>();
    private static sdkByScriptSrc = new Map<string, PayPalSDK>();

    private window: BigCommercePaymentsHostWindow;

    constructor(private scriptLoader: ScriptLoader) {
        this.window = window;
    }

    async getPayPalSDK(
        paymentMethod: PaymentMethod<BigCommercePaymentsInitializationData>,
        currencyCode: string,
        initializesOnCheckoutPage?: boolean,
        forceLoad?: boolean,
        clientMetadataId?: string,
        storeLanguage?: string,
    ): Promise<PayPalSDK> {
        const paypalSdkScriptConfig = this.getPayPalSdkScriptConfigOrThrow(
            paymentMethod,
            currencyCode,
            initializesOnCheckoutPage,
            clientMetadataId,
            storeLanguage,
        );

        return this.loadPayPalSDK(paypalSdkScriptConfig, forceLoad);
    }

    getClientMetadataId(paypalSdk: PayPalSDK): string | undefined {
        return BigCommercePaymentsScriptLoader.clientMetadataIds.get(paypalSdk);
    }

    private async loadPayPalSDK(
        paypalSdkScriptConfig: BigCommercePaymentsScriptParams,
        forceLoad = false,
    ): Promise<PayPalSDK> {
        const currencyCode = paypalSdkScriptConfig.options.currency;
        const currentSdk = this.window.bigCommercePaymentsPayPalSDK;
        const currentSdkCurrency = currentSdk
            ? BigCommercePaymentsScriptLoader.sdkCurrencies.get(currentSdk)
            : undefined;
        const isOtherCurrency =
            currentSdkCurrency !== undefined && currentSdkCurrency !== currencyCode;
        // An SDK another loader created has no known currency: load it again to be sure
        const isUnknownCurrency = !!currentSdk && currentSdkCurrency === undefined;

        if (
            !this.window.bigCommercePaymentsPayPalSDK ||
            forceLoad ||
            isOtherCurrency ||
            isUnknownCurrency
        ) {
            const options = this.transformConfig<BigCommercePaymentsScriptParams['options']>(
                paypalSdkScriptConfig.options,
            );
            const attributes = this.transformConfig<BigCommercePaymentsScriptParams['attributes']>(
                paypalSdkScriptConfig.attributes,
            );

            const paypalSdkUrl = 'https://www.paypal.com/sdk/js';
            const scriptQuery = new URLSearchParams(options).toString();
            const scriptSrc = `${paypalSdkUrl}?${scriptQuery}`;

            await this.scriptLoader.loadScript(scriptSrc, { async: true, attributes });

            const loadedSdk = this.settleLoadedSdk(scriptSrc, currentSdk, currencyCode);

            if (loadedSdk && !BigCommercePaymentsScriptLoader.clientMetadataIds.has(loadedSdk)) {
                BigCommercePaymentsScriptLoader.clientMetadataIds.set(
                    loadedSdk,
                    attributes['data-client-metadata-id'],
                );
            }
        }

        if (!this.window.bigCommercePaymentsPayPalSDK) {
            throw new PaymentMethodClientUnavailableError();
        }

        return this.window.bigCommercePaymentsPayPalSDK;
    }

    /**
     * Called right after a script load: leaves the SDK this load should use on the page,
     * records which URL created it and in which currency, and returns it.
     */
    private settleLoadedSdk(
        scriptSrc: string,
        sdkBeforeLoad: PayPalSDK | undefined,
        currencyCode: string | undefined,
    ): PayPalSDK | undefined {
        const sdkOnPage = this.window.bigCommercePaymentsPayPalSDK;
        const sdkOnPageCurrency = sdkOnPage
            ? BigCommercePaymentsScriptLoader.sdkCurrencies.get(sdkOnPage)
            : undefined;
        const sdkCreatedBySrc = BigCommercePaymentsScriptLoader.sdkByScriptSrc.get(scriptSrc);
        // Loads can overlap, so an SDK that replaced the earlier one is not always this load's.
        // The load resolves right after its script runs: an SDK this loader has not recorded yet
        // is the one this script created. A recorded one was put there by an overlapping load.
        const isCreatedByThisLoad =
            !!sdkOnPage && sdkOnPage !== sdkBeforeLoad && sdkOnPageCurrency === undefined;

        if (sdkOnPage && isCreatedByThisLoad) {
            BigCommercePaymentsScriptLoader.sdkByScriptSrc.set(scriptSrc, sdkOnPage);
        } else if (sdkCreatedBySrc) {
            // A URL loaded before is not run again: switch back to the SDK it created
            this.window.bigCommercePaymentsPayPalSDK = sdkCreatedBySrc;
        } else if (sdkOnPage && sdkOnPageCurrency !== currencyCode) {
            // No SDK for this URL, and the one on the page is in another currency or in one this
            // loader can't tell: another loader may have loaded this URL (the script cache is
            // shared), so its script doesn't run again, and the SDK on the page may come from
            // another URL. Don't hand it back or record it as this currency.
            throw new PaymentMethodClientUnavailableError();
        }

        const loadedSdk = this.window.bigCommercePaymentsPayPalSDK;

        if (currencyCode && loadedSdk) {
            BigCommercePaymentsScriptLoader.sdkCurrencies.set(loadedSdk, currencyCode);
        }

        return loadedSdk;
    }

    private getPayPalSdkScriptConfigOrThrow(
        paymentMethod: PaymentMethod<BigCommercePaymentsInitializationData>,
        currencyCode: string,
        initializesOnCheckoutPage = true,
        clientMetadataId?: string,
        storeLanguage?: string,
    ): BigCommercePaymentsScriptParams {
        const { id, clientToken, initializationData } = paymentMethod;

        if (!initializationData?.clientId) {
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

        const shouldEnableCard = id === 'bigcommerce_payments_creditcards';
        const enableCardFunding = shouldEnableCard ? ['card'] : [];
        const disableCardFunding = !shouldEnableCard ? ['card'] : [];

        const enableCreditFunding = isPayPalCreditAvailable ? ['credit', 'paylater'] : [];
        const disableCreditFunding = !isPayPalCreditAvailable ? ['credit', 'paylater'] : [];

        const enableVenmoFunding = isVenmoEnabled ? ['venmo'] : [];
        const disableVenmoFunding = !isVenmoEnabled ? ['venmo'] : [];
        const disableAPMsFunding = availableAlternativePaymentMethods.filter(
            (apm: string) => !enabledAlternativePaymentMethods.includes(apm),
        );
        const googlePayComponent: ComponentsScriptType = isGooglePayEnabled ? ['googlepay'] : [];
        const cardFieldsComponent: ComponentsScriptType = initializesOnCheckoutPage
            ? ['card-fields']
            : [];
        const disableFunding: FundingType[] = this.filterFundingOptions([
            ...disableCardFunding,
            ...disableCreditFunding,
            ...disableVenmoFunding,
            ...disableAPMsFunding,
        ]);
        const enableFunding: FundingType[] = this.filterFundingOptions([
            ...enableCardFunding,
            ...enableCreditFunding,
            ...enableVenmoFunding,
            ...enabledAlternativePaymentMethods,
        ]);

        // Shows PayPal buttons in the store language, as the paypal-utils loader does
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
                'data-client-metadata-id': clientMetadataId,
                'data-namespace': 'bigCommercePaymentsPayPalSDK',
            },
        };
    }

    private filterFundingOptions(fundingOptions: FundingType[] | undefined): FundingType[] {
        const fundingTypesToBeFiltered = ['klarna', 'afterpay'];

        if (!fundingOptions) {
            return [];
        }

        return fundingOptions.filter(
            (fundingOption: FundingType) => !fundingTypesToBeFiltered.includes(fundingOption),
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
