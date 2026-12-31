@224147J @admin-plants
Feature: Admin plant management via API

  @TC-APM-API-005
  Scenario: Admin creates a valid plant and retrieves identical persisted details
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor
    When I create a plant named "Snake Plant" in category "Cactus" with price 15.75 and quantity 10
    Then the plant API status is 201 with message "Plant created successfully"
    And the returned plant has name "Snake Plant", category "Cactus" under "Indoor", price 15.75, quantity 10 and lowStock false
    And fetching the returned plant by ID returns identical details

  @TC-APM-API-006
  Scenario: Plant creation trims name and accepts string numeric price and quantity
    Given the plant API role is Admin
    And the plant categories are Indoor, Fern/Indoor
    When I create a plant named " Aloe Vera " in category "Fern" with string price "10.500" and string quantity "4"
    Then the plant API status is 201 with message "Plant created successfully"
    And the returned plant has name "Aloe Vera", price 10.5, quantity 4 and lowStock true

  @TC-APM-API-006
  Scenario: Plant creation accepts single-decimal price and marks quantity 6 as not low stock
    Given the plant API role is Admin
    And the plant categories are Indoor, Fern/Indoor
    When I create a plant named "Boston Fern" in category "Fern" with price 12.5 and quantity 6
    Then the plant API status is 201 with message "Plant created successfully"
    And the returned plant has name "Boston Fern", price 12.5, quantity 6 and lowStock false

  @TC-APM-API-007
  Scenario: Plant creation succeeds at exact lower valid boundaries with lowStock true
    Given the plant API role is Admin
    And the plant categories are Outdoor, Rose/Outdoor
    When I create a plant named "Ivy" in category "Rose" with price 0.01 and quantity 0
    Then the plant API status is 201 with message "Plant created successfully"
    And the returned plant has name "Ivy", price 0.01, quantity 0 and lowStock true

  @TC-APM-API-008
  Scenario: Plant creation succeeds at exact upper valid boundaries with lowStock false
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor
    When I create a plant named "Golden Barrel Cactus Tree" in category "Cactus" with price 10000.00 and quantity 5
    Then the plant API status is 201 with message "Plant created successfully"
    And the returned plant has name "Golden Barrel Cactus Tree", price 10000, quantity 5 and lowStock false

  @TC-APM-API-009
  Scenario Outline: Plant creation rejects invalid plant names
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor
    When I create a plant named <name> in category "Cactus" with price 10.00 and quantity 5
    Then the plant API status is 400 with message "Validation failed"
    And the plant validation error for "name" is "<error>"

    Examples:
      | name                         | error                                          |
      | " "                          | Plant name is required                         |
      | "Ab"                         | Plant name must be between 3 and 25 characters |
      | "  Ab  "                     | Plant name must be between 3 and 25 characters |
      | "AAAAAAAAAAAAAAAAAAAAAAAAAA" | Plant name must be between 3 and 25 characters |

  Scenario Outline: Plant creation rejects invalid plant prices
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor
    When I create a plant named "Price Check Plant" in category "Cactus" with raw price "<price>" and quantity 5
    Then the plant API status is 400 with message "Validation failed"
    And the plant validation error for "price" is "<error>"

    @TC-APM-API-010
    Examples:
      | price    | error                                 |
      | null     | Price is required                     |
      | -5.00    | Price must be greater than 0          |
      | 10000.01 | Price cannot exceed 10000.00          |
      | 10.123   | Price can have at most 2 decimal places |
      | 0.001    | Price can have at most 2 decimal places |

    @TC-APM-API-010 @known-bug
    Examples:
      | price | error                        |
      | 0     | Price must be greater than 0 |

  @TC-APM-API-011
  Scenario Outline: Plant creation rejects invalid plant quantities
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor
    When I create a plant named "Qty Check Plant" in category "Cactus" with price 10.00 and raw quantity "<quantity>"
    Then the plant API status is 400 with message "Validation failed"
    And the plant validation error for "quantity" is "<error>"

    Examples:
      | quantity | error                            |
      | null     | Quantity is required             |
      | -1       | Quantity cannot be negative      |
      | 2.5      | Quantity must be a whole number  |
      | 2.0      | Quantity must be a whole number  |

  @TC-APM-API-012
  Scenario: Wrong-type price returns only the price field error
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor
    When I create a plant named "A" in category "Cactus" with raw price "not-a-number" and quantity 5
    Then the plant API status is 400 with message "Validation failed"
    And the plant validation errors contain only "price" with message "Price must be a number"

  @TC-APM-API-012
  Scenario: Duplicate plant name fails with 409 regardless of letter case
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor, Fern/Indoor
    And the plant "Snake Plant" exists in category "Cactus" with price 15.75 and quantity 10
    When I create a plant named "snake plant" in category "Fern" with price 20.00 and quantity 3
    Then the plant API status is 409 with message "Validation failed"
    And the plant validation error for "name" is "Plant name already exists"

  @TC-APM-API-012
  Scenario: Field validation fails with 400 before duplicate name uniqueness check
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor, Fern/Indoor
    And the plant "Snake Plant" exists in category "Cactus" with price 15.75 and quantity 10
    When I create a plant named "snake plant" in category "Fern" with price -1 and quantity 3
    Then the plant API status is 400 with message "Validation failed"
    And the plant validation error for "price" is "Price must be greater than 0"

  @TC-APM-API-013
  Scenario: Unauthenticated request to create a plant is rejected with 401
    Given the plant API role is Guest
    And the plant categories are Indoor, Cactus/Indoor
    When I create a plant named "Auth Plant" in category "Cactus" with price 10.00 and quantity 5
    Then the plant API status is 401 with message "Authentication required"

  @TC-APM-API-013
  Scenario: Client role request to create a plant is rejected with 403
    Given the plant API role is Client
    And the plant categories are Indoor, Cactus/Indoor
    When I create a plant named "Auth Plant" in category "Cactus" with price 10.00 and quantity 5
    Then the plant API status is 403 with message "You do not have permission to access this resource"

  @TC-APM-API-013
  Scenario: Non-JSON Content-Type on plant creation is rejected with 415
    Given the plant API role is Admin
    When I send a raw plant creation body "plain text" with Content-Type "text/plain"
    Then the plant API status is 415 with message "Content-Type must be application/json"

  @TC-APM-API-013
  Scenario: Malformed JSON body on plant creation is rejected with 400
    Given the plant API role is Admin
    When I send a raw plant creation body '{"name": "Bad' with Content-Type "application/json"
    Then the plant API status is 400 with message "Malformed request body"

  @TC-APM-API-014
  Scenario: Default plant list returns alphabetical order with accurate lowStock flags
    Given the plant API role is Admin
    And the plant categories are Indoor, Outdoor, Cactus/Indoor, Fern/Indoor, Rose/Outdoor
    And the following plants exist:
      | name                      | category | price    | quantity |
      | Snake Plant               | Cactus   | 15.75    | 10       |
      | Aloe Vera                 | Fern     | 10.50    | 4        |
      | Boston Fern               | Fern     | 12.50    | 6        |
      | Ivy                       | Rose     | 0.01     | 0        |
      | Golden Barrel Cactus Tree | Cactus   | 10000.00 | 5        |
    When I retrieve the default admin plant list
    Then the plant API status is 200 with message "Plants retrieved successfully"
    And the plant list page 1 has size 10, totalElements 5 and plants in order:
      | name                      | lowStock |
      | Aloe Vera                 | true     |
      | Boston Fern               | false    |
      | Golden Barrel Cactus Tree | false    |
      | Ivy                       | true     |
      | Snake Plant               | false    |

  @TC-APM-API-014 @known-bug
  Scenario: Multi-page plant list returns 10 plants on page 1 and 2 remaining plants on page 2
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor
    And 12 alphabetical plants exist in category "Cactus"
    When I retrieve page 1 and page 2 of the admin plant list
    Then the plant API status is 200 with message "Plants retrieved successfully"
    And page 1 returns 10 plants and page 2 returns the remaining 2 plants of 12 total

  @TC-APM-API-015
  Scenario: Plant search performs case-insensitive partial matching
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor, Fern/Indoor
    And the following plants exist:
      | name        | category | price | quantity |
      | Aloe Vera   | Fern     | 10.50 | 4        |
      | Snake Plant | Cactus   | 15.75 | 10       |
    When I search admin plants with "aloe"
    Then the plant API status is 200 with message "Plants retrieved successfully"
    And the plant list returns totalElements 1 with names "Aloe Vera"

  @TC-APM-API-015
  Scenario Outline: Plant search treats SQL wildcard characters as literals when absent
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor
    And the plant "Snake Plant" exists in category "Cactus" with price 15.75 and quantity 10
    When I search admin plants with "<term>"
    Then the plant API status is 200 with message "Plants retrieved successfully"
    And the plant list is empty with totalElements 0

    Examples:
      | term |
      | %    |
      | _    |

  @TC-APM-API-015
  Scenario Outline: Plant search matches literal percent and underscore characters only
    Given the plant API role is Admin
    And the plant categories are Indoor, Cactus/Indoor
    And the following plants exist:
      | name           | category | price | quantity |
      | 100% Wild_Moss | Cactus   | 14.00 | 7        |
      | Snake Plant    | Cactus   | 15.75 | 10       |
      | Aloe Vera      | Cactus   | 10.50 | 4        |
    When I search admin plants with "<term>"
    Then the plant API status is 200 with message "Plants retrieved successfully"
    And the plant list returns totalElements 1 with names "100% Wild_Moss"

    Examples:
      | term |
      | %    |
      | _    |

  @TC-APM-API-016
  Scenario: Filtering by a sub-category returns only plants in that sub-category
    Given the plant API role is Admin
    And the plant categories are Indoor, Outdoor, Cactus/Indoor, Fern/Indoor, Rose/Outdoor
    And the following plants exist:
      | name                      | category | price    | quantity |
      | Snake Plant               | Cactus   | 15.75    | 10       |
      | Golden Barrel Cactus Tree | Cactus   | 10000.00 | 5        |
      | Aloe Vera                 | Fern     | 10.50    | 4        |
      | Boston Fern               | Fern     | 12.50    | 6        |
      | Ivy                       | Rose     | 0.01     | 0        |
    When I filter admin plants by category "Cactus"
    Then the plant API status is 200 with message "Plants retrieved successfully"
    And the plant list returns totalElements 2 with names "Golden Barrel Cactus Tree, Snake Plant"

  @TC-APM-API-016
  Scenario: Filtering by a main category returns plants across all its sub-categories
    Given the plant API role is Admin
    And the plant categories are Indoor, Outdoor, Cactus/Indoor, Fern/Indoor, Rose/Outdoor
    And the following plants exist:
      | name                      | category | price    | quantity |
      | Snake Plant               | Cactus   | 15.75    | 10       |
      | Golden Barrel Cactus Tree | Cactus   | 10000.00 | 5        |
      | Aloe Vera                 | Fern     | 10.50    | 4        |
      | Boston Fern               | Fern     | 12.50    | 6        |
      | Ivy                       | Rose     | 0.01     | 0        |
    When I filter admin plants by category "Indoor"
    Then the plant API status is 200 with message "Plants retrieved successfully"
    And the plant list returns totalElements 4 with names "Aloe Vera, Boston Fern, Golden Barrel Cactus Tree, Snake Plant"

  @TC-APM-API-016
  Scenario: Filtering by a nonexistent category ID returns an empty list
    Given the plant API role is Admin
    And category ID 999999 does not exist
    And the plant categories are Indoor, Cactus/Indoor
    And the plant "Snake Plant" exists in category "Cactus" with price 15.75 and quantity 10
    When I filter admin plants by category ID 999999
    Then the plant API status is 200 with message "Plants retrieved successfully"
    And the plant list is empty with totalElements 0
