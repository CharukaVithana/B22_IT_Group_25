@client-management
Feature: Client registration and account management in the browser
  As a client or admin
  I want to manage accounts through the application
  So that account access and status changes are visible and secure

  @TC-CRAUM-UI-01
  Scenario: A logged-in client opening registration is sent to the Plant Catalog
    Given a registered client is logged in to the Client App
    When the client opens the Registration page
    Then the client is sent to the Plant Catalog

  @TC-CRAUM-UI-02
  Scenario: A guest is not logged in after registering
    Given a guest is on the Registration page
    When the guest registers with valid details
    Then the guest is sent to the Client login page with a success message

  @TC-CRAUM-UI-03
  Scenario: Required messages appear below every empty registration field
    Given a guest is on the Registration page
    When the guest submits the empty form
    Then every required field shows its red validation message

  @TC-CRAUM-UI-04
  Scenario: A password mismatch is shown below Confirm Password only
    Given a guest is on the Registration page
    When the guest submits a mismatched password
    Then only Confirm Password shows the mismatch message

  @TC-CRAUM-UI-05
  Scenario: Registration trims spaces around Full Name, Email and Username
    Given a guest is on the Registration page
    When the guest registers with spaces around Full Name, Email and Username
    Then the admin user list shows the trimmed values

  @TC-CRAUM-UI-06
  Scenario: Registration does not trim the password
    Given a guest is on the Registration page
    When the guest enters a trailing space in the password only
    Then the mismatch message is shown below Confirm Password

  @TC-CRAUM-UI-07
  Scenario: An existing username is rejected when entered in upper case
    Given a client with an existing username is registered
    And a guest is on the Registration page
    When a guest registers with that username in upper case
    Then the username validation message is shown

  @TC-CRAUM-UI-08
  Scenario: The user list contains clients but not the admin account
    Given a client is registered and the admin is logged in
    When the admin opens the user list and searches for the admin account
    Then no user row is found for the admin account

  @TC-CRAUM-UI-09
  Scenario: Each user row offers only the action for its current status
    Given a client is registered and the admin is logged in
    When the admin changes the client's status from Active to Inactive
    Then the client row offers only the Activate action

  @TC-CRAUM-UI-10
  Scenario: Searching for a missing user shows the empty state
    Given a client is registered and the admin is logged in
    When the admin searches for a missing user
    Then the user list shows the empty state

  @known-bug @BUG_011 @TC-CRAUM-UI-11
  Scenario: Cancelling deactivation leaves the client Active
    Given a client is registered and the admin is logged in
    When the admin opens and cancels the deactivation confirmation
    Then the client remains Active with the Deactivate action

  @TC-CRAUM-UI-12
  Scenario: Confirming deactivation makes the client Inactive
    Given a client is registered and the admin is logged in
    When the admin confirms client deactivation
    Then the client is Inactive and the Activate action is shown

  @TC-CRAUM-UI-13
  Scenario: Activating an inactive client needs no confirmation
    Given an inactive client is registered and the admin is logged in
    When the admin activates the client
    Then the client is Active without a confirmation dialog

  @TC-CRAUM-UI-14
  Scenario: Deactivation ends the logged-in client's session
    Given a registered client is logged in to the Client App
    When the admin deactivates the client and the client opens Purchases
    Then the client is redirected to login with the inactive-account message

  @TC-CRAUM-UI-15
  Scenario: A reactivated client can still see an earlier purchase
    Given a registered client has an earlier purchase
    When the admin deactivates and reactivates the client
    And the client logs in again and opens Purchases
    Then the earlier purchase and its purchase date are displayed

  @known-bug @BUG_010
  Scenario: A client registered through the API can log in to the Client App
    Given a client is registered through the API without the browser header
    When the client logs in through the Client App
    Then the Plant Catalog is displayed

  @known-bug @BUG_010
  Scenario: A client registered through the API is refused by the Admin App
    Given a client is registered through the API without the browser header
    When the client logs in through the Admin App
    Then the Admin App authorization message is displayed

  @known-bug @BUG_011
  Scenario: Closing the deactivation dialog leaves the client Active
    Given a client is registered and the admin is logged in
    When the admin dismisses the deactivation confirmation
    Then the client remains Active
