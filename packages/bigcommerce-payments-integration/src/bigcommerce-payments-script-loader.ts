import { ScriptLoader } from '@bigcommerce/script-loader';

import {
    MissingDataError,
    MissingDataErrorType,
    PaymentMethod,
    PaymentMethodClientUnavailableError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';

import {
    BigCommercePaymentsHostWindow,
    BigCommercePaymentsInitializationData,
    BigCommercePaymentsScriptParams,
    ComponentsScriptType,
    FundingType,
    PayPalSDK,
} from './bigcommerce-payments-types';

interface LoadedSdkDetails {
    currency?: string;
    clientMetadataId?: string;
}

export default class BigCommercePaymentsScriptLoader {
    // Set by the load whose script created the SDK; a repeat load of a cached URL doesn't re-run the script.
    private static sdkDetails = new WeakMap<PayPalSDK, LoadedSdkDetails>();

    // The SDK charges in the currency it was loaded with, and a shopper can switch currency at checkout.
    // The script loader caches scripts by URL, so a URL it loaded before is not run again, even on a
    // forced load: keep the SDK each URL created to switch back to it. Kept per script loader, since
    // its cache decides whether a script runs again.
    private static sdksByScriptLoader = new WeakMap<ScriptLoader, Map<string, PayPalSDK>>();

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
    ): Promise<PayPalSDK> {
        const paypalSdkScriptConfig = this.getPayPalSdkScriptConfigOrThrow(
            paymentMethod,
            currencyCode,
            initializesOnCheckoutPage,
            clientMetadataId,
        );

        return this.loadPayPalSDK(paypalSdkScriptConfig, forceLoad);
    }

    getClientMetadataId(paypalSdk: PayPalSDK): string | undefined {
        return BigCommercePaymentsScriptLoader.sdkDetails.get(paypalSdk)?.clientMetadataId;
    }

    private async loadPayPalSDK(
        paypalSdkScriptConfig: BigCommercePaymentsScriptParams,
        forceLoad = false,
    ): Promise<PayPalSDK> {
        const currencyCode = paypalSdkScriptConfig.options.currency;
        const currentSdk = this.window.bigCommercePaymentsPayPalSDK;
        const currentSdkCurrency =
            currentSdk && BigCommercePaymentsScriptLoader.sdkDetails.get(currentSdk)?.currency;
        const isOtherCurrency = !!currentSdkCurrency && currentSdkCurrency !== currencyCode;

        if (currentSdk && !forceLoad && !isOtherCurrency) {
            return currentSdk;
        }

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

        const loadedSdk = this.getSdkForScriptSrc(scriptSrc, currentSdk, isOtherCurrency);

        this.rememberSdkDetails(loadedSdk, currencyCode, attributes['data-client-metadata-id']);

        return loadedSdk;
    }

    private getSdkForScriptSrc(
        scriptSrc: string,
        previousSdk: PayPalSDK | undefined,
        isOtherCurrency: boolean,
    ): PayPalSDK {
        const windowSdk = this.window.bigCommercePaymentsPayPalSDK;

        if (windowSdk && windowSdk !== previousSdk) {
            // The script ran and created a new SDK
            this.getSdkByScriptSrc().set(scriptSrc, windowSdk);

            return windowSdk;
        }

        const sdkCreatedBySrc = this.getSdkByScriptSrc().get(scriptSrc);

        if (sdkCreatedBySrc) {
            // A URL loaded before is not run again: switch back to the SDK it created
            this.window.bigCommercePaymentsPayPalSDK = sdkCreatedBySrc;

            return sdkCreatedBySrc;
        }

        // Nothing loaded for the requested currency: don't hand back an SDK that charges in another one
        if (!windowSdk || isOtherCurrency) {
            throw new PaymentMethodClientUnavailableError();
        }

        return windowSdk;
    }

    private rememberSdkDetails(
        paypalSdk: PayPalSDK,
        currencyCode?: string,
        clientMetadataId?: string,
    ): void {
        const details = BigCommercePaymentsScriptLoader.sdkDetails.get(paypalSdk);

        // The first load keeps its client metadata id: a cached script isn't run again for a later cart
        BigCommercePaymentsScriptLoader.sdkDetails.set(paypalSdk, {
            currency: details?.currency ?? currencyCode,
            clientMetadataId: details ? details.clientMetadataId : clientMetadataId,
        });
    }

    private getSdkByScriptSrc(): Map<string, PayPalSDK> {
        const sdks =
            BigCommercePaymentsScriptLoader.sdksByScriptLoader.get(this.scriptLoader) ??
            new Map<string, PayPalSDK>();

        BigCommercePaymentsScriptLoader.sdksByScriptLoader.set(this.scriptLoader, sdks);

        return sdks;
    }

    private getPayPalSdkScriptConfigOrThrow(
        paymentMethod: PaymentMethod<BigCommercePaymentsInitializationData>,
        currencyCode: string,
        initializesOnCheckoutPage = true,
        clientMetadataId?: string,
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
