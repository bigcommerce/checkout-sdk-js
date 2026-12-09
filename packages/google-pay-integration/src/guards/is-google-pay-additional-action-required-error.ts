import { includes, some } from 'lodash';

import { isRequestError } from '@bigcommerce/checkout-sdk/payment-integration-api';

const ADDITIONAL_ACTION_ERROR_CODES = ['three_d_secure_required', 'additional_action_required'];

interface ErrorsBody {
    errors?: Array<{ code?: string }>;
}

export default function isGooglePayAdditionalActionRequiredError(error: unknown): boolean {
    if (!isRequestError(error)) {
        return false;
    }

    const body: ErrorsBody | undefined = error.body;

    return some(body?.errors, ({ code }) => includes(ADDITIONAL_ACTION_ERROR_CODES, code));
}
