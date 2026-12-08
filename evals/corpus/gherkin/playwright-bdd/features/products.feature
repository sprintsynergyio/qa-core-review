@products
Feature: Products

  Background:
    Given I open the store
    And I sign in as standard_user

  Scenario: One product in the cart
    When I add the "Sauce Labs Backpack" to the cart
    Then the cart icon shows 1 item

  Scenario: Two products in the cart
    When I add the "Sauce Labs Backpack" to the cart
    And I add the "Sauce Labs Bike Light" to the cart
    Then the cart icon shows 2 items

  Scenario Outline: The details page shows the price
    When I open the details of the "<product>"
    Then the price is "<price>"

    Examples:
      | product                 | price  |
      | Sauce Labs Backpack     | $29.99 |
      | Sauce Labs Fleece Jacket | $49.99 |

  Scenario: The details page shows the description
    When I open the details of the "Sauce Labs Bolt T-Shirt"
    Then the description mentions "American Apparel"

  @fixme
  Scenario: The details page shows a larger image
    When I open the details of the "Sauce Labs Onesie"
    Then the image is larger than on the list

  Scenario: Adding the same product twice keeps one in the cart
    When I add the "Sauce Labs Onesie" to the cart
    And I add the "Sauce Labs Onesie" to the cart
    Then the cart icon shows 1 item
