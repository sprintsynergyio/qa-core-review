@focus # expect: QCR-F001
Feature: Focused feature
  Scenario: The onesie
    Given I am on the shop
    When I log in as "visual_user"
    And I add "sauce-labs-onesie" to the cart
    Then the badge shows 1
