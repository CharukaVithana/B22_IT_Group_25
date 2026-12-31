Feature: Client Buy Plant page via UI

  Background:
    Given a signed-in client for purchase UI tests

  @TC-PUR-UI-001
  Scenario: Display plant details, default quantity 1, and initial total price on Buy Plant
    Given a UI purchase test plant "Fern" priced at 180 with stock 10
    When the client opens Buy Plant from the seeded plant details page
    Then Buy Plant displays the seeded plant name, unit price "180.00", stock "10", quantity "1", and total "180.00"

  @TC-PUR-UI-002
  Scenario: Display Plant not found and Back to Catalog for a nonexistent plant ID
    When the client visits Buy Plant directly for nonexistent plant ID 111234
    Then Buy Plant shows "Plant not found" with a visible Back to Catalog link
    When the client clicks Back to Catalog
    Then the browser navigates to "/client/plants"

  @TC-PUR-UI-003
  Scenario: Update total price live when quantity changes
    Given a UI purchase test plant "Fern" priced at 180 with stock 10
    When the client opens Buy Plant from the seeded plant details page
    And the client enters quantity "4" on Buy Plant
    Then Buy Plant total price updates to "720.00"

  @TC-PUR-UI-004
  Scenario: Reject blank quantity with inline validation and dash total price
    Given a UI purchase test plant "Fern" priced at 180 with stock 5
    When the client opens Buy Plant from the seeded plant details page
    And the client enters quantity "" on Buy Plant and attempts confirmation
    Then Buy Plant displays quantity error "Quantity is required" and total price "–"
    And the client remains on the Buy Plant page

  @TC-PUR-UI-005
  Scenario: Reject fractional quantity with inline validation and dash total price
    Given a UI purchase test plant "Fern" priced at 180 with stock 5
    When the client opens Buy Plant from the seeded plant details page
    And the client enters quantity "1.5" on Buy Plant and attempts confirmation
    Then Buy Plant displays quantity error "Quantity must be a whole number" and total price "–"
    And the client remains on the Buy Plant page

  @TC-PUR-UI-006 @known-bug @BUG_006
  Scenario: Reject zero quantity with inline validation and dash total price
    Given a UI purchase test plant "Fern" priced at 180 with stock 5
    When the client opens Buy Plant from the seeded plant details page
    And the client enters quantity "0" on Buy Plant and attempts confirmation
    Then Buy Plant displays quantity error "Quantity must be greater than 0" and total price "–"
    And the client remains on the Buy Plant page

  @TC-PUR-UI-008
  Scenario: Show yellow out-of-stock banner and disable Confirm Purchase for zero-stock plant
    Given a UI purchase test plant "Fern" priced at 180 with stock 0
    When the client visits Buy Plant directly for the seeded plant
    Then Buy Plant shows a yellow out-of-stock banner "This plant is out of stock" and Confirm Purchase is disabled

  @TC-PUR-UI-010
  Scenario: Return to plant details when clicking Cancel on Buy Plant
    Given a UI purchase test plant "Fern" priced at 180 with stock 5
    When the client opens Buy Plant from the seeded plant details page
    And the client clicks Cancel on Buy Plant
    Then the browser returns to the seeded plant details page

  @TC-PUR-UI-014 @known-bug @BUG_006
  Scenario: Reject negative quantity with inline validation and dash total price
    Given a UI purchase test plant "Fern" priced at 180 with stock 5
    When the client opens Buy Plant from the seeded plant details page
    And the client enters quantity "-1" on Buy Plant and attempts confirmation
    Then Buy Plant displays quantity error "Quantity must be greater than 0" and total price "–"
    And the client remains on the Buy Plant page
