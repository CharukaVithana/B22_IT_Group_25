@member5 @224204H
Feature: Public plant catalog API

  @TC-CCD-API-001
  Scenario: Guest receives the first 12 plants and paging details by default
    When I request the plant list without query parameters
    Then the response is 200 with message "Plants retrieved successfully"
    And the plant page shows:
      | plants        | 12    |
      | page          | 1     |
      | size          | 12    |
      | totalElements | 16    |
      | totalPages    | 2     |
      | first         | true  |
      | last          | false |

  @TC-CCD-API-002
  Scenario: Guest receives the first page in default name order
    When I request the plant list without query parameters
    Then the response status is 200
    And the plants are listed in this order:
      | Aloe Vera       |
      | Basil Pot       |
      | Boston Fern     |
      | Jade Plant      |
      | Maidenhair Fern |
      | Mint Pot        |
      | Test Plant 10   |
      | Test Plant 11   |
      | Test Plant 12   |
      | Test Plant 13   |
      | Test Plant 14   |
      | Test Plant 15   |

  @TC-CCD-API-003
  Scenario: Guest receives the last four plants when requesting page two
    When I request page 2 of the plant list
    Then the response status is 200
    And the plant page shows:
      | plants | 4     |
      | page   | 2     |
      | first  | false |
      | last   | true  |
    And the plants are listed in this order:
      | Test Plant 16 |
      | Test Plant 7  |
      | Test Plant 8  |
      | Test Plant 9  |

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
    When I search the plant list for "%"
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
    And the plants are listed with these prices:
      | name            | price |
      | Maidenhair Fern | 30    |
      | Jade Plant      | 25    |
      | Boston Fern     | 18.75 |

  Scenario Outline: <plant> with <stock> in stock is shown as "<label>"
    When I search the plant list for "<plant>"
    Then the response status is 200
    And "<plant>" has stock status "<status>" and label "<label>"
    And "<plant>" shows available quantity "<shown quantity>"
    And "<plant>" can be bought: "<can buy>"

    @TC-CCD-API-011
    Examples: Low stock shows the remaining quantity
      | plant       | stock | status    | label       | shown quantity | can buy |
      | Boston Fern | 4     | LOW_STOCK | Only 4 left | 4              | yes     |

    @TC-CCD-API-012
    Examples: The in-stock threshold hides the quantity
      | plant      | stock | status   | label    | shown quantity | can buy |
      | Jade Plant | 5     | IN_STOCK | In Stock | hidden         | yes     |

    @TC-CCD-API-013
    Examples: Zero stock cannot be bought and hides the quantity
      | plant     | stock | status       | label        | shown quantity | can buy |
      | Basil Pot | 0     | OUT_OF_STOCK | Out of Stock | hidden         | no      |

  @TC-CCD-API-014
  Scenario: Client token can retrieve Aloe Vera details
    Given the user is authenticated as a Client
    When I request Aloe Vera details with that token
    Then the response is 200 with message "Plant retrieved successfully"
    And the plant details include:
      | name               | Aloe Vera          |
      | categoryName       | Succulent          |
      | parentCategoryName | Indoor             |
      | categoryPath       | Indoor > Succulent |
      | price              | 12.5               |
      | stockStatus        | IN_STOCK           |
      | canBuy             | true               |

  @TC-CCD-API-015
  Scenario: Guest receives not found for a missing plant ID
    When I request plant details for ID 999999
    Then the response is 404 with message "Plant not found"
    And the response omits the data property
