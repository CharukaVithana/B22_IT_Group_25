@client-management
Feature: Client registration, authentication and account lifecycle

  @TC-CRAUM-API-01
  Scenario: A new account is created as an active client
    Given a guest has valid registration details
    And the admin is logged in
    When the guest registers
    Then the response status code should be 201
    And the response success flag should be "true"
    And the response message should be "Registration successful. Please log in."
    And the response should contain the client's details with role "CLIENT" and status "ACTIVE"
    And the user list should show the client with role "CLIENT" and status "ACTIVE"

  @TC-CRAUM-API-02
  Scenario: A role sent in the request is ignored
    Given a guest has valid registration details
    And the admin is logged in
    When the guest registers with the extra role "ADMIN"
    Then the response status code should be 201
    And the response message should be "Registration successful. Please log in."
    And the response should contain the client's details with role "CLIENT" and status "ACTIVE"
    And the user list should show the client with role "CLIENT" and status "ACTIVE"

  @TC-CRAUM-API-03
  Scenario: Registration rejects an email longer than 100 characters
    Given a guest has valid registration details
    When the guest registers with these changes:
      | email | eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.com |
    Then the response status code should be 400
    And the response success flag should be "false"
    And the response message should be "Validation failed"
    And the only field error should be "Email must not exceed 100 characters" for "email"

  @TC-CRAUM-API-04
  Scenario: Email format validation takes precedence over a duplicate username
    Given a guest has valid registration details
    When the guest registers with these changes:
      | username | ADMIN             |
      | email    | kamal.example.com |
    Then the response status code should be 400
    And the response success flag should be "false"
    And the response message should be "Validation failed"
    And the only field error should be "Please enter a valid email address" for "email"

  @TC-CRAUM-API-05
  Scenario: The admin username cannot be registered in any letter case
    Given a guest has valid registration details
    And the admin is logged in
    When the guest registers with these changes:
      | username | ADMIN |
    Then the response status code should be 409
    And the response success flag should be "false"
    And the only field error should be "Username is already taken" for "username"
    But no account should be created for the guest

  @TC-CRAUM-API-06
  Scenario: The email of an inactive client stays reserved
    Given a client has registered on the Client App
    And the admin is logged in
    And the admin deactivates the client
    When another guest registers with the email of that client
    Then the response status code should be 409
    And the response success flag should be "false"
    And the only field error should be "Email is already registered" for "email"

  @TC-CRAUM-API-07
  Scenario: A logged-in client can see their own account details
    Given a client has registered on the Client App
    And the client is logged in
    And the admin is logged in
    When the client requests their account details
    Then the response status code should be 200
    And the response message should be "Account details retrieved successfully"
    And the response should contain the client's id
    And the response should contain the client's details with role "CLIENT" and status "ACTIVE"

  @TC-CRAUM-API-08
  Scenario: The status filter returns inactive clients only
    Given a client has registered on the Client App
    And the admin is logged in
    And the admin deactivates the client
    When the admin lists the users with status "INACTIVE"
    Then the response status code should be 200
    And the response message should be "Users retrieved successfully"
    And the returned users should all have status "INACTIVE"
    And the client should be in the returned users

  @TC-CRAUM-API-09
  Scenario: A client is not allowed to see the user list
    Given a client has registered on the Client App
    And the client is logged in
    When the client requests the user list
    Then the response status code should be 403
    And the response success flag should be "false"
    And the response message should be "You do not have permission to access this resource"
    But no data should be returned

  @TC-CRAUM-API-10
  Scenario: The admin deactivates an active client
    Given a client has registered on the Client App
    And the admin is logged in
    When the admin deactivates the client
    Then the response status code should be 200
    And the response message should be "User deactivated successfully."
    And the response should contain the client's id
    And the response should contain the client's details with role "CLIENT" and status "INACTIVE"
    And the user list should show the client with role "CLIENT" and status "INACTIVE"

  @TC-CRAUM-API-11
  Scenario: An inactive client cannot be deactivated again
    Given a client has registered on the Client App
    And the admin is logged in
    And the admin deactivates the client
    When the admin deactivates the client
    Then the response status code should be 409
    And the response success flag should be "false"
    And the response message should be "User is already inactive"

  @TC-CRAUM-API-12
  Scenario: The admin account cannot be deactivated
    Given the admin is logged in
    When the admin deactivates the default admin account
    Then the response status code should be 404
    And the response success flag should be "false"
    And the response message should be "User not found"
    But the default admin account should still be able to log in

  @TC-CRAUM-API-13
  Scenario: The admin activates an inactive client
    Given a client has registered on the Client App
    And the admin is logged in
    And the admin deactivates the client
    When the admin activates the client
    Then the response status code should be 200
    And the response message should be "User activated successfully."
    And the response should contain the client's id
    And the response should contain the client's details with role "CLIENT" and status "ACTIVE"
    And the user list should show the client with role "CLIENT" and status "ACTIVE"

  @TC-CRAUM-API-14
  Scenario: Deactivating a client ends the current session
    Given a client has registered on the Client App
    And the client is logged in
    And the admin is logged in
    And the admin deactivates the client
    When the client requests their account details
    Then the response status code should be 401
    And the response success flag should be "false"
    And the response message should be "Your account is inactive. Please contact support."
    But no data should be returned

  @TC-CRAUM-API-15
  Scenario: Reactivating a client does not restore an old session
    Given a client has registered on the Client App
    And the client is logged in
    And the admin is logged in
    And the admin deactivates the client
    And the admin activates the client
    When the client requests their account details
    Then the response status code should be 401
    And the response success flag should be "false"
    And the response message should be "Invalid or expired token"
    But no data should be returned

  @known-bug @BUG_009
  Scenario: A deactivated client's token cannot access the admin user list
    Given a client has registered on the Client App
    And the client is logged in
    And the admin is logged in
    And the admin deactivates the client
    When the client requests the user list
    Then the response status code should be 401
    And the response message should be "Your account is inactive. Please contact support."
    But no data should be returned

  @known-bug @BUG_010
  Scenario: A client registered through the API can log in to the Client App
    Given a client has registered through the API
    When the client logs in to the Client App
    Then the response status code should be 200
    And the response message should be "Login successful"
    And a login token should be issued to the client

  @known-bug @BUG_010
  Scenario: A client registered through the API is refused by the Admin App
    Given a client has registered through the API
    When the client logs in to the Admin App
    Then the response status code should be 403
    And the response message should be "You are not authorized to access the Admin App."
