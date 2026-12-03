# Postman API tests

54 requests covering the design doc's API test cases (1–23), plus events, security headers and the access rules.

## Run them

1. In Postman, **Import** all three `.json` files in this folder.
2. Pick an environment (top right): **Calendar App - local** (`http://127.0.0.1:8000`, needs `php artisan serve`) or **Calendar App - live** (`https://jackscalendar.me`).
3. Right-click the **Calendar App API tests** collection, choose **Run collection**, and run **all** requests **in order** (don't run one folder on its own).

Request 0 creates two fresh users and dates for every run, so it can be re-run any number of times. The environments only need `baseUrl`; don't add `userA`, `emailA`, `userB` or `emailB` to them, as environment values would override the fresh ones.

## How the tests talk to Laravel

- Every request sends `Accept: application/json`, so validation errors come back as **422** with an `errors` object, and access errors as **401/403**.
- Laravel's CSRF protection: the collection copies the `XSRF-TOKEN` cookie into an `X-XSRF-TOKEN` header on every request.
- Form posts that succeed return Laravel's normal **302** redirect, so redirects are not followed and the tests check the `Location` header.
