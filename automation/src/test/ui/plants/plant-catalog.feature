@224204H
Feature: Client plant catalog

  Background:
    Given I open the Plant Catalog as a Guest

  @TC-CCD-UI-001
  Scenario: Guest sees Login and Register in the header
    Then the Guest header shows Login and Register

  @TC-CCD-UI-002
  Scenario: Logged-in Client sees their account links
    When I log in as the default Client
    Then the Client header shows the username and account links

  @TC-CCD-UI-003
  Scenario: Visiting /client opens the Plant Catalog
    When I visit /client
    Then the Plant Catalog is displayed at its URL

  @TC-CCD-UI-004
  Scenario: Sixteen plants are split across two pages without duplicates
    Then page one shows twelve plants
    When I go to page two
    Then page two shows the remaining four plants without duplicates

  @TC-CCD-UI-005
  Scenario: Aloe Vera card shows its name category price and stock
    Then the Aloe Vera card shows its expected details

  @TC-CCD-UI-006
  Scenario: Boston Fern shows the low-stock badge
    Then Boston Fern shows the orange Only 4 left badge and an enabled Buy button

  @TC-CCD-UI-007
  Scenario: Jade Plant shows In Stock without revealing its quantity
    Then Jade Plant shows In Stock without a quantity and has an enabled Buy button

  @TC-CCD-UI-008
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
  Scenario: Filtering Indoor includes all its sub-categories
    Then the category filter shows the main categories and sub-categories
    When I select the Indoor category group
    Then the Indoor results span two pages and exclude Outdoor herbs

  @TC-CCD-UI-012
  Scenario: Sorting by price from high to low
    When I sort plants by price from high to low
    Then the four highest-priced plants are in the expected order

  @TC-CCD-UI-013
  Scenario: Guest is sent to Login when choosing Buy
    When I choose Buy for Aloe Vera
    Then I am sent to the Client Login page

  @TC-CCD-UI-014
  Scenario: Aloe Vera details show its category price and stock
    When I open Plant Details for Aloe Vera
    Then Aloe Vera details show the expected category price and stock

  @TC-CCD-UI-015
  Scenario: Missing plant ID shows Plant not found
    When I open Plant Details for a missing plant ID
    Then the Plant not found message is displayed without details
