// Stripe limits shipping rate display name to 100 characters.
// Longer names are shortened to 97 characters followed by an ellipsis.
export const STRIPE_DISPLAY_NAME_MAX_LENGTH = 100;

const ELLIPSIS = '...';

export default function getStripeShippingRateDisplayName(description: string): string {
    const name = description.trim();

    if (name.length <= STRIPE_DISPLAY_NAME_MAX_LENGTH) {
        return name;
    }

    return `${name.slice(0, STRIPE_DISPLAY_NAME_MAX_LENGTH - ELLIPSIS.length)}${ELLIPSIS}`;
}
