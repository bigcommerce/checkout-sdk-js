import { ScriptLoader } from '@bigcommerce/script-loader';

import { PaymentMethodClientUnavailableError } from '@bigcommerce/checkout-sdk/payment-integration-api';

import { TDCustomCheckoutSDK, TdOnlineMartHostWindow } from './td-online-mart';

export default class TDOnlineMartScriptLoader {
    constructor(
        private scriptLoader: ScriptLoader,
        private tdOnlineMartWindow: TdOnlineMartHostWindow = window,
    ) {}

    async load(useShift4ApiHost = false): Promise<TDCustomCheckoutSDK> {
        if (!this.tdOnlineMartWindow.customcheckout) {
            const scriptUrl = useShift4ApiHost
                ? 'https://libs.bam.shift4api.net/customcheckout/2/customcheckout.js'
                : 'https://libs.na.bambora.com/customcheckout/1/customcheckout.js';

            await this.scriptLoader.loadScript(scriptUrl);
        }

        if (!this.tdOnlineMartWindow.customcheckout) {
            throw new PaymentMethodClientUnavailableError();
        }

        return this.tdOnlineMartWindow.customcheckout();
    }
}
