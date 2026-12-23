# stripe-bcp-integration

This package contains the integration layer for [Stripe](https://stripe.com/) as a provider of BigCommerce Payments.

It is based on the Checkout Session strategies of the `stripe-integration` package and shares the `stripe-utils` package with it.

## Running unit tests

This package uses [Jest](https://jestjs.io) for testing.

Run `nx test stripe-bcp-integration` to execute all the unit tests for this package.

Run `nx test stripe-bcp-integration --testFile="<FILE_NAME>"` to execute unit tests for a single file.

## Running lint

Run `nx lint stripe-bcp-integration` to execute the lint via [ESLint](https://eslint.org/).
