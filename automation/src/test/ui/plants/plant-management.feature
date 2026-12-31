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

  @TC-APM-UI-009
  Scenario: Admin adds a valid plant via Add Plant form with sub-category-only dropdown
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    When I open the admin plant list
    And I click Add Plant from the plant list
    Then the Add Plant page opens with category option "Cactus" and excludes main category "Indoor"
    When I submit the Add Plant form with name " Aloe Vera ", category "Cactus", price "10.500" and quantity "4"
    Then the browser returns to the admin plant list
    And the plant page shows alert "Plant created successfully"
    And the plant row "Aloe Vera" displays category "Cactus", price "10.50", quantity "4" and Low badge true

  @TC-APM-UI-010
  Scenario: Submitting empty Add Plant form shows red inline errors below all four required fields
    Given an authenticated admin is using the admin plant UI
    When I open the Add Plant form directly
    And I submit the plant form without filling fields
    Then the browser remains on the Add Plant page
    And the red inline error below name is "Plant name is required"
    And the red inline error below category is "Category is required"
    And the red inline error below price is "Price is required"
    And the red inline error below quantity is "Quantity is required"

  @TC-APM-UI-011
  Scenario Outline: Add Plant form rejects invalid length and case-insensitive duplicate plant names
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    And the UI plant "Snake Plant" exists in category "Cactus" with price 15.75 and quantity 10
    When I open the Add Plant form directly
    And I submit the Add Plant form with name "<name>", category "Cactus", price "10.00" and quantity "5"
    Then the browser remains on the Add Plant page
    And the red inline error below name is "<error>"

    Examples:
      | name                       | error                                          |
      | Ab                         | Plant name must be between 3 and 25 characters |
      | AAAAAAAAAAAAAAAAAAAAAAAAAA | Plant name must be between 3 and 25 characters |
      | snake plant                | Plant name already exists                      |

  Scenario Outline: Add Plant form rejects invalid prices with exact inline error messages
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    When I open the Add Plant form directly
    And I submit the Add Plant form with name "Peace Lily", category "Cactus", price "<price>" and quantity "5"
    Then the browser remains on the Add Plant page
    And the red inline error below price is "<error>"

    @TC-APM-UI-012
    Examples:
      | price    | error                                  |
      | abc      | Price must be a number                 |
      | 10000.01 | Price cannot exceed 10000.00           |
      | 10.123   | Price can have at most 2 decimal places |

    @TC-APM-UI-012 @known-bug
    Examples:
      | price | error                        |
      | 0     | Price must be greater than 0 |

  @TC-APM-UI-013
  Scenario Outline: Add Plant form rejects decimal and negative quantities with exact inline errors
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    When I open the Add Plant form directly
    And I submit the Add Plant form with name "Peace Lily", category "Cactus", price "15.00" and quantity "<quantity>"
    Then the browser remains on the Add Plant page
    And the red inline error below quantity is "<error>"

    Examples:
      | quantity | error                           |
      | 2.5      | Quantity must be a whole number |
      | -1       | Quantity cannot be negative     |

  @TC-APM-UI-013
  Scenario: Clicking Cancel on Add Plant returns to Plant List without creating the plant
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    When I open the Add Plant form directly
    And I fill the plant form with name "Peace Lily", category "Cactus", price "15.00", quantity "5" and click Cancel
    Then the browser returns to the admin plant list
    And the plant list does not contain "Peace Lily"

  @TC-APM-UI-014
  Scenario: Admin edits an existing plant and sees updated details on the Plant List
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor, Fern/Indoor
    And the UI plant "Snake Plant" exists in category "Cactus" with price 15.75 and quantity 10
    When I open the admin plant list
    And I click Edit on plant "Snake Plant"
    Then the Edit Plant form for "Snake Plant" is pre-filled with category "Cactus", price "15.75" and quantity "10"
    When I update the Edit Plant form to name "Snake Plant XL", category "Fern", price "12.5" and quantity "3" and save
    Then the browser returns to the admin plant list
    And the plant page shows alert "Plant updated successfully"
    And the plant row "Snake Plant XL" displays category "Fern", price "12.50", quantity "3" and Low badge true

  @TC-APM-UI-015
  Scenario: Edit Plant page displays Plant not found when the plant ID does not exist
    Given an authenticated admin is using the admin plant UI
    And UI plant ID 999999 does not exist
    When I navigate directly to the Edit Plant page for nonexistent ID 999999
    Then the Edit Plant page displays "Plant not found" without the form

  @TC-APM-UI-016
  Scenario: Clicking Cancel on Edit Plant returns to Plant List without saving modified fields
    Given an authenticated admin is using the admin plant UI
    And the UI plant categories are Indoor, Cactus/Indoor
    And the UI plant "Snake Plant" exists in category "Cactus" with price 15.75 and quantity 10
    When I open the Edit Plant form for "Snake Plant"
    And I change the Edit Plant price to "99.00" and quantity to "1" and click Cancel
    Then the browser returns to the admin plant list
    And the plant row "Snake Plant" displays price "15.75", quantity "10" and Low badge false
