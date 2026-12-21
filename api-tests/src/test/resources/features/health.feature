Feature: Application Health Check
  As a QA engineer
  I want to verify the training application API is reachable and healthy
  So that downstream API test suites can run reliably

  Scenario: Health endpoint reports application UP
    When I send a GET request to "/api/health"
    Then the response status code should be 200
