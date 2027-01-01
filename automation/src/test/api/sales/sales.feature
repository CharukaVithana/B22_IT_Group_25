@224172F
Feature: Admin sales via API

  Background:
    Given the user is authenticated as an Admin

  @TC-ASD-API-05
  Scenario: Admin can see the sales list
    Given a plant priced 12.50 has 10 in stock
    And I have already sold 1 of that plant
    When I request the sales list
    Then the response is 200 with message "Sales retrieved successfully"
    And that sale is in the list
    And at most 10 sales are returned, newest first
    And every sale shows its plant, quantity, prices, date and customer

  @TC-ASD-API-06
  Scenario: Reject a start date after the end date
    When I request sales from "2026-11-20" to "2026-11-10"
    Then the response is 400 with message "soldFrom must be on or before soldTo"

  @TC-ASD-API-08
  Scenario: Reject a sale without a plant and quantity
    When I submit an empty sale
    Then the response is 400 with message "Validation failed"
    And the field error for "plantId" is "Plant is required"
    And the field error for "quantity" is "Quantity is required"

  @TC-ASD-API-13
  Scenario: Reject a sale of a plant that does not exist
    When I sell 1 of plant ID 99999999
    Then the response is 400 with message "Validation failed"
    And the field error for "plantId" is "Plant not found"

  @TC-ASD-API-16
  Scenario: Reject deleting a sale that does not exist
    When I delete sale ID 99999999
    Then the response is 404 with message "Sale not found"

  @TC-ASD-API-09
  Scenario: A valid sale is saved and reduces the stock
    Given a plant priced 12.50 has 10 in stock
    When I sell 2 of that plant
    Then the response is 201 with message "Sale completed successfully"
    And the sale shows quantity 2, unit price 12.50, total price 25.00 and customer "Admin"
    And the plant stock is 8

  @TC-ASD-API-10
  Scenario: Selling all the stock removes the plant from the in-stock list
    Given a plant priced 12.50 has 3 in stock
    When I sell 3 of that plant
    Then the response is 201 with message "Sale completed successfully"
    And the plant stock is 0
    And the plant is not in the in-stock list

  Scenario Outline: Reject a sale of <quantity> when 8 are in stock
    Given a plant priced 12.50 has 8 in stock
    When I sell <quantity> of that plant
    Then the response is 400 with message "Validation failed"
    And the field error for "quantity" is "<error>"
    And the plant stock is 8

    @TC-ASD-API-11
    Examples: More than the stock
      | quantity | error                           |
      |        9 | Only 8 items available in stock |

    @TC-ASD-API-12
    Examples: Not a whole number
      | quantity | error                           |
      |      1.5 | Quantity must be a whole number |

  @TC-ASD-API-14
  Scenario: Reject a sale of an out-of-stock plant
    Given a plant priced 12.50 has 0 in stock
    When I sell 1 of that plant
    Then the response is 409 with message "This plant is out of stock"
    And the plant stock is 0

  @TC-ASD-API-15
  Scenario: Deleting a sale returns the stock
    Given a plant priced 12.50 has 10 in stock
    And I have already sold 2 of that plant
    When I delete that sale
    Then the response is 200 with message "Sale deleted successfully"
    And the plant stock is 10

  @TC-ASD-API-07
  Scenario: Filter sales by a single day
    Given a plant priced 12.50 has 10 in stock
    And I have already sold 1 of that plant
    When I request the sales made today
    Then the response is 200 with message "Sales retrieved successfully"
    And that sale is in the list
    And every sale in the list was made today
    When I request the sales made yesterday
    Then the response is 200 with message "Sales retrieved successfully"
    And that sale is not in the list

  @TC-ASD-API-17 @known-bug
  Scenario: Filter sales by 29 February in a leap year
    When I request sales from "2024-02-29" to "2024-02-29"
    Then the response is 200 with message "Sales retrieved successfully"
