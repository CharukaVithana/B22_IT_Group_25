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

  @TC-PUR-API-004
  Scenario: Reject a purchase when quantity is a fractional number
    Given a purchase test plant "Fern" priced at 180 with stock 8
    When the client submits a purchase for quantity 1.5
    Then the purchase API response status is 400 and success is false
    And the purchase API response message is "Validation failed"
    And the purchase API error for "quantity" is "Quantity must be a whole number"
    And the seeded plant still has 8 units in stock

  @TC-PUR-API-005
  Scenario: Reject a purchase when quantity is zero
    Given a purchase test plant "Fern" priced at 180 with stock 8
    When the client submits a purchase for quantity 0
    Then the purchase API response status is 400 and success is false
    And the purchase API response message is "Validation failed"
    And the purchase API error for "quantity" is "Quantity must be greater than 0"
    And the seeded plant still has 8 units in stock

  @TC-PUR-API-006
  Scenario: Reject a purchase when requested quantity exceeds available stock
    Given a purchase test plant "Fern" priced at 180 with stock 2
    When the client submits a purchase for quantity 3
    Then the purchase API response status is 400 and success is false
    And the purchase API response message is "Validation failed"
    And the purchase API error for "quantity" is "Only 2 items available in stock"
    And the seeded plant still has 2 units in stock

  @TC-PUR-API-007
  Scenario: Reject a purchase when the plant is out of stock
    Given a purchase test plant "Fern" priced at 180 with stock 0
    When the client submits a purchase for quantity 1
    Then the purchase API response status is 409 and success is false
    And the purchase API response message is "This plant is out of stock"
    And the seeded plant still has 0 units in stock
