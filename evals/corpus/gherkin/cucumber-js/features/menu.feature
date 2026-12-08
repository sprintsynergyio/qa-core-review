Feature: Side menu

  Background:
    Given I am logged in as the standard user

  @only
  Scenario: About opens the company site
    When I open the menu
    And I click "About" in the menu
    Then the page URL contains "saucelabs.com"

  Scenario: Reset app state clears the cart badge
    Given I have "Sauce Labs Backpack" in the cart
    When I open the menu
    And I click "Reset App State" in the menu
    Then the cart badge is not shown

  Scenario: The menu can be closed
    When I open the menu
    And I close the menu
    Then the menu is closed

  Scenario: All items shows the products
    When I open the product "Sauce Labs Onesie"
    And I open the menu
    And I click "All Items" in the menu
    Then I see the products page

  Scenario: The menu opens
    When I open the menu
    And I wait for the page
    Then the menu is open
