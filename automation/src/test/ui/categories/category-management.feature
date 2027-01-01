@member1 @224027R
Feature: Admin category management via UI

  Background:
    Given an admin is using the isolated category test database

  @TC-CAT-UI-001 @known-bug @BUG_019
  Scenario: Paginate twelve categories and use the responsive admin layout
    Given twelve numbered categories exist
    When I open the category list
    Then paging shows the expected rows on both pages and returns to page one
    And the layout adapts at 991 and 575 pixels
    And at 360 pixels I can scroll to the Actions buttons and edit Cat01
    And the category list shows the required Admin branding

  @TC-CAT-UI-002
  Scenario: Search with the button and Enter and restore a searched URL
    Given the fixture is Indoor, Outdoor, Ferns/Indoor
    When I open the category list
    Then searching for "dOo" with the button shows "Indoor, Outdoor"
    And refresh, Back and a bookmarked URL restore the search
    And searching for "fEr" with Enter shows "Ferns"

  @TC-CAT-UI-003 @known-bug @BUG_001
  Scenario: Filter by parent and reset all controls
    Given the fixture is Indoor, Outdoor, Ferns/Indoor, Cactus/Indoor, Roses/Outdoor
    When I open the category list
    And I select Indoor from the main-category filter
    Then only the two Indoor children appear
    When I search for Cactus, sort Name descending and reset
    Then all rows and default controls are restored

  @TC-CAT-UI-004
  Scenario: Toggle Parent sorting and refresh
    Given the fixture is Indoor, Outdoor, Ferns/Indoor, Roses/Outdoor
    When I open the category list
    And I change the default ID sort to Parent
    Then main categories precede Indoor and Outdoor children
    When I sort by Parent
    Then children precede main categories and refresh retains the sort

  @TC-CAT-UI-005
  Scenario: Display an empty search result
    Given the fixture is Indoor
    When I open the category list
    Then Indoor is visible in the unfiltered list
    When I search for "zzznomatch" using the button
    Then the empty state has no records or summary

  @TC-CAT-UI-006
  Scenario: Trim a main category name and disable pending Save
    When I open Add Category
    And I enter "  Herbs  "
    And I save while observing the pending request
    Then the category is created
    And dismissing the alert leaves trimmed Herbs in the list and edit form

  @TC-CAT-UI-007
  Scenario: Create a child using the main-only dropdown
    Given the fixture is Indoor, Outdoor, Ferns/Indoor
    When I open Add Category
    Then only main categories are offered as parents
    When I save "Cactus" under "Indoor"
    Then the category is created
    And the list shows "Cactus" under "Indoor"

  @TC-CAT-UI-008
  Scenario: Reject an empty name
    When I open Add Category
    And I save the form
    Then the name error is "Category name is required"
    And no category exists

  @TC-CAT-UI-009
  Scenario: Allow eleven characters to be typed and reject a two-character submission
    When I open Add Category
    And I enter "ABCDEFGHIJK"
    And I enter "Ab"
    And I save the form
    Then the name error is "Category name must be between 3 and 10 characters"
    And no category exists

  @TC-CAT-UI-010
  Scenario: Create a three-character main name
    When I open Add Category
    And I enter "Oak"
    And I save the form
    Then the category is created
    And the list shows "Oak" under "—"

  @TC-CAT-UI-011
  Scenario: Reject a duplicate sibling ignoring case
    Given the fixture is Indoor, Ferns/Indoor
    When I open Add Category
    And I save "FERNS" under "Indoor"
    Then the name error is "Category name already exists"
    And the original Ferns is the only child

  @TC-CAT-UI-012
  Scenario: Allow the same child name under different parents
    Given the fixture is Indoor, Outdoor, Ferns/Indoor
    When I open Add Category
    And I save "Ferns" under "Outdoor"
    Then the category is created
    And the list shows "Ferns" under "Indoor"
    And the list shows "Ferns" under "Outdoor"

  @TC-CAT-UI-013
  Scenario: Update a main category and visit missing edit IDs
    Given the fixture is Herbs, Indoor
    When I edit Herbs
    Then the edit form excludes Herbs from its parent options
    When I save the name "Greens"
    Then the renamed main category retains its ID
    And missing numeric and nonnumeric edit IDs offer a way back

  @TC-CAT-UI-014
  Scenario: Cancel deletion then delete the last record on page two
    Given ten numbered categories and Herbs exist
    When I open the last category page
    Then only Herbs is on the last page
    When I cancel deleting Herbs on page two
    And I confirm the deletion of "Herbs"
    Then page one returns with ten categories and no paging

  @TC-CAT-UI-015
  Scenario: Block deleting a parent with two children
    Given the fixture is Indoor, Ferns/Indoor, Cactus/Indoor
    When I open the category list
    And I confirm the deletion of "Indoor"
    Then the dismissible error reports two children and all records remain

  @known-bug @BUG_002
  Scenario: An out-of-range page size falls back to ten categories per page
    Given twelve numbered categories exist
    When I open the category list
    Then the list shows the default page of ten categories
    When I open the category list with size 101 in the address
    Then the list shows the default page of ten categories
