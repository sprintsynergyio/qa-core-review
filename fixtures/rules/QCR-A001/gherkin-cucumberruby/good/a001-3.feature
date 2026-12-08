Feature: Cart page
  Scenario Outline: The cart lists what was added
    Given I am on the shop
    When I log in as "performance_glitch_user"
    And I add "<item>" to the cart
    And I open the cart
    Then the cart lists "<item>"

    Examples:
      | item                    |
      | sauce-labs-fleece-jacket |
      | sauce-labs-bolt-t-shirt |
