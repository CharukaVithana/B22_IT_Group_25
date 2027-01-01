@224204H
Feature: Client plant catalog

  Background:
    Given I open the Plant Catalog as a Guest

  @TC-CCD-UI-001
  Scenario: Guest sees Login and Register in the header
    Then the Guest header shows Login and Register

  @TC-CCD-UI-002
  Scenario: Logged-in Client sees their account links
    When I log in as a newly registered Client
    Then the Client header shows the username and account links

  @TC-CCD-UI-003
  Scenario: Visiting /client opens the Plant Catalog
    When I visit /client
    Then the Plant Catalog is displayed at its URL

  @TC-CCD-UI-004
  Scenario: Sixteen plants are split across two pages without duplicates
    When I browse both pages of the catalog
    Then the pages show:
      | plants | summary                    |
      | 12     | Showing 1–12 of 16 plants  |
      | 4      | Showing 13–16 of 16 plants |
    And no plant appears twice

  @TC-CCD-UI-005
  Scenario: Aloe Vera card shows its name category price and stock
    Then the "Aloe Vera" card shows:
      | category     | Succulent |
      | price        | 12.50     |
      | stock        | In Stock  |
      | badge colour | green     |
      | Buy button   | enabled   |

  @TC-CCD-UI-006
  Scenario: Boston Fern shows the low-stock badge
    Then Boston Fern shows the orange Only 4 left badge and an enabled Buy button

  @TC-CCD-UI-007
  Scenario: Jade Plant shows In Stock without revealing its quantity
    Then Jade Plant shows In Stock without a quantity and has an enabled Buy button

  @TC-CCD-UI-008 @known-bug @BUG_018
  Scenario: Basil Pot is out of stock and cannot be bought
    Then Basil Pot shows the red Out of Stock badge and a disabled Buy button
    And the page remains on the Plant Catalog

  @TC-CCD-UI-009
  Scenario: Searching fern shows only matching plants
    When I search for "fern"
    Then only Boston Fern and Maidenhair Fern are shown

  @TC-CCD-UI-010
  Scenario: Searching for a missing plant shows the empty message
    When I search for "zzzxyz"
    Then the catalog shows No plants found

  @TC-CCD-UI-011
  Scenario: Category filter lists main categories with their sub-categories
    Then the category filter shows:
      | All categories |
      | All Indoor     |
      | Ferns          |
      | Succulent      |
      | All Outdoor    |
      | Herbs          |

  @TC-CCD-UI-011
  Scenario: Filtering Indoor includes all its sub-categories
    When I filter the catalog by "All Indoor"
    And I browse both pages of the catalog
    Then the pages show:
      | plants | summary                    |
      | 12     | Showing 1–12 of 14 plants  |
      | 2      | Showing 13–14 of 14 plants |
    And the results include "Boston Fern" and "Maidenhair Fern"
    And the results do not include "Basil Pot" or "Mint Pot"

  @TC-CCD-UI-012
  Scenario: Sorting by price from high to low
    When I sort plants by price from high to low
    Then the first plants on the page are:
      | name            | price |
      | Maidenhair Fern | 30.00 |
      | Jade Plant      | 25.00 |
      | Boston Fern     | 18.75 |
      | Aloe Vera       | 12.50 |
    And the page address contains "sortBy=price" and "sortDir=desc"

  @TC-CCD-UI-013
  Scenario: Guest is sent to Login when choosing Buy
    When I choose Buy for Aloe Vera
    Then I am sent to the Client Login page

  @TC-CCD-UI-014
  Scenario: Aloe Vera details show its category price and stock
    When I open Plant Details for Aloe Vera
    Then the plant details show:
      | name         | Aloe Vera          |
      | category     | Indoor > Succulent |
      | price        | 12.50              |
      | stock        | In Stock           |
      | badge colour | green              |
      | Buy button   | enabled            |

  @TC-CCD-UI-015
  Scenario: Missing plant ID shows Plant not found
    When I open Plant Details for a missing plant ID
    Then the Plant not found message is displayed without details
