@cart
Feature: Shopping cart

  Background:
    Given I am logged in as the standard user

  @smoke
  Scenario: Adding one product shows a badge
    When I add "Sauce Labs Backpack" to the cart
    Then the cart badge shows 1

  Scenario: Adding two products
    When I add the following products to the cart:
      | Sauce Labs Backpack   |
      | Sauce Labs Bike Light |
    Then the cart badge shows 2
    When I open the cart
    Then the cart contains:
      | Sauce Labs Backpack   |
      | Sauce Labs Bike Light |

  Scenario: Removing a product on the cart page
    Given I have "Sauce Labs Onesie" in the cart
    When I open the cart
    And I remove "Sauce Labs Onesie" from the cart
    Then the cart is empty

  Scenario: Continue shopping goes back to the products
    Given I have "Sauce Labs Onesie" in the cart
    When I open the cart
    And I continue shopping
    Then I see the products page

  Scenario: Cart keeps its items after logging out
    Given I have "Sauce Labs Fleece Jacket" in the cart
    When I log out
    And I log in as the standard user
    Then the cart still has the item

  Scenario: Badge disappears when the last product is removed
    Given I have "Sauce Labs Backpack" in the cart
    When I remove "Sauce Labs Backpack" from the products page
    Then the cart badge is not shown

  Scenario: An empty cart shows no items
    When I open the cart
    Then the cart is empty
