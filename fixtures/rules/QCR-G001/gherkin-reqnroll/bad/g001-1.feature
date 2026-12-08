Feature: Typo in a step
  Scenario: The badge is checked
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-backpack" to the cart
    Then the badge should show 1 # expect: QCR-G001
