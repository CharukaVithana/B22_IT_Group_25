@client-management
Feature: Client registration, authentication and account lifecycle
  As a client or admin
  I want account access and status changes to follow the documented rules
  So that client accounts remain secure and manageable

  @smoke @TC-CRAUM-API-01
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
  Scenario Outline: Registration is rejected when <field> is <problem>
    Given a guest has valid registration details
    And the admin is logged in
    When the guest registers with these changes:
      | <field> | <value> |
    Then the response status code should be 400
    And the response message should be "Validation failed"
    And the only field error should be "<error>" for "<field>"
    But no account should be created for the guest

    Examples:
      | field           | problem             | value                                                  | error                                                              |
      | fullName        | empty               |                                                        | Full name is required                                              |
      | fullName        | 1 character         | K                                                      | Full name must be between 2 and 50 characters                      |
      | fullName        | 51 characters       | KasunKasunKasunKasunKasunKasunKasunKasunKasunKasunK    | Full name must be between 2 and 50 characters                      |
      | email           | empty               |                                                        | Email is required                                                  |
      | email           | 101 characters      | eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.com | Email must not exceed 100 characters                               |
      | email           | missing the @ sign  | kasun.example.com                                      | Please enter a valid email address                                 |
      | username        | empty               |                                                        | Username is required                                               |
      | username        | 3 characters        | kas                                                    | Username must be between 4 and 20 characters                       |
      | username        | 21 characters       | kasun_kasun_kasun_kas                                  | Username must be between 4 and 20 characters                       |
      | username        | using a hyphen      | kasun-07                                               | Username can only contain letters, numbers and underscores        |
      | confirmPassword | different           | Kasun@124                                              | Passwords do not match                                             |

  Scenario Outline: Registration rejects a password that is <problem>
    Given a guest has valid registration details
    And the admin is logged in
    When the guest registers with these changes:
      | password        | <password> |
      | confirmPassword | <password> |
    Then the response status code should be 400
    And the only field error should be "<error>" for "password"
    But no account should be created for the guest

    Examples:
      | problem              | password              | error                                                                                      |
      | 7 characters         | Kasun@1               | Password must be between 8 and 20 characters                                               |
      | 21 characters        | Kasun@123Kasun@123Kas | Password must be between 8 and 20 characters                                               |
      | missing an uppercase | kasun@123             | Password must contain at least one uppercase letter, one lowercase letter and one number   |
      | missing a number     | Kasun@abc             | Password must contain at least one uppercase letter, one lowercase letter and one number   |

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

  @smoke @TC-CRAUM-API-07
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

  Scenario: A guest is not allowed to see the user list
    When a guest requests the user list
    Then the response status code should be 401
    And the response message should be "Authentication required"
    But no data should be returned

  @smoke @TC-CRAUM-API-10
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

  @smoke @TC-CRAUM-API-13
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

  Scenario: An active client cannot be activated again
    Given a client has registered on the Client App
    And the admin is logged in
    When the admin activates the client
    Then the response status code should be 409
    And the response message should be "User is already active"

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

  Scenario: A client registered on the Client App can log in
    Given a client has registered on the Client App
    When the client logs in to the Client App
    Then the response status code should be 200
    And the response message should be "Login successful"
    And a login token should be issued to the client

  Scenario: A client registered on the Client App is refused by the Admin App
    Given a client has registered on the Client App
    When the client logs in to the Admin App
    Then the response status code should be 403
    And the response message should be "You are not authorized to access the Admin App."

  Scenario: The username is not case-sensitive
    Given a client has registered on the Client App
    When the client logs in to the Client App with the username in upper case
    Then the response status code should be 200
    And a login token should be issued to the client

  Scenario Outline: The password must match exactly (<problem>)
    Given a client has registered on the Client App
    When the client logs in to the Client App with the password "<password>"
    Then the response status code should be 401
    And the response message should be "Invalid username or password."
    But no data should be returned

    Examples:
      | problem              | password  |
      | wrong last character | Kasun@124 |
      | different case       | kasun@123 |

  Scenario Outline: The <field> is required to log in
    When a guest logs in to the Client App with username "<username>" and password "<password>"
    Then the response status code should be 400
    And the only field error should be "<error>" for "<field>"

    Examples:
      | field    | username | password  | error                |
      | username |          | Kasun@123 | Username is required |
      | password | kasun_07 |           | Password is required |

  Scenario Outline: An inactive client with a <kind> password cannot log in
    Given a client has registered on the Client App
    And the admin is logged in
    And the admin deactivates the client
    When the client logs in to the Client App with the password "<password>"
    Then the response status code should be <status>
    And the response message should be "<message>"

    Examples:
      | kind    | password  | status | message                                               |
      | correct | Kasun@123 | 403    | Your account is inactive. Please contact support.    |
      | wrong   | Kasun@124 | 401    | Invalid username or password.                       |

  @smoke @TC-CRAUM-API-14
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
