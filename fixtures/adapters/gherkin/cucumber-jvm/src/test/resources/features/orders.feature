Feature: Orders with Cucumber-JVM

  Scenario: Paying an order
    Given an order of 1 x 2 x 3 x 4 x 5
    When I pay 10 euros
    Then the total is 2.5 or 2.50
    And the receipt is sent

  Scenario: A regex is matched whole
    When I pay 10 euros now

  Scenario: Lambdas check nothing
    Given the shop is open
    When I wait 1 seconds

  Scenario: Refunds are pending
    Given the shop is open
    But no refund is made
