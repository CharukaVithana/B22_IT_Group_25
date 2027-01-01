@member5 @224204H
Feature: Public plant catalog API

  @TC-CCD-API-001
  Scenario: Guest receives the first 12 plants and paging details by default
    When I request the plant list without query parameters
    Then the response is 200 with message "Plants retrieved successfully"
    And the first page contains 12 plants with the expected paging details

  @TC-CCD-API-002
  Scenario: Guest receives the first page in default name order
    When I request the plant list without query parameters
    Then the response status is 200
    And the plant names are in the documented default order

  @TC-CCD-API-003
  Scenario: Guest receives the last four plants when requesting page two
    When I request page 2 of the plant list
    Then the response status is 200
    And page two contains the documented last four plants

  @TC-CCD-API-004
  Scenario: Guest receives a clear error for page zero
    When I request page 0 of the plant list
    Then the response is 400 with message "Page must be 1 or greater"
    And the response data is absent or null

  @TC-CCD-API-005
  Scenario: Guest receives a clear error when page size exceeds 100
    When I request 101 plants per page
    Then the response is 400 with message "Size must be between 1 and 100"
    And the response data is absent or null

  @TC-CCD-API-006
  Scenario: Guest cannot sort by an unsupported field
    When I request the plant list sorted by "stock"
    Then the response status is 400 and success is false
    And the sort error lists the allowed fields name and price

  @TC-CCD-API-007
  Scenario: Guest search for FERN is case-insensitive
    When I search the plant list for "FERN"
    Then the response status is 200
    And exactly Boston Fern and Maidenhair Fern are returned

  @TC-CCD-API-008
  Scenario: Guest search treats percent as a normal character
    When I search the plant list for the percent character
    Then the response status is 200
    And no plants match the percent character

  @TC-CCD-API-009
  Scenario: Filtering by Indoor includes plants from its sub-categories
    When I filter the plant list by the Indoor main category
    Then the response status is 200
    And 14 Indoor plants match across the sub-categories

  @TC-CCD-API-010
  Scenario: Guest can sort by descending price and limit the page size
    When I request three plants sorted by descending price
    Then the response status is 200
    And the three highest-priced plants are returned in order

  @TC-CCD-API-011
  Scenario: Boston Fern reports low stock and the remaining quantity
    When I search the plant list for "Boston Fern"
    Then the response status is 200
    And Boston Fern reports low stock with four available

  @TC-CCD-API-012
  Scenario: Jade Plant hides the exact quantity at the in-stock threshold
    When I search the plant list for "Jade Plant"
    Then the response status is 200
    And Jade Plant reports in stock without revealing its quantity

  @TC-CCD-API-013
  Scenario: Basil Pot is not available when its quantity is zero
    When I search the plant list for "Basil Pot"
    Then the response status is 200
    And Basil Pot reports out of stock and hides its quantity

  @TC-CCD-API-014
  Scenario: Client token can retrieve Aloe Vera details
    Given the user is authenticated as a Client
    When I request Aloe Vera details with that token
    Then the response is 200 with message "Plant retrieved successfully"
    And Aloe Vera details include its category path, price, and stock status

  @TC-CCD-API-015
  Scenario: Guest receives not found for a missing plant ID
    When I request plant details for ID 999999
    Then the response is 404 with message "Plant not found"
    And the response omits the data property
