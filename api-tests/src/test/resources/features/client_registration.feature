# Group 25 - 224049K Edirisinghe T.S - SRS 7.2 Registration
@registration
Feature: Client registration
  As a guest
  I want to create a client account
  So that I can buy plants

  Background:
    Given a guest has valid registration details
    And the admin is logged in

  @smoke @TC-CRAUM-API-01
  Scenario: A new account is created as an active client
    When the guest registers
    Then the response status code should be 201
    And the response success flag should be "true"
    And the response message should be "Registration successful. Please log in."
    And the response should contain the client's details with role "CLIENT" and status "ACTIVE"
    And the user list should show the client with role "CLIENT" and status "ACTIVE"

  @TC-CRAUM-API-02
  Scenario: A role sent in the request is ignored
    When the guest registers with the extra role "ADMIN"
    Then the response status code should be 201
    And the response message should be "Registration successful. Please log in."
    And the response should contain the client's details with role "CLIENT" and status "ACTIVE"
    And the user list should show the client with role "CLIENT" and status "ACTIVE"

  @TC-CRAUM-API-03
  Scenario Outline: Registration is rejected when <field> is <problem>
    When the guest registers with these changes:
      | <field> | <value> |
    Then the response status code should be 400
    And the response success flag should be "false"
    And the response message should be "Validation failed"
    And the only field error should be "<error>" for "<field>"
    But no account should be created for the guest

    Examples:
      | field           | problem              | value                                                                                                 | error                                                              |
      | fullName        | empty                |                                                                                                       | Full name is required                                              |
      | fullName        | 1 character          | K                                                                                                     | Full name must be between 2 and 50 characters                      |
      | fullName        | 51 characters        | KasunKasunKasunKasunKasunKasunKasunKasunKasunKasunK                                                   | Full name must be between 2 and 50 characters                      |
      | email           | empty                |                                                                                                       | Email is required                                                  |
      | email           | 101 characters       | eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.com | Email must not exceed 100 characters                               |
      | email           | missing the @ sign   | kasun.example.com                                                                                     | Please enter a valid email address                                 |
      | username        | empty                |                                                                                                       | Username is required                                               |
      | username        | 3 characters         | kas                                                                                                   | Username must be between 4 and 20 characters                       |
      | username        | 21 characters        | kasun_kasun_kasun_kas                                                                                 | Username must be between 4 and 20 characters                       |
      | username        | using a hyphen       | kasun-07                                                                                              | Username can only contain letters, numbers and underscores         |
      | confirmPassword | different            | Kasun@124                                                                                             | Passwords do not match                                             |

  Scenario Outline: Registration is rejected when the password is <problem>
    When the guest registers with these changes:
      | password        | <password> |
      | confirmPassword | <password> |
    Then the response status code should be 400
    And the only field error should be "<error>" for "password"
    But no account should be created for the guest

    Examples:
      | problem                 | password              | error                                                                                      |
      | 7 characters            | Kasun@1               | Password must be between 8 and 20 characters                                               |
      | 21 characters           | Kasun@123Kasun@123Kas | Password must be between 8 and 20 characters                                               |
      | missing an uppercase    | kasun@123             | Password must contain at least one uppercase letter, one lowercase letter and one number |
      | missing a number        | Kasun@abc             | Password must contain at least one uppercase letter, one lowercase letter and one number |

  @TC-CRAUM-API-04
  Scenario: The email format is checked before the username is checked for duplicates
    When the guest registers with these changes:
      | username | ADMIN             |
      | email    | kamal.example.com |
    Then the response status code should be 400
    And the response success flag should be "false"
    And the response message should be "Validation failed"
    And the only field error should be "Please enter a valid email address" for "email"

  @TC-CRAUM-API-05
  Scenario: The admin username cannot be used in any letter case
    When the guest registers with these changes:
      | username | ADMIN |
    Then the response status code should be 409
    And the response success flag should be "false"
    And the only field error should be "Username is already taken" for "username"
    But no account should be created for the guest
