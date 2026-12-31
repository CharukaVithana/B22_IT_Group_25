@224172F
Feature: Admin dashboard summary via API

  @TC-ASD-API-01
  Scenario: Guest cannot see the dashboard summary
    When a Guest requests the dashboard summary
    Then the response is 401 with message "Authentication required"
    And no dashboard data is returned