import { PayPalSdkNamespace } from './paypal-constants';
import PaypalFastlaneUtils from './paypal-fastlane-utils';

export default function createPaypalFastlaneUtils(
    namespace?: PayPalSdkNamespace.PayPalFastlane | PayPalSdkNamespace.BigCommercePaymentsFastlane,
): PaypalFastlaneUtils {
    return new PaypalFastlaneUtils(namespace);
}
