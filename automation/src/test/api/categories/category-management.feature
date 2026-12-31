@member1 @224027R
Feature: Admin category management via API

  @TC-CAT-API-001
  Scenario: Combine search, parent and name ordering
    Given the category API role is Admin
    And the category fixtures are Indoor, Outdoor, Cactus/Indoor, CactusBlue/Indoor, Ferns/Indoor, CactusRed/Outdoor
    When I search for cAc under Indoor by ascending name
    Then the response is 200 with message "Categories retrieved successfully"
    And only Cactus and CactusBlue are returned in order with their parent

  @TC-CAT-API-002
  Scenario: List main categories in name order, excluding the edited category
    Given the category API role is Admin
    And the category database starts empty
    And the category fixtures are Outdoor, Indoor, Alpine, Ferns/Indoor
    When I list main categories excluding Indoor
    Then the response is 200 with message "Main categories retrieved successfully"
    And only the main categories Alpine and Outdoor are returned in that order

  @TC-CAT-API-003
  Scenario: List only subcategories in parent and name order
    Given the category API role is Admin
    And the category database starts empty
    And the category fixtures are Outdoor, Indoor, Roses/Outdoor, Ferns/Indoor, Cactus/Indoor
    When I list subcategories
    Then the response is 200 with message "Sub-categories retrieved successfully"
    And only Cactus, Ferns and Roses are returned in parent and name order

  @TC-CAT-API-004
  Scenario: Read an absent ID
    Given the category API role is Admin
    And the category fixtures are Missing
    When I retrieve a removed fixture ID
    Then the response is 404 with message "Category not found"
    And no category data is returned

  @TC-CAT-API-005
  Scenario: Create ABCDEFGHIJ
    Given the category API role is Admin
    When I create "ABCDEFGHIJ" with parent "none"
    Then the response is 201 with message "Category created successfully"
    And the response and saved category match "ABCDEFGHIJ" with parent "none"

  @TC-CAT-API-006
  Scenario: Create Cactus
    Given the category API role is Admin
    And the category fixtures are Indoor
    When I create "Cactus" with parent "Indoor"
    Then the response is 201 with message "Category created successfully"
    And the response and saved category match "Cactus" with parent "Indoor"

  @TC-CAT-API-007
  Scenario: Reject eleven characters
    Given the category API role is Admin
    When I create "ABCDEFGHIJK" with parent "none"
    Then the response is 400 with message "Validation failed"
    And the name error is "Category name must be between 3 and 10 characters"
    And the category "ABCDEFGHIJK" is absent

  @TC-CAT-API-008
  Scenario: Reject a duplicate sibling
    Given the category API role is Admin
    And the category fixtures are Indoor, Ferns/Indoor
    When I create "FERNS" with parent "Indoor"
    Then the status is 409
    And the name error is "Category name already exists"
    And only the original Ferns remains under Indoor

  @TC-CAT-API-009
  Scenario: Reject self-parenting
    Given the category API role is Admin
    And the category fixtures are Indoor, Ferns/Indoor
    When I move "Ferns" under "Ferns"
    Then the status is 400
    And the parentId error is "A category cannot be its own parent"
    And the original categories are unchanged: Ferns

  @TC-CAT-API-010
  Scenario: Reject a subcategory as parent
    Given the category API role is Admin
    And the category fixtures are Indoor, Ferns/Indoor
    When I create "Moss" with parent "Ferns"
    Then the status is 400
    And the parentId error is "Parent category must be a main category"
    And the category "Moss" is absent

  @TC-CAT-API-011
  Scenario: Keep a parent with children at the top level
    Given the category API role is Admin
    And the category fixtures are Indoor, Outdoor, Ferns/Indoor
    When I move "Indoor" under "Outdoor"
    Then the status is 400
    And the parentId error is "A category with sub-categories cannot be moved under another category"
    And the original categories are unchanged: Indoor, Ferns

  @TC-CAT-API-012
  Scenario: Keep a planted category under its parent
    Given the category API role is Admin
    And the category fixtures are Indoor, Ferns/Indoor
    And Ferns contains a plant
    When I move "Ferns" under "none"
    Then the status is 400
    And the parentId error is "A category with plants must stay a sub-category"
    And the original categories are unchanged: Ferns
    And the assigned plant is unchanged

  @TC-CAT-API-013
  Scenario: Delete an unused category
    Given the category API role is Admin
    And the category fixtures are Herbs
    When I delete Herbs
    Then the response is 200 with message "Category deleted successfully"
    And the response omits data and Herbs cannot be retrieved

  @TC-CAT-API-014
  Scenario: Category list access for Guest
    Given the category API role is Guest
    When I request the category list
    Then the response is 401 with message "Authentication required"
    And no category data is returned

  @TC-CAT-API-015
  Scenario: Category list access for Client
    Given the category API role is Client
    When I request the category list
    Then the response is 403 with message "You do not have permission to access this resource"
    And no category data is returned
