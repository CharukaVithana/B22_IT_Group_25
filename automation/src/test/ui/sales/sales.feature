@224172F
Feature: Admin sales via UI

  Background:
    Given I am logged in as the Admin

  @TC-ASD-UI-08
  Scenario: Reject a From date after the To date
    Given I am on the Sales page
    When I filter sales from "2026-11-20" to "2026-11-10"
    Then the Sold to error is '"Sold to" must be on or after "Sold from"'
    And the sales list is not filtered by those dates

  @TC-ASD-UI-13
  Scenario: Reject an empty Sell Plant form
    Given I am on the Sell Plant page
    When I submit the sale
    Then the Plant error is "Plant is required" in red
    And the Quantity error is "Quantity is required" in red
    And I stay on the Sell Plant page and no sale is created