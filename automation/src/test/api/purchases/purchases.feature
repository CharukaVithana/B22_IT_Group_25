Feature: Client plant purchase validation and buy-info via API

  Background:
    Given an authenticated client for purchase API tests

  @TC-PUR-API-001
  Scenario: Retrieve buy-info for an in-stock plant
    Given a purchase test plant "Fern" priced at 180 with stock 10
    When the client requests buy-info for the seeded plant
    Then the purchase API response status is 200 and success is true
    And the buy-info response matches the seeded plant name, unit price 180, and stock 10

  @TC-PUR-API-002
  Scenario: Reject buy-info for a nonexistent plant ID
    When the client requests buy-info for nonexistent plant ID 111234
    Then the purchase API response status is 404 and success is false
    And the purchase API response message is "Plant not found"

  @TC-PUR-API-003
  Scenario: Reject a purchase when quantity is omitted
    Given a purchase test plant "Fern" priced at 180 with stock 8
    When the client submits a purchase with quantity omitted
    Then the purchase API response status is 400 and success is false
    And the purchase API response message is "Validation failed"
    And the purchase API error for "quantity" is "Quantity is required"
    And the seeded plant still has 8 units in stock

  Scenario Outline: Reject a purchase with an invalid quantity without changing stock
    Given a purchase test plant "Fern" priced at 180 with stock <stock>
    When the client submits a purchase for quantity <quantity>
    Then the purchase API response status is 400 and success is false
    And the purchase API response message is "Validation failed"
    And the purchase API error for "quantity" is "<error>"
    And the seeded plant still has <stock> units in stock

    @TC-PUR-API-004
    Examples:
      | stock | quantity | error                           |
      | 8     | 1.5      | Quantity must be a whole number |

    @TC-PUR-API-005
    Examples:
      | stock | quantity | error                           |
      | 8     | 0        | Quantity must be greater than 0 |
      | 8     | -1       | Quantity must be greater than 0 |

    @TC-PUR-API-006
    Examples:
      | stock | quantity | error                           |
      | 2     | 3        | Only 2 items available in stock |

  @TC-PUR-API-007
  Scenario: Reject a purchase when the plant is out of stock
    Given a purchase test plant "Fern" priced at 180 with stock 0
    When the client submits a purchase for quantity 1
    Then the purchase API response status is 409 and success is false
    And the purchase API response message is "This plant is out of stock"
    And the seeded plant still has 0 units in stock

  @TC-PUR-API-008 @known-bug @BUG_003
  Scenario: Reduce stock to zero when purchasing all available units
    Given a purchase test plant "Fern" priced at 180 with stock 2
    When the client submits a purchase for quantity 2
    Then the purchase API response status is 201 and success is true
    And the purchase response has quantity 2, unit price 180, and total price 360
    And the seeded plant still has 0 units in stock

  @TC-PUR-API-009 @known-bug @BUG_003
  Scenario: Reduce stock and record sale in Admin Sales after a valid purchase
    Given a purchase test plant "Fern" priced at 250 with stock 8
    When the client submits a purchase for quantity 3
    Then the purchase API response status is 201 and success is true
    And the purchase response has quantity 3, unit price 250, and total price 750
    And the seeded plant still has 5 units in stock
    And Admin Sales lists the created purchase for the client with unit price 250 and total price 750

  @TC-PUR-API-010 @known-bug @BUG_008
  Scenario: Return an empty purchase history when the client has no purchases
    Given a second authenticated client for purchase API tests
    And the following client purchases exist:
      | client | plant | price | stock | quantity |
      | second | Mint  | 180   | 5     | 1        |
    When the client requests their purchase history
    Then the purchase API response status is 200 and success is true
    And the purchase history is empty with totalElements 0

  @TC-PUR-API-011 @known-bug @BUG_008
  Scenario: Isolate purchase history so each client sees only their own purchases
    Given a second authenticated client for purchase API tests
    And the following client purchases exist:
      | client  | plant | price | stock | quantity |
      | primary | Aloe  | 180   | 5     | 1        |
      | second  | Fern  | 200   | 5     | 1        |
    When both clients request their purchase histories
    Then the primary client history contains only their Aloe purchase ID
    And the second client history contains only their Fern purchase ID

  @TC-PUR-API-012
  Scenario: List client purchases newest first by default
    Given the following client purchases exist:
      | client  | plant | price | stock | quantity |
      | primary | Aloe  | 180   | 5     | 1        |
      | primary | Fern  | 200   | 5     | 1        |
    When the client requests their purchase history
    Then the purchase API response status is 200 and success is true
    And the purchase history lists "Fern" before "Aloe" in descending date order

  @TC-PUR-API-013 @known-bug @BUG_007
  Scenario: Return an empty purchase list when requesting a page beyond the last page
    When the client requests purchase history page 999999999 with size 10
    Then the purchase API response status is 200 and success is true
    And the purchase history page is 999999999 and content is empty

  @TC-PUR-API-014
  Scenario: Paginate client purchase history without duplicates
    Given a purchase test plant "Fern" priced at 180 with stock 10
    And the primary client has made 3 separate purchases of 1 unit of "Fern"
    When the client requests purchase history page 1 and page 2 with size 2
    Then page 1 contains the 2 newest purchases and page 2 contains only the oldest purchase

  @TC-PUR-API-015
  Scenario: Retain original unit price in purchase history after admin updates plant price
    Given a purchase test plant "Aloe" priced at 180 with stock 5
    And the primary client has purchased 1 unit of "Aloe"
    And an admin updates the price of "Aloe" to 250
    When the client requests buy-info for "Aloe" and then their purchase history
    Then buy-info shows the updated unit price 250
    And the purchase history has 1 item matching the original purchase ID with unit price 180 and total price 180

  Scenario Outline: Reject a purchase with raw invalid quantity inputs without changing stock
    Given a purchase test plant "Fern" priced at 180 with stock 8
    When the client submits a raw purchase with quantity <rawQuantity>
    Then the purchase API response status is 400 and success is false
    And the purchase API response message is "Validation failed"
    And the purchase API error for "quantity" is "<error>"
    And the seeded plant still has 8 units in stock

    @TC-PUR-API-003
    Examples:
      | rawQuantity | error                |
      | null        | Quantity is required |

    @TC-PUR-API-004
    Examples:
      | rawQuantity | error                           |
      | 2.0         | Quantity must be a whole number |
      | "abc"       | Quantity must be a whole number |

  Scenario Outline: Reject invalid pagination and sorting query parameters on purchase history
    When the client requests purchase history with query "<param>" set to "<value>"
    Then the purchase API response status is 400 and success is false

    @TC-PUR-API-014
    Examples:
      | param   | value    |
      | page    | 0        |
      | size    | 0        |
      | size    | 101      |
      | sortBy  | invalid  |
      | sortDir | sideways |

  Scenario Outline: Enforce client-only access and JSON request format on purchase creation
    Given a purchase test plant "Fern" priced at 180 with stock 5
    When a "<role>" submits a raw purchase body '<bodyType>' with Content-Type "<contentType>"
    Then the purchase API response status is <status> and success is false

    @TC-PUR-API-003
    Examples:
      | role   | bodyType  | contentType      | status |
      | Guest  | valid     | application/json | 401    |
      | Admin  | valid     | application/json | 403    |
      | Client | valid     | text/plain       | 415    |
      | Client | malformed | application/json | 400    |
