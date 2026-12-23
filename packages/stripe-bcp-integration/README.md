# stripe-bcp-integration

This package contains the integration layer for BigCommerce Payments with [Stripe](https://stripe.com/) as the payment provider.

> **Note:** This is not the Stripe integration. It is BigCommerce Payments, which uses Stripe to process payments. For the Stripe integration, where merchants connect their own Stripe account, see the `stripe-integration` package.

## Running unit tests

This package uses [Jest](https://jestjs.io) for testing.

Run `nx test stripe-bcp-integration` to execute all the unit tests for this package.

Run `nx test stripe-bcp-integration --testFile="<FILE_NAME>"` to execute unit tests for a single file.

## Running lint

Run `nx lint stripe-bcp-integration` to execute the lint via [ESLint](https://eslint.org/).
