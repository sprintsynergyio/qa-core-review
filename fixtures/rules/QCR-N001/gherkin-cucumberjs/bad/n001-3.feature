Feature: Checkout
  Rule: Cart page # expect: QCR-N001
    Scenario: The jacket is listed
      Given I am on the shop
      When I log in as "problem_user"
      And I add "sauce-labs-fleece-jacket" to the cart
      And I open the cart
      Then the cart lists "sauce-labs-fleece-jacket"

    Scenario: The shirt is listed
      Given I am on the shop
      When I log in as "problem_user"
      And I add "sauce-labs-bolt-t-shirt" to the cart
      And I open the cart
      Then the cart lists "sauce-labs-bolt-t-shirt"
