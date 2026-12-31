@224147J @admin-plants
Feature: Admin plant management via UI

  @TC-APM-UI-001
  Scenario: Plant List page displays 10 plants sorted by Name ascending with 2-decimal prices
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    And 12 UI plants exist in category "Cactus" including "Boston Fern" priced at 12.50 with quantity 6
    When I open the admin plant list
    Then the plant list shows the Add Plant button, expected columns, and 10 alphabetically sorted rows
    And the plant row "Boston Fern" displays price "12.50", quantity "6" and Low badge false

  @TC-APM-UI-001 @known-bug
  Scenario: Plant List page 2 displays the remaining 2 plants when 12 plants exist
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    And 12 UI plants exist in category "Cactus" including "Boston Fern" priced at 12.50 with quantity 6
    When I open the admin plant list
    And I open page 2 of the admin plant list
    Then the plant list displays 2 rows

  @TC-APM-UI-002 @known-bug
  Scenario: Low badge is displayed for quantities 0 and 4 and hidden for quantity 5
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    And the following UI plants exist:
      | name        | category | price | quantity |
      | Ivy         | Cactus   | 0.01  | 0        |
      | Aloe Vera   | Cactus   | 10.50 | 4        |
      | Snake Plant | Cactus   | 15.75 | 5        |
    When I open the admin plant list
    Then the plant row "Ivy" displays price "0.01", quantity "0" and Low badge true
    And the plant row "Aloe Vera" displays price "10.50", quantity "4" and Low badge true
    And the plant row "Snake Plant" displays price "15.75", quantity "5" and Low badge false

  @TC-APM-UI-003
  Scenario: Plant List page displays No plants found when search matches no plants
    Given an authenticated admin is using the admin plant UI
    When I open the admin plant list
    And I search the plant list for "NonExistentPlantXYZ"
    Then the plant list displays the empty message "No plants found"

  @TC-APM-UI-004
  Scenario: Admin searches plants by partial name regardless of letter case
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    And the following UI plants exist:
      | name        | category | price | quantity |
      | Aloe Vera   | Cactus   | 10.50 | 4        |
      | Snake Plant | Cactus   | 15.75 | 10       |
    When I open the admin plant list
    And I search the plant list for "aloe"
    Then the plant list shows plants in order "Aloe Vera"

  @TC-APM-UI-005
  Scenario: Category filter shows sub-category plants and aggregates child sub-categories for a main category
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Outdoor, Cactus/Indoor, Fern/Indoor, Rose/Outdoor
    And the following UI plants exist:
      | name        | category | price | quantity |
      | Snake Plant | Cactus   | 15.75 | 10       |
      | Aloe Vera   | Fern     | 10.50 | 4        |
      | Ivy         | Rose     | 0.01  | 0        |
    When I open the admin plant list
    And I filter the plant list by "Cactus"
    Then the plant list shows plants in order "Snake Plant"
    When I filter the plant list by "All Indoor"
    Then the plant list shows plants in order "Aloe Vera, Snake Plant"

  @TC-APM-UI-006
  Scenario: Admin sorts the plant list by Price in ascending and descending order
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    And the following UI plants exist:
      | name        | category | price | quantity |
      | Ivy         | Cactus   | 0.01  | 0        |
      | Aloe Vera   | Cactus   | 10.50 | 4        |
      | Snake Plant | Cactus   | 15.75 | 10       |
    When I open the admin plant list
    And I click the price sort header
    Then the plant list shows plants in order "Ivy, Aloe Vera, Snake Plant"
    When I click the price sort header
    Then the plant list shows plants in order "Snake Plant, Aloe Vera, Ivy"

  @TC-APM-UI-006
  Scenario: Admin sorts the plant list by Quantity in ascending and descending order
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    And the following UI plants exist:
      | name        | category | price | quantity |
      | Ivy         | Cactus   | 0.01  | 0        |
      | Aloe Vera   | Cactus   | 10.50 | 4        |
      | Snake Plant | Cactus   | 15.75 | 10       |
    When I open the admin plant list
    And I click the quantity sort header
    Then the plant list shows plants in order "Ivy, Aloe Vera, Snake Plant"
    When I click the quantity sort header
    Then the plant list shows plants in order "Snake Plant, Aloe Vera, Ivy"

  @TC-APM-UI-007
  Scenario: Delete cancels cleanly and deletes an unused plant upon confirmation
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Outdoor, Rose/Outdoor
    And the UI plant "Ivy" exists in category "Rose" with price 0.01 and quantity 0
    When I open the admin plant list
    And I click Delete on plant "Ivy" and cancel confirmation
    Then the plant list contains "Ivy"
    When I click Delete on plant "Ivy" and confirm deletion
    Then the plant page shows alert "Plant deleted successfully"
    And the plant list does not contain "Ivy"

  @TC-APM-UI-007
  Scenario: Deleting a plant with sales records shows an error alert and keeps the plant
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    And the UI plant "Snake Plant" exists in category "Cactus" with price 15.75 and quantity 10
    And a UI sale of quantity 1 exists for plant "Snake Plant"
    When I open the admin plant list
    And I click Delete on plant "Snake Plant" and confirm deletion
    Then the plant page shows alert "Plant cannot be deleted because it has sales records."
    And the plant list contains "Snake Plant"

  @TC-APM-UI-008
  Scenario: Unauthenticated visitor accessing /admin/plants is redirected to /admin/login
    Given the browser has no admin session
    When I navigate directly to the admin plant list as a guest
    Then the browser is redirected to the admin login page
