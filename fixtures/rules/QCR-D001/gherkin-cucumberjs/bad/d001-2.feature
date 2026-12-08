Feature: Same title twice
  Scenario: Onesie badge
    Given I am on the shop
    When I log in as "visual_user"
    And I add "sauce-labs-onesie" to the cart
    Then the badge shows 1

  @copy # expect: QCR-D001
  Scenario: Onesie badge
    Given I am on the shop
    When I log in as "problem_user"
    And I add "sauce-labs-onesie" to the cart
    Then the badge shows 1
