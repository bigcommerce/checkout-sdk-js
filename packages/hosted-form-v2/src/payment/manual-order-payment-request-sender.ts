import { RequestSender, Response } from '@bigcommerce/request-sender';

import ContentType from '../common/http-request/content-type';
import HostedFormManualOrderData from '../hosted-form-manual-order-data';
import { HostedInputValues } from '../iframe-content';
import { isOfflinePaymentMethodId } from '../utils';

import {
    Instrument,
    InstrumentType,
    invoicePaymentMethod,
    manualPaymentMethod,
    offlinePaymentMethodTypeMap,
} from './Instrument';

export class ManualOrderPaymentRequestSender {
    constructor(private _requestSender: RequestSender, private _paymentOrigin: string) {}

    async submitPayment(
        requestInitializationData: HostedFormManualOrderData,
        instrumentFormData: HostedInputValues,
        nonce?: string,
    ): Promise<Response<unknown>> {
        const { paymentMethodId, paymentSessionToken } = requestInitializationData;

        let instrument: Instrument;

        if (requestInitializationData.token) {
            instrument = {
                type: InstrumentType.TokenizedCard,
                token: requestInitializationData.token,
            };
        } else if (paymentMethodId === manualPaymentMethod) {
            instrument = {
                type: InstrumentType.ManualPayment,
                note: instrumentFormData.note ?? '',
            };
        } else if (paymentMethodId === invoicePaymentMethod) {
            const invoiceOptions =
                'invoiceOptions' in requestInitializationData
                    ? requestInitializationData.invoiceOptions
                    : undefined;
            const reference = invoiceOptions?.reference?.trim();

            instrument = {
                type: InstrumentType.ManualInvoice,
                ...(invoiceOptions?.netTerms ? { net_terms: invoiceOptions.netTerms } : {}),
                ...(reference ? { reference } : {}),
            };
        } else if (isOfflinePaymentMethodId(paymentMethodId)) {
            instrument = {
                type: offlinePaymentMethodTypeMap[paymentMethodId],
            };
        } else {
            const [expiryMonth, expiryYear] = instrumentFormData.cardExpiry
                ? instrumentFormData.cardExpiry.split('/')
                : [];

            instrument = {
                type: InstrumentType.Card,
                name: instrumentFormData.cardName ?? '',
                number: instrumentFormData.cardNumber
                    ? instrumentFormData.cardNumber.replace(/ /g, '')
                    : '',
                expires: {
                    month: Number(expiryMonth.trim()),
                    year: Number(`20${expiryYear.trim()}`),
                },
                verification_value: instrumentFormData.cardCode ?? undefined,
            };
        }

        const options = {
            headers: {
                Accept: ContentType.Json,
                'Content-Type': ContentType.Json,
                'X-Payment-Session-Token': paymentSessionToken,
            },
            body: {
                instrument,
                payment_method_id: paymentMethodId,
                form_nonce: nonce ?? undefined,
            },
        };

        return this._requestSender.post<unknown>(`${this._paymentOrigin}/payments`, options);
    }
}
