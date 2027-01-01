@224172F
Feature: Admin sales via API

  Background:
    Given I have an Admin token

  @TC-ASD-API-05
  Scenario: Admin can see the sales list
    When I request the sales list
    Then the response is 200 with message "Sales retrieved successfully"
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
    And the "plantId" error is "Plant is required"
    And the "quantity" error is "Quantity is required"

  @TC-ASD-API-13
  Scenario: Reject a sale of a plant that does not exist
    When I sell 1 of plant ID 99999999
    Then the response is 400 with message "Validation failed"
    And the "plantId" error is "Plant not found"

  @TC-ASD-API-16
  Scenario: Reject deleting a sale that does not exist
    When I delete sale ID 99999999
    Then the response is 404 with message "Sale not found"