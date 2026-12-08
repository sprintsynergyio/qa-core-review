Feature: Product inventory

  Background:
    Given I am logged in as the standard user

  Scenario: All products are listed
    Then I see 6 products

  Scenario Outline: Sorting the products
    When I sort the products by "<order>"
    Then the first product is "<first>"

    Examples:
      | order               | first                             |
      | Name (A to Z)       | Sauce Labs Backpack               |
      | Name (Z to A)       | Test.allTheThings() T-Shirt (Red) |
      | Price (low to high) | Sauce Labs Onesie                 |
      | Price (high to low) | Sauce Labs Fleece Jacket          |

  Scenario: Product details open from the list
    When I open the product "Sauce Labs Backpack"
    Then the product details show the price "$29.99"

  Scenario: Back to the products from the details
    When I open the product "Sauce Labs Bike Light"
    And I go back to the products
    Then I see the products page

  Scenario: Product images are shown
    Then every product has an image

  Scenario: Add to cart button turns into remove
    When I add "Sauce Labs Bike Light" to the cart
    Then the button for "Sauce Labs Bike Light" says "Remove"

  Scenario: Product details show the price
    When I open the product "Sauce Labs Backpack"
    Then the product details show the price "$29.99"
