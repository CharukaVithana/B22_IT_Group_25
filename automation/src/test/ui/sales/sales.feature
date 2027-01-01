@224172F
Feature: Admin sales via UI

  Background:
    Given I am logged in as the Admin

  @TC-ASD-UI-08
  Scenario: Reject a From date after the To date
    Given I am on the Sales page
    When I filter sales from "2026-11-20" to "2026-11-10"
    Then the Sold to error is '"Sold to" must be on or after "Sold from"'
    And the sales list is not filtered by those dates

  @TC-ASD-UI-13
  Scenario: Reject an empty Sell Plant form
    Given I am on the Sell Plant page
    When I submit the sale
    Then the Plant error is "Plant is required" in red
    And the Quantity error is "Quantity is required" in red
    And I stay on the Sell Plant page and no sale is created
    
  @TC-ASD-UI-03
  Scenario: The sales list shows ten sales per page, newest first
    Given a plant priced 12.50 has 20 in stock
    And the Admin has made 11 sales of that plant
    When I open the Sales page
    Then the columns are "Plant, Quantity, Total price, Sold date, Customer, Actions"
    And 10 sales are shown, newest first, with more pages
    And every sale has a Delete button
    And the Sell Plant button is shown

  @TC-ASD-UI-04
  Scenario: The Customer column shows who made each sale
    Given a plant priced 12.50 has 10 in stock
    And the Admin has sold 1 and the Client has bought 1 of that plant
    When I open the Sales page
    And I search the sales for that plant
    Then the Admin sale shows the customer "Admin"
    And the Client purchase shows the Client's username

  @TC-ASD-UI-05
  Scenario: Show a message when there are no sales
    Given the system has no sales
    When I open the Sales page
    Then no sales are listed and the message is "No sales found"

  @TC-ASD-UI-06
  Scenario: Searching for admin shows only Admin sales
    Given a plant priced 12.50 has 10 in stock
    And the Admin has sold 1 and the Client has bought 1 of that plant
    When I open the Sales page
    And I search the sales for "admin"
    Then the Admin sale is listed and the Client purchase is not
    And every listed customer is "Admin"

  @TC-ASD-UI-07
  Scenario: Filtering by Client shows only Client purchases
    Given a plant priced 12.50 has 10 in stock
    And the Admin has sold 1 and the Client has bought 1 of that plant
    When I open the Sales page
    And I filter the sales by customer type "Client"
    Then the Client purchase is listed and the Admin sale is not
    And no listed customer is "Admin"

  @TC-ASD-UI-09
  Scenario: Filter sales by a single day
    Given a plant priced 12.50 has 10 in stock
    And the Admin has sold 1 of that plant
    When I open the Sales page
    And I filter the sales made today
    Then the Admin sale is listed
    And every listed sale was made today
    When I filter the sales made yesterday
    Then the Admin sale is not listed

  @TC-ASD-UI-10
  Scenario: Sort sales by total price
    Given a plant priced 10.00 has 20 in stock
    And the Admin has sold 2, 3 and 1 of that plant
    When I open the Sales page
    And I search the sales for that plant
    And I sort by Total price
    Then the total prices are "10.00, 20.00, 30.00"
    When I sort by Total price
    Then the total prices are "30.00, 20.00, 10.00"

  @TC-ASD-UI-11
  Scenario: Deleting a sale returns the stock
    Given a plant priced 12.50 has 10 in stock
    And the Admin has sold 2 of that plant
    When I open the Sales page
    And I delete the Admin sale and confirm
    Then the message "Sale deleted successfully" is shown
    And the Admin sale is not listed
    And the Plants page shows a quantity of 10 for that plant

  @TC-ASD-UI-12
  Scenario: Sell a plant
    Given a plant priced 12.50 has 10 in stock
    And I am on the Sell Plant page
    When I enter a quantity of 2 for that plant
    And I submit the sale
    Then I return to the Sales page with the message "Sale completed successfully"
    And the new sale shows quantity 2, total "25.00" and customer "Admin"

  @TC-ASD-UI-14
  Scenario: Reject a quantity of zero
    Given a plant priced 12.50 has 10 in stock
    And I am on the Sell Plant page
    When I enter a quantity of 0 for that plant
    And I submit the sale
    Then the Quantity error is "Quantity must be greater than 0" in red
    And I stay on the Sell Plant page and no sale is created

  @TC-ASD-UI-15
  Scenario: Reject a quantity above the available stock
    Given a plant priced 12.50 has 5 in stock
    And I am on the Sell Plant page
    When I enter a quantity of 6 for that plant
    And I submit the sale
    Then the Quantity error is "Only 5 items available in stock" in red
    And the chosen plant shows a stock of 5
    And I stay on the Sell Plant page and no sale is created

  @TC-ASD-UI-16
  Scenario: Cancel returns to the Sales page without a sale
    Given a plant priced 12.50 has 10 in stock
    And I am on the Sell Plant page
    When I enter a quantity of 2 for that plant
    And I cancel the sale
    Then I return to the Sales page and no sale is created