@224172F
Feature: Admin dashboard via UI

  @TC-ASD-UI-01
  Scenario: Admin sees the dashboard after logging in
    Given I am on the Admin login page
    When I log in as the Admin
    Then the dashboard opens with Dashboard highlighted in the menu
    And the Categories, Plants, Sales and Client Users cards are shown

  @TC-ASD-UI-02
  Scenario: A visitor is sent to the login page
    When I open the dashboard without logging in
    Then the Admin login page is shown
    And no dashboard data is shown

  @TC-ASD-UI-17 @known-bug
  Scenario: The View users link opens the Users page
    Given I am on the Admin login page
    When I log in as the Admin
    And I click View users on the dashboard
    Then the Users page opens
