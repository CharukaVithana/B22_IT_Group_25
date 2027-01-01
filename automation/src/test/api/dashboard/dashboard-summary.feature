@224172F
Feature: Admin dashboard summary via API

  @TC-ASD-API-01
  Scenario: Guest cannot see the dashboard summary
    When a Guest requests the dashboard summary
    Then the response is 401 with message "Authentication required"
    And the response data is absent or null

  @TC-ASD-API-02
  Scenario: Client cannot see the dashboard summary
    When a Client requests the dashboard summary
    Then the response is 403 with message "You do not have permission to access this resource"
    And the response data is absent or null

  @TC-ASD-API-03
  Scenario: Admin can see the dashboard summary
    When an Admin requests the dashboard summary
    Then the response is 200 with message "Dashboard summary retrieved successfully"
    And the summary shows categories, plants, sales and users

  @TC-ASD-API-04
  Scenario: A fake token cannot open the dashboard summary
    When someone with a fake token requests the dashboard summary
    Then the response is 401 with message "Invalid or expired token"
    And the response data is absent or null